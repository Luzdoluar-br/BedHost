/**
 * BedBridge: leva o chat e os eventos do jogo ao serviço BedBridge (que fala com o Discord) e traz de volta as mensagens do Discord
 * e as entregas de pagamentos confirmados. Este pack NÃO usa a rede do jogo: pede cada chamada ao módulo BedNet por script event
 * (bedhost:http_req / http_res). Por isso ele carrega em qualquer mundo; sem o BedNet (só servidor dedicado) fica avisando "sem rede".
 * A configuração (bridge_url / bridge_auth) fica no BedNet.
 */
import { ScriptEventSource, system, world } from "@minecraft/server";
import {
  EVENTO_ANUNCIO,
  EVENTO_CHAT_MSG,
  EVENTO_DISCORD_MSG,
  EVENTO_ENTREGA,
  EVENTO_ENTREGA_OK,
  EVENTO_HTTP_REQ,
  EVENTO_HTTP_RES,
  EVENTO_PERGUNTA,
  EVENTO_PONTE_EVENTO,
  EVENTO_PONTE_STATUS,
  Remontador,
  lerManifesto,
  lerParte,
  partirTexto,
  type ManifestoModulo,
} from "../../../packages/contracts/src/index.ts";
import { Deduplicador, FilaSaida, ROTAS, caminhoValido, interpretarFalha, itemDeEvento, validarPendentes, type Rota } from "./nucleo/ponte.ts";

const VERSAO = "2.0.0";
const MANIFESTO: ManifestoModulo = { id: "bedbridge", nome: "BedBridge", versao: VERSAO, contrato: 1, capacidades: ["bridge.http", "bridge.discord", "bridge.payments"], integracoesOpcionais: ["chat.templates"] };

const LOTE = 10;
const fila = new FilaSaida(200);
const vistos = new Deduplicador(500);

/** Entregas que o BedPanel já gravou (ou recusou): só estas são confirmadas ao serviço, que senão reenvia. */
const confirmadas = new Set<string>();
/** Quando cada entrega foi repassada ao painel pela última vez (ms): reenvia a cada 15 s até ele confirmar. */
const repassadas = new Map<string, number>();
const REENVIO_MS = 15_000;

const estado = { ok: false, latenciaMs: 0, erro: "Ainda não tentou conectar.", discord: false, ultimaTroca: 0, rede: false };

const remontador = new Remontador();
const aguardando = new Map<string, (r: { status: number; corpo: string; erro?: string; ms: number }) => void>();
let seq = 0;
const ESPERA_REDE_MS = 15_000;
/** O BedNet já se anunciou? (sem ele não há como falar com o serviço) */
let redeVista = false;

/** Faz uma chamada ao serviço PELO BedNet. Nunca lança: devolve o status (0 = sem resposta) e o corpo. */
function chamar(rota: Rota, metodo: "GET" | "POST", corpo?: unknown): Promise<{ status: number; corpo: string; erro?: string; ms: number }> {
  if (!caminhoValido(rota)) return Promise.resolve({ status: 0, corpo: "", erro: "rota_invalida", ms: 0 });
  const id = `r${Date.now().toString(36)}${(seq++).toString(36)}`;
  return new Promise((resolve) => {
    const inicio = Date.now();
    const timer = system.runTimeout(() => {
      if (aguardando.delete(id)) resolve({ status: 0, corpo: "", erro: "rede_ausente", ms: Date.now() - inicio });
    }, Math.round(ESPERA_REDE_MS / 50));
    aguardando.set(id, (r) => {
      system.clearRun(timer);
      resolve(r);
    });
    const partes = partirTexto(id, corpo === undefined ? "" : JSON.stringify(corpo), { rota, metodo });
    partes.forEach((p, k) => system.runTimeout(() => system.sendScriptEvent(EVENTO_HTTP_REQ, JSON.stringify(p)), 1 + k));
  });
}

function publicarEstado(): void {
  estado.rede = redeVista;
  if (!redeVista) {
    estado.ok = false;
    estado.erro = interpretarFalha(0, "rede_ausente");
  }
  system.sendScriptEvent(EVENTO_PONTE_STATUS, JSON.stringify(estado));
}

let enviando = false;
async function esvaziarFila(): Promise<void> {
  if (enviando || !redeVista || fila.tamanho === 0) return;
  enviando = true;
  const lote = fila.tirar(LOTE);
  try {
    const r = await chamar(ROTAS.eventos, "POST", { itens: lote });
    if (r.status >= 200 && r.status < 300) {
      estado.ultimaTroca = Date.now();
    } else {
      // o serviço diz quantos já foram ao Discord antes de falhar: esses não voltam para a fila (evita mensagem duplicada)
      let enviados = 0;
      try {
        enviados = Math.max(0, Math.min(lote.length, Number((JSON.parse(r.corpo) as { enviados?: unknown }).enviados) || 0));
      } catch {
        /* resposta sem corpo válido: devolve o lote inteiro */
      }
      fila.devolver(lote.slice(enviados));
      estado.ok = false;
      estado.erro = interpretarFalha(r.status, r.erro);
    }
  } finally {
    enviando = false;
  }
}

