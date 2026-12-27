// Превью сцены дела без Foundry: node tools/case-preview.mjs <out.html> [gm|player] [сколько копов, 0–4]
import { writeFileSync } from "node:fs";
import { caseStageHtml, musicHtml, CASE_ART, fitArt, showWhole } from "../scripts/case-logic.mjs";

const out = process.argv[2] || "case-preview.html";
const isGM = process.argv[3] !== "player";
const R = new URL("../", import.meta.url).href;
const data = {
  day: "День 1 · морось",
  now: 640,
  deadlines: [{ label: "Капитан ждёт ответов", m: 760 }, { label: "Вечерний выпуск газеты", m: 1080 }],
  cards: {
    list: { lines: ["Челистини", "Лашас", "выломана", "не работает", "Дюмли", "О’Кри", "Шалай-Шалай"], sub: "семь кнопок вызова" },
    paper: { head: "[заголовок: газета обвиняет Ла Пута Мадре в убийстве стариков]", sub: "то, что слили в газету" },
    big1: { title: "Федерико и Элеонора Лашас", sub: "пропали три дня назад" },
    big2: { title: "Дом", sub: "Рю дю Руа-Сан-Ном" },
    small1: { title: "Квартет", sub: "мотокарета КУРС 000", shown: true, src: `${R}art/portraits/03-gaston.webp` },
    small2: { title: "Манон", sub: "девочка с крыши" },
  },
};
const cops = [
  ["Хлоя Верне", "07-chloe", 3, 3, 2, 2, "Младший офицер"], ["Лааз Моро", "06-laaz", 6, 6, 2, 2, "Патрульный ефрейтор"], ["Реми Лафайет", "05-remi", 2, 2, 5, 4, "Лейтенант-дважды-ефрейтор"], ["Стебан Ортега", "12-steban", 2, 2, 4, 4, "Лейтенант-детектив"],
].slice(0, Number(process.argv[4] ?? 4)).map(([name, f, hm, hv, mm, mv, rank], i) => ({ id: `a${i}`, name, rank, img: `${R}art/portraits/${f}.webp`, health: { max: hm, value: hv }, morale: { max: mm, value: mv } }));

const art = Object.fromEntries(Object.entries(CASE_ART).map(([k, v]) => [k, v.replace("modules/disco/", R)]));

writeFileSync(out, `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<link rel="stylesheet" href="${R}styles/fonts.css"><link rel="stylesheet" href="${R}styles/case.css">
<style>body{margin:0;background:#000}</style></head><body>
<div id="disco-case">${caseStageHtml(data, { isGM, cops, art }).replace(/(<span class="dc-player"[^>]*>)/, `$1${musicHtml({ name: "[плейлист дела]", exists: true, isGM, canControl: isGM, playing: true, track: "[название трека, который сейчас играет]", count: 3 })}`).replace('class="dc-stage', 'style="left:0;top:0" class="dc-stage')}</div>
<script>const artRatios = new Map(); ${showWhole} ${fitArt} fitArt(document);</script>
</body></html>`);
console.log(out);
