// Gera docs/roteiro-<id>.md a partir dos blocos (texto da locução = campo "legenda").
import { writeFileSync } from "node:fs";
import { VIDEOS } from "../src/Raiz";

for (const v of VIDEOS) {
  let t = 0;
  const linhas = [`# Roteiro: ${v.titulo}`, "", `Grave a locução em \`public/locucao-${v.id}.mp3\`. Cada bloco tem a duração em que a cena fica na tela; ajuste \`segundos\` em \`src/videos/${v.id}.ts\` se a sua fala for maior ou menor.`, ""];
  for (const b of v.blocos) {
    const m = Math.floor(t / 60), s = t % 60;
    linhas.push(`## ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")} · ${b.id} (${b.segundos}s)`, "", b.legenda, "");
    t += b.segundos;
  }
  linhas.push(`Duração total: ${Math.floor(t / 60)} min ${t % 60} s`, "");
  writeFileSync(`docs/roteiro-${v.id}.md`, linhas.join("\n"), "utf8");
  console.log(v.id, t + "s");
}
