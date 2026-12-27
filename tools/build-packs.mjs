// Прегены → packs-src/pregens/*.json → packs/pregens (LevelDB для Foundry 13) и data/pregens.json. node tools/build-packs.mjs
import fs from "node:fs";
import path from "node:path";
import { compilePack } from "@foundryvtt/foundryvtt-cli";
import { PREGENS, pregenDoc } from "./pregens-data.mjs";
import { GEAR, gearDoc } from "./gear-data.mjs";
import { CONSUMABLES, consumableDoc } from "./consumables-data.mjs";
import { THOUGHTS, thoughtDoc } from "./thoughts-data.mjs";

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
fs.rmSync(path.join(dest, "LOCK"), { force: true });
// Те же прегены без компендия — для кнопки «Прегены Disco» в списке актёров.
fs.mkdirSync(path.join(root, "data"), { recursive: true });
const plain = PREGENS.map((p) => {
  const { _id, _key, folder, ...doc } = pregenDoc(p);
  doc.flags = { disco: { pregen: p.n } };
  return doc;
});
fs.writeFileSync(path.join(root, "data", "pregens.json"), JSON.stringify(plain, null, 2));
fs.writeFileSync(path.join(root, "data", "gear.json"), JSON.stringify(GEAR.map(gearDoc), null, 2));
console.log(`data/gear.json: ${GEAR.length}`);
fs.writeFileSync(path.join(root, "data", "consumables.json"), JSON.stringify(CONSUMABLES.map(consumableDoc), null, 2));
console.log(`data/consumables.json: ${CONSUMABLES.length}`);
fs.writeFileSync(path.join(root, "data", "thoughts.json"), JSON.stringify(THOUGHTS.map(thoughtDoc), null, 2));
console.log(`data/thoughts.json: ${THOUGHTS.length}`);
console.log(`packs/pregens: ${PREGENS.length}`);
