/**
 * Cargos da equipe e permissões do painel. Tudo puro: o jogo só entrega as tags e se a pessoa é operadora.
 *
 * Regras de segurança (valem SEMPRE, no servidor, nunca só no menu):
 *  - cada ação tem um nível mínimo;
 *  - ninguém age sobre quem tem o mesmo cargo ou um maior;
 *  - ninguém concede um cargo igual ou maior que o próprio.
 */

export const NIVEL = { JOGADOR: 0, AJUDANTE: 1, MODERADOR: 2, ADMINISTRADOR: 3, DONO: 4 } as const;
export type Nivel = 0 | 1 | 2 | 3 | 4;

export const NOMES_NIVEL: Record<Nivel, string> = {
  0: "Jogador",
  1: "Ajudante",
  2: "Moderador",
  3: "Administrador",
  4: "Dono",
};

/** Tag que dá cada cargo ao jogador (/tag NOME add bedhost:moderador). */
export const TAG_NIVEL: Record<Exclude<Nivel, 0>, string> = {
  1: "bedhost:ajudante",
  2: "bedhost:moderador",
  3: "bedhost:administrador",
  4: "bedhost:dono",
};

export const COR_NIVEL: Record<Nivel, string> = { 0: "§7", 1: "§a", 2: "§b", 3: "§9", 4: "§6" };

export function nivelDasTags(tags: readonly string[]): Nivel {
  let melhor: Nivel = 0;
  for (const n of [1, 2, 3, 4] as const) {
    if (tags.includes(TAG_NIVEL[n])) melhor = n;
  }
  return melhor;
}

/** Cargo efetivo: o maior entre o das tags e "Dono" para operadores do mundo (se a configuração permitir). */
export function nivelEfetivo(tags: readonly string[], operador: boolean, opsSaoDonos: boolean): Nivel {
  const dasTags = nivelDasTags(tags);
  return operador && opsSaoDonos ? NIVEL.DONO : dasTags;
}

export interface DefinicaoAcao {
  /** Nível mínimo padrão. */
  nivel: Nivel;
  descricao: string;
  /** Ações fixas não podem ter o nível alterado nas configurações. */
  fixa?: boolean;
}

