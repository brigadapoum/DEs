import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { showWhole,
  normCase, caseStageHtml, hhmm, parseTime, xOfTime, shiftTime, threadLines, copGrid, musicHtml, neighbourTrack, placedCards, INTERCOM, SHARDS, placeCop, trimSlots, pips, CARDS, DAY, TRACK, CASE_ART, nameLines, nameSize, rankSize } from "../scripts/case-logic.mjs";

const dom = (html) => new JSDOM(`<body>${html}</body>`).window.document;

test("сцена дела: умолчания и чистка мусора", () => {
  const c = normCase(null);
  assert.equal(c.now, 10 * 60);
  assert.equal(c.cops, null);
  assert.deepEqual(Object.keys(c.cards), CARDS.map((x) => x.id));
  assert.deepEqual(c.cards.list.lines, INTERCOM.lines);
  assert.equal(c.cards.list.sub, INTERCOM.sub);
  assert.deepEqual(normCase({ cards: { list: { lines: ["", ""], sub: "" } } }).cards.list.lines, INTERCOM.lines, "старая сцена с пустым домофоном");
  const own = normCase({ cards: { list: { lines: ["", "Клод"], sub: "" } } }).cards.list;
  assert.deepEqual([own.lines, own.sub], [["", "Клод"], ""], "своё не трогаем");
  assert.equal(c.cards.paper.mast, "Слово Джемрока");
  assert.equal(c.cards.big1.shown, true);
  assert.equal(c.cards.small1.shown, false);
  const r = normCase({ now: 99999, cops: ["a", 5, ""], deadlines: [{ label: " Капитан ", m: 760 }, { label: "", m: 800 }, { label: "x", m: "zz" }], cards: { big1: { fit: "top", src: 3 } } });
  assert.equal(r.now, DAY.end);
  assert.deepEqual(r.cops, ["a"]);
  assert.deepEqual(r.deadlines.map((d) => [d.label, d.m]), [["Капитан", 760], ["x", DAY.start]]);
  assert.equal("fit" in r.cards.big1, false, "старое ручное кадрирование отброшено");
  assert.equal(r.cards.big1.src, "");
});

test("время: формат, разбор, шкала, сдвиг на 30 минут в пределах дня", () => {
  assert.equal(hhmm(640), "10:40");
  assert.equal(hhmm(485), "08:05");
  assert.equal(parseTime("12:40"), 760);
  assert.equal(parseTime("9.05"), 545);
  assert.equal(parseTime("25:00"), null);
  assert.equal(parseTime("полдень"), null);
  assert.equal(xOfTime(DAY.start), 0);
  assert.equal(xOfTime(DAY.end), TRACK.width);
  assert.equal(xOfTime(14 * 60), TRACK.width / 2);
  assert.equal(shiftTime(640, 30), 670);
  assert.equal(shiftTime(DAY.end - 10, 30), DAY.end);
  assert.equal(shiftTime(DAY.start + 10, -30), DAY.start);
});

test("нити: игрок видит только между открытыми, мастер — все", () => {
  const c = normCase({}).cards;
  const gm = threadLines(c, true);
  const pl = threadLines(c, false);
  assert.equal(gm.length, 5);
  assert.ok(gm.some((t) => t.dim));
  assert.ok(pl.every((t) => !t.dim));
  assert.equal(pl.length, 2); // big1–big2 и домофон–big1
});

test("удостоверения справа по два в ряд, вырезка под ними", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => copGrid(n).rows), [1, 1, 2, 2, 3, 3]);
  assert.equal(copGrid(4).left + copGrid(4).w, 1848, "правый край — как у ленты времени");
  for (const n of [0, 1, 4, 5, 6]) assert.ok(placedCards(n).find((c) => c.id === "paper").y > copGrid(n).bottom + 20, `копов ${n}`);
  for (const c of CARDS.filter((x) => x.kind === "photo")) assert.ok(c.x + c.w < copGrid(4).left, c.id);
  assert.ok(placedCards(6).find((c) => c.id === "paper").y + 380 * 0.82 < 960, "с шестью копами газета не уходит за экран");
  const news = { cards: { paper: { src: "n.webp", head: "Заголовок" } } };
  const g = dom(caseStageHtml(news, { isGM: true })), pl = dom(caseStageHtml(news, { isGM: false }));
  assert.ok(g.querySelector('.dc-news-photo [data-case="clear"][data-id="paper"]') && !g.querySelector(".dc-news-add"));
  assert.ok(pl.querySelector('.dc-news-photo img[src="n.webp"]') && !pl.querySelector(".dc-gm, .dc-news-add"));
  assert.ok(dom(caseStageHtml({}, { isGM: true })).querySelector('.dc-news-add[data-case="pick"]'));
  const d = dom(caseStageHtml({}, { isGM: false }));
  assert.equal(d.querySelectorAll(".dc-shards i").length, SHARDS.length);
  assert.equal(d.querySelectorAll(".dc-row").length, 7);
  assert.deepEqual(pips(3, 2).map((p) => p.on), [true, true, false]);
});

