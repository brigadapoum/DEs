import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import Handlebars from "handlebars";
import { JSDOM } from "jsdom";
import {
  SKILLS, ABILITIES, parseBonuses, computeCop, resolveCheck, successChance, difficultyLabel,
  trackClick, buildCopContext, checkCardHtml, voiceCardHtml, GEAR_TYPE, THOUGHT_TYPE,
} from "../scripts/logic.mjs";
import { buildItemContext } from "../scripts/sheet.mjs";

const ROOT = new URL("../", import.meta.url);
const tpl = (name) => Handlebars.compile(readFileSync(new URL(`templates/${name}`, ROOT), "utf8"));

test("24 навыка, по 6 на способность, термины локализации", () => {
  assert.equal(SKILLS.length, 24);
  for (const a of ABILITIES) assert.equal(a.skills.length, 6);
  const labels = SKILLS.map((s) => s.label);
  for (const t of ["Полицейская волна", "Трепет", "Сумрак", "Эквилибристика", "Техника", "Внутренняя империя", "Грубая сила", "Координация"]) {
    assert.ok(labels.includes(t), t);
  }
  assert.equal(ABILITIES[2].label, "Физиология");
});

test("разбор бонусов", () => {
  const r = parseBonuses("Энциклопедия +1, Драма −1; +2 Логика\nИнтеллект +1, Физика -1, Мораль +1, Ерунда +5, просто текст");
  assert.deepEqual(r.bonuses.map((b) => [b.kind, b.key, b.value]), [
    ["skill", "encyclopedia", 1], ["skill", "drama", -1], ["skill", "logic", 2],
    ["ability", "int", 1], ["ability", "fys", -1], ["morale", undefined, 1],
  ]);
  assert.deepEqual(r.unknown, ["Ерунда +5", "просто текст"]);
  assert.deepEqual(parseBonuses("").bonuses, []);
  assert.equal(parseBonuses("внутренняя империя +1").bonuses[0].key, "inlandEmpire");
});

test("расчёт копа: способность, коронный, развитие, бонусы, Здоровье и Мораль", () => {
  const sys = { abilities: { int: 1, psy: 3, fys: 4, mot: 4 }, signature: "physicalInstrument", skills: { logic: 1 }, health: { value: null }, morale: { value: 2 } };
  const items = [
    { type: GEAR_TYPE, name: "Галстук", system: { active: true, bonus: "Электрохимия +1, Самообладание −1" } },
    { type: GEAR_TYPE, name: "Сапог", system: { active: false, bonus: "Грубая сила +5" } },
    { type: THOUGHT_TYPE, name: "Поисковый отряд", system: { status: "research", researchBonus: "Логика −1", bonus: "Восприятие +2" } },
    { type: THOUGHT_TYPE, name: "Коп апокалипсиса", system: { status: "done", researchBonus: "Стойкость −3", bonus: "Физиология +1" } },
  ];
  const c = computeCop(sys, items);
  assert.equal(c.skills.physicalInstrument.total, 4 + 1 + 1); // способность + коронный + Физиология +1 от мысли
  assert.equal(c.skills.logic.total, 1 + 1 - 1);              // развитие +1, обдумывание −1
  assert.equal(c.skills.electrochemistry.total, 4 + 1 + 1);
  assert.equal(c.skills.composure.total, 4 - 1);
  assert.equal(c.skills.perception.total, 4);                 // бонус «усвоена» не у этой мысли
  assert.equal(c.skills.endurance.total, 5);
  assert.equal(c.health.max, 5);
  assert.equal(c.health.value, 5);                            // null — полное
  assert.equal(c.morale.max, 3);
  assert.equal(c.morale.value, 2);
  assert.equal(c.skills.logic.passive, 7);
});

test("пустой коп не падает", () => {
  const c = computeCop(undefined, undefined);
  assert.equal(c.skills.logic.total, 1);
  assert.equal(c.health.value, 1);
});

