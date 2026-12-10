/** Sistemas da equipe: grupos de permissão, cópias de segurança, proteção, mensagens automáticas e desempenho. */
import { system, world, type Player } from "@minecraft/server";
import * as aut from "../nucleo/automaticas.ts";
import * as bk from "../nucleo/backup.ts";
import * as grp from "../nucleo/grupos.ts";
import { ACOES, LISTA_ACOES, NOMES_NIVEL } from "../nucleo/niveis.ts";
import * as prot from "../nucleo/protecao.ts";
import { formatarData, formatarDuracao } from "../nucleo/texto.ts";
import { agora, auditar, exigir, kv } from "./contexto.ts";
import { reaplicarTodos } from "./ranks_jogo.ts";
import { confirmar, erro, menu, modal, novoModal, ok, type Botao } from "./ui.ts";
import { acharJogador, nomeBonito, nomePorId, num } from "./util.ts";

type Voltar = () => void | Promise<void>;

// ------------------------------------------------------------------ grupos de permissão
/** Ações que um grupo pode receber: todas as não fixas (a lista inteira vira uma lista de caixas). */
const ACOES_DE_GRUPO = LISTA_ACOES.filter((a) => !("fixa" in ACOES[a] && ACOES[a].fixa));

export async function menuGrupos(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "grupos.gerenciar")) return;
  const lista = grp.listar(kv);
  const botoes: Botao[] = [
    { texto: "§bCriar grupo", icone: "mais", ao: () => formGrupo(p, undefined, voltar) },
    ...lista.map((g) => ({ texto: `${g.nome}\n§8base ${NOMES_NIVEL[g.nivel]} · ${g.acoes.length} ação(ões) extra · ${grp.membros(kv, g.id).length} membro(s)`, ao: () => detalheGrupo(p, g.id, voltar) })),
  ];
  await menu(p, "Grupos de permissão", "§7Um grupo dá um cargo base e ações extras. Quem entra no grupo recebe tudo isso, sem mudar a tag de cargo.\n§8Ações fixas (configurações, permissões, grupos, backup) nunca vão para grupos.", botoes, voltar);
}

async function formGrupo(p: Player, g: grp.Grupo | undefined, voltar: Voltar): Promise<void> {
  if (!exigir(p, "grupos.gerenciar")) return;
  let f = novoModal(g ? `Editar ${g.nome}` : "Criar grupo").textField("Nome do grupo", "Ex.: Suporte", { defaultValue: g?.nome ?? "" }).dropdown("Cargo base", [NOMES_NIVEL[1], NOMES_NIVEL[2], NOMES_NIVEL[3]], { defaultValueIndex: (g?.nivel ?? 1) - 1 });
  for (const a of ACOES_DE_GRUPO) f = f.toggle(ACOES[a].descricao, { defaultValue: g?.acoes.includes(a) ?? false });
  const v = await modal(p, f);
  if (!v) return menuGrupos(p, voltar);
  if (!exigir(p, "grupos.gerenciar")) return;
  const acoes = ACOES_DE_GRUPO.filter((_, i) => v[2 + i] === true);
  const dados = { nome: String(v[0] ?? ""), nivel: Number(v[1]) + 1, acoes };
  const r = g ? grp.editar(kv, g.id, dados) : grp.criar(kv, dados);
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "grupos.gerenciar", r.valor.nome, g ? "editou o grupo" : "criou o grupo", true);
    ok(p, "Grupo salvo.");
  }
  await menuGrupos(p, voltar);
}

