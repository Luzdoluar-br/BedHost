/** Ponto de partida do serviço: lê o .env/variáveis de ambiente, liga o Discord (se houver token) e sobe o servidor HTTP. */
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

const servidor = criarServidor({ config, discord, filas: new Filas(), log: (m) => console.log(`[${new Date().toISOString()}] ${m}`) });
servidor.listen(config.porta, () => console.log(`BedBridge ouvindo na porta ${config.porta}.`));
for (const sinal of ["SIGINT", "SIGTERM"] as const) {
  process.on(sinal, () => {
    servidor.close();
    void discord.parar().finally(() => process.exit(0));
  });
}
