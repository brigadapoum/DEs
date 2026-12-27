// Правила 0.5.1: чёрная проверка, драка против пассива, клетки от веществ, описания навыков, без совета навыка.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Handlebars from "handlebars";
import { JSDOM } from "jsdom";
import {
  SKILL_KEYS, SKILL_ABOUT, TRAGIC_ENDS, resolveBlack, blackCardHtml, checkCardHtml, computeCop, endSceneTracks,
  entriesAsItems, buildCopContext, skillBreakdown,
} from "../scripts/logic.mjs";
import { rollSkill, rollBlack, readRollForm, wireRollDialog } from "../scripts/roll.mjs";
import { makeCopSheet } from "../scripts/sheet.mjs";

const ROOT = new URL("../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
const base = () => ({ abilities: { int: 3, psy: 3, fys: 2, mot: 3 }, health: { value: null }, morale: { value: null }, thoughts: [], gear: [] });

function stage(system, dice) {
  const chat = [], dialog = {};
  let n = 0;
  globalThis.game = { items: { contents: [] }, settings: { get: () => ({}) }, user: { isGM: true } };
  globalThis.ui = { notifications: { warn() {}, info() {} } };
  globalThis.CONFIG = { sounds: {} };
  globalThis.ChatMessage = { getSpeaker: () => ({}), create: (m) => { chat.push(m); return m; } };
  globalThis.foundry = { utils: { deepClone: structuredClone, randomID: () => `i${n++}`, getRoute: (p) => p }, applications: { api: { DialogV2: { wait: async (o) => { dialog.content = o.content; return dialog.answer; } } } } };
  globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.dice = [{ results: Array.from({ length: Number(this.f[0]) }, () => ({ result: dice.shift() })) }]; } };
  const actor = { name: "Вал", img: "", isOwner: true, system, _source: { system }, items: { contents: [], get() {} },
    async update(u) { for (const [k, v] of Object.entries(u)) { const p = k.split("."); let o = this; while (p.length > 1) o = o[p.shift()]; o[p[0]] = v; } } };
  const Sheet = makeCopSheet(class { constructor() { this.actor = actor; this.isEditable = true; } });
  const sheet = new Sheet();
  return { chat, dialog, actor, act: (name, dataset = {}) => Sheet.DEFAULT_OPTIONS.actions[name].call(sheet, {}, { dataset }) };
}

test("чёрная проверка: 8 и больше — успех, навык не считается", () => {
  assert.equal(resolveBlack([4, 4]).success, true);
  assert.equal(resolveBlack([3, 4]).success, false);
  let ok = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) ok += resolveBlack([a, b]).success;
  assert.equal(ok, 15);
  assert.deepEqual([TRAGIC_ENDS.health.length, TRAGIC_ENDS.morale.length], [6, 6]);
  assert.match(blackCardHtml({ track: "morale", dice: [1, 2], result: resolveBlack([1, 2]), end: 1 }), /жетон в ломбард/);
});

test("чёрная проверка с листа: провал бросает к6, успех — нет", async () => {
  const s = stage(base(), [1, 2, 6, 5, 5]);
  await s.act("blackCheck", { track: "health" });
  assert.equal(s.chat[0].flags.disco.black.end, 6);
  assert.match(s.chat[0].content, /Мафия прислала венок/);
  assert.equal(s.chat[0].rolls.length, 2);
  await rollBlack(s.actor, "morale");
  assert.match(s.chat[1].content, /Полчаса игрового времени/);
  assert.equal(s.chat[1].rolls.length, 1);
});

test("лист: кнопка только у шкалы на нуле, оба пассива для драки", () => {
  const sys = { ...base(), health: { value: 0 } };
  const doc = new JSDOM(Handlebars.compile(readFileSync(new URL("templates/cop.hbs", ROOT), "utf8"))(buildCopContext({ name: "X", img: "", sys, items: [], editable: true }))).window.document;
  assert.deepEqual([...doc.querySelectorAll("[data-action=blackCheck]")].map((b) => b.dataset.track), ["health"]);
  assert.match(doc.querySelector(".disco-passive").textContent, /9\s+Эквилибристика[\s\S]*9\s+Скорость реакции/);
});

test("алкоголь: максимум растёт, Здоровье нет; конец сцены убирает лишнюю клетку", async () => {
  const sys = base();
  sys.gear = [{ ...json("data/consumables.json").find((c) => c.name === "Алкоголь").system, id: "a", name: "Алкоголь" }];
  const s = stage(sys, []);
  const calc = () => computeCop(s.actor.system, entriesAsItems(s.actor.system));
  assert.deepEqual(calc().health, { max: 2, value: 2 });
  await s.act("useItem", { itemId: "a" });
  assert.deepEqual([calc().health, calc().morale.value], [{ max: 3, value: 2 }, 2]);
  s.actor.system.health.value = 3;
  await s.act("endScene");
  assert.deepEqual(calc().health, { max: 2, value: 2 });
  assert.deepEqual(endSceneTracks({ health: { value: null }, morale: { value: 1 } }, calc()), {});
});

test("драка: пассив цели вместо сложности, ничья — успех; совета навыка нет", async () => {
  const s = stage(base(), [3, 3]);
  s.dialog.answer = { difficulty: 9, versus: true, mod: 0, kind: "red", conds: [] };
  await rollSkill(s.actor, "handEyeCoordination");
  assert.match(s.chat[0].content, /Против пассива: Успех/);
  assert.match(s.dialog.content, /Пассив цели: Скорость реакции/);
  assert.doesNotMatch(s.dialog.content, /[Сс]овет навыка/);
  const dom = new JSDOM(`<form>${s.dialog.content}</form>`).window.document;
  wireRollDialog(dom);
  const f = dom.querySelector("form");
  assert.deepEqual([readRollForm(f).difficulty, readRollForm(f).versus], [10, false]);
  dom.querySelector("[name=target]").value = "9";
  dom.querySelector("[name=target]").dispatchEvent(new dom.defaultView.Event("input", { bubbles: true }));
  assert.deepEqual([readRollForm(f).difficulty, readRollForm(f).versus], [9, true]);
  assert.equal(dom.querySelector("[data-chance]").textContent, "72%");
  s.dialog.answer = null;
  await rollSkill(s.actor, "logic");
  assert.doesNotMatch(s.dialog.content, /name="target"/);
  assert.match(checkCardHtml({ skillKey: "logic", skillValue: 1, dice: [2, 3], mods: [], difficulty: 10, result: { total: 6, success: false, crit: null } }), /Средняя: Провал/);
});

test("описания есть у всех навыков; мысли без мужского рода", () => {
  assert.deepEqual(Object.keys(SKILL_ABOUT).sort(), [...SKILL_KEYS].sort());
  assert.match(skillBreakdown(computeCop(base(), []).skills.logic), /факты[\s\S]*Интеллект 3 = 3/);
  for (const t of json("data/thoughts.json")) assert.doesNotMatch(t.system.when, /^(Решил|Выбрал|Встал|Ушёл|Искал|\S+лся|\S+[аеиоуыя]л) /, t.name);
});