async function detalheGrupo(p: Player, id: string, voltar: Voltar): Promise<void> {
  const g = grp.obter(kv, id);
  if (!g) return menuGrupos(p, voltar);
  const ms = grp.membros(kv, id);
  await menu(
    p,
    g.nome,
    `§7Cargo base: §f${NOMES_NIVEL[g.nivel]}\n§7Ações extras: §f${g.acoes.map((a) => ACOES[a].descricao).join("; ") || "nenhuma"}\n§7Membros: §f${ms.map(nomePorId).join(", ") || "ninguém"}`,
    [
      { texto: "Editar grupo", icone: "config", ao: () => formGrupo(p, g, voltar) },
      {
        texto: "Colocar jogador no grupo",
        icone: "mais",
        ao: async () => {
          const v = await modal(p, novoModal("Colocar no grupo").textField("Nome do jogador", "Nome exato"));
          if (!v) return detalheGrupo(p, id, voltar);
          if (!exigir(p, "grupos.gerenciar")) return;
          const alvo = acharJogador(String(v[0] ?? ""));
          if (!alvo) erro(p, "Não encontrei esse jogador.");
          else {
            const r = grp.atribuir(kv, alvo.id, id);
            if (!r.ok) erro(p, r.motivo);
            else {
              auditar(p, "grupos.gerenciar", alvo.nome, `entrou no grupo ${g.nome}`, true);
              ok(p, `${alvo.nome} agora está em ${g.nome}.`);
            }
          }
          await detalheGrupo(p, id, voltar);
        },
      },
      {
        texto: "Tirar jogador do grupo",
        icone: "banir",
        ao: async () => {
          if (!ms.length) {
            erro(p, "O grupo não tem membros.");
            return detalheGrupo(p, id, voltar);
          }
          const v = await modal(p, novoModal("Tirar do grupo").dropdown("Jogador", ms.map(nomePorId), { defaultValueIndex: 0 }));
          if (!v) return detalheGrupo(p, id, voltar);
          if (!exigir(p, "grupos.gerenciar")) return;
          const alvoId = ms[Number(v[0])];
          if (alvoId) {
            grp.atribuir(kv, alvoId, null);
            auditar(p, "grupos.gerenciar", nomePorId(alvoId), `saiu do grupo ${g.nome}`, true);
            ok(p, "Jogador removido do grupo.");
          }
          await detalheGrupo(p, id, voltar);
        },
      },
      {
        texto: "§cApagar grupo",
        icone: "banir",
        ao: async () => {
          if (!exigir(p, "grupos.gerenciar")) return;
          if (!(await confirmar(p, "Apagar grupo", `Apagar o grupo §f${g.nome}§r? Os ${ms.length} membro(s) perdem o cargo base e as ações extras.`, "§cApagar"))) return detalheGrupo(p, id, voltar);
          const r = grp.excluir(kv, id);
          if (!r.ok) erro(p, r.motivo);
          else auditar(p, "grupos.gerenciar", g.nome, "apagou o grupo", true);
          await menuGrupos(p, voltar);
        },
      },
    ],
    () => menuGrupos(p, voltar),
  );
}

// ------------------------------------------------------------------ cópias de segurança
export async function menuBackup(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "backup.gerenciar")) return;
  const lista = bk.listar(kv);
  const botoes: Botao[] = [
    {
      texto: "§bCriar cópia agora",
      icone: "mais",
      ao: async () => {
        if (!exigir(p, "backup.gerenciar")) return;
        const r = bk.criar(kv, agora(), "Manual");
        if (!r.ok) erro(p, r.motivo);
        else {
          auditar(p, "backup.gerenciar", undefined, `criou cópia (${(r.valor.tamanho / 1024).toFixed(1)} KB)`, true);
          ok(p, "Cópia criada.");
        }
        await menuBackup(p, voltar);
      },
    },
    ...lista.map((b) => ({ texto: `${formatarData(b.t)}\n§8${b.rotulo} · ${(b.tamanho / 1024).toFixed(1)} KB · ${bk.validar(kv, b.id) ? "§aíntegra" : "§cdanificada"}`, ao: () => detalheBackup(p, b, voltar) })),
  ];
  await menu(p, "Cópias de segurança", `§7Guarda as ${bk.MAX_BACKUPS} últimas cópias dos dados do BedPanel (Zaps, clãs, ranks, kits, loja...) dentro do mundo.\n§8Não substitui o backup do mundo feito pela hospedagem.`, botoes, voltar);
}

async function detalheBackup(p: Player, b: bk.InfoBackup, voltar: Voltar): Promise<void> {
  const integra = bk.validar(kv, b.id);
  await menu(
    p,
    "Cópia",
    `§7Criada em §f${formatarData(b.t)}\n§7Tipo: §f${b.rotulo} §8· ${(b.tamanho / 1024).toFixed(1)} KB em ${b.partes} parte(s)\n§7Integridade: ${integra ? "§aok" : "§cdanificada (não pode ser restaurada)"}`,
    integra
      ? [
          {
            texto: "§6Restaurar esta cópia",
            icone: "mais",
            ao: async () => {
              if (!exigir(p, "backup.gerenciar")) return;
              if (!(await confirmar(p, "Restaurar cópia", `Voltar os dados do BedPanel ao estado de §f${formatarData(b.t)}§r?\n§7Tudo o que mudou depois (Zaps, compras, clãs...) será perdido. Uma cópia do estado atual é criada antes.`, "§6Restaurar"))) return detalheBackup(p, b, voltar);
              const r = bk.restaurar(kv, b.id, agora());
              if (!r.ok) erro(p, r.motivo);
              else {
                auditar(p, "backup.gerenciar", undefined, `restaurou a cópia de ${formatarData(b.t)}`, true);
                reaplicarTodos();
                ok(p, `Cópia restaurada (${r.valor.chaves} itens).`);
              }
              await menuBackup(p, voltar);
            },
          },
        ]
      : [],
    () => menuBackup(p, voltar),
  );
}

