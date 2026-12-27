// Сцена дела Disco — слой 1920×1080 поверх холста Foundry (как сцена корабля в MyMothership).
// Данные сцены — во флаге disco.case (см. case-logic.mjs). Правит только мастер; игроки видят открытое.
// Задник во весь экран; сверху диско-шар и лента времени; слева домофон, в центре пять рамок для арта, справа удостоверения по два в ряд и вырезка.
import { MODULE_ID, COP_TYPE, computeCop, entriesAsItems } from "./logic.mjs";
import { STAGE, CARDS, normCase, musicHtml, neighbourTrack, caseStageHtml, fitStage, shiftTime, fitArt, hhmm, parseTime, trimSlots, placeCop, DAY, DEADLINE_COLORS, ID_CARD, CASE_ART } from "./case-logic.mjs";
import { fileToDataUrl, pickFiles } from "./files.mjs";

const FLAG = "case";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isCase = (scene) => !!scene?.getFlag?.(MODULE_ID, FLAG);
const dataOf = (scene) => normCase(scene?.getFlag?.(MODULE_ID, FLAG));
const cardDef = (id) => CARDS.find((c) => c.id === id);
const Dialog = () => foundry.applications.api.DialogV2;
const FP = () => foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;

// ---------- данные ----------

/** Изменить данные текущей сцены дела: fn получает копию и меняет её. Только мастер. */
async function change(fn) {
  const scene = canvas?.scene;
  if (!isCase(scene) || !game.user.isGM) return;
  const data = dataOf(scene);
  fn(data);
  await scene.setFlag(MODULE_ID, FLAG, data);
}

/** Места удостоверений: выбранные мастером актёры или, по умолчанию, копы игроков. "" — пустое место. */
function copSlots(data) {
  const ids = data.cops ?? game.actors.filter((a) => a.type === COP_TYPE && a.hasPlayerOwner).map((a) => a.id);
  return trimSlots(ids.map((id) => (game.actors.has(id) ? id : "")));
}

/** Данные удостоверений по местам; пустое место — null. */
function copList(data) {
  return copSlots(data).map((id) => game.actors.get(id) ?? null).map((a) => {
    if (!a) return null;
    let health = { max: 0, value: 0 }, morale = { max: 0, value: 0 };
    if (a.type === COP_TYPE) {
      try {
        const c = computeCop(a.system, entriesAsItems(a.system));
        health = c.health; morale = c.morale;
      } catch (err) { console.warn(`${MODULE_ID} | не посчитал копа ${a.name}`, err); }
    }
    return { id: a.id, name: a.name, img: a.img, rank: a.type === COP_TYPE ? a.system.rank : "", health, morale };
  });
}

// ---------- сцена ----------

/** Новая сцена дела: пустой холст под слоем, данные по умолчанию. */
export async function createCaseScene() {
  if (!game.user.isGM) return null;
  const scene = await Scene.create({
    name: "Сцена дела",
    navName: "Дело",
    navigation: true,
    width: STAGE.w, height: STAGE.h, padding: 0,
    backgroundColor: "#0E1315",
    grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100 },
    tokenVision: false,
    fog: { exploration: false },
    flags: { [MODULE_ID]: { [FLAG]: normCase({}) } },
  });
  await scene?.view();
  ui.notifications.info("Disco: сцена дела создана. Переименуйте её под дело; всё остальное — прямо на экране.");
  return scene;
}

/** Картинки, которые мастер поставил сам: { ball, notebook }. */
const ownArt = () => game.settings.get(MODULE_ID, "caseArt") ?? {};

/** Адреса картинок сцены: из модуля, шар и книжка — свои, если мастер загрузил. */
function caseArt() {
  const own = ownArt();
  const base = Object.fromEntries(Object.entries(CASE_ART).map(([k, v]) => [k, foundry.utils.getRoute(v)]));
  return { ...base, ...(own.ball && { ball: own.ball }), ...(own.notebook && { notebook: own.notebook }) };
}

// ---------- музыка ----------
// Плейлист привязан к сцене обычным полем Foundry «Плейлист» (scene.playlist), у каждой сцены дела — свой.

