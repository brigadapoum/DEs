import assert from "node:assert/strict";
import { test } from "node:test";
import { readJournalFile, planUpdate, importJournal } from "../scripts/journal.mjs";

const page = (id, name, content = "<p>x</p>") => ({ _id: id, name, type: "text", sort: 1, category: "c", text: { format: 1, content } });
const file = (pages) => ({ disco: "journal", version: 1, journal: { _id: "j", name: "Дело", pages, categories: [{ _id: "c", name: "Сцены" }] } });

test("файл журнала: разбор и понятные ошибки", () => {
  assert.equal(readJournalFile(JSON.stringify(file([page("a", "Сцена")]))).journal.name, "Дело");
  for (const bad of ["{", "{}", JSON.stringify(file([])), JSON.stringify(file([{ name: "без id", type: "text" }]))]) assert.ok(readJournalFile(bad).error);
});

test("загрузка: новый журнал с теми же номерами, повторная — обновляет и не трогает чужое", async () => {
  const log = [];
  let old = null, answer = true;
  globalThis.game = { user: { isGM: true }, journal: { get: () => old } };
  globalThis.ui = { notifications: { info() {}, error: (m) => log.push(["error", m]) } };
  globalThis.JournalEntry = { implementation: { create: async (d, o) => { log.push(["create", d.pages.length, d.ownership.default, o.keepId]); return d; } } };
  globalThis.foundry = { applications: { api: { DialogV2: { confirm: async () => answer } } } };
  await importJournal(JSON.stringify(file([page("a", "А")])));
  assert.deepEqual(log.pop(), ["create", 1, 0, true]);
  old = { name: "Дело", pages: [{ id: "a" }, { id: "own" }], categories: new Map([["c", 1]]), updateEmbeddedDocuments: async (t, l) => log.push(["upd", l.map((x) => x._id)]), createEmbeddedDocuments: async (t, l) => log.push(["new", t, l.map((x) => x._id)]) };
  const next = file([page("a", "А", "<p>новое</p>"), page("b", "Б")]);
  await importJournal(JSON.stringify(next));
  assert.deepEqual(log, [["upd", ["a"]], ["new", "JournalEntryPage", ["b"]]]);
  assert.equal(planUpdate(["a", "own"], next.journal).extra, 1);
  answer = false; log.length = 0;
  assert.equal(await importJournal(JSON.stringify(next)), null);
  assert.equal(log.length, 0);
});
