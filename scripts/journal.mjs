// Журнал приключения из файла: мастер выбирает .json, модуль кладёт журнал в мир. Самих текстов в модуле нет —
// репозиторий открытый, а журнал видит только мастер.
import { MODULE_ID } from "./logic.mjs";

/** Проверить файл журнала. → { journal } или { error }. */
export function readJournalFile(text) {
  let data;
  try { data = JSON.parse(text); } catch { return { error: "файл не читается: это не JSON" }; }
  const j = data?.journal;
  if (data?.disco !== "journal" || !j?._id || !Array.isArray(j.pages) || !j.pages.length) return { error: "это не журнал Disco" };
  if (j.pages.some((p) => !p?._id || !p.name || p.type !== "text")) return { error: "в файле испорчен один из листов" };
  return { journal: j };
}

/** Что сделать с журналом, который уже есть в мире: обновить свои листы, добавить новые, чужие не трогать. */
export function planUpdate(existingPageIds, journal) {
  const have = new Set(existingPageIds);
  const inFile = new Set(journal.pages.map((p) => p._id));
  return {
    update: journal.pages.filter((p) => have.has(p._id)).map(({ _id, name, category, sort, text }) => ({ _id, name, category, sort, "text.content": text.content })),
    create: journal.pages.filter((p) => !have.has(p._id)),
    extra: [...have].filter((id) => !inFile.has(id)).length,
  };
}

function pickJson() {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.style.display = "none";
    document.body.append(input);
    const done = (f) => { input.remove(); resolve(f); };
    input.addEventListener("change", () => done(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => done(null));
    input.click();
  });
}

/** Загрузить журнал из текста файла в мир. Возвращает журнал или null. */
export async function importJournal(text) {
  if (!game.user.isGM) return null;
  const { journal, error } = readJournalFile(text);
  if (error) { ui.notifications.error(`Disco: журнал не загружен — ${error}.`); return null; }
  const old = game.journal.get(journal._id);
  if (!old) {
    // keepId: ссылки между листами держатся на их номерах.
    const doc = await JournalEntry.implementation.create({ ...journal, ownership: { default: 0 } }, { keepId: true });
    if (doc) ui.notifications.info(`Disco: журнал «${doc.name}» в мире, листов: ${journal.pages.length}. Видит его только мастер.`);
    return doc ?? null;
  }
  const plan = planUpdate(old.pages.map((p) => p.id), journal);
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: "Журнал уже есть", icon: "fa-solid fa-book" },
    classes: ["disco", "disco-dialog"],
    content: `<p>Листов обновится: ${plan.update.length}, добавится: ${plan.create.length}.</p><p>Правки, сделанные в этих листах прямо в Foundry, заменятся текстом из файла.${plan.extra ? ` Ваши собственные листы (${plan.extra}) останутся.` : ""}</p>`,
    rejectClose: false,
  });
  if (!ok) return null;
  const cats = (journal.categories ?? []).filter((c) => old.categories && !old.categories.has(c._id));
  if (cats.length) await old.createEmbeddedDocuments("JournalEntryCategory", cats, { keepId: true });
  if (plan.update.length) await old.updateEmbeddedDocuments("JournalEntryPage", plan.update);
  if (plan.create.length) await old.createEmbeddedDocuments("JournalEntryPage", plan.create, { keepId: true });
  ui.notifications.info(`Disco: журнал «${old.name}» обновлён.`);
  return old;
}

export function registerJournal() {
  Hooks.on("renderJournalDirectory", (app, html) => {
    if (!game.user.isGM) return;
    const el = html instanceof HTMLElement ? html : html?.[0];
    if (!el || el.querySelector(".disco-journal-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "disco-journal-btn";
    btn.innerHTML = `<i class="fa-solid fa-book"></i> Журнал Disco из файла`;
    btn.addEventListener("click", async () => {
      const file = await pickJson();
      if (!file) return;
      try { (await importJournal(await file.text()))?.sheet?.render(true); }
      catch (err) { console.error(`${MODULE_ID} | журнал`, err); ui.notifications.error("Disco: журнал не загрузился, подробности в консоли (F12)."); }
    });
    const row = document.createElement("div");
    row.className = "disco-dir-row";
    row.append(btn);
    const actions = el.querySelector(".header-actions") ?? el.querySelector(".directory-header");
    if (actions) actions.append(row); else el.prepend(row);
  });
}
