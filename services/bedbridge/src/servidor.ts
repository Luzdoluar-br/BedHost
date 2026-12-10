/** Servidor HTTP do BedBridge: rotas do pack (/mc/*) com token e o webhook de pagamento (/webhook/pagamento) com assinatura. */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AdaptadorDiscord } from "./discord.ts";
import { limparParaDiscord } from "./discord.ts";
import { Filas, assinaturaValida, autenticado, lerPagamento, type Config } from "./nucleo.ts";

const LIMITE_CORPO = 64 * 1024;

function lerCorpo(req: IncomingMessage): Promise<string | undefined> {
  return new Promise((ok) => {
    let tamanho = 0;
    const partes: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      tamanho += c.length;
      if (tamanho > LIMITE_CORPO) {
        ok(undefined);
        req.destroy();
      } else partes.push(c);
    });
    req.on("end", () => ok(Buffer.concat(partes).toString("utf8")));
    req.on("error", () => ok(undefined));
  });
}

function responder(res: ServerResponse, status: number, corpo: unknown): void {
  const texto = JSON.stringify(corpo);
  res.writeHead(status, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(texto) });
  res.end(texto);
}

export interface Dependencias {
  config: Config;
  discord: AdaptadorDiscord;
  filas: Filas;
  agora?: () => number;
  log?: (msg: string) => void;
}

export function criarServidor(dep: Dependencias): Server {
  const { config, discord, filas } = dep;
  const agora = dep.agora ?? Date.now;
  const log = dep.log ?? (() => undefined);
  discord.aoReceber((autor, texto) => filas.empurrarMensagem(autor, texto));

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://x");
      const rota = url.pathname;

      if (req.method === "POST" && rota === "/webhook/pagamento") {
        const corpo = await lerCorpo(req);
        if (corpo === undefined) return responder(res, 413, { erro: "corpo_grande" });
        if (!assinaturaValida(config.segredoPagamento, corpo, req.headers["x-assinatura"] as string | undefined)) {
          log("webhook com assinatura inválida");
          return responder(res, 401, { erro: "assinatura_invalida" });
        }
        const p = lerPagamento(corpo, config, agora());
        if (!p.ok) return responder(res, 422, { erro: p.motivo });
        const novo = filas.empurrarEntrega(p.pagamento);
        log(`pagamento ${p.pagamento.id}: ${novo ? "na fila" : "repetido, ignorado"}`);
        return responder(res, 200, { ok: true, repetido: !novo });
      }

      if (!rota.startsWith("/mc/")) return responder(res, 404, { erro: "nao_encontrado" });
      if (!autenticado(req.headers.authorization, config.tokenMc)) return responder(res, 401, { erro: "nao_autorizado" });

      if (req.method === "GET" && rota === "/mc/saude") return responder(res, 200, { ok: true, discord: discord.conectado() });
      if (req.method === "GET" && rota === "/mc/pendentes") return responder(res, 200, { ...filas.pendentes(), discord: discord.conectado() });
      if (req.method === "POST" && (rota === "/mc/eventos" || rota === "/mc/ack")) {
        const corpo = await lerCorpo(req);
        if (corpo === undefined) return responder(res, 413, { erro: "corpo_grande" });
        let d: { itens?: unknown; ids?: unknown };
        try {
          d = JSON.parse(corpo) as typeof d;
        } catch {
          return responder(res, 400, { erro: "json_invalido" });
        }
        if (rota === "/mc/ack") {
          const ids = Array.isArray(d.ids) ? d.ids.filter((x): x is string => typeof x === "string").slice(0, 200) : [];
          return responder(res, 200, { removidos: filas.ack(ids) });
        }
        const itens = Array.isArray(d.itens) ? d.itens.slice(0, 50) : [];
        let enviados = 0;
        for (const i of itens as { tipo?: unknown; jogador?: unknown; texto?: unknown }[]) {
          if (typeof i?.texto !== "string" || typeof i.tipo !== "string") continue;
          const texto = i.tipo === "chat" && typeof i.jogador === "string" ? `**${i.jogador}** » ${i.texto}` : i.texto;
          try {
            await discord.enviar(i.tipo, limparParaDiscord(texto));
            enviados++;
          } catch (e) {
            log(`falha ao enviar ao Discord: ${e}`);
            return responder(res, 502, { erro: "discord_indisponivel", enviados });
          }
        }
        return responder(res, 200, { enviados });
      }
      return responder(res, 404, { erro: "nao_encontrado" });
    } catch (e) {
      log(`erro: ${e}`);
      if (!res.headersSent) responder(res, 500, { erro: "interno" });
    }
  });
}
