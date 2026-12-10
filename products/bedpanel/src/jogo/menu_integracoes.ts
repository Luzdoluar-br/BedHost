/** Integrações: BedChat (chat), BedBridge (Discord e pagamentos) e outros módulos BedHost. */
import { system, type Player } from "@minecraft/server";
import { EVENTO_CHAT_CONFIG, EVENTO_CHAT_MUTAR, EVENTO_PERGUNTA, EVENTO_PONTE_EVENTO } from "../../../../packages/contracts/src/index.ts";
import { formatarData } from "../nucleo/texto.ts";
import { agora, auditar, exigir, kv, modulos } from "./contexto.ts";
import { entregasPendentes } from "../nucleo/loja.ts";
import { erro, mensagem, menu, modal, novoModal, ok, type Botao } from "./ui.ts";
import { acharJogador, num } from "./util.ts";

type Voltar = () => void | Promise<void>;

/** Último estado recebido da ponte e do chat (nada é inventado: sem mensagem, aparece "sem resposta"). */
export const estado = {
  ponte: undefined as undefined | { ok: boolean; latenciaMs: number; erro: string; discord: boolean; ultimaTroca: number; recebidoEm: number },
  chat: undefined as undefined | { ativo: boolean; silenciados: number; recebidoEm: number },
};

export const temModulo = (capacidade: string): boolean => modulos.listar().some((m) => m.capacidades.includes(capacidade));

export async function menuIntegracoes(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "integracoes.ver")) return;
  const chat = temModulo("chat.templates");
  const ponte = temModulo("bridge.discord") || temModulo("bridge.http");
  const botoes: Botao[] = [
    { texto: `BedChat\n§8${chat ? "§ainstalado" : "§7não instalado"}`, icone: "modulos", ao: () => telaChat(p, voltar) },
    { texto: `BedBridge (Discord)\n§8${ponte ? "§ainstalado" : "§7não instalado"}`, icone: "modulos", ao: () => telaPonte(p, voltar) },
    { texto: "Módulos encontrados", icone: "diagnostico", ao: () => listaModulos(p, voltar) },
  ];
  await menu(p, "Integrações", "§7O BedPanel funciona sozinho. Chat e Discord são módulos opcionais que usam recursos Beta do jogo.", botoes, voltar, "hub", "integracoes");
}

async function listaModulos(p: Player, voltar: Voltar): Promise<void> {
  system.sendScriptEvent(EVENTO_PERGUNTA, "");
  const l = modulos.listar();
  const corpo = l.map((m) => `§f${m.nome} §7${m.versao}\n§8  ${m.capacidades.join(", ") || "sem capacidades"}`).join("\n");
  await mensagem(p, "Módulos encontrados", corpo || "§7Nenhum.", () => menuIntegracoes(p, voltar));
}

const idade = (t: number): string => (t ? `há ${Math.max(0, Math.round((agora() - t) / 1000))} s` : "nunca");

async function telaChat(p: Player, voltar: Voltar): Promise<void> {
  const chat = temModulo("chat.templates");
  if (!chat) {
    return mensagem(
      p,
      "BedChat",
      ["§7O BedChat não está instalado neste mundo.", "", "§fO que ele faz:", "§7• Chat com o rank/etiqueta e cor de cada jogador", "§7• Canais, mensagens privadas, filtro de palavras, anti-spam", "§7• Silenciar jogadores", "", "§8Precisa dos recursos Beta do Minecraft (\"Beta APIs\") ligados no mundo."].join("\n"),
      () => menuIntegracoes(p, voltar),
    );
  }
  const e = estado.chat;
  await menu(
    p,
    "BedChat",
    `§aInstalado.\n§7Estado: §f${e ? `${e.ativo ? "ativo" : "inativo"}, ${e.silenciados} silenciado(s) §8(${idade(e.recebidoEm)})` : "sem resposta ainda"}`,
    [
      { texto: "Configurar o chat", icone: "config", ao: () => { system.sendScriptEvent(EVENTO_CHAT_CONFIG, p.id); } },
      { texto: "Silenciar jogador", icone: "banir", ao: () => silenciar(p, voltar) },
    ],
    () => menuIntegracoes(p, voltar),
  );
}