function musicContext() {
  const pl = canvas?.scene?.playlist ?? null;
  const sound = pl?.sounds.find((x) => x.playing);
  return { name: pl?.name ?? "", exists: !!pl, isGM: game.user.isGM, canControl: !!pl && (game.user.isGM || pl.isOwner), playing: !!sound, track: sound?.name ?? "", count: pl?.sounds.size ?? 0 };
}

function fillMusic() {
  const el = root?.querySelector(".dc-player");
  if (el) el.innerHTML = musicHtml(musicContext());
}

const playOrder = (pl) => (pl.playbackOrder?.length ? pl.playbackOrder : pl.sounds.contents.map((x) => x.id));

async function musicStart(pl) {
  if (!pl.sounds.size) return;
  // «Звуковая панель» сама по кнопке не играет — включаем первый трек.
  if (pl.mode === CONST.PLAYLIST_MODES.DISABLED) return pl.playSound(pl.sounds.get(playOrder(pl)[0]));
  return pl.playAll();
}

async function musicAction(kind) {
  const pl = canvas?.scene?.playlist;
  if (!pl || !(game.user.isGM || pl.isOwner)) return;
  const current = pl.sounds.find((x) => x.playing);
  if (kind === "toggle") return current ? pl.stopAll() : musicStart(pl);
  if (pl.mode === CONST.PLAYLIST_MODES.SIMULTANEOUS) return ui.notifications.info("Disco: в этом плейлисте все треки играют одновременно — переключать нечего.");
  const id = neighbourTrack(playOrder(pl), current?.id, kind === "next" ? 1 : -1);
  if (!id) return;
  if (current && pl.mode === CONST.PLAYLIST_MODES.DISABLED) await pl.stopAll();
  return pl.playSound(pl.sounds.get(id));
}

/** Мастер открыл сцену дела, а в мире тишина — запустить её плейлист. */
async function musicAutostart() {
  if (!isCase(canvas?.scene) || game.user !== game.users.activeGM) return;
  const pl = canvas.scene.playlist;
  if (!pl || game.playlists.some((p) => p.playing)) return;
  await musicStart(pl);
}

async function pickPlaylist() {
  const scene = canvas.scene;
  const list = [...game.playlists].sort((a, b) => a.name.localeCompare(b.name, "ru"));
  const cur = scene.playlist?.id ?? list[0]?.id;
  const rows = list.map((p) => `<label><input type="radio" name="pl" value="${p.id}" ${p.id === cur ? "checked" : ""}><b>${esc(p.name)}</b><span class="k">треков: ${p.sounds.size}</span></label>`).join("");
  const res = await Dialog().wait({
    window: { title: "Плейлист сцены", icon: "fa-solid fa-music" },
    classes: ["disco", "disco-dialog", "disco-case-dialog"],
    content: `<p class="disco-small">Этот плейлист играет на сцене дела: кнопки — на ленте времени. Когда мастер открывает сцену и в мире тихо, он запускается сам. Треки добавляются во вкладке «Плейлисты».</p><div class="dc-pick-list">${rows || "<i>в мире пока нет плейлистов</i>"}</div>`,
    rejectClose: false,
    buttons: [
      ...(list.length ? [{ action: "ok", label: "Привязать", icon: "fa-solid fa-check", default: true, callback: (e, b) => ({ id: b.form.elements.pl.value }) }] : []),
      { action: "new", label: "Создать пустой", icon: "fa-solid fa-plus" },
      ...(scene.playlist ? [{ action: "none", label: "Отвязать", icon: "fa-solid fa-link-slash" }] : []),
      { action: "cancel", label: "Отмена" },
    ],
  });
  let id;
  if (res === "new") id = (await Playlist.create({ name: scene.name, mode: CONST.PLAYLIST_MODES.SEQUENTIAL }))?.id;
  else if (res === "none") id = null;
  else if (res?.id) id = res.id;
  if (id === undefined || id === (scene.playlist?.id ?? null)) return;
  const old = scene.playlist, wasPlaying = !!old?.playing;
  if (wasPlaying) await old.stopAll();
  await scene.update({ playlist: id });
  const next = id ? game.playlists.get(id) : null;
  if (wasPlaying && next) await musicStart(next);
}

