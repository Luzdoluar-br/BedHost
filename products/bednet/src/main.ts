/**
 * BedNet: a "mão" de rede do ecossistema BedHost. É o ÚNICO pack que usa @minecraft/server-net e @minecraft/server-admin
 * (módulos Beta que só existem em servidor dedicado). O BedBridge pede chamadas por script event e este pack as executa,
 * só para as rotas da lista branca (ROTAS_REDE). Assim o BedBridge, o BedChat e o BedPanel carregam em qualquer mundo.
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
  EVENTO_HTTP_REQ,
  EVENTO_HTTP_RES,
  EVENTO_PERGUNTA,
  Remontador,
  lerParte,
  partirTexto,
  rotaRedeValida,
  type ManifestoModulo,
} from "../../../packages/contracts/src/index.ts";

const VERSAO = "2.0.0";
const MANIFESTO: ManifestoModulo = { id: "bednet", nome: "BedNet", versao: VERSAO, contrato: 1, capacidades: ["net.http"], integracoesOpcionais: [] };
const TEMPO_LIMITE_SEG = 8;
const MAX_CORPO = 120_000;

const remontador = new Remontador();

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

/** Manda as partes uma por tick (muitos script events no mesmo tick podem ser descartados). */
function enviar(evento: string, partes: unknown[]): void {
  partes.forEach((p, k) => system.runTimeout(() => system.sendScriptEvent(evento, JSON.stringify(p)), 1 + k));
}

function responder(id: string, status: number, corpo: string, erro: string | undefined, ms: number): void {
  enviar(EVENTO_HTTP_RES, partirTexto(id, corpo.slice(0, MAX_CORPO), { status, erro, ms }));
}

async function atender(id: string, rota: string | undefined, metodo: string | undefined, corpo: string): Promise<void> {
  if (!rotaRedeValida(rota)) return responder(id, 0, "", "rota_invalida", 0);
  if (metodo !== "GET" && metodo !== "POST") return responder(id, 0, "", "metodo_invalido", 0);
  const cfg = configuracao();
  if (!cfg) return responder(id, 0, "", "sem_configuracao", 0);
  const inicio = Date.now();
  try {
    const req = new HttpRequest(cfg.base + rota);
    req.setMethod(metodo === "GET" ? HttpRequestMethod.Get : HttpRequestMethod.Post);
    req.addHeader("Authorization", cfg.auth);
    req.addHeader("Content-Type", "application/json");
    req.timeout = TEMPO_LIMITE_SEG;
    if (metodo === "POST") req.setBody(corpo);
    const res = await http.request(req);
    responder(id, res.status, res.body ?? "", undefined, Date.now() - inicio);
  } catch (e) {
    responder(id, 0, "", String(e).slice(0, 200), Date.now() - inicio);
  }
}

system.afterEvents.scriptEventReceive.subscribe((e) => {
  if (e.sourceType !== ScriptEventSource.Server) return;
  if (e.id === EVENTO_HTTP_REQ) {
    const parte = lerParte(e.message);
    if (!parte) return;
    const m = remontador.receber(parte, Date.now());
    if (m) void atender(m.id, m.rota, m.metodo, m.texto);
  } else if (e.id === EVENTO_PERGUNTA) {
    system.sendScriptEvent(EVENTO_ANUNCIO, JSON.stringify(MANIFESTO));
  }
});

world.afterEvents.worldLoad.subscribe(() => {
  system.sendScriptEvent(EVENTO_ANUNCIO, JSON.stringify(MANIFESTO));
  if (!configuracao()) console.warn("[BedNet] Faltam bridge_url (variables.json) e bridge_auth (secrets.json). A rede fica parada.");
});