test("места удостоверений: пустое в середине остаётся, новый встаёт куда нажали", () => {
  assert.deepEqual(trimSlots(["a", "", "b", "", ""]), ["a", "", "b"]);
  assert.deepEqual(normCase({ cops: ["a", null, "b"] }).cops, ["a", "", "b"]);
  assert.deepEqual(placeCop(["a"], "b", 3), ["a", "", "", "b"]);
  assert.deepEqual(placeCop(["a", "", "c"], "b", 0), ["a", "b", "c"], "занятое место — на первое свободное");
  assert.deepEqual(placeCop(["a", "b", "c", "d"], "e"), ["a", "b", "c", "d", "e"]);
  assert.equal(placeCop(["a", "b", "c", "d", "e", "f"], "g"), null);
});

test("шар, книжка, удостоверения: мастер и игрок", () => {
  const list = [cops[0], null];
  const gm = dom(caseStageHtml({}, { isGM: true, cops: list, art: { ball: "own.webp" } }));
  assert.equal(gm.querySelector(".dc-ball img").getAttribute("src"), "own.webp");
  assert.equal(gm.querySelector(".dc-notebook").getAttribute("src"), CASE_ART.notebook);
  assert.ok(gm.querySelector(".dc-notebook.is-dim"), "карточка скрыта — у мастера книжка бледная");
  assert.equal(gm.querySelectorAll(".dc-id").length, 4);
  assert.deepEqual([...gm.querySelectorAll('[data-case="cop-add"]')].map((b) => b.dataset.slot), ["1", "2", "3"]);
  assert.equal(gm.querySelector('[data-case="cop-clear"]').dataset.slot, "0");
  assert.equal(gm.querySelector(".dc-id-rank").textContent, "Лейтенант-дважды-ефрейтор");
  assert.deepEqual([...gm.querySelectorAll('[data-case="own-art"]')].map((b) => b.dataset.art), ["ball", "notebook"]);
  const set = dom(caseStageHtml({}, { isGM: true, own: { ball: "x", notebook: "y" } }));
  assert.equal(set.querySelectorAll('[data-case="own-art"]').length, 0, "свои картинки стоят — кнопок нет");
  const xs = (html) => [...dom(html).querySelectorAll('[data-case="own-art-clear"]')].map((b) => b.dataset.art);
  assert.deepEqual(xs(caseStageHtml({}, { isGM: true, own: { ball: "x", notebook: "y" } })), ["ball", "notebook"], "на своих картинках крестики");
  assert.deepEqual(xs(caseStageHtml({}, { isGM: true, own: { notebook: "y" } })), ["notebook"]);
  assert.deepEqual(xs(caseStageHtml({}, { isGM: true })), [], "рисунок модуля снимать нечем");
  assert.deepEqual(xs(caseStageHtml({ cards: { small1: { shown: true } } }, { isGM: false, own: { ball: "x", notebook: "y" } })), [], "игрокам крестик не виден");
  const pl = dom(caseStageHtml({}, { isGM: false, cops: list }));
  assert.equal(pl.querySelectorAll(".dc-id").length, 1);
  assert.equal(pl.querySelectorAll('[data-case="cop-add"], [data-case="cop-clear"], [data-case="decor"], [data-case="own-art"], .dc-notebook').length, 0);
  const open = dom(caseStageHtml({ cards: { small1: { shown: true } } }, { isGM: false }));
  assert.ok(open.querySelector(".dc-notebook:not(.is-dim)"));
  assert.equal(open.querySelector(".dc-cops"), null);
});

const cops = [
  { id: "a1", name: "Хлоя Верне", img: "c.webp", rank: "Лейтенант-дважды-ефрейтор", health: { max: 3, value: 3 }, morale: { max: 2, value: 1 } },
  { id: "a2", name: "Клод", img: "k.webp", health: { max: 0, value: 0 }, morale: { max: 0, value: 0 } },
];

test("слой мастера: кнопки, поля подписей, скрытые карточки видны", () => {
  const data = { cards: { big1: { title: "Дом", sub: "Рю <дю>" }, small2: { src: "m.webp" } }, deadlines: [{ label: "Капитан ждёт ответов", m: 760 }] };
  const d = dom(caseStageHtml(data, { isGM: true, cops }));
  assert.equal(d.querySelectorAll(".dc-card").length, CARDS.length);
  assert.equal(d.querySelectorAll(".dc-card.is-hidden").length, 3);
  assert.equal(d.querySelector('input[data-case-field="big1.sub"]').value, "Рю <дю>");
  assert.ok(d.querySelector('[data-case="time-fwd"]').textContent.includes("+30"));
  assert.ok(d.querySelector('[data-case="time-back"]').textContent.includes("−30"));
  assert.ok(d.querySelector(".dc-flag").textContent.includes("Капитан ждёт ответов · 12:40"));
  assert.equal(d.querySelectorAll('[data-case="actor"], [data-case="fit"]').length, 0, "кнопок «Персонаж» и «Кадр» больше нет");
  assert.deepEqual([...d.querySelectorAll('[data-card="small2"] .dc-gm button')].map((b) => b.dataset.case), ["pick", "clear"]);
  assert.equal(d.querySelectorAll(".dc-cop").length, 2);
  assert.equal(d.querySelectorAll('.dc-cop[data-actor="a1"] .dc-pips.m i.on').length, 1);
  assert.equal(d.querySelectorAll('.dc-cop[data-actor="a2"] .dc-pips i').length, 0, "у не-копа клеток нет");
});