test("проверки: сумма, криты, шанс", () => {
  assert.deepEqual(resolveCheck({ dice: [3, 4], skill: 3, mods: [{ value: 2 }], difficulty: 12 }), { total: 12, modSum: 2, success: true, crit: null });
  assert.equal(resolveCheck({ dice: [6, 6], skill: 0, difficulty: 20 }).success, true);
  assert.equal(resolveCheck({ dice: [1, 1], skill: 20, difficulty: 6 }).success, false);
  assert.equal(successChance(0, 2), 97);     // всё, кроме 1+1
  assert.equal(successChance(0, 30), 3);     // только 6+6
  assert.equal(successChance(3, 10), 58);    // 2к6 ≥ 7 → 21/36
  assert.equal(difficultyLabel(11), "Средняя");
  assert.equal(difficultyLabel(17), "Божественная");
  assert.equal(difficultyLabel(20), "Невозможная");
});

test("клетки: клик до n, повторный — снять одну", () => {
  assert.equal(trackClick(2, 4), 4);
  assert.equal(trackClick(4, 4), 3);
  assert.equal(trackClick(4, 1), 1);
});

test("шаблон листа рендерится: 24 навыка, коронный, клетки, режим правки", () => {
  const sys = { abilities: { int: 3, psy: 3, fys: 3, mot: 3 }, signature: "composure", skills: {}, health: { value: 2 }, morale: { value: null }, archetype: "Безупречный коп", quote: "Идеально <отглаженный>" };
  const items = [{ id: "a1", type: THOUGHT_TYPE, name: "Мысль", system: { status: "research", time: "2 сцены", researchBonus: "Логика −1" } }];
  for (const editMode of [false, true]) {
    const ctx = buildCopContext({ name: "Мариса", img: "x.png", sys, items, editMode, editable: true });
    const html = tpl("cop.hbs")(ctx);
    const doc = new JSDOM(html).window.document;
    assert.equal(doc.querySelectorAll(".disco-skill").length, 24);
    assert.equal(doc.querySelectorAll(".disco-skill.is-signature").length, 1);
    assert.equal(doc.querySelector(".is-signature .disco-skill-value").textContent, "4");
    assert.equal(doc.querySelectorAll(".is-health .disco-box").length, 3);
    assert.equal(doc.querySelectorAll(".is-health .disco-box.is-filled").length, 2);
    assert.equal(doc.querySelectorAll(".is-morale .disco-box.is-filled").length, 3);
    assert.equal(doc.querySelector("textarea.disco-quote").textContent, "Идеально <отглаженный>");
    assert.equal(doc.querySelectorAll("[data-action=rollSkill]").length, editMode ? 0 : 24);
    assert.equal(doc.querySelectorAll("input[name^='system.abilities.']").length, editMode ? 4 : 0);
    assert.equal(doc.querySelectorAll("input[name^='system.skills.']").length, editMode ? 24 : 0);
    assert.ok(doc.querySelector(".disco-thought .disco-status").textContent.includes("2 сцены"));
  }
});

test("шаблон вещи и мысли: нераспознанные бонусы видны", () => {
  for (const item of [
    { type: GEAR_TYPE, name: "Нож", img: "i.svg", system: { active: true, bonus: "Грубая сила +1, Нечто +1", damage: 2, text: "" } },
    { type: THOUGHT_TYPE, name: "Мысль", img: "i.svg", system: { status: "done", researchBonus: "Бред −1", bonus: "Логика +1", time: "", text: "" } },
  ]) {
    const html = tpl("item.hbs")(buildItemContext(item));
    const doc = new JSDOM(html).window.document;
    assert.equal(doc.querySelectorAll(".disco-warn").length, 1);
    assert.ok(doc.querySelector("input[name='system.bonus']"));
  }
});