// ---------- слой ----------

let root = null;

/** Свободное место между панелями Foundry. */
function freeArea() {
  const W = window.innerWidth, H = window.innerHeight;
  const area = { left: 0, top: 0, right: W, bottom: H };
  const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return b.width && b.height ? b : null; };
  const left = r("#ui-left") ?? r("#controls");
  if (left && left.right < W * 0.4) area.left = left.right;
  const right = r("#sidebar") ?? r("#ui-right");
  if (right && right.left > W * 0.6) area.right = right.left;
  const nav = r("#navigation") ?? r("#scene-navigation");
  if (nav && nav.bottom < H * 0.3 && nav.left < W / 2 && nav.right > area.left + 40 && nav.width > W * 0.3) area.top = nav.bottom;
  const pad = 6;
  return { left: area.left + pad, top: area.top + pad, right: area.right - pad, bottom: area.bottom - pad };
}

function mount() {
  if (root?.isConnected) return root;
  root = document.createElement("div");
  root.id = "disco-case";
  root.setAttribute("aria-label", "Сцена дела");
  const ui = document.getElementById("interface");
  const board = document.getElementById("board");
  const zi = parseInt(ui ? getComputedStyle(ui).zIndex : "", 10);
  const zb = parseInt(board ? getComputedStyle(board).zIndex : "", 10);
  root.style.zIndex = String(Number.isFinite(zi) ? zi : (Number.isFinite(zb) ? zb : 0) + 1);
  if (ui?.parentElement) ui.parentElement.insertBefore(root, ui);
  else document.body.appendChild(root);
  root.addEventListener("click", onClick);
  root.addEventListener("change", onChange);
  root.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("input[data-case-field]")) e.target.blur(); });
  root.addEventListener("dragover", onDragOver);
  root.addEventListener("dragleave", (e) => e.target.closest?.(".dc-card, .dc-id")?.classList.remove("is-drop"));
  root.addEventListener("drop", onDrop);
  root.addEventListener("wheel", (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  return root;
}

let lastHtml = "";
function unmount() { root?.remove(); root = null; lastHtml = ""; }

export function render() {
  const scene = canvas?.scene;
  if (!isCase(scene)) return unmount();
  mount();
  const html = caseStageHtml(scene.getFlag(MODULE_ID, FLAG), { isGM: game.user.isGM, cops: copList(dataOf(scene)), art: caseArt(), own: ownArt() });
  // Ничего не изменилось — не перерисовывать: пересборка слоя моргает картинками.
  if (html === lastHtml && root.firstElementChild) return relayout();
  lastHtml = html;
  // Сохранить фокус в поле подписи, чтобы перерисовка не выбивала мастера из ввода.
  const active = document.activeElement;
  const field = active?.matches?.("input[data-case-field]") ? active.dataset.caseField : null;
  const sel = field ? [active.selectionStart, active.selectionEnd] : null;
  root.innerHTML = html;
  fitArt(root);
  fillMusic();
  relayout();
  if (field) {
    const el = root.querySelector(`input[data-case-field="${field}"]`);
    if (el) { el.focus(); try { el.setSelectionRange(...sel); } catch { /* не текстовое поле */ } }
  }
}

function relayout() {
  const stage = root?.querySelector(".dc-stage");
  if (!stage) return;
  const l = fitStage(freeArea(), STAGE);
  stage.style.transform = `scale(${l.scale})`;
  stage.style.left = `${l.left}px`;
  stage.style.top = `${l.top}px`;
}

// ---------- действия мастера ----------

function pickImage(current, cb) {
  new (FP())({ type: "image", current: current || "", callback: cb }).render({ force: true });
}

async function chooseActor(title, hint, skip = []) {
  const actors = [...game.actors].filter((a) => !skip.includes(a.id)).sort((a, b) => (a.type === COP_TYPE) === (b.type === COP_TYPE) ? a.name.localeCompare(b.name, "ru") : a.type === COP_TYPE ? -1 : 1);
  if (!actors.length) { ui.notifications.warn(skip.length ? "Disco: все актёры мира уже на экране." : "Disco: в мире нет актёров."); return null; }
  const rows = actors.map((a, i) => `<label><input type="radio" name="actor" value="${a.id}" ${i ? "" : "checked"}><img src="${esc(a.img)}" alt=""><b>${esc(a.name)}</b><span class="k">${a.type === COP_TYPE ? "коп" : esc(a.type)}</span></label>`).join("");
  return Dialog().wait({
    window: { title, icon: "fa-solid fa-user" },
    classes: ["disco", "disco-dialog", "disco-case-dialog"],
    content: `<p class="disco-small">${hint}</p><div class="dc-pick-list">${rows}</div>`,
    rejectClose: false,
    buttons: [
      { action: "ok", label: "Выбрать", icon: "fa-solid fa-check", default: true, callback: (e, b) => game.actors.get(b.form.elements.actor.value) ?? null },
      { action: "cancel", label: "Отмена" },
    ],
  });
}

function putActor(id, actor) {
  if (!actor) return;
  return change((d) => {
    const c = d.cards[id];
    c.src = actor.img || "";
    if (!c.title) c.title = actor.name;
  });
}

async function editCops() {
  const d = dataOf(canvas.scene);
  const current = new Set(copSlots(d).filter(Boolean));
  const actors = [...game.actors].sort((a, b) => (a.type === COP_TYPE) === (b.type === COP_TYPE) ? a.name.localeCompare(b.name, "ru") : a.type === COP_TYPE ? -1 : 1);
  const rows = actors.map((a) => `<label><input type="checkbox" name="a-${a.id}" ${current.has(a.id) ? "checked" : ""}><img src="${esc(a.img)}" alt=""><b>${esc(a.name)}</b><span class="k">${a.type === COP_TYPE ? (a.hasPlayerOwner ? "коп игрока" : "коп") : esc(a.type)}</span></label>`).join("");
  const res = await Dialog().wait({
    window: { title: "Удостоверения", icon: "fa-solid fa-id-card" },
    classes: ["disco", "disco-dialog", "disco-case-dialog"],
    content: `<p class="disco-small">Отметьте, чьи удостоверения висят справа, по два в ряд (до шести). Пять и шесть встанут третьим рядом, помельче. Подойдёт любой персонаж, не только коп. У копов на удостоверении клетки Здоровья и Морали. ${d.cops ? "" : "Сейчас — автоматически: копы игроков."}</p><div class="dc-pick-list">${rows || "<i>в мире нет актёров</i>"}</div>`,
    rejectClose: false,
    buttons: [
      { action: "ok", label: "Сохранить", icon: "fa-solid fa-check", default: true, callback: (e, b) => actors.filter((a) => b.form.elements[`a-${a.id}`]?.checked).map((a) => a.id) },
      { action: "auto", label: "Авто: копы игроков", icon: "fa-solid fa-wand-magic-sparkles" },
      { action: "cancel", label: "Отмена" },
    ],
  });
  if (res === "auto") return change((x) => { x.cops = null; });
  if (Array.isArray(res)) {
    if (res.length > ID_CARD.max) ui.notifications.warn("Disco: удостоверений помещается до шести — лишние не покажутся.");
    // Кто уже висит — остаётся на своём месте, новые встают на свободные.
    let slots = copSlots(d).map((id) => (res.includes(id) ? id : ""));
    for (const id of res) if (!slots.includes(id)) slots = placeCop(slots, id) ?? slots;
    return change((x) => { x.cops = trimSlots(slots); });
  }
}

/** Актёр из мира → на удостоверение. */
function putCop(actor, slot = -1) {
  if (!actor) return;
  if (!game.actors.has(actor.id)) return ui.notifications.warn("Disco: сначала добавьте персонажа в мир.");
  const slots = copSlots(dataOf(canvas.scene));
  if (slots.includes(actor.id)) return ui.notifications.info(`Disco: ${actor.name} уже на экране.`);
  const next = placeCop(slots, actor.id, slot);
  if (!next) return ui.notifications.warn("Disco: удостоверений помещается до шести.");
  return change((x) => { x.cops = next; });
}

/** Выбрать картинку шара или книжки на компьютере → сохранить в мире, видна всем и на всех сценах дела. */
async function loadOwnArt(key) {
  const [file] = await pickFiles({ multiple: false });
  if (!file) return;
  try {
    const url = await fileToDataUrl(file, 340);
    await game.settings.set(MODULE_ID, "caseArt", { ...ownArt(), [key]: url });
  } catch (err) {
    console.warn(`${MODULE_ID} | не прочитал ${file.name}`, err);
    ui.notifications.error(`Disco: не удалось прочитать картинку «${file.name}».`);
  }
}

/** Снять свою картинку шара или книжки: вернётся рисунок из модуля, вторая картинка остаётся. */
function clearOwnArt(key) {
  const { [key]: _, ...rest } = ownArt();
  return game.settings.set(MODULE_ID, "caseArt", rest);
}

/** Заменить свои картинки или вернуть рисунки из модуля. */
async function editDecor() {
  const own = ownArt();
  const res = await Dialog().wait({
    window: { title: "Шар и записная книжка", icon: "fa-solid fa-images" },
    classes: ["disco", "disco-dialog", "disco-case-dialog"],
    content: `<p class="disco-small">В модуле — свои рисунки. Можно поставить другие: PNG или WebP с прозрачным фоном, с компьютера. Они сохранятся в мире и будут на всех сценах дела.</p>
      <p class="disco-small">Сейчас: шар — ${own.ball ? "свой" : "из модуля"}, книжка — ${own.notebook ? "своя" : "из модуля"}.</p>`,
    rejectClose: false,
    buttons: [
      { action: "ball", label: "Шар…", icon: "fa-solid fa-globe", default: true, callback: () => loadOwnArt("ball") },
      { action: "notebook", label: "Книжка…", icon: "fa-solid fa-book", callback: () => loadOwnArt("notebook") },
      ...(own.ball || own.notebook ? [{ action: "reset", label: "Вернуть из модуля", icon: "fa-solid fa-rotate-left" }] : []),
      { action: "cancel", label: "Отмена" },
    ],
  });
  if (res === "reset") return game.settings.set(MODULE_ID, "caseArt", {});
}

async function editDeadlines() {
  const d = dataOf(canvas.scene);
  const rows = [0, 1, 2, 3].map((i) => {
    const x = d.deadlines[i] ?? { label: "", m: null };
    return `<div class="dc-dl-row"><input type="text" name="l${i}" value="${esc(x.label)}" placeholder="например: Капитан ждёт ответов"><input type="text" name="t${i}" value="${x.label ? hhmm(x.m) : ""}" placeholder="12:40"></div>`;
  }).join("");
  const res = await Dialog().wait({
    window: { title: "Сроки на шкале дня", icon: "fa-solid fa-flag" },
    classes: ["disco", "disco-dialog", "disco-case-dialog"],
    content: `<p class="disco-small">До четырёх флажков на шкале ${hhmm(DAY.start)}–${hhmm(DAY.end)}. Пустая строка — без флажка.</p>${rows}`,
    rejectClose: false,
    buttons: [
      { action: "ok", label: "Сохранить", icon: "fa-solid fa-check", default: true, callback: (e, b) => [0, 1, 2, 3].map((i) => ({
        label: b.form.elements[`l${i}`].value.trim(), m: parseTime(b.form.elements[`t${i}`].value), color: DEADLINE_COLORS[i],
      })) },
      { action: "cancel", label: "Отмена" },
    ],
  });
  if (!Array.isArray(res)) return;
  const bad = res.filter((x) => x.label && x.m === null);
  if (bad.length) ui.notifications.warn(`Disco: не понял время у «${bad[0].label}» — пишите как 12:40.`);
  return change((x) => { x.deadlines = res.filter((r) => r.label && r.m !== null); });
}

async function promptText(title, label, value, placeholder = "") {
  return Dialog().prompt({
    window: { title },
    classes: ["disco", "disco-dialog", "disco-case-dialog"],
    content: `<label class="disco-small">${esc(label)}</label><input name="v" type="text" value="${esc(value)}" placeholder="${esc(placeholder)}" style="width: 100%" autofocus>`,
    ok: { label: "Сохранить", callback: (e, b) => b.form.elements.v.value },
    rejectClose: false,
  });
}

async function editList() {
  const c = dataOf(canvas.scene).cards.list;
  const res = await Dialog().prompt({
    window: { title: "Строки карточки", icon: "fa-solid fa-list" },
    classes: ["disco", "disco-dialog", "disco-case-dialog"],
    content: `<p class="disco-small">Каждая строка — отдельная кнопка (до девяти). Пустая строка показывается как «—».</p><textarea name="v">${esc(c.lines.join("\n"))}</textarea>`,
    ok: { label: "Сохранить", callback: (e, b) => b.form.elements.v.value },
    rejectClose: false,
  });
  if (typeof res !== "string") return;
  const lines = res.replace(/\s+$/, "").split("\n").slice(0, 9);
  return change((d) => { d.cards.list.lines = lines.length ? lines : [""]; });
}

async function editPaper() {
  const c = dataOf(canvas.scene).cards.paper;
  const res = await Dialog().wait({
    window: { title: "Вырезка", icon: "fa-solid fa-newspaper" },
    classes: ["disco", "disco-dialog", "disco-case-dialog"],
    content: `<div class="dc-dl-row" style="grid-template-columns: 1fr 1fr"><input type="text" name="city" value="${esc(c.city)}" placeholder="город" aria-label="Слева над названием"><input type="text" name="issue" value="${esc(c.issue)}" placeholder="выпуск" aria-label="Справа над названием"></div>
      <label class="disco-small">Название газеты</label><input name="mast" type="text" value="${esc(c.mast)}" style="width: 100%">
      <label class="disco-small">Заголовок</label><textarea name="head" style="min-height: 80px">${esc(c.head)}</textarea>`,
    rejectClose: false,
    buttons: [
      { action: "ok", label: "Сохранить", icon: "fa-solid fa-check", default: true, callback: (e, b) => ({ mast: b.form.elements.mast.value, head: b.form.elements.head.value, city: b.form.elements.city.value, issue: b.form.elements.issue.value }) },
      { action: "cancel", label: "Отмена" },
    ],
  });
  if (res && typeof res === "object") return change((d) => { d.cards.paper.mast = res.mast; d.cards.paper.head = res.head.trim(); d.cards.paper.city = res.city.trim(); d.cards.paper.issue = res.issue.trim(); });
}

// ---------- арт крупно ----------

/** Что открывать крупно с карточки: у газеты подпись — её заголовок. */
function cardArt(d, id) {
  const c = d.cards[id], paper = cardDef(id)?.kind === "paper";
  return { id, src: c.src, title: paper ? c.head : c.title, sub: paper ? "" : c.sub };
}

/** Мастер: открыть картинку крупно на экранах всех игроков. */
async function showToPlayers({ id, src, title, sub }) {
  if (!src) return;
  await canvas.scene?.setFlag(MODULE_ID, "caseShow", { id, src, title, sub, t: Date.now() });
  ui.notifications.info("Disco: картинка открыта на экранах игроков.");
}

let lb = null;
function closeLightbox() { lb?.remove(); lb = null; document.removeEventListener("keydown", onLbKey, true); }
function onLbKey(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeLightbox(); } }

