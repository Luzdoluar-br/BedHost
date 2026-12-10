// Hooks de módulo (node:module.register): trocam @minecraft/* por um jogo FALSO em memória (tests/ajudantes/mc-falso.mjs),
// para carregar os main.ts dos packs juntos e ver como eles conversam por script event (e se travam num laço).
const MAPA = {
  "@minecraft/server": "server",
  "@minecraft/server-ui": "ui",
  "@minecraft/server-net": "net",
  "@minecraft/server-admin": "admin",
};
const NOMES = {
  server: ["BlockTypes", "Player", "ScriptEventSource", "system", "world", "CommandPermissionLevel", "CustomCommandParamType", "CustomCommandStatus", "PlayerPermissionLevel", "EntityComponentTypes", "ItemStack", "WeatherType", "EnchantmentType", "EntityDamageCause", "GameMode", "Difficulty", "TimeOfDay", "ItemComponentTypes", "EquipmentSlot", "StructureSaveMode", "DisplaySlotId", "ObjectiveSortOrder", "ScoreboardIdentityType"],
  ui: ["ActionFormData", "FormCancelationReason", "MessageFormData", "ModalFormData"],
  net: ["HttpRequest", "HttpRequestMethod", "HttpHeader", "http"],
  admin: ["secrets", "variables"],
};
export async function resolve(especificador, contexto, proximo) {
  if (MAPA[especificador]) return { url: `mc-falso:${MAPA[especificador]}`, shortCircuit: true };
  return proximo(especificador, contexto);
}
export async function load(url, contexto, proximo) {
  if (url.startsWith("mc-falso:")) {
    const grupo = url.slice(9);
    const linhas = [`const g = globalThis.__mc;`];
    for (const n of NOMES[grupo]) linhas.push(`export const ${n} = g.exporta(${JSON.stringify(grupo)}, ${JSON.stringify(n)});`);
    return { format: "module", source: linhas.join("\n"), shortCircuit: true };
  }
  return proximo(url, contexto);
}
