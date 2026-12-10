/** Utilidades de formulário: repetição quando o jogador está com o chat aberto e um construtor de menu simples. */
import { system, type Player } from "@minecraft/server";
import { ActionFormData, FormCancelationReason, MessageFormData, ModalFormData, type ActionFormResponse, type MessageFormResponse, type ModalFormResponse } from "@minecraft/server-ui";
import { TITULO, config } from "./contexto.ts";

/**
 * Marcador invisível no começo do título (só códigos de formatação). O pack BedPanel_RP detecta esse marcador e desenha o menu azul no lugar do
 * padrão. Sem o pack, o marcador não aparece e o menu padrão do jogo é usado. Precisa ser igual ao de rp/ui/server_form.json (conferido no build).
 */
export const MARCA_VISUAL = "§h§b§p§r";
/**
 * Marcador do layout "hub" (logo no centro, botões dos lados, linhas de conexão pulsando). Não pode conter MARCA_VISUAL dentro de si,
 * porque o pack testa cada marcador separadamente. Também conferido no build.
 */
export const MARCA_HUB = "§h§b§p§h§r";
/** O hub tem 10 lugares (5 de cada lado); acima disso o menu cai para a lista normal. */
export const VAGAS_HUB = 10;
/** Jogador com esta tag recebe sempre o menu padrão (saída de emergência se o visual não carregar direito). */
export const TAG_SEM_VISUAL = "bedhost:visual_off";

const usaVisual = (p: Player): boolean => config().visual && !p.hasTag(TAG_SEM_VISUAL);

const TENTATIVAS = 12;
const ESPERA_TICKS = 15;

const esperar = (ticks: number): Promise<void> => new Promise((ok) => system.runTimeout(ok, ticks));

type Resposta = { canceled: boolean; cancelationReason?: FormCancelationReason };

/**
 * Se o jogador está com o chat (ou outra tela) aberto o jogo recusa o formulário com "UserBusy".
 * Tentamos de novo por alguns segundos, para o menu aparecer assim que ele fechar o chat.
 */
async function comRetentativa<R extends Resposta>(mostrar: () => Promise<R>): Promise<R | undefined> {
  for (let i = 0; i < TENTATIVAS; i++) {
    let r: R;
    try {
      r = await mostrar();
    } catch (e) {
      console.warn(`[BedPanel] formulário falhou: ${e}`);
      return undefined;
    }
    if (!(r.canceled && r.cancelationReason === FormCancelationReason.UserBusy)) return r;
    await esperar(ESPERA_TICKS);
  }
  return undefined;
}

export interface Botao {
  texto: string;
  /** Nome do ícone em textures/bedhost/ui (sem extensão). */
  icone?: string;
  ao: () => void | Promise<void>;
}

export type Estilo = "lista" | "hub";
/** Logo própria de cada menu em hub, no centro. A posição vira o marcador `§e§N§r` no título (0 = logo da marca, sem marcador). Igual a EMBLEMAS em tools/gerar_assets.py. */
export const EMBLEMAS = ["painel", "jogadores", "moderacao", "mundo", "admin", "comunidade", "sistemas", "personalizacao", "integracoes", "jogador"] as const;
export type Emblema = (typeof EMBLEMAS)[number];
const marcaEmblema = (e: Emblema): string => (e === "painel" ? "" : `§e§${EMBLEMAS.indexOf(e)}§r`);

/**
 * Menu de botões. `voltar` acrescenta o botão "Voltar" no fim. Fechar o menu (ESC) encerra sem fazer nada.
 * `estilo: "hub"` usa o layout de conexão (só com o visual ligado e até 10 botões); no hub o texto é uma linha só.
 */
export async function menu(p: Player, titulo: string, corpo: string, botoes: Botao[], voltar?: () => void | Promise<void>, estilo: Estilo = "lista", emblema: Emblema = "painel"): Promise<void> {
  const visual = usaVisual(p);
  const hub = visual && estilo === "hub" && botoes.length + (voltar ? 1 : 0) <= VAGAS_HUB;
  const f = new ActionFormData().title(!visual ? `${TITULO} §8| §f${titulo}` : `${hub ? MARCA_HUB + marcaEmblema(emblema) : MARCA_VISUAL}${titulo}`);
  const texto = hub ? (corpo.split("\n")[0] ?? "") : corpo;
  if (texto) f.body(texto);
  for (const b of botoes) f.button(b.texto, b.icone ? `textures/bedhost/ui/${b.icone}` : undefined);
  if (voltar) f.button("§7Voltar", "textures/bedhost/ui/voltar");
  const r: ActionFormResponse | undefined = await comRetentativa(() => f.show(p));
  if (!r || r.canceled || r.selection === undefined) return;
  const escolhido = botoes[r.selection];
  if (escolhido) await escolhido.ao();
  else if (voltar) await voltar();
}

/** Pergunta Sim/Não. Devolve true só se confirmou. */
export async function confirmar(p: Player, titulo: string, corpo: string, sim = "§aConfirmar", nao = "§7Cancelar"): Promise<boolean> {
  const f = new MessageFormData().title(`${TITULO} §8| §f${titulo}`).body(corpo).button1(nao).button2(sim);
  const r: MessageFormResponse | undefined = await comRetentativa(() => f.show(p));
  return !!r && !r.canceled && r.selection === 1;
}

/** Tela só de leitura com um botão "Voltar". */
export async function mensagem(p: Player, titulo: string, corpo: string, depois?: () => void | Promise<void>): Promise<void> {
  await menu(p, titulo, corpo, [], depois ?? (() => undefined));
}

/** Mostra um formulário modal já montado e devolve os valores (ou undefined se cancelou). */
export async function modal(p: Player, f: ModalFormData): Promise<(boolean | number | string | undefined)[] | undefined> {
  const r: ModalFormResponse | undefined = await comRetentativa(() => f.show(p));
  if (!r || r.canceled || !r.formValues) return undefined;
  return r.formValues;
}

export const novoModal = (titulo: string): ModalFormData => new ModalFormData().title(`${TITULO} §8| §f${titulo}`);

export const ok = (p: Player, texto: string): void => p.sendMessage(`§a[BedPanel] ${texto}`);
export const erro = (p: Player, texto: string): void => p.sendMessage(`§c[BedPanel] ${texto}`);
export const info = (p: Player, texto: string): void => p.sendMessage(`§9[BedPanel] §f${texto}`);