function openLightbox({ id, src, title, sub }) {
  if (!src) return;
  closeLightbox();
  lb = document.createElement("div");
  lb.id = "disco-case-lightbox";
  lb.setAttribute("role", "dialog");
  lb.setAttribute("aria-label", title || "Арт");
  lb.innerHTML = `<div class="hint">клик вокруг — закрыть · Esc</div><figure><img src="${esc(src)}" alt="${esc(title)}"><figcaption><span>${esc(title)}</span><span class="s">${esc(sub)}</span>
    ${game.user.isGM ? `<button type="button" data-lb="share">Показать всем</button>` : ""}<button type="button" data-lb="close" aria-label="Закрыть">×</button></figcaption></figure>`;
  // Маленькая картинка тоже растягивается на экран: ширина считается из её пропорций (см. case.css).
  const big = lb.querySelector("img");
  const size = () => { if (big.naturalWidth) big.style.setProperty("--r", String(big.naturalWidth / big.naturalHeight)); };
  size();
  big.addEventListener("load", size, { once: true });
  lb.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("figcaption")) return;
    e.preventDefault(); e.stopPropagation(); closeLightbox();
  }, true);
  lb.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-lb]");
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.lb === "share") {
      await showToPlayers({ id, src, title, sub });
      b.textContent = "Показано"; b.disabled = true;
      return;
    }
    closeLightbox();
  });
  document.addEventListener("keydown", onLbKey, true);
  document.body.appendChild(lb);
}

