// A série BEDLOAF: seis vídeos montados a partir da narração do Kope (src/narracao.json = docs/serie/narracao-kope.md).
// Cada bloco leva o texto da narração como legenda. Os visuais são clipes gravados no jogo, diagramas e cartões de texto
// (nunca telas de Minecraft desenhadas em HTML).
import narracao from "./narracao.json";
import type { Bloco, VideoDef } from "./tipos";

interface Sec { secao: string; texto: string }
interface Vid { n: number; titulo: string; secoes: Sec[] }
const VIDS = narracao as Vid[];

const PALAVRAS_POR_SEG = 2.3;
const dur = (texto: string, min = 8): number => Math.max(min, Math.ceil(texto.split(/\s+/).length / PALAVRAS_POR_SEG + 2));
const texto = (n: number, secao: string): string => {
  const s = VIDS[n - 1].secoes.find((x) => x.secao === secao);
  if (!s) throw new Error(`Narração sem a seção "${secao}" no vídeo ${n}`);
  return s.texto;
};
const sub = (n: number): string => `${String(n).padStart(2, "0")} · ${VIDS[n - 1].titulo}`;

type Dist<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type Visual = Dist<Bloco, "id" | "segundos" | "legenda" | "numero"> & { minimo?: number };

function video(n: number, id: string, linhas: [string, string, Visual][]): VideoDef {
  const blocos: Bloco[] = linhas.map(([secao, bid, v]) => {
    const t = texto(n, secao);
    const { minimo, ...resto } = v;
    return { ...(resto as object), id: bid, numero: n, segundos: dur(t, minimo ?? 8), legenda: t } as Bloco;
  });
  return { id, titulo: `BEDLOAF · ${VIDS[n - 1].titulo}`, blocos };
}

const nos4 = [
  { nome: "BedPanel", sub: "administração", x: 100, y: 330 },
  { nome: "BedChat", sub: "comunicação", x: 530, y: 330 },
  { nome: "BedBridge", sub: "integração", x: 960, y: 330 },
  { nome: "BedNet", sub: "rede (servidor dedicado)", x: 1390, y: 330, tracejado: true },
];

