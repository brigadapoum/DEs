// Превью листа без Foundry: шаблоны + стили → HTML для скриншота. node tools/preview.mjs <out.html> [view|edit] [папка арта] [прегенов slug]
import { readFileSync, writeFileSync } from "node:fs";
import Handlebars from "handlebars";
import { buildCopContext, checkCardHtml, voiceCardHtml, passiveCardHtml, GEAR_TYPE, THOUGHT_TYPE } from "../scripts/logic.mjs";
import { buildItemContext } from "../scripts/sheet.mjs";
import { PREGENS, pregenDoc } from "./pregens-data.mjs";

const out = process.argv[2];
const edit = process.argv[3] === "edit";
const R = new URL("../", import.meta.url);
const t = (n) => Handlebars.compile(readFileSync(new URL(`templates/${n}`, R), "utf8"));
const items = [
  { id: "g1", type: GEAR_TYPE, name: "Служебный пистолет", system: { active: true, bonus: "", damage: 3 } },
  { id: "g2", type: GEAR_TYPE, name: "Радиоприёмник-самоделка", system: { active: true, bonus: "Техника +1, Самообладание −1" } },
  { id: "g3", type: GEAR_TYPE, name: "Сигареты «Астра»", system: { active: false, bonus: "Интеллект +1, Здоровье −1" } },
  { id: "t1", type: THOUGHT_TYPE, name: "Поисковый отряд", system: { status: "research", time: "2 сцены", researchBonus: "Эмпатия −1", bonus: "Восприятие +2" } },
  { id: "t2", type: THOUGHT_TYPE, name: "Голос в эфире", system: { status: "done", bonus: "Трепет +1" } },
];
const p = PREGENS.find((x) => x.slug === (process.argv[5] || "jeanne"));
const doc = pregenDoc(p);
doc.system.rank = process.argv[6] || "";
const ctx = buildCopContext({ name: doc.name, img: new URL(doc.img.replace("modules/disco/", ""), R).href, sys: doc.system, items: [], editMode: edit, editable: true, artFolder: process.argv[4] || "" });
const sheet = t("cop.hbs")(ctx);
const item = t("item.hbs")(buildItemContext({ ...items[3], img: "jeanne.png" }));
const gimg = new URL("art/portraits/03-gaston.webp", R).href;
const cards = [
  checkCardHtml({ skillKey: "endurance", skillValue: 4, dice: [6, 2], mods: [], difficulty: 10, kind: "white", result: { total: 12, success: true, crit: null }, img: gimg, actorName: "Гастон" }),
  checkCardHtml({ skillKey: "physicalInstrument", skillValue: 5, dice: [1, 1], mods: [{ label: "совет навыка", value: 2 }], difficulty: 14, kind: "red", result: { total: 9, success: false, crit: "fail" }, img: gimg, actorName: "Гастон" }),
  passiveCardHtml({ skillKey: "perception", skillValue: 4, difficulty: 10, result: { total: 10, success: true }, img: gimg, actorName: "Гастон" }),
  voiceCardHtml({ skillKey: "encyclopedia", art: process.argv[4] ? process.argv[4] + "/encyclopedia.webp" : "", text: "Радиорелейные станции Серости строили ещё при Коалиции. Половина из них до сих пор ловит то, чего ловить не должна." }),
];
const css = ["node_modules/@fortawesome/fontawesome-free/css/all.min.css", "styles/fonts.css", "styles/disco.css", "styles/noir.css"]
  .map((p) => `<link rel="stylesheet" href="${new URL(p, R).href}">`).join("\n");
writeFileSync(out, `<!doctype html><html><head><meta charset="utf-8">${css}
<style>body{margin:0;background:#0b0a09;font-family:sans-serif;display:flex;gap:16px;padding:16px;align-items:flex-start}
.application{background:#111;border:1px solid #444;box-shadow:0 0 20px #000}.window-header{height:30px;background:#222;color:#ccc;font:13px sans-serif;display:flex;align-items:center;padding:0 10px}
.window-content{overflow:auto}#chat{width:300px;display:flex;flex-direction:column;gap:8px;background:#e9e4da;padding:8px}</style></head><body>
<div class="application disco disco-cop" style="width:1300px;height:920px"><header class="window-header">${doc.name}</header><section class="window-content" style="height:890px"><form>${sheet}</form></section></div>
<div style="display:flex;flex-direction:column;gap:16px"><div class="application disco disco-item" style="width:460px;height:520px"><header class="window-header">Поисковый отряд</header><section class="window-content" style="height:490px"><form>${item}</form></section></div>
<div id="chat">${cards.map((c) => `<li class="chat-message disco-msg" style="list-style:none"><header class="message-header"><span class="message-sender">Гастон</span></header><div class="message-content">${c.replace(/<div class="disco-card-skillart" data-skill="(\w+)"><\/div>/g, (m, k) => process.argv[4] ? `<div class="disco-card-skillart" style="background-image:url(${process.argv[4]}/${k}.webp)"></div>` : m.replace("skillart", "skillart is-empty"))}</div></li>`).join("")}</div></div>
</body></html>`);