// ---------- события слоя ----------

async function onClick(event) {
  const btn = event.target.closest("[data-case]");
  if (!btn || btn.disabled) return;
  event.preventDefault();
  event.stopPropagation();
  const id = btn.dataset.id;
  const d = dataOf(canvas.scene);
  const act = btn.dataset.case;
  if (act === "zoom") return openLightbox(cardArt(d, id));
  if (act === "cop") {
    const actor = game.actors.get(btn.dataset.actor);
    if (actor?.testUserPermission(game.user, "OBSERVER")) return actor.sheet.render(true);
    if (actor?.img) return openLightbox({ id: actor.id, src: actor.img, title: actor.name, sub: "" });
    return;
  }
  if (act === "music-prev" || act === "music-toggle" || act === "music-next") return musicAction(act.slice(6));
  if (!game.user.isGM) return;
  switch (act) {
    case "music-pick": return pickPlaylist();
    case "toggle": return change((x) => { x.cards[id].shown = !x.cards[id].shown; });
    case "pick": return pickImage(d.cards[id].src, (path) => change((x) => { x.cards[id].src = path; }));
    case "show": return showToPlayers(cardArt(d, id));
    case "clear": return change((x) => { x.cards[id].src = ""; });
    case "list-edit": return editList();
    case "paper-edit": return editPaper();
    case "time-back": return change((x) => { x.now = shiftTime(x.now, -30); });
    case "time-fwd": return change((x) => { x.now = shiftTime(x.now, 30); });
    case "time-set": {
      const v = await promptText("Время дела", `Время (${hhmm(DAY.start)}–${hhmm(DAY.end)})`, hhmm(d.now), "10:40");
      if (v === null || v === undefined) return;
      const m = parseTime(v);
      if (m === null) return ui.notifications.warn("Disco: пишите время как 10:40.");
      return change((x) => { x.now = shiftTime(m, 0); });
    }
    case "day": {
      const v = await promptText("День", "Подпись рядом со временем", d.day, "День 1 · морось");
      if (typeof v === "string") return change((x) => { x.day = v.trim(); });
      return;
    }
    case "deadlines": return editDeadlines();
    case "cops": return editCops();
    case "cop-add": return putCop(await chooseActor("Персонаж на удостоверение", "Портрет, имя, архетип и клетки подтянутся с персонажа. Можно и перетащить актёра из списка прямо на удостоверение.", copSlots(d)), Number(btn.dataset.slot));
    case "cop-clear": {
      const slots = copSlots(d);
      slots[Number(btn.dataset.slot)] = "";
      return change((x) => { x.cops = trimSlots(slots); });
    }
    case "own-art": return loadOwnArt(btn.dataset.art);
    case "own-art-clear": return clearOwnArt(btn.dataset.art);
    case "decor": return editDecor();
    case "bg": return pickImage(d.bg, (path) => change((x) => { x.bg = path; }));
  }
}