test("карточки чата экранируют текст, портрет сверху", async () => {
  const { portraitHtml } = await import("../scripts/logic.mjs");
  assert.equal(portraitHtml("icons/svg/mystery-man.svg", "X"), "");
  assert.ok(checkCardHtml({ skillKey: "logic", skillValue: 1, dice: [2, 3], mods: [], difficulty: 10, result: { total: 6, success: false, crit: null }, img: "a.webp", actorName: "Гастон" }).includes("disco-card-portrait"));
  const html = checkCardHtml({ skillKey: "logic", skillValue: 3, dice: [6, 6], mods: [{ label: "совет", value: 2 }], difficulty: 13, kind: "red", result: { total: 17, success: true, crit: "success" } });
  assert.ok(html.includes("[Очень сложная: Успех]"));
  assert.ok(html.includes("Красная проверка"));
  assert.ok(html.includes("совет +2"));
  assert.ok(!voiceCardHtml({ skillKey: "drama", text: "<b>сир</b>" }).includes("<b>сир"));
});

test("классы листов собираются на заглушке, все действия — функции", async () => {
  const { makeCopSheet, makeItemSheet } = await import("../scripts/sheet.mjs");
  class Stub { static DEFAULT_OPTIONS = {}; }
  for (const Sheet of [makeCopSheet(Stub), makeItemSheet(Stub)]) {
    for (const [name, fn] of Object.entries(Sheet.DEFAULT_OPTIONS.actions)) assert.equal(typeof fn, "function", name);
    assert.ok(Sheet.PARTS.main.template.startsWith("modules/disco/templates/"));
  }
});

test("прегены: 12, сумма способностей 12, чистые, полные Здоровье и Мораль", async () => {
  const { PREGENS, pregenDoc } = await import("../tools/pregens-data.mjs");
  const { existsSync } = await import("node:fs");
  assert.equal(PREGENS.length, 12);
  const ids = new Set();
  for (const p of PREGENS) {
    const d = pregenDoc(p);
    assert.match(d._id, /^[a-zA-Z0-9]{16}$/);
    ids.add(d._id);
    assert.equal(p.a.reduce((t, v) => t + v, 0), 12, p.name);
    assert.deepEqual(d.items, []);
    assert.equal(d.system.notes, "");
    assert.equal(d.system.state, "");
    assert.equal(d.system.health.value, null);
    assert.equal(d.system.morale.value, null);
    assert.ok(SKILLS.some((s) => s.key === p.sig), p.sig);
    assert.ok(existsSync(new URL(d.img.replace("modules/disco/", ""), ROOT)), d.img);
    const c = computeCop(d.system, d.items);
    assert.equal(c.health.value, c.health.max);
    assert.equal(c.morale.value, c.morale.max);
  }
  assert.equal(ids.size, 12);
  // сверка с листом прегенов: Гастон — Грубая сила 5, Здоровье 4; Хлоя — Энциклопедия 7
  const g = computeCop(pregenDoc(PREGENS[2]).system, []);
  assert.equal(g.skills.physicalInstrument.total, 5);
  assert.equal(g.health.max, 4);
  assert.equal(computeCop(pregenDoc(PREGENS[6]).system, []).skills.encyclopedia.total, 7);
});

test("арт навыков: путь из папки мира, без папки — без арта", async () => {
  const { skillArtPath } = await import("../scripts/logic.mjs");
  assert.equal(skillArtPath("", "logic"), "");
  assert.equal(skillArtPath("disco-skills/", "logic"), "disco-skills/logic.webp");
  assert.equal(skillArtPath("my art\\skills", "halfLight"), "my%20art/skills/halfLight.webp");
  const ctx = buildCopContext({ name: "X", img: "", sys: {}, items: [], artFolder: "disco-skills" });
  const doc = new JSDOM(tpl("cop.hbs")(ctx)).window.document;
  assert.equal(doc.querySelectorAll(".disco-skill.has-art").length, 24);
  assert.ok(doc.querySelector(".disco-skill[data-skill=logic]").getAttribute("style").includes('url("disco-skills/logic.webp")'));
});

test("data/pregens.json совпадает с компендием и годится для создания актёров", async () => {
  const { PREGENS } = await import("../tools/pregens-data.mjs");
  const data = JSON.parse(readFileSync(new URL("data/pregens.json", ROOT), "utf8"));
  assert.equal(data.length, PREGENS.length);
  for (const d of data) {
    assert.equal(d._id, undefined);
    assert.equal(d.type, "disco.cop");
    assert.deepEqual(d.items, []);
    assert.ok(d.flags.disco.pregen);
  }
});

