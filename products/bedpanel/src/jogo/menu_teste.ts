/**
 * Jogador de teste: um NPC parado com a placa de nome de um rank (como apareceria sobre a cabeça de um jogador real) e uma prévia da
 * linha de chat. Não é um jogador de verdade (addons não conseguem criar um), serve para conferir cores, etiquetas e formatos.
 */
import { world, type Player } from "@minecraft/server";
import { FORMATO_PADRAO, formatoValido } from "../../../bedchat/src/nucleo/config.ts";
import { renderizar } from "../../../bedchat/src/nucleo/formato.ts";
import { caractereDoGlyph } from "../nucleo/glyphs.ts";
import { listar as listarRanks, nomeNaPlaca } from "../nucleo/ranks.ts";
import { sanitizar } from "../nucleo/texto.ts";
import { auditar, config, exigir, kv } from "./contexto.ts";
import { erro, mensagem, menu, modal, novoModal, ok } from "./ui.ts";

type Voltar = () => void | Promise<void>;
const TAG_TESTE = "bedhost:teste";
const MAX_TESTES = 10;
const DIMENSOES = ["overworld", "nether", "the_end"] as const;

function testesExistentes() {
  const todos = [];
  for (const d of DIMENSOES) {
    try {
      todos.push(...world.getDimension(d).getEntities({ tags: [TAG_TESTE] }));
    } catch {
      /* dimensão não carregada */
    }
  }
  return todos;
}

export async function menuTeste(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "ranks.gerenciar")) return;
  const qtd = testesExistentes().length;
  await menu(
    p,
    "Jogador de teste",
    `§7Cria um NPC com a placa de nome de um rank para você ver cores e etiquetas. Não é um jogador de verdade.\n§8Em teste agora: ${qtd}/${MAX_TESTES}`,
    [
      { texto: "Criar jogador de teste aqui", icone: "mais", ao: () => criar(p, voltar) },
      { texto: "Prévia da linha de chat", icone: "buscar", ao: () => previaChat(p, voltar) },
      {
        texto: `§cRemover todos os de teste §8(${qtd})`,
        icone: "banir",
        ao: async () => {
          let n = 0;
          for (const e of testesExistentes()) {
            e.remove();
            n++;
          }
          ok(p, `${n} jogador(es) de teste removido(s).`);
          await menuTeste(p, voltar);
        },
      },
    ],
    voltar,
  );
}

async function criar(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "ranks.gerenciar")) return;
  if (testesExistentes().length >= MAX_TESTES) {
    erro(p, `Já há ${MAX_TESTES} em teste. Remova alguns.`);
    return menuTeste(p, voltar);
  }
  const ranks = listarRanks(kv);
  const v = await modal(p, novoModal("Criar jogador de teste").textField("Nome", "Ex.: TesteVIP", { defaultValue: "Teste" }).dropdown("Rank", ranks.map((r) => r.nome), { defaultValueIndex: 0 }));
  if (!v) return menuTeste(p, voltar);
  const rank = ranks[Number(v[1])];
  const nome = sanitizar(v[0], 16) || "Teste";
  if (!rank) return menuTeste(p, voltar);
  try {
    const d = p.getViewDirection();
    const e = p.dimension.spawnEntity("minecraft:npc", { x: p.location.x + d.x * 2, y: p.location.y, z: p.location.z + d.z * 2 });
    e.nameTag = nomeNaPlaca(rank, nome, config().glyphs);
    e.addTag(TAG_TESTE);
    auditar(p, "teste.jogador", nome, `rank ${rank.nome}`);
    ok(p, `Jogador de teste criado: ${e.nameTag}`);
  } catch (e) {
    erro(p, `Não consegui criar o NPC: ${e}`);
  }
  await menuTeste(p, voltar);
}

async function previaChat(p: Player, voltar: Voltar): Promise<void> {
  const ranks = listarRanks(kv);
  const v = await modal(
    p,
    novoModal("Prévia do chat")
      .textField("Formato", FORMATO_PADRAO, { defaultValue: FORMATO_PADRAO, tooltip: "Variáveis: {player} {rank} {glyph} {rankcolor} {prefix} {message} {clan} {world} {time}" })
      .textField("Nome", "Ex.: Ana", { defaultValue: p.name })
      .dropdown("Rank", ranks.map((r) => r.nome), { defaultValueIndex: 0 })
      .textField("Mensagem", "Ex.: oi pessoal!", { defaultValue: "oi pessoal!" }),
  );
  if (!v) return menuTeste(p, voltar);
  const formato = String(v[0] ?? "");
  if (!formatoValido(formato)) {
    erro(p, "O formato precisa ter {message} e no máximo 160 letras.");
    return menuTeste(p, voltar);
  }
  const r = ranks[Number(v[2])];
  const linha = renderizar(formato, {
    jogador: sanitizar(v[1], 32) || "Teste",
    rank: r ? { id: r.id, nome: r.nome, cor: r.cor, glyph: config().glyphs ? caractereDoGlyph(r.glyph) : "", placa: config().glyphs ? caractereDoGlyph(r.placa) : "", prefixo: r.prefixo } : undefined,
    mundo: "Overworld",
    hora: "12:00",
    mensagem: sanitizar(v[3], 256),
  });
  await mensagem(p, "Prévia do chat", `§7Assim aparece no chat:\n\n${linha}`, () => menuTeste(p, voltar));
}