function onChange(event) {
  const el = event.target.closest?.("input[data-case-field]");
  if (!el || !game.user.isGM) return;
  const [id, key] = el.dataset.caseField.split(".");
  if (!cardDef(id) || !["title", "sub"].includes(key)) return;
  const value = el.value;
  change((x) => { x.cards[id][key] = value; });
}

function onDragOver(event) {
  if (!game.user.isGM) return;
  const card = event.target.closest?.('.dc-card[data-kind="photo"]');
  const cops = event.target.closest?.(".dc-cops");
  if (!card && !cops) return;
  event.preventDefault();
  (card ?? event.target.closest(".dc-id"))?.classList.add("is-drop");
}

async function onDrop(event) {
  root?.querySelectorAll(".is-drop").forEach((el) => el.classList.remove("is-drop"));
  if (!game.user.isGM) return;
  const card = event.target.closest?.('.dc-card[data-kind="photo"]');
  const cops = event.target.closest?.(".dc-cops");
  if (!card && !cops) return;
  event.preventDefault();
  event.stopPropagation();
  const TE = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
  const data = TE.getDragEventData(event);
  if (data?.type !== "Actor") return ui.notifications.warn("Disco: перетащите актёра из списка актёров.");
  const actor = await Actor.implementation.fromDropData(data);
  if (!actor) return;
  if (card) return putActor(card.dataset.card, actor);
  return putCop(actor, Number(event.target.closest?.(".dc-id")?.dataset.slot ?? -1));
}

