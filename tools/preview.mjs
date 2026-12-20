// Превью листа без Foundry: шаблоны + стили → HTML для скриншота. node tools/preview.mjs <out.html> [edit]
import { readFileSync, writeFileSync } from "node:fs";
import Handlebars from "handlebars";
import { buildCopContext, checkCardHtml, voiceCardHtml, passiveCardHtml, GEAR_TYPE, THOUGHT_TYPE } from "../scripts/logic.mjs";
import { buildItemContext } from "../scripts/sheet.mjs";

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
const sys = {
  abilities: { int: 4, psy: 2, fys: 2, mot: 4 }, signature: "interfacing", skills: {},
  health: { value: 1 }, morale: { value: null },
  archetype: "Технокоп", quote: "Разберёт рацию быстрее, чем вы закончите фразу. Город слышит её — и она слышит Город.",
  notes: "Лейтенант-детектив. Голос против: Трепет, Ревашоль.", state: "Не спала с прошлой смены.",
};
const ctx = buildCopContext({ name: "Жанна", img: "jeanne.png", sys, items, editMode: edit, editable: true });
const sheet = t("cop.hbs")(ctx);
const item = t("item.hbs")(buildItemContext({ ...items[3], img: "jeanne.png" }));
const cards = [
  checkCardHtml({ skillKey: "interfacing", skillValue: 6, dice: [4, 3], mods: [{ label: "совет навыка", value: 2 }], difficulty: 13, kind: "white", result: { total: 15, success: true, crit: null } }),
  checkCardHtml({ skillKey: "shivers", skillValue: 3, dice: [1, 1], mods: [], difficulty: 8, kind: "red", result: { total: 5, success: false, crit: "fail" } }),
  passiveCardHtml({ skillKey: "perception", skillValue: 4, difficulty: 10, result: { total: 10, success: true } }),
  voiceCardHtml({ skillKey: "encyclopedia", text: "Радиорелейные станции Серости строили ещё при Коалиции. Половина из них до сих пор ловит то, чего ловить не должна." }),
];
const css = ["node_modules/@fortawesome/fontawesome-free/css/all.min.css", "styles/fonts.css", "styles/disco.css"]
  .map((p) => `<link rel="stylesheet" href="${new URL(p, R).href}">`).join("\n");
writeFileSync(out, `<!doctype html><html><head><meta charset="utf-8">${css}
<style>body{margin:0;background:#0b0a09;font-family:sans-serif;display:flex;gap:16px;padding:16px;align-items:flex-start}
.application{background:#111;border:1px solid #444;box-shadow:0 0 20px #000}.window-header{height:30px;background:#222;color:#ccc;font:13px sans-serif;display:flex;align-items:center;padding:0 10px}
.window-content{overflow:auto}#chat{width:300px;display:flex;flex-direction:column;gap:8px;background:#e9e4da;padding:8px}#chat .msg{background:#f4f1ea;padding:6px;border:1px solid #bbb}</style></head><body>
<div class="application disco disco-cop" style="width:1100px;height:800px"><header class="window-header">Жанна</header><section class="window-content" style="height:770px"><form>${sheet}</form></section></div>
<div style="display:flex;flex-direction:column;gap:16px"><div class="application disco disco-item" style="width:460px;height:520px"><header class="window-header">Поисковый отряд</header><section class="window-content" style="height:490px"><form>${item}</form></section></div>
<div id="chat">${cards.map((c) => `<div class="msg">${c}</div>`).join("")}</div></div>
</body></html>`);
