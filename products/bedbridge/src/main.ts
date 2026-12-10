/**
 * BedBridge: leva o chat e os eventos do jogo ao serviço BedBridge (que fala com o Discord) e traz de volta as mensagens do Discord
 * e as entregas de pagamentos confirmados. Só funciona em servidor dedicado com os recursos Beta ligados e a permissão
 * "@minecraft/server-net" em config/default/permissions.json.
 *
 * Configuração no servidor (nunca no repositório):
 *   config/<uuid deste pack>/variables.json  {"bridge_url": "https://seu-servico.exemplo"}
 *   config/<uuid deste pack>/secrets.json    {"bridge_auth": "Bearer <token>"}
 */
import { ScriptEventSource, system, world } from "@minecraft/server";
import { secrets, variables } from "@minecraft/server-admin";
import { HttpRequest, HttpRequestMethod, http } from "@minecraft/server-net";
import {
  EVENTO_ANUNCIO,
  EVENTO_CHAT_MSG,
  EVENTO_DISCORD_MSG,
  EVENTO_ENTREGA,
  EVENTO_ENTREGA_OK,
  EVENTO_PERGUNTA,
  EVENTO_PONTE_EVENTO,
  EVENTO_PONTE_STATUS,
  type ManifestoModulo,
} from "../../../packages/contracts/src/index.ts";
import { Deduplicador, FilaSaida, ROTAS, caminhoValido, interpretarFalha, itemDeEvento, validarPendentes, type Rota } from "./nucleo/ponte.ts";

const VERSAO = "2.0.0";
const MANIFESTO: ManifestoModulo = { id: "bedbridge", nome: "BedBridge", versao: VERSAO, contrato: 1, capacidades: ["bridge.http", "bridge.discord", "bridge.payments"], integracoesOpcionais: ["chat.templates"] };

const TEMPO_LIMITE_SEG = 8;
const LOTE = 20;
const fila = new FilaSaida(200);
const vistos = new Deduplicador(500);

/** Entregas que o BedPanel já gravou (ou recusou): só estas são confirmadas ao serviço, que senão reenvia. */
const confirmadas = new Set<string>();
/** Quando cada entrega foi repassada ao painel pela última vez (ms): reenvia a cada 15 s até ele confirmar. */
const repassadas = new Map<string, number>();
const REENVIO_MS = 15_000;

const estado = { ok: false, latenciaMs: 0, erro: "Ainda não tentou conectar.", discord: false, ultimaTroca: 0 };

function configuracao(): { base: string; auth: string } | undefined {
  try {
    const base = variables.get("bridge_url");
    const auth = secrets.get("bridge_auth");
    if (typeof base === "string" && /^https?:\/\//.test(base) && typeof auth === "string" && auth) return { base: base.replace(/\/+$/, ""), auth };
  } catch {
    /* sem arquivos de configuração */
  }
  return undefined;
}

/** Faz uma chamada ao serviço. Nunca lança: devolve o status (0 = sem resposta) e o corpo. */
async function chamar(rota: Rota, metodo: "GET" | "POST", corpo?: unknown): Promise<{ status: number; corpo: string; erro?: string; ms: number }> {
  const cfg = configuracao();
  if (!cfg) return { status: 0, corpo: "", erro: "sem_configuracao", ms: 0 };
  if (!caminhoValido(rota)) return { status: 0, corpo: "", erro: "rota_invalida", ms: 0 };
  const inicio = Date.now();
  try {
    const req = new HttpRequest(cfg.base + rota);
    req.setMethod(metodo === "GET" ? HttpRequestMethod.Get : HttpRequestMethod.Post);
    req.addHeader("Authorization", cfg.auth);
    req.addHeader("Content-Type", "application/json");
    req.timeout = TEMPO_LIMITE_SEG;
    if (corpo !== undefined) req.setBody(JSON.stringify(corpo));
    const res = await http.request(req);
    return { status: res.status, corpo: res.body ?? "", ms: Date.now() - inicio };
  } catch (e) {
    return { status: 0, corpo: "", erro: String(e), ms: Date.now() - inicio };
  }
}

function publicarEstado(): void {
  system.sendScriptEvent(EVENTO_PONTE_STATUS, JSON.stringify(estado));
}

let enviando = false;
async function esvaziarFila(): Promise<void> {
  if (enviando || fila.tamanho === 0) return;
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
  if (consultando) return;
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
  } else if (e.id === EVENTO_PERGUNTA) {
    system.sendScriptEvent(EVENTO_ANUNCIO, JSON.stringify(MANIFESTO));
    publicarEstado();
  }
}

system.afterEvents.scriptEventReceive.subscribe(aoReceber);
world.afterEvents.worldLoad.subscribe(() => {
  system.sendScriptEvent(EVENTO_ANUNCIO, JSON.stringify(MANIFESTO));
  if (!configuracao()) console.warn("[BedBridge] Faltam bridge_url (variables.json) e bridge_auth (secrets.json). A ponte fica parada.");
  publicarEstado();
});
system.runInterval(() => void esvaziarFila(), 20 * 2);
system.runInterval(() => void consultar(), 20 * 3);
system.runInterval(publicarEstado, 20 * 10);
