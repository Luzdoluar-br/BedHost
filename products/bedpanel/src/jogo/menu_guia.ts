/** BedGuide: ajuda dentro do jogo, passo a passo de configuração (a partir do estado real), perguntas frequentes e novidades. */
import type { Player } from "@minecraft/server";
import { listar as listarAut } from "../nucleo/automaticas.ts";
import { listar as listarBackups } from "../nucleo/backup.ts";
import { listar as listarKits } from "../nucleo/kits.ts";
import { listarProdutos } from "../nucleo/loja.ts";
import { TAG_NIVEL, NOMES_NIVEL } from "../nucleo/niveis.ts";
import { lerProtecao } from "../nucleo/protecao.ts";
import { listar as listarRanks, ranksIniciais } from "../nucleo/ranks.ts";
import { listar as listarMissoes } from "../nucleo/missoes.ts";
import { API_ALVO, VERSAO_PAINEL, kv, nivelDe } from "./contexto.ts";
import { temModulo } from "./menu_integracoes.ts";
import { mensagem, menu } from "./ui.ts";

type Voltar = () => void | Promise<void>;

export async function menuAjuda(p: Player, voltar: Voltar): Promise<void> {
  await menu(
    p,
    "Ajuda (BedGuide)",
    `§7BedPanel §f${VERSAO_PAINEL} §8· ${API_ALVO}`,
    [
      { texto: "Primeiros passos\n§8o que falta configurar", icone: "ajuda", ao: () => primeirosPassos(p, voltar) },
      { texto: "Como usar cada parte", icone: "modulos", ao: () => comoUsar(p, voltar) },
      { texto: "Perguntas frequentes", icone: "buscar", ao: () => faq(p, voltar) },
      { texto: "Limitações", icone: "aviso", ao: () => limitacoes(p, voltar) },
      { texto: "Novidades desta versão", icone: "historico", ao: () => novidades(p, voltar) },
    ],
    voltar,
  );
}

/** Lista de tarefas montada a partir do que existe de verdade no mundo. */
async function primeirosPassos(p: Player, voltar: Voltar): Promise<void> {
  const donoPorTag = p.hasTag(TAG_NIVEL[4]);
  const ranksPadrao = JSON.stringify(listarRanks(kv)) === JSON.stringify(ranksIniciais());
  const itens: { feito: boolean; texto: string; dica: string }[] = [
    { feito: nivelDe(p) >= 4, texto: "Você é Dono", dica: `Dê a si mesmo a tag: /tag @s add ${TAG_NIVEL[4]}` },
    { feito: donoPorTag, texto: "Tag de Dono definida (independe de ser OP)", dica: `/tag @s add ${TAG_NIVEL[4]} e depois desligue "Operadores contam como Dono" nas Configurações` },
    { feito: !ranksPadrao, texto: "Ranks personalizados", dica: "Personalização > Ranks: ajuste nomes, cores e etiquetas" },
    { feito: listarKits(kv).length > 0, texto: "Pelo menos um kit", dica: "Sistemas > Kits: coloque os itens no inventário e use 'Criar kit'" },
    { feito: listarProdutos(kv).length > 0, texto: "Produtos na loja", dica: "Sistemas > Loja (equipe) > Novo produto" },
    { feito: listarMissoes(kv).length > 0, texto: "Missões criadas", dica: "Comunidade > Missões > Gerenciar" },
    { feito: listarAut(kv).length > 0, texto: "Mensagem automática", dica: "Personalização > Mensagens automáticas" },
    { feito: lerProtecao(kv).spawnAtivo, texto: "Spawn protegido", dica: "Mundo > Proteção do mundo" },
    { feito: listarBackups(kv).length > 0, texto: "Cópia de segurança dos dados", dica: "Administração > Cópias de segurança" },
    { feito: temModulo("chat.templates"), texto: "BedChat instalado (opcional)", dica: "Instale o pack BedChat e ligue os recursos Beta" },
    { feito: temModulo("bridge.discord") || temModulo("bridge.http"), texto: "BedBridge instalado (opcional)", dica: "Instale o pack BedBridge e o serviço externo" },
  ];
  const feitos = itens.filter((i) => i.feito).length;
  const corpo = [`§7${feitos} de ${itens.length} concluídos\n`, ...itens.map((i) => `${i.feito ? "§a✔ " : "§c✘ "}§f${i.texto}${i.feito ? "" : `\n§8   ${i.dica}`}`)].join("\n");
  await mensagem(p, "Primeiros passos", corpo, () => menuAjuda(p, voltar));
}