test("предметы дела: 12, бонусы распознаются полностью", () => {
  const gear = JSON.parse(readFileSync(new URL("data/gear.json", ROOT), "utf8"));
  assert.equal(gear.length, 12);
  for (const g of gear) {
    assert.equal(g.type, "disco.gear");
    assert.deepEqual(parseBonuses(g.system.bonus).unknown, [], g.name);
    if (g.system.bonus) assert.equal(parseBonuses(g.system.bonus).bonuses.length, 2, g.name);
  }
  assert.equal(gear[0].system.damage, 3);
  assert.equal(gear[3].system.damage, 2);
});

test("расходники: бонус только пока действует, цена сразу, «или» — выбор", async () => {
  const { costAlternatives, applyCost } = await import("../scripts/logic.mjs");
  const list = JSON.parse(readFileSync(new URL("data/consumables.json", ROOT), "utf8"));
  assert.equal(list.length, 8);
  for (const c of list) {
    assert.deepEqual(parseBonuses(c.system.effect).unknown, [], c.name);
    for (const a of costAlternatives(c.system.cost)) assert.deepEqual(parseBonuses(a).unknown, [], c.name);
  }
  assert.deepEqual(costAlternatives("Здоровье +1 или Мораль +1"), ["Здоровье +1", "Мораль +1"]);
  assert.deepEqual(costAlternatives(""), []);

  const sys = { abilities: { int: 3, psy: 3, fys: 3, mot: 3 }, health: { value: 2 }, morale: { value: null } };
  const alco = { type: GEAR_TYPE, name: "Алкоголь", system: { kind: "consumable", effect: "Физиология +1", cost: "Мораль −1", inEffect: false } };
  assert.equal(computeCop(sys, [alco]).skills.physicalInstrument.total, 3);
  assert.equal(computeCop(sys, [{ ...alco, system: { ...alco.system, inEffect: true } }]).skills.physicalInstrument.total, 4);

  const c = computeCop(sys, []);
  assert.deepEqual(applyCost(c, "Мораль −1"), { health: 2, morale: 2, healthDelta: 0, moraleDelta: -1 });
  assert.deepEqual(applyCost(c, "Здоровье +3"), { health: 3, morale: 3, healthDelta: 1, moraleDelta: 0 }); // не выше максимума
  assert.equal(applyCost(computeCop({ ...sys, health: { value: 0 } }, []), "Здоровье −1").health, 0);

  const ctx = buildCopContext({ name: "X", img: "", sys, items: [{ id: "c1", ...alco, system: { ...alco.system, quantity: 2, inEffect: true } }], editable: true });
  const doc = new JSDOM(tpl("cop.hbs")(ctx)).window.document;
  assert.ok(doc.querySelector(".disco-row.is-consumable.is-in-effect [data-action=useItem]"));
  assert.equal(doc.querySelectorAll(".disco-uses .disco-seg.is-on").length, 2);
  assert.equal(doc.querySelectorAll(".disco-uses .disco-seg").length, 3);
  assert.ok(doc.querySelector("[data-action=endScene]"));
});

test("лист расходника рендерится", () => {
  const html = tpl("item.hbs")(buildItemContext({ type: GEAR_TYPE, name: "Еда", img: "i.svg", system: { kind: "consumable", effect: "", cost: "Здоровье +1 или Мораль +1", quantity: 1, text: "" } }));
  const doc = new JSDOM(html).window.document;
  assert.ok(doc.querySelector("input[name='system.cost']"));
  assert.ok(!doc.querySelector("input[name='system.bonus']"));
  assert.equal(doc.querySelectorAll(".disco-warn").length, 0);
});