test("слой игрока: без кнопок мастера и скрытого, подпись текстом", () => {
  const data = { cards: { big1: { title: "Дом", sub: "Рю дю Руа-Сан-Ном" }, small2: { shown: true, src: "m.webp" } } };
  const d = dom(caseStageHtml(data, { isGM: false, cops }));
  assert.equal(d.querySelectorAll(".dc-card").length, 5);
  assert.equal(d.querySelectorAll("input, .dc-tag, .dc-time-gm, .dc-gm, .dc-edit").length, 0);
  assert.equal(d.querySelector('[data-card="big1"] .dc-cap-t').textContent, "Дом");
  assert.ok(d.querySelector('[data-card="small2"] img[src="m.webp"]'));
  assert.ok(d.querySelector('[data-card="big2"] .dc-nophoto'));
});

test("плеер: мастер, игрок, владелец, без плейлиста; соседний трек по кругу", () => {
  assert.equal(dom(caseStageHtml({}, { isGM: false })).querySelectorAll(".dc-player").length, 1);
  const base = { name: "Дом <1>", exists: true, isGM: true, canControl: true, playing: true, track: "Дождь", count: 3 };
  const acts = (m) => [...dom(musicHtml(m)).querySelectorAll("[data-case]")].map((b) => b.dataset.case);
  assert.deepEqual(acts(base), ["music-prev", "music-toggle", "music-next", "music-pick"]);
  assert.deepEqual(acts({ ...base, isGM: false, canControl: false }), []);
  assert.match(dom(musicHtml({ ...base, isGM: false, canControl: false })).body.textContent, /Дождь/);
  assert.deepEqual(acts({ ...base, isGM: false }), ["music-prev", "music-toggle", "music-next"]);
  assert.deepEqual(acts({ ...base, count: 0, playing: false }), ["music-pick"]);
  assert.deepEqual(acts({ exists: false, isGM: true }), ["music-pick"]);
  assert.equal(musicHtml({ exists: false, isGM: false }), "");
  const t = ["a", "b", "c"];
  assert.deepEqual([neighbourTrack(t, "c", 1), neighbourTrack(t, "a", -1), neighbourTrack(t, undefined, 1), neighbourTrack(t, undefined, -1), neighbourTrack([], "a", 1)], ["a", "c", "a", "c", null]);
});

test("удостоверение: имя в две строки, звание, без подписей; у газеты нет подписи", () => {
  assert.deepEqual(nameLines("  Лааз   Моро "), ["Лааз", "Моро"]);
  assert.deepEqual(nameLines("Лааз"), ["Лааз"]);
  assert.deepEqual(nameLines("Реми де ла Круа"), ["Реми", "де ла Круа"]);
  assert.equal(nameSize(["Хлоя", "Верне"]), 20);
  assert.ok(nameSize(["Жан", "Константинопольский"]) < 12);
  assert.ok(rankSize("Сержант", 45, 28) > rankSize("Лейтенант-дважды-ефрейтор дивизиона расследования исчезновений", 45, 28));
  const d = dom(caseStageHtml({}, { isGM: true, cops }));
  assert.deepEqual([...d.querySelectorAll('[data-actor="a1"] .dc-cop-name span')].map((x) => x.textContent), ["Хлоя", "Верне"]);
  assert.doesNotMatch(d.querySelector('[data-actor="a1"]').textContent, /Здоровье|Мораль|коп/);
  assert.equal(d.querySelectorAll(".k-paper .dc-cap").length, 0);
});

test("кадр сам: портрет в широкой рамке — целиком, близкое по форме — на всю рамку", () => {
  const frame = 446 / 285;
  assert.equal(showWhole(512 / 768, frame), true, "портрет");
  assert.equal(showWhole(1, frame), true, "квадрат");
  assert.equal(showWhole(16 / 9, frame), false);
  assert.equal(showWhole(4 / 3, frame), false);
  assert.equal(showWhole(3.2, frame), true, "панорама");
  assert.equal(showWhole(undefined, frame), false, "ещё не загружена");
  const pl = dom(caseStageHtml({ cards: { small1: { shown: true, src: "a.webp" } } }, { isGM: false }));
  assert.ok(pl.querySelector('.dc-zoom[data-case="zoom"][data-id="small1"]'), "игрок открывает арт кликом");
  assert.equal(pl.querySelectorAll('.dc-gm').length, 0);
});

test("кнопка «открыть крупно» накрывает всю картинку и при стилях Foundry", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles/case.css", import.meta.url), "utf8");
  const rule = css.match(/^\.dc-zoom \{[^}]*\}/m)[0];
  for (const x of [" width: 100%", " height: 100%", " min-height: 0"]) assert.ok(rule.includes(x), x);
});
