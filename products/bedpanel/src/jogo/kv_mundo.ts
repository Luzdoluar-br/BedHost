import { world } from "@minecraft/server";
import type { KV } from "../nucleo/armazenamento.ts";

/** KV do núcleo sobre as propriedades dinâmicas do mundo (ficam salvas junto com o mundo; dá para ler dados de quem está offline). */
export class KVMundo implements KV {
  get(chave: string): string | undefined {
    const v = world.getDynamicProperty(chave);
    return typeof v === "string" ? v : undefined;
  }
  set(chave: string, valor: string): void {
    world.setDynamicProperty(chave, valor);
  }
  delete(chave: string): void {
    world.setDynamicProperty(chave, undefined);
  }
  chaves(prefixo: string): string[] {
    return world.getDynamicPropertyIds().filter((k) => k.startsWith(prefixo));
  }
}