test("мысли и вещи в данных копа: запись из списка, расчёт, шаблон", async () => {
  const { entryFromDoc, entriesAsItems } = await import("../scripts/logic.mjs");
  const gear = JSON.parse(readFileSync(new URL("data/gear.json", ROOT), "utf8"));
  const cons = JSON.parse(readFileSync(new URL("data/consumables.json", ROOT), "utf8"));
  const tie = entryFromDoc(gear[11], "aaaaaaaaaaaaaaaa");
  assert.equal(tie.list, "gear");
  assert.equal(tie.entry.bonus, "Внутренняя империя +1, Эквилибристика −1");
  assert.equal(tie.entry.kind, "keep");
  assert.equal(tie.entry.id, "aaaaaaaaaaaaaaaa");
  const alco = entryFromDoc(cons[0], "b").entry;
  assert.equal(alco.kind, "consumable");
  const th = entryFromDoc({ type: THOUGHT_TYPE, name: "Мысль", system: { status: "done", bonus: "Логика +1" } }, "c");
  assert.equal(th.list, "thoughts");
  assert.equal(th.entry.researchBonus, "");

  const sys = { abilities: { int: 3, psy: 3, fys: 3, mot: 3 }, gear: [tie.entry, { ...alco, inEffect: true }], thoughts: [th.entry] };
  const items = entriesAsItems(sys);
  assert.equal(items.length, 3);
  const c = computeCop(sys, items);
  assert.equal(c.skills.inlandEmpire.total, 4);
  assert.equal(c.skills.savoirFaire.total, 2);
  assert.equal(c.skills.logic.total, 4);
  assert.equal(c.skills.endurance.total, 4); // алкоголь: Физиология +1
  const doc = new JSDOM(tpl("cop.hbs")(buildCopContext({ name: "X", img: "", sys, items, editable: true }))).window.document;
  assert.ok(doc.querySelector(`[data-action=openItem][data-item-id=aaaaaaaaaaaaaaaa]`));
  assert.equal(doc.querySelectorAll(".disco-thought").length, 1);

  const html = tpl("item.hbs")({ ...buildItemContext({ type: GEAR_TYPE, name: "x", img: "i", system: tie.entry }), inDialog: true });
  assert.ok(!html.includes('data-action="editImage"'));
});

test("арт навыков по списку файлов: регистр, расширение, русские имена, полный URL", async () => {
  const { artMapFromFiles } = await import("../scripts/logic.mjs");
  const map = artMapFromFiles([
    "worlds/Disco/disco-skills/logic.webp",
    "worlds/Disco/disco-skills/VisualCalculus.PNG",
    "https://cdn.example.com/u/worlds/Disco/disco-skills/inlandEmpire.webp?v=2",
    "worlds/Disco/disco-skills/%D0%94%D1%80%D0%B0%D0%BC%D0%B0.webp", // «Драма»
    "worlds/Disco/disco-skills/readme.txt",
  ]);
  assert.equal(map.logic, "worlds/Disco/disco-skills/logic.webp");
  assert.equal(map.visualCalculus, "worlds/Disco/disco-skills/VisualCalculus.PNG");
  assert.equal(map.inlandEmpire, "https://cdn.example.com/u/worlds/Disco/disco-skills/inlandEmpire.webp?v=2");
  assert.ok(map.drama.endsWith(".webp"));
  assert.equal(Object.keys(map).length, 4);
  const ctx = buildCopContext({ name: "X", img: "", sys: {}, items: [], artUrls: { logic: "/a/logic.webp" } });
  assert.equal(ctx.abilities[0].skills[0].art, "/a/logic.webp");
  assert.equal(ctx.abilities[0].skills[1].art, "");
});

test("звание: выпадающий список со своим вариантом", () => {
  const render = (rank) => new JSDOM(tpl("cop.hbs")(buildCopContext({ name: "X", img: "", sys: { rank }, items: [] }))).window.document;
  let doc = render("Сержант-ефрейтор");
  const sel = doc.querySelector("select.disco-rank");
  assert.equal(sel.value, "Сержант-ефрейтор");
  assert.ok(sel.querySelector("option[value=__custom__]"));
  doc = render("Капитан-фантом");
  assert.equal(doc.querySelector("select.disco-rank").value, "Капитан-фантом");
  doc = render("");
  assert.ok(doc.querySelector("select.disco-rank.is-empty"));
});
