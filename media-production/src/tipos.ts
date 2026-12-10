export const FPS = 30;

export interface ItemMenu { t: string; icone?: string }
export interface Passo { texto: string; codigo?: string }
export interface No { nome: string; sub: string; x: number; y: number; tracejado?: boolean }
export interface Seta { de: [number, number]; para: [number, number]; rotulo?: string }

interface Base { id: string; segundos: number; /** Texto da locução (também aparece como legenda). */ legenda: string }
export type Bloco = Base & (
  | { tipo: "intro"; titulo: string; sub: string }
  | { tipo: "pontos"; titulo: string; sub?: string; itens: string[]; cor?: "azul" | "claro" }
  | { tipo: "clipe"; titulo: string; sub?: string; arquivo: string; inicio?: number; zoom?: number; rodape?: string }
  | { tipo: "navegar"; titulo: string; sub?: string; papel: string; rotulos: string[]; rodape?: string }
  | { tipo: "duas"; titulo: string; sub?: string; itens: { papel: string; rotulos: string[]; rotulo: string }[]; rodape?: string }
  | { tipo: "chat"; titulo: string; sub?: string; linhas: { placa: string; cor: string; nome: string; texto: string }[]; rodape?: string }
  | { tipo: "passos"; titulo: string; sub?: string; passos: Passo[]; print?: string }
  | { tipo: "diagrama"; titulo: string; sub?: string; nos: No[]; setas: Seta[]; rodape?: string }
  | { tipo: "fecho"; titulo: string; sub: string }
);

export interface VideoDef { id: string; titulo: string; blocos: Bloco[] }
export const totalFrames = (v: VideoDef): number => v.blocos.reduce((s, b) => s + b.segundos * FPS, 0);