export const ACOES = {
  "painel.abrir": { nivel: 1, descricao: "Abrir o painel", fixa: true },
  "jogadores.ver": { nivel: 1, descricao: "Ver jogadores e perfis" },
  "jogadores.teleportar": { nivel: 2, descricao: "Ir até um jogador ou trazê-lo" },
  "mod.advertir": { nivel: 1, descricao: "Advertir jogadores" },
  "mod.expulsar": { nivel: 2, descricao: "Expulsar jogadores" },
  "mod.banir": { nivel: 3, descricao: "Banir jogadores" },
  "mod.desbanir": { nivel: 3, descricao: "Desbanir jogadores" },
  "denuncias.ver": { nivel: 2, descricao: "Ver as denúncias dos jogadores" },
  "denuncias.resolver": { nivel: 2, descricao: "Resolver ou rejeitar denúncias" },
  "ranks.atribuir": { nivel: 3, descricao: "Dar rank aos jogadores" },
  "ranks.gerenciar": { nivel: 3, descricao: "Criar, editar, ordenar e apagar ranks" },
  "mundo.hora": { nivel: 3, descricao: "Mudar a hora do mundo" },
  "mundo.clima": { nivel: 3, descricao: "Mudar o clima" },
  "mundo.spawn": { nivel: 3, descricao: "Definir o ponto de spawn" },
  "mundo.warps.usar": { nivel: 1, descricao: "Teleportar para warps" },
  "mundo.warps.gerenciar": { nivel: 3, descricao: "Criar e apagar warps" },
  "admin.cargos": { nivel: 3, descricao: "Dar e tirar cargos da equipe" },
  "admin.auditoria": { nivel: 3, descricao: "Ver o registro de ações da equipe" },
  "admin.diagnostico": { nivel: 3, descricao: "Ver o diagnóstico do painel" },
  "mod.silenciar": { nivel: 2, descricao: "Silenciar jogadores no chat (precisa do BedChat)" },
  "economia.gerenciar": { nivel: 3, descricao: "Dar, tirar e corrigir Zaps; configurar a economia" },
  "kits.gerenciar": { nivel: 3, descricao: "Criar, editar e apagar kits" },
  "diario.gerenciar": { nivel: 3, descricao: "Configurar a recompensa diária" },
  "loja.gerenciar": { nivel: 3, descricao: "Gerenciar produtos, cupons e compras da loja" },
  "clas.gerenciar": { nivel: 3, descricao: "Ver e dissolver clãs de outros jogadores" },
  "eventos.gerenciar": { nivel: 2, descricao: "Criar, iniciar e encerrar eventos" },
  "missoes.gerenciar": { nivel: 3, descricao: "Criar e apagar missões" },
  "votacoes.gerenciar": { nivel: 2, descricao: "Criar e encerrar votações" },
  "tickets.atender": { nivel: 1, descricao: "Responder e fechar tickets de suporte" },
  "sugestoes.gerenciar": { nivel: 2, descricao: "Decidir sobre as sugestões dos jogadores" },
  "automaticas.gerenciar": { nivel: 3, descricao: "Mensagens automáticas e boas-vindas" },
  "protecao.gerenciar": { nivel: 3, descricao: "Configurar a proteção do spawn, explosões e PvP" },
  "protecao.ignorar": { nivel: 2, descricao: "Construir dentro da proteção do spawn" },
  "otimizador.ver": { nivel: 3, descricao: "Ver o desempenho do mundo e limpar itens soltos" },
  "integracoes.ver": { nivel: 3, descricao: "Ver o estado das integrações (chat, Discord)" },
  "grupos.gerenciar": { nivel: 4, descricao: "Criar grupos de permissão e escolher quem participa", fixa: true },
  "backup.gerenciar": { nivel: 4, descricao: "Criar e restaurar cópias de segurança", fixa: true },
  "admin.config": { nivel: 4, descricao: "Alterar as configurações", fixa: true },
  "admin.permissoes": { nivel: 4, descricao: "Alterar as permissões de cada ação", fixa: true },
} as const satisfies Record<string, DefinicaoAcao>;

export type Acao = keyof typeof ACOES;
export const LISTA_ACOES = Object.keys(ACOES) as Acao[];
export type Sobrescritas = Partial<Record<Acao, Nivel>>;

export function ehAcao(valor: string): valor is Acao {
  return Object.prototype.hasOwnProperty.call(ACOES, valor);
}

function ehNivel(n: unknown): n is Nivel {
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 4;
}

/** Nível mínimo da ação, respeitando as sobrescritas das configurações (ações fixas ignoram sobrescrita). */
export function nivelMinimo(acao: Acao, sobrescritas: Sobrescritas = {}): Nivel {
  const def: DefinicaoAcao = ACOES[acao];
  if (def.fixa) return def.nivel;
  const o = sobrescritas[acao];
  return ehNivel(o) && o >= 1 ? o : def.nivel;
}

export function permitido(nivel: Nivel, acao: Acao, sobrescritas: Sobrescritas = {}): boolean {
  return nivel >= nivelMinimo(acao, sobrescritas);
}

/** Pode agir (punir, teleportar, etc.) sobre alguém? Só sobre cargos MENORES que o seu. */
export function podeAgirSobre(ator: Nivel, alvo: Nivel): boolean {
  return ator > alvo;
}

/** Pode mudar o cargo do alvo de `atual` para `novo`? O alvo e o novo cargo precisam ser menores que o do ator. */
export function podeAtribuir(ator: Nivel, atual: Nivel, novo: Nivel): boolean {
  return ator > atual && ator > novo && atual !== novo;
}

/** Limpa sobrescritas vindas de dados gravados: só ações conhecidas, não fixas, com nível de 1 a 4. */
export function sanearSobrescritas(bruto: unknown): Sobrescritas {
  const saida: Sobrescritas = {};
  if (typeof bruto !== "object" || bruto === null) return saida;
  for (const [k, v] of Object.entries(bruto as Record<string, unknown>)) {
    if (!ehAcao(k)) continue;
    const def: DefinicaoAcao = ACOES[k];
    if (def.fixa || !ehNivel(v) || v < 1) continue;
    if (v !== def.nivel) saida[k] = v;
  }
  return saida;
}