async function comoUsar(p: Player, voltar: Voltar): Promise<void> {
  const corpo = [
    "§9Abrir os menus",
    "§f/bedhost:menu §7- menu do jogador (qualquer pessoa)",
    "§f/bedhost:painel §7- painel da equipe (ou o item Painel BedHost)",
    "",
    "§9Zaps (moeda)",
    "§7Todo jogador tem uma carteira. Ganha por recompensa diária, missões e eventos; gasta na loja e nos kits; pode enviar a outros (com taxa opcional).",
    "",
    "§9Kits e loja",
    "§7Crie um kit com os itens do seu inventário. Na loja, um produto entrega um kit ou um rank (permanente ou por dias).",
    "",
    "§9Clãs",
    "§7Qualquer jogador cria um clã. Papéis: Recruta, Membro, Oficial, Vice-líder, Líder. O banco do clã rende XP e libera mais vagas.",
    "",
    "§9Eventos, missões e votações",
    "§7Eventos têm inscrição, aviso 10 minutos antes e prêmios em Zaps. Missões diárias, semanais e conquistas contam sozinhas. Votações encerram sozinhas no prazo.",
    "",
    "§9Cargos e grupos",
    `§7Cargos: ${Object.values(NOMES_NIVEL).slice(1).join(", ")} (tags ${TAG_NIVEL[1]}... ). Grupos de permissão dão cargo base e ações extras a quem você escolher.`,
    "",
    "§9Proteção",
    "§7Proteja o spawn, evite explosões e ligue/desligue o PvP. Equipe (Moderador+) ignora a proteção do spawn.",
  ].join("\n");
  await mensagem(p, "Como usar", corpo, () => menuAjuda(p, voltar));
}

async function faq(p: Player, voltar: Voltar): Promise<void> {
  const corpo = [
    "§9O menu aparece em branco ou sem cor",
    "§7O visual azul é o pack BedPanel_RP. Se algo falhar: /tag @s add bedhost:visual_off (só para você) ou desligue em Configurações.",
    "",
    "§9Aparece um quadradinho no lugar da etiqueta do rank",
    "§7Quem joga precisa ter o pack BedPanel_RP. Ou desligue 'Usar etiquetas' nas Configurações.",
    "",
    "§9Perdi o acesso à equipe",
    `§7Pelo console do servidor: /tag NOME add ${TAG_NIVEL[4]}. Operadores do mundo também voltam como Dono.`,
    "",
    "§9Um kit não entrega itens",
    "§7O id do item pode estar errado ou ser de um pack que não está mais no mundo. Refaça o kit pelo inventário.",
    "",
    "§9Os dados somem se eu trocar de mundo?",
    "§7Os dados ficam dentro do mundo. Troque de mundo e começa do zero; copie o mundo inteiro para levar tudo.",
    "",
    "§9O chat não muda / Discord não conecta",
    "§7Veja Integrações: o estado de cada módulo aparece lá. Ambos exigem os recursos Beta do Minecraft ligados no mundo.",
  ].join("\n");
  await mensagem(p, "Perguntas frequentes", corpo, () => menuAjuda(p, voltar));
}

async function limitacoes(p: Player, voltar: Voltar): Promise<void> {
  const corpo = [
    "§7O que o BedPanel não faz hoje, de propósito e de verdade:",
    "",
    "§f• Territórios de jogadores (terrenos protegidos) §8- ainda não existe",
    "§f• Medir CPU, memória ou rede da hospedagem §8- addons não têm acesso; só TPS e contagens do jogo",
    "§f• Etiquetas de ranks sem o pack §8- precisam do BedPanel_RP em quem joga",
    "§f• Chat e Discord §8- exigem módulos separados com recursos Beta; podem quebrar numa atualização do Minecraft",
    "§f• Pagamentos §8- são confirmados fora do jogo (serviço BedBridge); o jogo só entrega",
    "§f• Cópia de segurança §8- guarda os dados do BedPanel dentro do mundo, não o mapa inteiro",
    "§f• Tempo jogado §8- conta só desde que o painel foi instalado",
  ].join("\n");
  await mensagem(p, "Limitações", corpo, () => menuAjuda(p, voltar));
}

async function novidades(p: Player, voltar: Voltar): Promise<void> {
  const corpo = [
    `§9BedPanel ${VERSAO_PAINEL} - Central de Administração`,
    "§7• Zaps: carteira, envio, extrato e ranking",
    "§7• Kits, recompensa diária e loja com cupons",
    "§7• Clãs completos: convites, papéis, banco, aliados",
    "§7• Eventos, missões, votações, tickets e sugestões",
    "§7• Grupos de permissão, cópias de segurança, proteção do spawn",
    "§7• Homes, mensagens automáticas, boas-vindas",
    "§7• Desempenho: TPS medido, entidades e limpeza de itens",
    "§7• Ranks com validade (VIP temporário)",
    "§7• Menu do jogador em /bedhost:menu",
    "",
    "§8Histórico completo no arquivo CHANGELOG.md do projeto.",
  ].join("\n");
  await mensagem(p, "Novidades", corpo, () => menuAjuda(p, voltar));
}