export const VIDEOS: VideoDef[] = [
  video(1, "bedloaf-01", [
    ["Abertura", "abertura", { tipo: "intro", titulo: "Conhecendo e instalando", sub: "Ecossistema de add-ons para Minecraft Bedrock · 2.0.0", minimo: 22 }],
    ["Apresentação dos componentes", "componentes", { tipo: "diagrama", titulo: "Os quatro componentes", sub: "Cada um com a sua responsabilidade", nos: nos4, setas: [], rodape: "BedPanel e BedChat carregam em qualquer mundo · BedNet só existe em servidor dedicado" }],
    ["Instalação", "instalacao", { tipo: "passos", titulo: "Instalação", sub: "Pastas e arquivos da versão 2.0.0", passos: [
      { texto: "BedPanel: um pack de comportamento e um de recursos (visual):", codigo: "development_behavior_packs/BedPanel_BP\ndevelopment_resource_packs/BedPanel_RP" },
      { texto: "BedChat, BedBridge e BedNet: só o pack de comportamento:", codigo: "development_behavior_packs/BedChat_BP\ndevelopment_behavior_packs/BedBridge_BP\ndevelopment_behavior_packs/BedNet_BP" },
      { texto: "Ative cada pack no mundo, em world_behavior_packs.json (e world_resource_packs.json), com a versão exata [2, 0, 0]." },
      { texto: "Requisitos: BedChat e BedBridge usam recursos Beta; o BedNet só funciona em servidor dedicado." },
    ], minimo: 24 }],
    ["Primeiro acesso", "acesso", { tipo: "clipe", titulo: "Primeiro acesso", sub: sub(1), arquivo: "bedpanel-hub.mp4", rodape: "O item do painel (clique direito) ou /bedhost:painel" }],
    ["Encerramento", "fecho", { tipo: "fecho", titulo: "Conhecendo e instalando", sub: "Próximo: BedPanel, administração e permissões", minimo: 12 }],
  ]),
  video(2, "bedloaf-02", [
    ["Abertura", "abertura", { tipo: "intro", titulo: "BedPanel", sub: "Administração e permissões", minimo: 18 }],
    ["Acesso ao painel", "acesso", { tipo: "clipe", titulo: "Acesso ao painel", sub: sub(2), arquivo: "bedpanel-hub.mp4", rodape: "Formulários nativos do Bedrock · /bedhost:painel" }],
    ["Cargos e permissões", "cargos", { tipo: "clipe", titulo: "Cargos e permissões", sub: sub(2), arquivo: "bedpanel-cargos.mp4", rodape: "Cargo = o que a pessoa vê e pode fazer · Rank = a aparência no chat" }],
    ["Moderação", "moderacao", { tipo: "clipe", titulo: "Moderação", sub: sub(2), arquivo: "bedpanel-moderacao.mp4" }],
    ["Administração do mundo", "mundo", { tipo: "clipe", titulo: "Administração do mundo", sub: sub(2), arquivo: "bedpanel-mundo.mp4" }],
    ["Encerramento", "fecho", { tipo: "fecho", titulo: "BedPanel", sub: "Próximo: sistemas de jogadores e comunidade", minimo: 12 }],
  ]),
  video(3, "bedloaf-03", [
    ["Abertura", "abertura", { tipo: "intro", titulo: "Jogadores e comunidade", sub: "Os sistemas voltados a quem joga", minimo: 18 }],
    ["Economia", "economia", { tipo: "clipe", titulo: "Economia: Zaps", sub: sub(3), arquivo: "jogadores-economia.mp4" }],
    ["Kits e loja", "kits", { tipo: "clipe", titulo: "Kits e loja", sub: sub(3), arquivo: "bedpanel-sistemas.mp4" }],
    ["Recompensas e missões", "missoes", { tipo: "clipe", titulo: "Recompensas e missões", sub: sub(3), arquivo: "jogadores-missoes.mp4" }],
    ["Clãs e eventos", "clas", { tipo: "clipe", titulo: "Clãs e eventos", sub: sub(3), arquivo: "jogadores-clas-eventos.mp4" }],
    ["Interação comunitária", "comunidade", { tipo: "clipe", titulo: "Votações, tickets e sugestões", sub: sub(3), arquivo: "jogadores-comunidade.mp4" }],
    ["Encerramento", "fecho", { tipo: "fecho", titulo: "Jogadores e comunidade", sub: "Próximo: BedChat", minimo: 12 }],
  ]),
  video(4, "bedloaf-04", [
    ["Abertura", "abertura", { tipo: "intro", titulo: "BedChat", sub: "Comunicação dentro do Minecraft", minimo: 18 }],
    ["Canais", "canais", { tipo: "clipe", titulo: "Canais", sub: sub(4), arquivo: "bedchat-canais.mp4", rodape: "/bedchat:canais" }],
    ["Mensagens privadas", "privadas", { tipo: "clipe", titulo: "Mensagens privadas", sub: sub(4), arquivo: "bedchat-privadas.mp4", rodape: "/bedchat:msg  ·  /bedchat:r" }],
    ["Comandos", "comandos", { tipo: "clipe", titulo: "Comandos", sub: sub(4), arquivo: "bedchat-comandos.mp4", rodape: "/bedchat:msg  ·  /bedchat:r  ·  /bedchat:canais" }],
    ["Moderação e formatação", "formatacao", { tipo: "clipe", titulo: "Moderação e formatação", sub: sub(4), arquivo: "bedchat-config.mp4" }],
    ["Encerramento", "fecho", { tipo: "fecho", titulo: "BedChat", sub: "Próximo: BedBridge e BedNet", minimo: 12 }],
  ]),
  video(5, "bedloaf-05", [
    ["Abertura", "abertura", { tipo: "intro", titulo: "BedBridge e BedNet", sub: "Integração e comunicação", minimo: 18 }],
    ["Arquitetura", "arquitetura", { tipo: "diagrama", titulo: "Arquitetura", sub: "O caminho de um evento do jogo até o serviço externo", nos: [
      { nome: "Minecraft", sub: "BedPanel · BedChat", x: 70, y: 330 },
      { nome: "BedBridge", sub: "fila e entregas", x: 450, y: 330 },
      { nome: "BedNet", sub: "rede (dedicado)", x: 830, y: 330, tracejado: true },
      { nome: "Serviço Node", sub: "fora do jogo", x: 1210, y: 330, tracejado: true },
      { nome: "Discord", sub: "e pagamentos", x: 1590, y: 330, tracejado: true },
    ], setas: [{ de: [400, 390], para: [450, 390] }, { de: [780, 390], para: [830, 390] }, { de: [1160, 390], para: [1210, 390] }, { de: [1540, 390], para: [1590, 390] }], rodape: "O BedBridge não acessa a rede: ele pede ao BedNet, por eventos de script" }],
    ["BedBridge", "bedbridge", { tipo: "clipe", titulo: "BedBridge", sub: sub(5), arquivo: "bedbridge-status.mp4", rodape: "Painel → Integrações → BedBridge" }],
    ["BedNet", "bednet", { tipo: "clipe", titulo: "BedNet", sub: sub(5), arquivo: "bedbridge-status.mp4", inicio: 7, rodape: "Rede (BedNet): ausente neste mundo de teste, que não é servidor dedicado" }],
    ["Configuração", "config", { tipo: "passos", titulo: "Configuração", sub: "Pasta config/<id do BedNet> no servidor dedicado", passos: [
      { texto: "variables.json: o endereço do serviço (sem segredo):", codigo: '{ "bridge_url": "https://seu-servico.exemplo" }' },
      { texto: "secrets.json: a senha do serviço (valor de exemplo):", codigo: '{ "bridge_auth": "Bearer <o mesmo BRIDGE_TOKEN do serviço>" }' },
      { texto: "Também é preciso liberar @minecraft/server-net em config/default/permissions.json." },
    ], minimo: 22 }],
    ["Segurança", "seguranca", { tipo: "pontos", titulo: "Segurança", sub: sub(5), itens: ["O token fica só em secrets.json e no .env do serviço", "Nunca em capturas de tela, repositórios públicos ou mensagens", "Use HTTPS no endereço do serviço", "O BedNet só chama as rotas /mc/saude, /mc/eventos, /mc/pendentes e /mc/ack", "Se o token vazar, gere outro nos dois lados"] }],
    ["Demonstração", "demonstracao", { tipo: "diagrama", titulo: "Fluxo de um evento (simulação)", sub: "Dados de demonstração: não é uma captura do serviço em execução", nos: [
      { nome: "Jogador entra", sub: "evento no jogo", x: 70, y: 330 },
      { nome: "BedBridge", sub: "entra na fila", x: 450, y: 330 },
      { nome: "BedNet", sub: "POST /mc/eventos", x: 830, y: 330, tracejado: true },
      { nome: "Serviço Node", sub: "confirma (ack)", x: 1210, y: 330, tracejado: true },
      { nome: "Canal de eventos", sub: "no Discord", x: 1590, y: 330, tracejado: true },
    ], setas: [{ de: [400, 390], para: [450, 390] }, { de: [780, 390], para: [830, 390] }, { de: [1160, 390], para: [1210, 390] }, { de: [1540, 390], para: [1590, 390] }], rodape: "SIMULAÇÃO · o fluxo real depende do servidor dedicado e do serviço rodando" }],
    ["Requisitos", "requisitos", { tipo: "pontos", titulo: "Requisitos", sub: sub(5), cor: "claro", itens: ["Servidor dedicado (o módulo de rede só existe nele)", "BedNet instalado e @minecraft/server-net permitido", "Recursos Beta ligados no mundo", "Serviço Node rodando, com HTTPS e volume persistente"] }],
    ["Encerramento", "fecho", { tipo: "fecho", titulo: "BedBridge e BedNet", sub: "Próximo: diagnóstico, manutenção e atualizações", minimo: 12 }],
  ]),
  video(6, "bedloaf-06", [
    ["Abertura", "abertura", { tipo: "intro", titulo: "Diagnóstico e manutenção", sub: "Manter a Bedloaf em boas condições", minimo: 18 }],
    ["Diagnóstico", "diagnostico", { tipo: "clipe", titulo: "Diagnóstico", sub: sub(6), arquivo: "bedpanel-diagnostico.mp4", rodape: "Painel → Administração → Diagnóstico · Módulos instalados" }],
    ["Logs e erros", "logs", { tipo: "clipe", titulo: "Logs e erros", sub: sub(6), arquivo: "bedbridge-status.mp4", inicio: 7, rodape: "O último erro aparece explicado, em vermelho" }],
    ["Backups", "backups", { tipo: "clipe", titulo: "Backups", sub: sub(6), arquivo: "bedpanel-copia.mp4", rodape: "Não substitui o backup do mundo feito pela hospedagem · não é automático" }],
    ["Atualizações", "atualizacoes", { tipo: "passos", titulo: "Atualizações", sub: "Preparar e instalar uma versão nova", passos: [
      { texto: "Faça o backup do mundo na hospedagem e crie a cópia do BedPanel (Administração → Cópias de segurança)." },
      { texto: "Leia o CHANGELOG e confira os requisitos da versão nova." },
      { texto: "Troque as pastas dos packs pelas novas e atualize a versão em world_behavior_packs.json (e world_resource_packs.json)." },
      { texto: "Reinicie e confira Administração → Diagnóstico e Módulos instalados." },
    ], minimo: 24 }],
    ["Recuperação", "recuperacao", { tipo: "pontos", titulo: "Recuperação", sub: sub(6), cor: "claro", itens: ["Investigue a origem antes de corrigir tudo de uma vez", "Diagnóstico, Módulos instalados e o último erro do BedBridge mostram onde falhou", "Confira os arquivos de configuração e a versão dos packs", "Se preciso, volte o backup do mundo feito na hospedagem"] }],
    ["Encerramento da série", "fecho", { tipo: "fecho", titulo: "Obrigado por acompanhar", sub: "Bedloaf 2.0.0", minimo: 20 }],
  ]),
];