// ------------------------------------------------------------------ proteção
export async function menuProtecao(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "protecao.gerenciar")) return;
  const c = prot.lerProtecao(kv);
  const v = await modal(
    p,
    novoModal("Proteção do mundo")
      .toggle("Proteger a área do spawn", { defaultValue: c.spawnAtivo, tooltip: "Só quem tem a permissão 'Construir dentro da proteção' (Moderador+) quebra ou coloca blocos na área." })
      .slider("Raio da área (blocos)", 4, 200, { defaultValue: c.raio, valueStep: 2 })
      .toggle("Explosões não destroem blocos", { defaultValue: c.semExplosoes })
      .toggle("PvP ligado", { defaultValue: c.pvp }),
  );
  if (!v) return voltar();
  if (!exigir(p, "protecao.gerenciar")) return;
  const r = prot.gravarProtecao(kv, { spawnAtivo: v[0] === true, raio: Number(v[1]), semExplosoes: v[2] === true, pvp: v[3] === true });
  if (!r.ok) erro(p, r.motivo);
  else {
    aplicarProtecao();
    auditar(p, "protecao.gerenciar", undefined, `spawn=${v[0] === true} raio=${Number(v[1])} explosoes=${v[2] === true} pvp=${v[3] === true}`, true);
    ok(p, "Proteção atualizada.");
  }
  await voltar();
}

/** Aplica no mundo o que a configuração manda (hoje: a regra de PvP). */
export function aplicarProtecao(): void {
  try {
    world.gameRules.pvp = prot.lerProtecao(kv).pvp;
  } catch (e) {
    console.warn(`[BedPanel] não consegui aplicar o PvP: ${e}`);
  }
}

// ------------------------------------------------------------------ mensagens automáticas
export async function menuAutomaticas(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "automaticas.gerenciar")) return;
  const lista = aut.listar(kv);
  const bv = aut.lerBoasVindas(kv);
  const botoes: Botao[] = [
    { texto: `Mensagem de boas-vindas\n§8${bv.ativa ? "ligada" : "desligada"}`, icone: "config", ao: () => boasVindas(p, voltar) },
    {
      texto: "§bNova mensagem automática",
      icone: "mais",
      ao: async () => {
        const v = await modal(p, novoModal("Nova mensagem").textField("Texto", "Ex.: Entre no nosso Discord!").textField(`Repetir a cada quantos minutos (mín. ${aut.MIN_INTERVALO})`, "Ex.: 30", { defaultValue: "30" }));
        if (!v) return menuAutomaticas(p, voltar);
        if (!exigir(p, "automaticas.gerenciar")) return;
        const r = aut.criar(kv, String(v[0] ?? ""), num(v[1]));
        if (!r.ok) erro(p, r.motivo);
        else {
          auditar(p, "automaticas.gerenciar", undefined, "criou mensagem automática", true);
          ok(p, "Mensagem criada.");
        }
        await menuAutomaticas(p, voltar);
      },
    },
    ...lista.map((m) => ({
      texto: `${m.ativa ? "" : "§8(desligada) "}${m.texto.slice(0, 30)}${m.texto.length > 30 ? "…" : ""}\n§8a cada ${m.minutos} min`,
      ao: async () => {
        const acao = { v: "nada" as "alternar" | "apagar" | "nada" };
        await menu(p, "Mensagem automática", `§f${m.texto}\n§7A cada §f${m.minutos} min §8· ${m.ativa ? "§aligada" : "§cdesligada"}`, [
          { texto: m.ativa ? "Desligar" : "Ligar", icone: "config", ao: () => void (acao.v = "alternar") },
          { texto: "§cApagar", icone: "banir", ao: () => void (acao.v = "apagar") },
        ]);
        if (!exigir(p, "automaticas.gerenciar")) return;
        if (acao.v === "alternar") aut.alternar(kv, m.id);
        else if (acao.v === "apagar") aut.excluir(kv, m.id);
        await menuAutomaticas(p, voltar);
      },
    })),
  ];
  await menu(p, "Mensagens automáticas", "§7Avisos que aparecem sozinhos no chat, e a mensagem para quem entra.", botoes, voltar);
}

