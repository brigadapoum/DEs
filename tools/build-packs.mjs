// Прегены → packs-src/pregens/*.json → packs/pregens (LevelDB для Foundry 13). node tools/build-packs.mjs
import fs from "node:fs";
import path from "node:path";
import { compilePack } from "@foundryvtt/foundryvtt-cli";
import { PREGENS, pregenDoc } from "./pregens-data.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = path.join(root, "packs-src", "pregens");
const dest = path.join(root, "packs", "pregens");
fs.rmSync(src, { recursive: true, force: true });
fs.mkdirSync(src, { recursive: true });
for (const p of PREGENS) {
  fs.writeFileSync(path.join(src, `${p.n}-${p.slug}.json`), JSON.stringify(pregenDoc(p), null, 2));
}
fs.rmSync(dest, { recursive: true, force: true });
await compilePack(src, dest);
console.log(`packs/pregens: ${PREGENS.length}`);
