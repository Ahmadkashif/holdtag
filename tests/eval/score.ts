import { existsSync, readFileSync } from "node:fs";
import { pdfLines } from "../../src/engine/pages.ts";
import { readPolicy } from "../../src/engine/read.ts";
// Scores the policy reader against answers read by a person. The policies belong to the hospitals and are not in this folder: see the README.
// answers.json: { "name": { "bands": [[upTo, off], ...], "window": 240 | null } }
const [, , dir, answersFile, show] = process.argv; if (!dir || !answersFile) throw new Error("usage: node tests/eval/score.ts <folder of PDFs> <answers.json> [show]");
const answers = JSON.parse(readFileSync(answersFile, "utf8")) as Record<string, { bands: [number, number][]; window: number | null }>;
const near = (a: number, b: number) => Math.abs(a - b) <= 1;
let n = 0, free = 0, simple = 0, whole = 0, bands = 0, found = 0, extra = 0, wrongFree = 0, simpleWrong = 0, win = 0;
for (const [name, want] of Object.entries(answers)) {
  const file = [`${dir}/${name}.pdf`, `${dir}/${name}.bin`].find(existsSync)!, pages = await pdfLines(readFileSync(file)), got = readPolicy(pages);
  const wantFree = want.bands.filter((b) => b[1] === 100).at(-1)?.[0] ?? null, gotFree = got.bands.filter((b) => b.off === 100).at(-1)?.upTo ?? null;
  // The simple way: the first percentage that is followed by the poverty level.
  const first = pages.flat().join(" ").match(/(\d{2,3})\s?%[^.%]{0,60}?(?:poverty|FPL|FPG)/i), easy = first ? +first[1]! : null;
  const same = (a: number | null, b: number | null) => (a === null || b === null ? a === b : near(a, b));
  n++; if (same(gotFree, wantFree)) free++; else if (gotFree !== null) wrongFree++;
  if (same(easy, wantFree)) simple++; else if (easy !== null) simpleWrong++;
  const hit = want.bands.filter((b) => got.bands.some((g) => near(g.upTo, b[0]) && g.off === b[1])).length;
  bands += want.bands.length; found += hit; extra += got.bands.length - hit; const all = hit === want.bands.length && got.bands.length === hit; if (all) whole++;
  if ((got.window?.days ?? null) === want.window) win++;
  if (show) console.log(all ? "ok " : "BAD", name, "want", JSON.stringify(want.bands), "got", JSON.stringify(got.bands.map((b) => [b.upTo, b.off, b.who])), "simple", easy, "window", want.window, got.window?.days ?? null);
}
console.log({ policies: n, "free limit right": free, "free limit wrong": wrongFree, "simple way right": simple, "simple way wrong": simpleWrong, "whole table right": whole, bands, "bands found": found, "extra bands": extra, "window right": win });