let consultando = false;
async function consultar(): Promise<void> {
  if (consultando || !redeVista) return;
  consultando = true;
  try {
    const r = await chamar(ROTAS.pendentes, "GET");
    estado.latenciaMs = r.ms;
    if (r.status < 200 || r.status >= 300) {
      estado.ok = false;
      estado.erro = interpretarFalha(r.status, r.erro);
      return;
    }
    const p = validarPendentes(r.corpo);
    if (!p) {
      estado.ok = false;
      estado.erro = "Resposta do serviço em formato inválido.";
      return;
    }
    estado.ok = true;
    estado.erro = "";
    estado.discord = p.discord;
    const ids: string[] = [];
    for (const m of p.mensagens) {
      ids.push(m.id);
      if (vistos.novo(`m:${m.id}`)) {
        system.sendScriptEvent(EVENTO_DISCORD_MSG, JSON.stringify({ autor: m.autor, texto: m.texto }));
        estado.ultimaTroca = Date.now();
      }
    }
    // pagamento: nunca confirma antes do BedPanel gravar na fila dele (se ele estiver fora do ar, o serviço guarda e reenvia)
    for (const e of p.entregas) {
      if (confirmadas.has(e.id)) {
        ids.push(e.id);
        continue;
      }
      const ultima = repassadas.get(e.id) ?? 0;
      if (Date.now() - ultima >= REENVIO_MS) {
        repassadas.set(e.id, Date.now());
        system.sendScriptEvent(EVENTO_ENTREGA, JSON.stringify({ id: e.id, jogador: e.jogador, produto: e.produto }));
        estado.ultimaTroca = Date.now();
      }
    }
    if (ids.length) {
      const r2 = await chamar(ROTAS.ack, "POST", { ids }); // se falhar, o serviço reenvia: mensagens o Deduplicador ignora, entregas o painel ignora (mesmo id)
      if (r2.status >= 200 && r2.status < 300) for (const id of ids) {
        confirmadas.delete(id);
        repassadas.delete(id);
      }
    }
  } finally {
    consultando = false;
  }
}

function aoReceber(e: { id: string; message: string; sourceType: ScriptEventSource }): void {
  if (e.sourceType !== ScriptEventSource.Server) return;
  if (e.id === EVENTO_CHAT_MSG) {
    const i = itemDeEvento("chat", e.message, Date.now());
    if (i) fila.empurrar({ ...i, tipo: "chat" });
  } else if (e.id === EVENTO_PONTE_EVENTO) {
    const i = itemDeEvento("evento", e.message, Date.now());
    if (i) fila.empurrar(i);
  } else if (e.id === EVENTO_ENTREGA_OK) {
    try {
      const d = JSON.parse(e.message) as { id?: unknown };
      if (typeof d.id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(d.id) && confirmadas.size < 500) confirmadas.add(d.id);
    } catch {
      /* ignora */
    }
  } else if (e.id === EVENTO_HTTP_RES) {
    const parte = lerParte(e.message);
    const m = parte && aguardando.has(parte.id) ? remontador.receber(parte, Date.now()) : undefined;
    if (m) aguardando.get(m.id)?.({ status: m.status ?? 0, corpo: m.texto, erro: m.erro, ms: m.ms ?? 0 });
  } else if (e.id === EVENTO_ANUNCIO) {
    const m = lerManifesto(e.message);
    if (m?.capacidades.includes("net.http")) redeVista = true;
  } else if (e.id === EVENTO_PERGUNTA) {
    system.sendScriptEvent(EVENTO_ANUNCIO, JSON.stringify(MANIFESTO));
    publicarEstado();
  }
}

system.afterEvents.scriptEventReceive.subscribe(aoReceber);
world.afterEvents.worldLoad.subscribe(() => {
  system.sendScriptEvent(EVENTO_ANUNCIO, JSON.stringify(MANIFESTO));
  system.sendScriptEvent(EVENTO_PERGUNTA, ""); // descobre o BedNet (se ele carregou antes, perdemos o anúncio dele)
  publicarEstado();
});
system.runInterval(() => void esvaziarFila(), 20 * 2);
system.runInterval(() => void consultar(), 20 * 3);
system.runInterval(publicarEstado, 20 * 10);
// o BedNet pode ter carregado depois: pergunta de tempos em tempos (NUNCA dentro do tratamento de PERGUNTA: vira laço infinito)
system.runInterval(() => { if (!redeVista) system.sendScriptEvent(EVENTO_PERGUNTA, ""); }, 20 * 30);