// ---------- подключение ----------

export function registerCase() {
  Hooks.once("init", () => {
    // Свои картинки шара и книжки (data:-адреса): { ball, notebook }. Пусто — рисунки из модуля.
    game.settings.register(MODULE_ID, "caseArt", { scope: "world", config: false, type: Object, default: {}, onChange: () => render() });
  });
  Hooks.on("canvasReady", () => { render(); musicAutostart().catch((err) => console.warn(`${MODULE_ID} | музыка сцены`, err)); });
  for (const h of ["updatePlaylist", "deletePlaylist", "createPlaylistSound", "updatePlaylistSound", "deletePlaylistSound"]) Hooks.on(h, fillMusic);
  Hooks.on("canvasTearDown", () => { unmount(); closeLightbox(); });
  Hooks.on("updateScene", (scene, diff) => {
    if (scene.id !== canvas?.scene?.id) return;
    // Повторный показ той же картинки меняет только время, поэтому саму картинку берём со сцены, а не из изменений.
    const show = foundry.utils.hasProperty(diff, `flags.${MODULE_ID}.caseShow`) ? scene.getFlag(MODULE_ID, "caseShow") : null;
    if (show?.src && !game.user.isGM) openLightbox(show);
    if (foundry.utils.hasProperty(diff, `flags.${MODULE_ID}.${FLAG}`)) render();
    if ("playlist" in diff) fillMusic();
  });
  const onActor = (actor) => {
    if (!root || !isCase(canvas?.scene)) return;
    const d = dataOf(canvas.scene);
    if (d.cops === null || d.cops.includes(actor.id)) render();
  };
  Hooks.on("updateActor", onActor);
  Hooks.on("createActor", onActor);
  Hooks.on("deleteActor", onActor);
  Hooks.on("collapseSidebar", () => setTimeout(relayout, 250));
  Hooks.on("renderSceneNavigation", () => setTimeout(relayout, 50));
  Hooks.once("ready", () => window.addEventListener("resize", () => relayout()));

  // Кнопка мастера в списке сцен.
  Hooks.on("renderSceneDirectory", (app, html) => {
    if (!game.user.isGM) return;
    const el = html instanceof HTMLElement ? html : html?.[0];
    if (!el || el.querySelector(".disco-case-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "disco-case-btn";
    btn.innerHTML = `<i class="fa-solid fa-magnifying-glass"></i> Сцена дела Disco`;
    btn.addEventListener("click", () => createCaseScene());
    const row = document.createElement("div");
    row.className = "disco-dir-row";
    row.append(btn);
    const actions = el.querySelector(".header-actions") ?? el.querySelector(".directory-header");
    if (actions) actions.append(row); else el.prepend(row);
  });
}