async function boasVindas(p: Player, voltar: Voltar): Promise<void> {
  const b = aut.lerBoasVindas(kv);
  const v = await modal(p, novoModal("Boas-vindas").toggle("Ligada", { defaultValue: b.ativa }).textField("Texto ({jogador} vira o nome)", "", { defaultValue: b.texto }));
  if (!v) return menuAutomaticas(p, voltar);
  if (!exigir(p, "automaticas.gerenciar")) return;
  const r = aut.gravarBoasVindas(kv, { ativa: v[0] === true, texto: String(v[1] ?? "") });
  if (!r.ok) erro(p, r.motivo);
  else ok(p, "Boas-vindas salvas.");
  await menuAutomaticas(p, voltar);
}

// ------------------------------------------------------------------ desempenho
/** Amostra de TPS: ticks do jogo por segundo real, medido entre duas leituras. */
const amostra = { tick: system.currentTick, ms: Date.now(), tps: 20 };

export function iniciarAmostraTps(): void {
  system.runInterval(() => {
    const dt = (Date.now() - amostra.ms) / 1000;
    if (dt > 0) amostra.tps = Math.min(20, (system.currentTick - amostra.tick) / dt);
    amostra.tick = system.currentTick;
    amostra.ms = Date.now();
  }, 100);
}

const DIMENSOES = ["overworld", "nether", "the_end"] as const;

export async function menuDesempenho(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "otimizador.ver")) return;
  const porTipo = new Map<string, number>();
  let itens = 0;
  let total = 0;
  const linhasDim: string[] = [];
  for (const d of DIMENSOES) {
    try {
      const es = world.getDimension(d).getEntities();
      total += es.length;
      linhasDim.push(`§7${d}: §f${es.length}`);
      for (const e of es) {
        if (e.typeId === "minecraft:item") itens++;
        else porTipo.set(e.typeId, (porTipo.get(e.typeId) ?? 0) + 1);
      }
    } catch {
      linhasDim.push(`§7${d}: §8indisponível`);
    }
  }
  const top = [...porTipo.entries()].filter(([t]) => t !== "minecraft:player").sort((a, b) => b[1] - a[1]).slice(0, 5);
  let bytes = 0;
  const chaves = kv.chaves("");
  for (const k of chaves) bytes += (kv.get(k) ?? "").length;
  const tps = amostra.tps;
  const corpo = [
    `§7TPS medido: ${tps >= 18 ? "§a" : tps >= 14 ? "§e" : "§c"}${tps.toFixed(1)}§7/20 §8(média dos últimos segundos)`,
    `§7Mundo ativo há §f${formatarDuracao(Math.floor(system.currentTick / 20))}`,
    `§7Jogadores online: §f${world.getAllPlayers().length}`,
    `§7Entidades carregadas: §f${total} §8(${linhasDim.join(" §8· ")}§8)`,
    `§7Itens soltos no chão: §f${itens}`,
    top.length ? `§7Mais comuns: §f${top.map(([t, n]) => `${nomeBonito(t)} ${n}`).join(", ")}` : "",
    `§7Dados do BedPanel: §f${chaves.length} itens, ~${(bytes / 1024).toFixed(1)} KB`,
    "",
    "§8Só aparece o que o jogo deixa medir de verdade. CPU, memória e rede da hospedagem não são acessíveis por addon.",
  ].filter((x) => x !== "").join("\n");
  await menu(
    p,
    "Desempenho",
    corpo,
    [
      { texto: "Atualizar", icone: "diagnostico", ao: () => menuDesempenho(p, voltar) },
      {
        texto: `§6Limpar itens soltos §8(${itens})`,
        icone: "banir",
        ao: async () => {
          if (!exigir(p, "otimizador.ver")) return;
          if (!(await confirmar(p, "Limpar itens soltos", `Remover os §f${itens}§r itens soltos no chão de todas as dimensões? Itens dentro de baús, inventários e porta-itens não são afetados.`, "§6Limpar"))) return menuDesempenho(p, voltar);
          let removidos = 0;
          for (const d of DIMENSOES) {
            try {
              for (const e of world.getDimension(d).getEntities({ type: "minecraft:item" })) {
                e.remove();
                removidos++;
              }
            } catch {
              /* dimensão não carregada */
            }
          }
          auditar(p, "otimizador.ver", undefined, `limpou ${removidos} itens soltos`, true);
          ok(p, `${removidos} item(ns) solto(s) removido(s).`);
          await menuDesempenho(p, voltar);
        },
      },
    ],
    voltar,
  );
}
