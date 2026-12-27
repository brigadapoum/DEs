import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import Handlebars from "handlebars";
import { JSDOM } from "jsdom";
import {
  parseBonuses, computeCop, entryFromDoc, entriesAsItems, buildCopContext, consumableEffect, substanceOf, activeRules,
  normThought, sessionTick, resolveCheck, successChance, passiveWithRules, afterCheck, RULES, GEAR_TYPE, THOUGHT_TYPE,
} from "../scripts/logic.mjs";
import { THOUGHTS, thoughtDoc } from "../tools/thoughts-data.mjs";
import { makeCopSheet, buildItemContext } from "../scripts/sheet.mjs";
import { rollSkill } from "../scripts/roll.mjs";

const ROOT = new URL("../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
const LIST = json("data/thoughts.json");
const CONS = json("data/consumables.json");
const thought = (name, done = false) => {
  const e = entryFromDoc(LIST.find((t) => t.name === name), name).entry;
  return normThought({ ...e, filled: done ? e.size : 0 });
};
const cons = (name, extra = {}) => ({ ...entryFromDoc(CONS.find((c) => c.name === name), name).entry, ...extra });
const cop = (thoughts = [], gear = [], extra = {}) => ({ abilities: { int: 3, psy: 3, fys: 3, mot: 3 }, health: { value: null }, morale: { value: null }, thoughts, gear, ...extra });
const calc = (sys) => computeCop(sys, entriesAsItems(sys));

test("список мыслей: 37, данные совпадают с исходником, всё распознаётся", () => {
  assert.equal(LIST.length, 37);
  assert.deepEqual(LIST, JSON.parse(JSON.stringify(THOUGHTS.map(thoughtDoc))));
  for (const t of LIST) {
    assert.ok(t.system.size >= 3 && t.system.size <= 8, t.name);
    assert.ok(t.system.when, t.name);
    assert.ok(!t.system.rule || RULES[t.system.rule], t.name);
    for (const k of ["researchBonus", "bonus"]) assert.deepEqual(parseBonuses(t.system[k]).unknown, [], t.name);
  }
  for (const k of Object.keys(RULES)) assert.equal(LIST.filter((t) => t.system.rule === k).length, 1, k);
});

test("условный бонус сам не действует", () => {
  const c = calc(cop([thought("Пилотское приветствие", true)]));
  assert.equal(c.skills.empathy.total, 3);
  assert.equal(c.skills.espritDeCorps.total, 4);
  assert.deepEqual(c.conditionalFor("empathy").map((b) => [b.value, b.cond]), [[1, "к напарнику"]]);
  assert.equal(c.conditionalFor("logic").length, 0);
});

test("счётчик: полный — усвоена, снял деление — снова обдумывается; конец сессии", () => {
  const t = thought("Токоприёмник");
  assert.equal(t.status, "research");
  assert.equal(calc(cop([t])).skills.authority.total, 2);
  const full = normThought({ ...t, filled: 99 });
  assert.deepEqual([full.filled, full.status], [6, "done"]);
  const c = calc(cop([full]));
  assert.deepEqual([c.skills.authority.total, c.skills.shivers.total], [3, 5]);
  assert.equal(normThought({ ...full, filled: 5 }).status, "research");
  const old = { name: "старая", status: "research", size: 0 };
  const r = sessionTick([{ ...t, filled: 5 }, thought("Механофил"), old, full]);
  assert.deepEqual(r.list.map((x) => x.filled), [6, 1, undefined, 6]);
  assert.deepEqual([r.ticked, r.done.map((x) => x.name)], [2, ["Токоприёмник"]]);
});

test("вещества и мысли", () => {
  const eff = (what, ...names) => consumableEffect(what, cons(what), activeRules(entriesAsItems(cop(names.map((n) => thought(n, true))))));
  assert.equal(eff("Сигареты").effect, "Интеллект +1");
  assert.equal(eff("Сигареты", "Боядейро").effect, "Интеллект +2");
  assert.equal(eff("Алкоголь", "Национальная гордость за Ревашоль").effect, "Физиология +2");
  assert.equal(eff("Амфетамины", "Одинокая дорога домой").effect, "Моторика +1, Психика +1");
  assert.equal(eff("Алкоголь", "Пустошь реальности", "Национальная гордость за Ревашоль").effect, "");
  const a = eff("Алкоголь", "Антагонист опиоидных рецепторов");
  assert.deepEqual([a.effect, a.cost], ["Физиология +1", ""]);
  const p = eff("Пирролидон", "Антагонист опиоидных рецепторов");
  assert.deepEqual([p.effect, p.cost], ["", "Здоровье −1"]);
  // пока обдумывается — не действует
  assert.equal(consumableEffect("Сигареты", cons("Сигареты"), activeRules(entriesAsItems(cop([thought("Боядейро")])))).effect, "Интеллект +1");
  assert.equal(substanceOf("Виски", { substance: "alcohol" }), "alcohol");
  const c = calc(cop([thought("Боядейро", true)], [cons("Сигареты", { inEffect: true })]));
  assert.equal(c.skills.logic.total, 5);
});

test("проверки и мысли", () => {
  assert.equal(resolveCheck({ dice: [5, 6], skill: 0, difficulty: 18, critShift: 1 }).success, true);
  assert.equal(resolveCheck({ dice: [5, 6], skill: 0, difficulty: 18 }).success, false);
  assert.equal(resolveCheck({ dice: [1, 2], skill: 12, difficulty: 6, critShift: 1 }).success, false);
  assert.equal(resolveCheck({ dice: [6, 6], skill: 9, difficulty: 6, forcedFail: true }).success, false);
  assert.equal(successChance(0, 18), 3);
  assert.equal(successChance(0, 18, 1), 8);
  assert.equal(passiveWithRules(calc(cop([thought("Вершитель закона", true)])), "handEyeCoordination", 18).success, true);
  assert.equal(passiveWithRules(calc(cop([thought("Отряд дальновидцев", true)])), "volition", 10).success, true);
  assert.equal(passiveWithRules(calc(cop()), "volition", 10).success, false);
  const hurt = { health: { value: 1 }, morale: { value: 1 } };
  const after = (name, o) => afterCheck(calc(cop([thought(name, true)], [], hurt)), o);
  assert.equal(after("Самоубийство Краса Мазова", { skillKey: "logic", kind: "white", success: false }).morale, 3);
  assert.equal(after("Беспощадная самокритика", { skillKey: "shivers", kind: "red", success: false }).health, 2);
  assert.equal(after("Беспощадная самокритика", { skillKey: "logic", kind: "red", success: false }).morale, 2);
  assert.equal(after("Беспощадная самокритика", { skillKey: "logic", kind: "red", success: true }).morale, null);
  assert.equal(after("Центр «Тили-Тили-Бом»", { skillKey: "encyclopedia", kind: "passive", success: true }).morale, 2);
  assert.match(after("Процедура банкротства", { skillKey: "logic", kind: "white", success: false }).notes[0], /реал/);
});

test("шкафчик на листе: деления, места, окно мысли", () => {
  const cop1 = cop([{ ...thought("Механофил"), filled: 1 }, thought("Поисковой отдел", true)]);
  const doc = new JSDOM(Handlebars.compile(readFileSync(new URL("templates/cop.hbs", ROOT), "utf8"))(buildCopContext({ name: "X", img: "", sys: cop1, items: entriesAsItems(cop1), editable: true }))).window.document;
  const rows = doc.querySelectorAll(".disco-thought");
  assert.equal(rows[0].querySelectorAll(".disco-seg").length, 3);
  assert.equal(rows[0].querySelectorAll(".disco-seg.is-on").length, 1);
  assert.equal(rows[0].querySelector(".disco-seg").dataset.itemId, "Механофил");
  assert.match(rows[0].textContent, /близкий контакт/);
  assert.equal(rows[1].querySelector(".disco-when"), null);
  assert.equal(doc.querySelectorAll(".disco-slot-free").length, 1);
  assert.equal(doc.querySelector(".disco-slots").textContent, "2/3");
  const item = new JSDOM(Handlebars.compile(readFileSync(new URL("templates/item.hbs", ROOT), "utf8"))(buildItemContext({ type: THOUGHT_TYPE, name: "b", img: "", system: thought("Боядейро") }))).window.document;
  assert.equal(item.querySelector("select[name='system.rule']").value, "boiadeiro");
  assert.equal(item.querySelectorAll(".disco-warn").length, 0);
});

// ── кнопки листа и бросок на заглушке Foundry ──
test("кнопки: деление, выбор мыслей, предел в три, употребить, красная проверка", async () => {
  const chat = [], warns = [];
  let answer = null, lastContent = "";
  globalThis.game = { items: { contents: [] }, settings: { get: () => ({}) }, user: { isGM: true } };
  globalThis.ui = { notifications: { warn: (m) => warns.push(m), info() {} } };
  globalThis.CONFIG = { sounds: {} };
  globalThis.ChatMessage = { getSpeaker: () => ({}), create: (m) => { chat.push(m); return m; } };
  let n = 0;
  globalThis.foundry = {
    utils: { deepClone: structuredClone, randomID: () => `id${n++}`, getRoute: (p) => p },
    applications: { api: { DialogV2: { wait: async (o) => { lastContent = o.content; return answer(o); } } } },
  };
  globalThis.fetch = async (p) => ({ json: async () => json(p.replace("modules/disco/", "")) });
  globalThis.Roll = class { dice = [{ results: [{ result: 6 }, { result: 6 }] }]; async evaluate() {} };
  const system = cop([{ ...thought("Механофил"), filled: 2 }], [cons("Сигареты")]);
  const actor = {
    name: "Лааз", img: "", isOwner: true, system, _source: { system }, items: { contents: [], get() {} },
    async update(u) { for (const [k, v] of Object.entries(u)) { const p = k.split("."); let o = this; while (p.length > 1) o = o[p.shift()]; o[p[0]] = v; } },
  };
  class Stub { constructor() { this.actor = actor; this.isEditable = true; } }
  const Sheet = makeCopSheet(Stub);
  const act = (name, dataset = {}) => Sheet.DEFAULT_OPTIONS.actions[name].call(sheet, {}, { dataset });
  const sheet = new Sheet();

  await act("tickThought", { itemId: "Механофил", n: "3" });
  assert.equal(actor.system.thoughts[0].status, "done");
  assert.match(chat.at(-1).content, /Мысль усвоена.*Механофил.*Техника \+1/s);

  answer = (o) => LIST.filter((t) => ["Боядейро", "Никаких гарантий", "Бомжекоп"].includes(t.name));
  await act("pickThought");
  assert.match(lastContent, /data-max="2"/);
  assert.equal(actor.system.thoughts.length, 3);
  await act("pickThought");
  assert.equal(actor.system.thoughts.length, 3);
  assert.match(warns.at(-1), /все заняты/);

  await act("endSession");
  assert.deepEqual(actor.system.thoughts.map((t) => t.filled), [3, 1, 1]);

  const boi = actor.system.thoughts[1];
  boi.filled = boi.size; boi.status = "done";
  await act("useItem", { itemId: "Сигареты" });
  assert.equal(actor.system.gear[0].quantity, 2, "в пачке было три применения");
  assert.equal(actor.system.gear[0].inEffect, true);
  assert.match(chat.at(-1).content, /Интеллект \+2 до конца сцены.*мысль «Боядейро»/);
  assert.equal(calc(actor.system).skills.logic.total, 5);

  answer = () => CONS.filter((c) => ["Сигареты", "Нозафед"].includes(c.name));
  await act("pickGear", { list: "consumables" });
  assert.deepEqual(actor.system.gear.map((g) => [g.name, g.quantity]), [["Сигареты", 5], ["Нозафед", 1]]);
  actor.system.thoughts[2] = thought("Никаких гарантий");
  answer = () => ({ difficulty: 6, mod: 0, advice: false, kind: "red", conds: [] });
  await rollSkill(actor, "logic");
  assert.equal(chat.at(-1).flags.disco.check.success, false);
  assert.match(chat.at(-1).content, /красная проверка провалена/);
});

test("реалы: окошко на листе, цены в описаниях вещей и расходников", () => {
  const sys = cop([], [cons("Нозафед")], { money: 17 });
  const doc = new JSDOM(Handlebars.compile(readFileSync(new URL("templates/cop.hbs", ROOT), "utf8"))(buildCopContext({ name: "X", img: "", sys, items: entriesAsItems(sys), editable: true }))).window.document;
  assert.equal(doc.querySelector(".disco-gear input[name='system.money']").value, "17");
  assert.match(doc.querySelector(".disco-gear .disco-row-name").title, /1 реал/);
  for (const d of [...json("data/gear.json"), ...CONS]) assert.match(d.system.text, /реал|не продаётся/, d.name);
});