/** Silencia (ou libera) um jogador pelo BedChat. Pede o cargo "mod.silenciar". */
export async function silenciar(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "mod.silenciar")) return;
  if (!temModulo("chat.templates")) {
    erro(p, "O BedChat não está instalado: sem ele não dá para silenciar.");
    return voltar();
  }
  const v = await modal(p, novoModal("Silenciar").textField("Nome do jogador", "Nome exato").textField("Minutos (0 = liberar)", "Ex.: 30", { defaultValue: "30" }));
  if (!v) return voltar();
  if (!exigir(p, "mod.silenciar")) return;
  const alvo = acharJogador(String(v[0] ?? ""));
  if (!alvo) {
    erro(p, "Não encontrei esse jogador.");
    return voltar();
  }
  const minutos = Math.max(0, Math.min(60 * 24 * 30, num(v[1])));
  system.sendScriptEvent(EVENTO_CHAT_MUTAR, JSON.stringify({ id: alvo.id, nome: alvo.nome, minutos, por: p.name }));
  auditar(p, "mod.silenciar", alvo.nome, minutos ? `${minutos} min` : "liberou", true);
  ok(p, minutos ? `${alvo.nome} silenciado por ${minutos} min.` : `${alvo.nome} liberado.`);
  await voltar();
}

async function telaPonte(p: Player, voltar: Voltar): Promise<void> {
  const ponte = temModulo("bridge.discord") || temModulo("bridge.http");
  if (!ponte) {
    return mensagem(
      p,
      "BedBridge",
      [
        "§7O BedBridge não está instalado neste mundo.",
        "",
        "§fO que ele faz:",
        "§7• Liga o chat do jogo ao Discord (nos dois sentidos)",
        "§7• Recebe pagamentos confirmados e entrega kits e ranks",
        "§7• Envia entradas, saídas e eventos para o Discord",
        "",
        "§8Precisa do serviço BedBridge rodando fora do jogo, dos recursos Beta ligados e de servidor dedicado (Bedrock Dedicated Server ou hospedagem que permita).",
      ].join("\n"),
      () => menuIntegracoes(p, voltar),
    );
  }
  const e = estado.ponte;
  const linhas = e
    ? [`§7Ponte: ${e.ok ? "§aconectada" : "§cproblema"} §8(${idade(e.recebidoEm)})`, `§7Latência: §f${e.latenciaMs} ms`, `§7Discord: §f${e.discord ? "conectado" : "desconectado"}`, `§7Última troca de mensagens: §f${e.ultimaTroca ? formatarData(e.ultimaTroca) : "nenhuma"}`, e.erro ? `§cÚltimo erro: ${e.erro}` : ""]
    : ["§7Sem resposta da ponte ainda. Se acabou de ligar o servidor, aguarde alguns segundos."];
  linhas.push(`§7Entregas externas na fila: §f${entregasPendentes(kv).length}`);
  await menu(
    p,
    "BedBridge",
    linhas.filter(Boolean).join("\n"),
    [
      { texto: "Atualizar", icone: "diagnostico", ao: () => { system.sendScriptEvent(EVENTO_PERGUNTA, ""); return telaPonte(p, voltar); } },
      {
        texto: "Enviar mensagem de teste ao Discord",
        icone: "mais",
        ao: async () => {
          if (!exigir(p, "integracoes.ver")) return;
          system.sendScriptEvent(EVENTO_PONTE_EVENTO, JSON.stringify({ tipo: "aviso", texto: `Teste do BedPanel enviado por ${p.name}.` }));
          ok(p, "Teste enviado. Confira o canal do Discord; se não chegar, veja o estado acima.");
          await telaPonte(p, voltar);
        },
      },
    ],
    () => menuIntegracoes(p, voltar),
  );
}
