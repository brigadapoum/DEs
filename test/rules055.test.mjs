// 0.5.5: четыре вида проверок, тексты от первого лица, описание мысли на листе, трекер применений.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Handlebars from "handlebars";
import { JSDOM } from "jsdom";
import { usesTrack, refreshedTexts, blackTrackFor, computeCop, buildCopContext, entriesAsItems, entryFromDoc, CHECK_KINDS } from "../scripts/logic.mjs";
import { rollSkill, readRollForm, wireRollDialog } from "../scripts/roll.mjs";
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


const render = (sys) => new JSDOM(Handlebars.compile(readFileSync(new URL("templates/cop.hbs", ROOT), "utf8"))(buildCopContext({ name: "X", img: "", sys, items: entriesAsItems(sys), editable: true }))).window.document;

test("обычная проверка — по умолчанию; мысли про белые и красные её не трогают", async () => {
  assert.deepEqual(Object.keys(CHECK_KINDS), ["plain", "white", "red", "black"]);
  const sys = { ...base(), morale: { value: 1 }, thoughts: [{ id: "m", name: "Мазов", rule: "mazov", status: "done", size: 1, filled: 1 }] };
  const s = stage(sys, [1, 2, 1, 2]);
  s.dialog.answer = { difficulty: 10, mod: 0, kind: "plain", conds: [] };
  await rollSkill(s.actor, "logic");
  assert.match(s.chat[0].content, /Обычная проверка/);
  assert.equal(s.actor.system.morale.value, 1);
  s.dialog.answer.kind = "white";
  await rollSkill(s.actor, "logic");
  assert.equal(s.actor.system.morale.value, 3);
});

test("чёрная из окна навыка: без навыка и модификаторов, против 8, шкала — та, что на нуле", async () => {
  const s = stage({ ...base(), health: { value: 0 } }, [3, 4, 2]);
  s.dialog.answer = null;
  await rollSkill(s.actor, "logic");
  const dom = new JSDOM(`<form>${s.dialog.content}</form>`).window.document;
  wireRollDialog(dom);
  const f = dom.querySelector("form"), kind = dom.querySelector("[name=kind]");
  assert.equal(readRollForm(f).kind, "plain");
  kind.value = "black";
  kind.dispatchEvent(new dom.defaultView.Event("change", { bubbles: true }));
  assert.equal(dom.querySelector("[data-chance]").textContent, "42%");
  assert.equal(readRollForm(f).track, "health");
  s.dialog.answer = { ...readRollForm(f), mod: 5 };
  await rollSkill(s.actor, "logic");
  assert.match(s.chat[0].content, /Здоровье на нуле[\s\S]*Чёрная проверка[\s\S]*= 7/);
  assert.deepEqual(s.chat[0].flags.disco.black, { track: "health", success: false, end: 2 });
  const c = computeCop(base(), []);
  assert.deepEqual([blackTrackFor(c, "logic"), blackTrackFor(c, "shivers")], ["morale", "health"]);
});

test("тексты мыслей и вещей: без «ты» и второго лица, старые копии обновляются, правленные — нет", () => {
  const all = ["thoughts", "gear", "consumables"].flatMap((n) => json(`data/${n}.json`));
  const legacy = json("data/legacy-texts.json");
  const fresh = Object.fromEntries(all.map((d) => [d.name, d.system]));
  for (const d of all) for (const k of ["when", "text"]) {
    const t = d.system[k] ?? "";
    assert.doesNotMatch(t, /(^|[^а-яё])(ты|тебя|тебе|тобой|тво[а-яё]+|вы|вас|вами|[а-яё]+[её]шь(ся)?|[а-яё]+ишь(ся)?)(?![а-яё])/i, `${d.name}: ${t}`);
    for (const old of legacy[d.name]?.[k] ?? []) if (old !== t) assert.equal(refreshedTexts(d.name, { [k]: old }, fresh, legacy)[k], t);
  }
  const n = "Эстетика хардкора";
  assert.equal(refreshedTexts(n, { when: "Выбрал трудный честный путь, хотя был лёгкий.", text: "моё" }, fresh, legacy).when, fresh[n].when);
  assert.equal(refreshedTexts(n, { when: "Своё условие" }, fresh, legacy), null);
  assert.equal(refreshedTexts(n, fresh[n], fresh, legacy), null);
  assert.equal(refreshedTexts("Своя мысль", { when: "Решил" }, fresh, legacy), null);
});

test("описание мысли видно в шкафчике", () => {
  const sys = base();
  sys.thoughts = [entryFromDoc(json("data/thoughts.json")[0], "t").entry];
  assert.equal(render(sys).querySelector(".disco-thought-about").textContent, sys.thoughts[0].text);
});

test("трекер: деления снимаются при употреблении и правятся кликом; без упаковки — число", async () => {
  const cons = (n) => entryFromDoc(json("data/consumables.json").find((c) => c.name === n), n).entry;
  assert.deepEqual([usesTrack("Сигареты", { quantity: 2 }), usesTrack("Сигареты", { quantity: 4 })].map((u) => [u.left, u.total]), [[2, 3], [4, 6]]);
  assert.deepEqual([usesTrack("Сигареты", { quantity: 0 }).left, usesTrack("Еда", { quantity: 3 }), usesTrack("Сигареты", { quantity: 20 })], [0, null, null]);
  const s = stage({ ...base(), gear: [cons("Друамин"), cons("Еда")] }, []);
  const on = () => render(s.actor.system).querySelectorAll(".disco-uses .is-on").length;
  assert.equal(on(), 3);
  assert.equal(render(s.actor.system).querySelector(".disco-qty").textContent, "×1");
  await s.act("useItem", { itemId: "Друамин" });
  assert.equal(on(), 2);
  await s.act("tickUses", { itemId: "Друамин", n: "3" });
  assert.equal(on(), 3);
});
