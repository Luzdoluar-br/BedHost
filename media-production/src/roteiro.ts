/** Tempos (segundos) e legendas de cada bloco. Mantenha igual a docs/roteiro.md; ajuste os tempos quando a locução for gravada. */
export const FPS = 30;
export interface Bloco {
  id: string;
  segundos: number;
  legenda: string;
}
export const BLOCOS: Bloco[] = [
  { id: "abertura", segundos: 15, legenda: "BedHost: painel de administração, chat personalizado e ponte com o Discord para Minecraft Bedrock." },
  { id: "painel", segundos: 25, legenda: "BedPanel: um menu azul dentro do jogo. Cada pessoa só vê o que o cargo permite." },
  { id: "chat", segundos: 30, legenda: "Ranks com símbolo e placa. O BedChat traz canais, mensagens privadas, filtro e antispam." },
  { id: "economia", segundos: 30, legenda: "Economia com Zaps: carteira, envio entre jogadores, kits, recompensa diária e loja." },
  { id: "clas", segundos: 20, legenda: "Clãs com papéis, convites, banco e aliados. A tag aparece no chat." },
  { id: "comunidade", segundos: 25, legenda: "Eventos, missões, votações, tickets e sugestões." },
  { id: "modulos", segundos: 25, legenda: "Os módulos conversam entre si. O BedNet (rede) só existe em servidor dedicado." },
  { id: "limites", segundos: 25, legenda: "Limites: Discord e pagamentos pedem servidor dedicado e serviço externo." },
  { id: "fecho", segundos: 10, legenda: "BedHost. Administração e comunidade, num só lugar." },
];
export const TOTAL_FRAMES = BLOCOS.reduce((s, b) => s + b.segundos * FPS, 0);
