/** Ponto de partida do serviço: lê o .env/variáveis de ambiente, liga o Discord (se houver token) e sobe o servidor HTTP. */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AdaptadorFalso, criarAdaptadorDiscord, type AdaptadorDiscord } from "./discord.ts";
import { Filas, type Config } from "./nucleo.ts";
import { criarServidor } from "./servidor.ts";

function ler(nome: string, obrigatoria = false): string {
  const v = process.env[nome]?.trim() ?? "";
  if (!v && obrigatoria) {
    console.error(`Falta a variável ${nome}. Veja .env.example.`);
    process.exit(1);
  }
  return v;
}

const tokenMc = ler("BRIDGE_TOKEN", true);
if (tokenMc.length < 24) {
  console.error("BRIDGE_TOKEN precisa ter pelo menos 24 caracteres (use um valor aleatório longo).");
  process.exit(1);
}

let produtos: Record<string, string> = {};
try {
  produtos = JSON.parse(ler("PRODUTOS") || "{}") as Record<string, string>;
} catch {
  console.error('PRODUTOS precisa ser um JSON, ex.: {"vip-30d":"vip-30-dias"}.');
  process.exit(1);
}

const config: Config = {
  porta: Number(ler("PORT") || 8787),
  tokenMc,
  segredoPagamento: ler("PAYMENT_SECRET"),
  produtos,
  tolerancia: Number(ler("PAYMENT_TOLERANCE_SECONDS") || 600),
};

let discord: AdaptadorDiscord;
if (ler("DISCORD_TOKEN")) {
  discord = await criarAdaptadorDiscord({ token: ler("DISCORD_TOKEN"), canalChat: ler("DISCORD_CHAT_CHANNEL", true), canalEventos: ler("DISCORD_EVENTS_CHANNEL") || ler("DISCORD_CHAT_CHANNEL") });
  console.log("Discord conectado.");
} else {
  console.warn("DISCORD_TOKEN ausente: o serviço roda sem Discord (só pagamentos e testes).");
  discord = new AdaptadorFalso();
}

// pagamentos pendentes e já aceitos ficam em disco: um reinício (deploy) não pode perder uma compra paga nem entregá-la duas vezes
// Na hospedagem use um volume persistente apontando para DADOS_DIR, senão o disco some a cada deploy.
const pasta = ler("DADOS_DIR") || "./dados";
const arquivo = join(pasta, "filas.json");
const gravarEstado = (): void => {
  try {
    mkdirSync(pasta, { recursive: true });
    writeFileSync(`${arquivo}.tmp`, JSON.stringify(filas.exportar()));
    renameSync(`${arquivo}.tmp`, arquivo);
  } catch (e) {
    console.error(`Não consegui gravar ${arquivo}: ${e}`);
  }
};
const filas = new Filas(100, gravarEstado);
if (existsSync(arquivo)) {
  try {
    filas.restaurar(JSON.parse(readFileSync(arquivo, "utf8")));
    console.log(`Estado restaurado: ${filas.exportar().entregas.length} entrega(s) pendente(s).`);
  } catch (e) {
    console.error(`Arquivo ${arquivo} ilegível (${e}). Começando vazio.`);
  }
}

const servidor = criarServidor({ config, discord, filas, log: (m) => console.log(`[${new Date().toISOString()}] ${m}`) });
servidor.listen(config.porta, () => console.log(`BedBridge ouvindo na porta ${config.porta}.`));
for (const sinal of ["SIGINT", "SIGTERM"] as const) {
  process.on(sinal, () => {
    servidor.close();
    void discord.parar().finally(() => process.exit(0));
  });
}
