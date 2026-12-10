import type { KV } from "./armazenamento.ts";
import { certo, falha, inteiro, lerObjeto, salvarObjeto, type Resultado } from "./comum.ts";

export interface ConfigProtecao {
  /** Protege uma área em volta do spawn do mundo contra quebrar/usar blocos por quem não é da equipe. */
  spawnAtivo: boolean;
  raio: number;
  /** Explosões não destroem blocos. */
  semExplosoes: boolean;
  /** PvP ligado (regra do mundo). */
  pvp: boolean;
}
export const configProtecaoPadrao = (): ConfigProtecao => ({ spawnAtivo: false, raio: 16, semExplosoes: false, pvp: true });
const CHAVE = "bp:pr";
export const lerProtecao = (kv: KV): ConfigProtecao => {
  const c = lerObjeto(kv, CHAVE, configProtecaoPadrao);
  return { spawnAtivo: c.spawnAtivo === true, raio: inteiro(c.raio, 4, 200, 16), semExplosoes: c.semExplosoes === true, pvp: c.pvp !== false };
};
export const gravarProtecao = (kv: KV, c: ConfigProtecao): Resultado => (salvarObjeto(kv, CHAVE, c) ? certo(undefined) : falha("Não consegui gravar."));

/** O ponto está dentro do quadrado de proteção em volta do spawn? (distância em X e Z, ignora a altura) */
export const dentroDaProtecao = (x: number, z: number, cx: number, cz: number, raio: number): boolean => Math.abs(x - cx) <= raio && Math.abs(z - cz) <= raio;
