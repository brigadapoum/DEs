// Сцена дела — чистая логика без Foundry (проверяется тестами).
// Макет: холст «Disco — экран дела», артборд «Б · Экран дела» (2026-12-21).
// Слой 1920×1080 поверх холста: задник во весь экран, сверху диско-шар, из него — лента времени,
// справа удостоверения РГМ по два в ряд и вырезка под ними, слева домофон, у карточки small1 («Квартет») — записная книжка,
// в центре пять рамок для арта (две большие, три поменьше) с подписью в две строки. Скрытое видит только мастер.

export const STAGE = { w: 1920, h: 1080 };

/** Карточки на постоянных местах. pdx, pdy — сдвиг булавки и нити у сильно повёрнутой карточки. kind: list — домофон (строки), paper — вырезка, photo — рамка для арта. */
export const CARDS = [
  { id: "list", kind: "list", x: 118, y: 222, w: 214, r: -1.5, bg: "#6E4E16" },
  { id: "paper", kind: "paper", x: 1384, y: 556, w: 436, r: 1.8, bg: "transparent" },
  { id: "big1", kind: "photo", x: 360, y: 168, w: 460, ih: 285, r: -1.6, bg: "#7C3421" },
  { id: "big2", kind: "photo", x: 862, y: 176, w: 460, ih: 285, r: 1.4, bg: "#235457" },
  { id: "small1", kind: "photo", x: 240, y: 628, w: 330, ih: 210, r: -10.2, pdx: -25, pdy: 4, bg: "#46386A" },
  { id: "small2", kind: "photo", x: 640, y: 646, w: 330, ih: 210, r: -1.8, bg: "#2E5A47" },
  { id: "small3", kind: "photo", x: 1010, y: 638, w: 330, ih: 210, r: 1.6, bg: "#6E4E16" },
];
export const CARD_IDS = CARDS.map((c) => c.id);

/** Нити между карточками — постоянные; видны игрокам, когда открыты обе карточки. */
export const THREADS = [["big1", "big2"], ["big1", "small1"], ["big1", "small2"], ["big2", "small3"], ["list", "big1"]];

/**
 * Кадр сам, без кнопок. Арт близкой к рамке формы заполняет её; если пришлось бы срезать больше четверти
 * (портрет в широкой рамке), он встаёт целиком, а поля закрывает его же размытая копия.
 */
export function showWhole(artRatio, frameRatio) {
  if (!(artRatio > 0) || !(frameRatio > 0)) return false;
  return Math.min(artRatio, frameRatio) / Math.max(artRatio, frameRatio) < 0.75;
}
const artRatios = new Map(); // адрес → ширина/высота: при перерисовке кадр встаёт сразу, без мигания
export function fitArt(root) {
  for (const box of root.querySelectorAll(".dc-art")) {
    const img = box.querySelector("img.dc-pic");
    if (!img) continue;
    const src = img.getAttribute("src");
    const apply = () => {
      if (img.naturalWidth) artRatios.set(src, img.naturalWidth / img.naturalHeight);
      box.classList.toggle("is-whole", showWhole(artRatios.get(src), box.offsetWidth / box.offsetHeight));
    };
    apply();
    if (!img.complete || !img.naturalWidth) img.addEventListener("load", apply, { once: true });
  }
}
/** Картинка в рамке: сзади размытая копия (видна, только когда арт стоит целиком), поверх — кнопка «открыть крупно». */
const picHtml = (id, src, alt, extra = "") => `<img class="dc-pic-bg" src="${esc(src)}" alt="" aria-hidden="true"><img class="dc-pic" src="${esc(src)}" alt="${esc(alt)}" decoding="sync">${extra}<button type="button" class="dc-zoom" data-case="zoom" data-id="${id}" aria-label="Открыть крупно"></button>`;
/** Кнопки мастера на поставленной картинке. */
const picGm = (id, label) => `<span class="dc-gm"><button type="button" class="dc-mini" data-case="show" data-id="${id}" title="Открыть крупно на экранах игроков">Показать</button><button type="button" class="dc-mini" data-case="pick" data-id="${id}" title="Заменить картинку">${label}</button><button type="button" class="dc-mini" data-case="clear" data-id="${id}" title="Убрать картинку" aria-label="Убрать картинку">×</button></span>`;

/** Шкала дня. */
export const DAY = { start: 8 * 60, end: 20 * 60, step: 30 };
export const TRACK = { width: 1572, lead: 40 }; // lead — хвост ленты до 08:00, уходит под шар

/** Удостоверения справа, по два в ряд: мест мастеру — четыре, всего помещается шесть. */
export const ID_CARD = { w: 240, h: 184, slots: 4, max: 6, cols: 2, gap: 14, x: 1354, y: 148 };

/** Домофон по умолчанию — кнопки дома на улице Безымянного короля. */
export const INTERCOM = { lines: ["Челистини", "Лашас", "выломана", "не работает", "Дюмли", "О’Кри", "Шалай-Шалай"], sub: "семь кнопок вызова" };
const isOff = (l) => /^\s*(выломан|не работает|сломан)/i.test(l);

/** Картинки сцены из модуля. Шар и книжку мастер может заменить своими (настройка мира caseArt). */
export const CASE_ART = {
  ball: "modules/disco/art/case/ball.webp",
  notebook: "modules/disco/art/case/notebook.webp",
  plate: "modules/disco/art/case/id-plate.webp",
};
/** Книжка приколота к этой карточке и видна игрокам вместе с ней. */
export const NOTEBOOK = { card: "small1", x: 176, y: 508, w: 172, h: 165, r: 3 };

const str = (v, d = "") => (typeof v === "string" ? v : d);
const bool = (v, d) => (typeof v === "boolean" ? v : d);
const int = (v, lo, hi, d) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && v !== null && v !== "" ? Math.min(hi, Math.max(lo, n)) : d;
};

export const DEADLINE_COLORS = ["#E2675A", "#5FB7B2", "#D4A53A", "#9B7FD0"];

/** Данные сцены из флага (что угодно) → полный объект с умолчаниями. */
export function normCase(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const c = r.cards && typeof r.cards === "object" ? r.cards : {};
  const cards = {};
  for (const def of CARDS) {
    const s = c[def.id] && typeof c[def.id] === "object" ? c[def.id] : {};
    const base = {
      shown: bool(s.shown, def.kind !== "photo" || def.id === "big1" || def.id === "big2"),
      title: str(s.title, def.kind === "list" ? "Домофон" : def.kind === "paper" ? "Вырезка" : ""),
      sub: str(s.sub),
    };
    if (def.kind === "list") {
      const lines = Array.isArray(s.lines) ? s.lines.map((l) => str(l)) : [];
      // Нетронутый домофон (все строки пустые, в том числе в сценах до 0.3.7) — с надписями по умолчанию.
      const blank = !lines.some((l) => l.trim());
      base.lines = blank ? [...INTERCOM.lines] : lines.slice(0, 9);
      if (blank && !base.sub) base.sub = INTERCOM.sub;
    } else if (def.kind === "paper") {
      base.mast = str(s.mast, "Слово Джемрока");
      base.head = str(s.head);
      base.city = str(s.city, "Ревашоль");
      base.issue = str(s.issue, "Вечерний выпуск");
      base.src = str(s.src);
    } else {
      base.src = str(s.src);
    }
    cards[def.id] = base;
  }
  const deadlines = (Array.isArray(r.deadlines) ? r.deadlines : [])
    .map((d, i) => ({
      label: str(d?.label).trim(),
      m: int(d?.m, DAY.start, DAY.end, DAY.start),
      color: DEADLINE_COLORS.includes(d?.color) ? d.color : DEADLINE_COLORS[i % DEADLINE_COLORS.length],
    }))
    .filter((d) => d.label)
    .slice(0, 4);
  return {
    bg: str(r.bg),
    day: str(r.day, "День 1"),
    now: int(r.now, DAY.start, DAY.end, 10 * 60),
    deadlines,
    cops: Array.isArray(r.cops) ? trimSlots(r.cops) : null,
    cards,
  };
}

/** Места удостоверений: id актёра или "" (пустое место). Хвост из пустых отрезается. */
export function trimSlots(list) {
  const out = list.map((id) => str(id)).slice(0, ID_CARD.max);
  while (out.length && !out.at(-1)) out.pop();
  return out;
}

/** Положить актёра на место slot; если оно занято или не указано — на первое свободное. Нет места — null. */
export function placeCop(slots, id, slot = -1) {
  const out = [...slots];
  while (out.length < ID_CARD.slots) out.push("");
  let i = slot >= 0 && slot < out.length && !out[slot] ? slot : out.indexOf("");
  if (i < 0) i = out.length;
  if (i >= ID_CARD.max) return null;
  out[i] = id;
  return trimSlots(out);
}

/** «10:40». */
export function hhmm(m) {
  const h = Math.floor(m / 60), mm = m % 60;
  return `${h < 10 ? "0" : ""}${h}:${mm < 10 ? "0" : ""}${mm}`;
}

/** «12:40» → 760; неверное → null. */
export function parseTime(text) {
  const m = /^\s*(\d{1,2})[:.\s]?(\d{2})\s*$/.exec(String(text ?? ""));
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

/** Время → x на шкале (внутри дорожки). */
export const xOfTime = (m) => Math.round(((Math.min(DAY.end, Math.max(DAY.start, m)) - DAY.start) / (DAY.end - DAY.start)) * TRACK.width);

export function shiftTime(now, delta) {
  return Math.min(DAY.end, Math.max(DAY.start, now + delta));
}

/** Нити: из центра верхнего края одной карточки к другой. Игроку — только между открытыми. */
export function threadLines(cards, isGM) {
  const pos = Object.fromEntries(CARDS.map((d) => [d.id, { x: d.x + d.w / 2 + (d.pdx ?? 0), y: d.y + 6 + (d.pdy ?? 0) }]));
  const out = [];
  for (const [a, b] of THREADS) {
    const both = cards[a]?.shown && cards[b]?.shown;
    if (!both && !isGM) continue;
    const p = pos[a], q = pos[b];
    const dx = q.x - p.x, dy = q.y - p.y;
    out.push({ x: p.x, y: p.y, len: Math.round(Math.hypot(dx, dy)), angle: +(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1), dim: !both });
  }
  return out;
}

/** Сетка удостоверений справа: по два в ряд. Третий ряд (пять-шесть копов) — все чуть мельче, чтобы под ними встала газета. */
export function copGrid(n) {
  const { w, h, cols, gap, x, y } = ID_CARD;
  const rows = Math.ceil(n / cols);
  const k = rows > 2 ? 0.74 : 1;
  return { left: x, top: y, w: cols * w + (cols - 1) * gap, gap, rows, k, bottom: Math.round(y + k * (rows * h + Math.max(0, rows - 1) * gap)) };
}

/** Карточки с учётом удостоверений: при пяти-шести копах газета ниже и мельче. */
export function placedCards(cops) {
  const grid = copGrid(cops);
  return CARDS.map((d) => (d.id === "paper" && grid.rows > 2 ? { ...d, y: grid.bottom + 32, k: 0.82 } : d));
}

/** Клетки трека: [{ on }] — max клеток, первые value закрашены. */
export const pips = (max, value) => Array.from({ length: Math.max(0, max) }, (_, i) => ({ on: i < value }));

/** Вписать сцену 1920×1080 в свободную область между панелями Foundry, по центру. */
export function fitStage(area, stage = STAGE) {
  const w = Math.max(1, area.right - area.left);
  const h = Math.max(1, area.bottom - area.top);
  const scale = Math.min(w / stage.w, h / stage.h);
  return { scale, left: Math.round(area.left + (w - stage.w * scale) / 2), top: Math.round(area.top + (h - stage.h * scale) / 2) };
}

// ── HTML слоя ──────────────────────────────────────────────────────────────

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const EYE = `<svg width="15" height="11" viewBox="0 0 16 12" aria-hidden="true"><path d="M1 6 C3.5 1.5 12.5 1.5 15 6 C12.5 10.5 3.5 10.5 1 6 Z" stroke="currentColor" stroke-width="1.5" fill="none"></path><circle cx="8" cy="6" r="2.2" fill="currentColor"></circle></svg>`;

function captionHtml(id, card, isGM) {
  if (isGM) {
    return `<div class="dc-cap">
      <input type="text" class="dc-cap-t" data-case-field="${id}.title" value="${esc(card.title)}" placeholder="подпись" aria-label="Подпись, строка 1">
      <input type="text" class="dc-cap-s" data-case-field="${id}.sub" value="${esc(card.sub)}" placeholder="вторая строка" aria-label="Подпись, строка 2">
    </div>`;
  }
  if (!card.title && !card.sub) return `<div class="dc-cap is-empty"></div>`;
  return `<div class="dc-cap"><span class="dc-cap-t">${esc(card.title)}</span><span class="dc-cap-s">${esc(card.sub)}</span></div>`;
}

function cardBody(def, card, isGM) {
  if (def.kind === "list") {
    const rows = card.lines.map((l, i) => `<span class="dc-row${l.trim() && !isOff(l) ? "" : " is-blank"}"><b>${i + 1}</b>${esc(l) || "—"}</span>`).join("");
    const edit = isGM ? `<button type="button" class="dc-mini dc-edit" data-case="list-edit" aria-label="Править строки">Правка</button>` : "";
    return `<div class="dc-list">${rows}${edit}</div>`;
  }
  if (def.kind === "paper") {
    const edit = isGM ? `<button type="button" class="dc-mini dc-edit" data-case="paper-edit" aria-label="Править вырезку">Правка</button>` : "";
    const gm = isGM ? (card.src
      ? picGm(def.id, "Фото")
      : `<button type="button" class="dc-mini dc-news-add" data-case="pick" data-id="${def.id}">+ Фото</button>`) : "";
    const photo = card.src
      ? picHtml(def.id, card.src, "Снимок в газете", `<i class="dc-dots"></i>`)
      : `<i class="dc-dots"></i>`;
    // Длинное название и заголовок — мельче, чтобы полоса не разъезжалась.
    const mast = Math.min(46, Math.floor(644 / Math.max(1, card.mast.length)));
    const head = card.head.length > 110 ? 17 : card.head.length > 66 ? 20 : 24;
    return `<div class="dc-sheet" aria-hidden="true"><i></i></div><div class="dc-paper">
      <div class="dc-dateline"><span>${esc(card.city)}</span><span>${esc(card.issue)}</span></div>
      <span class="dc-mast" style="font-size: ${mast}px">${esc(card.mast)}</span><i class="dc-rule" aria-hidden="true"></i>
      <span class="dc-head" style="font-size: ${head}px">${esc(card.head) || (isGM ? "<i>заголовок</i>" : "")}</span>
      <div class="dc-news"><span class="dc-col" aria-hidden="true"><i style="height: 66px"></i><i style="height: 30px"></i></span><div class="dc-art dc-news-photo">${photo}${gm}</div><span class="dc-col" aria-hidden="true"><i style="height: 42px"></i><i style="height: 54px"></i></span></div>${edit}</div>`;
  }
  const h = `height: ${def.ih}px`;
  if (card.src) {
    return `<span class="dc-art" style="${h}">${picHtml(def.id, card.src, card.title)}${isGM ? picGm(def.id, "Арт") : ""}</span>`;
  }
  if (isGM) {
    return `<span class="dc-art dc-empty-wrap" style="${h}">
      <button type="button" class="dc-empty" data-case="pick" data-id="${def.id}"><span class="dc-plus">+</span><span>Арт</span></button>
    </span>`;
  }
  return `<span class="dc-art dc-nophoto" style="${h}">снимка нет</span>`;
}

function cardHtml(def, card, isGM) {
  if (!card.shown && !isGM) return "";
  const tag = isGM
    ? `<button type="button" class="dc-tag${card.shown ? "" : " is-hidden"}" data-case="toggle" data-id="${def.id}" aria-pressed="${card.shown}" aria-label="${card.shown ? "Видят игроки: скрыть" : "Скрыто: показать игрокам"}">${EYE}${card.shown ? "Видят" : "Скрыто"}</button>`
    : "";
  const cls = `dc-card k-${def.kind}${card.shown ? "" : " is-hidden"}`;
  return `<div class="${cls}" data-card="${def.id}" data-kind="${def.kind}" style="left: ${def.x}px; top: ${def.y}px; width: ${def.w}px; transform: rotate(${def.r}deg)${def.k ? ` scale(${def.k})` : ""}; --dc-bg: ${def.bg}">
    ${cardBody(def, card, isGM)}${def.kind === "paper" ? "" : captionHtml(def.id, card, isGM)}${tag}
  </div>`;
}

/** Имя на удостоверении: первое слово — первая строка, остальное — вторая. */
export function nameLines(name) {
  const [first = "", ...rest] = String(name ?? "").trim().split(/\s+/);
  return rest.length ? [first, rest.join(" ")] : [first];
}

const ID_TEXT_W = 90; // ширина колонки текста на удостоверении
const ID_TEXT_H = 134; // высота от имени до нижней кромки

/** Кегль имени: 20, а длинная фамилия — мельче, чтобы влезла в строку. */
export function nameSize(lines) {
  const n = Math.max(1, ...lines.map((l) => l.length));
  return Math.max(9, Math.min(20, Math.floor(ID_TEXT_W / (n * 0.6))));
}

/** Сколько строк займёт текст: перенос по пробелам и после дефиса. Оценка по средней ширине буквы Oswald. */
function lineCount(text, size) {
  const max = ID_TEXT_W / (size * 0.52);
  let lines = 1, len = 0;
  for (const part of text.match(/[^\s-]+-?\s*|-\s*/g) ?? []) {
    const w = part.trimEnd().length;
    if (w > max) return Infinity;
    if (len && len + w > max) { lines++; len = 0; }
    len += part.length;
  }
  return lines;
}

/** Кегль звания: самый крупный, при котором оно целиком помещается между именем и клетками. */
export function rankSize(rank, nameH, pipsH) {
  const free = ID_TEXT_H - nameH - pipsH - 3;
  return [13, 12, 11, 10, 9, 8].find((s) => lineCount(rank, s) * s * 1.15 <= free) ?? 8;
}

const pipsHeight = (t) => (t.max ? 4 + Math.ceil(t.max / 6) * 14 - 2 : 0); // шесть клеток в ряд

/** Текст удостоверения: имя в две строки, звание, клетки Здоровья (оранжевые) и Морали (голубые) без подписей. */
function idInfoHtml(c) {
  const lines = nameLines(c.name);
  const size = nameSize(lines);
  const rank = String(c.rank ?? "").trim();
  const rs = rankSize(rank, lines.length * size * 1.12, pipsHeight(c.health) + pipsHeight(c.morale));
  return `<span class="dc-id-info"><span class="dc-cop-name" style="font-size: ${size}px">${lines.map((l) => `<span>${esc(l)}</span>`).join("")}</span><span class="dc-id-rank" style="font-size: ${rs}px">${esc(rank)}</span>${pipsHtml("h", c.health)}${pipsHtml("m", c.morale)}</span>`;
}

function pipsHtml(cls, t) {
  if (!t.max) return "";
  return `<span class="dc-pips ${cls}">${pips(t.max, t.value).map((p) => `<i class="${p.on ? "on" : ""}"></i>`).join("")}</span>`;
}

/** Удостоверения РГМ. Мастер видит и пустые места (до четырёх) с «+»; игроки — только занятые. */
function copsHtml(cops, isGM, plate) {
  const slots = cops.slice(0, ID_CARD.max).map((c, slot) => ({ c, slot }));
  if (isGM) while (slots.length < ID_CARD.slots) slots.push({ c: null, slot: slots.length });
  const list = isGM ? slots : slots.filter((s) => s.c);
  if (!list.length) return "";
  const grid = copGrid(list.length);
  const rots = [-1.4, 1, -0.8, 1.3, -1.1, 0.9];
  const items = list.map(({ c, slot }, i) => {
    const inner = c
      ? `<button type="button" class="dc-cop" data-case="cop" data-actor="${esc(c.id)}" aria-label="${esc(`${c.name}${c.health.max ? `: здоровье ${c.health.value} из ${c.health.max}, мораль ${c.morale.value} из ${c.morale.max}` : ""}`)}">
        <img src="${esc(c.img)}" alt="">
        ${idInfoHtml(c)}
      </button>${isGM ? `<button type="button" class="dc-id-x" data-case="cop-clear" data-slot="${slot}" aria-label="${esc(`Убрать: ${c.name}`)}">×</button>` : ""}`
      : `<button type="button" class="dc-id-add" data-case="cop-add" data-slot="${slot}" aria-label="Выбрать персонажа"><b>+</b>Токен</button><span class="dc-id-blank" aria-hidden="true"><i></i><i></i><i></i></span>`;
    return `<article class="dc-id${c ? "" : " is-empty"}" data-slot="${slot}" ><div class="dc-id-in" style="transform: rotate(${rots[i]}deg)">
      <img class="dc-id-plate" src="${esc(plate)}" alt=""><span class="dc-id-head"><b>РГМ</b></span>${inner}
    </div></article>`;
  }).join("");
  return `<section class="dc-cops" aria-label="Фонари" style="left: ${grid.left}px; top: ${grid.top}px; width: ${grid.w}px; gap: ${grid.gap}px${grid.k < 1 ? `; transform: scale(${grid.k})` : ""}">${items}</section>`;
}

function timeHtml(c, isGM) {
  const ticks = [];
  for (let m = DAY.start; m <= DAY.end; m += 60) {
    const x = xOfTime(m);
    ticks.push(`<span class="dc-tick" style="left: ${x}px"></span><span class="dc-tlabel" style="left: ${x - 20}px">${hhmm(m)}</span>`);
  }
  const flags = c.deadlines.map((d) => {
    const x = xOfTime(d.m);
    return `<span class="dc-flagline" style="left: ${x}px; background: ${d.color}"></span><span class="dc-flag" style="left: ${Math.min(x + 6, TRACK.width - 260)}px; background: ${d.color}">${esc(d.label)} · ${hhmm(d.m)}</span>`;
  }).join("");
  const nowX = xOfTime(c.now);
  const gm = isGM ? `<span class="dc-time-gm">
      <button type="button" class="dc-btn" data-case="time-back" aria-label="Минус 30 минут">−30 мин</button>
      <button type="button" class="dc-btn hot" data-case="time-fwd" aria-label="Плюс 30 минут">+30 мин</button>
      <button type="button" class="dc-btn" data-case="deadlines">Сроки</button>
      <button type="button" class="dc-btn" data-case="cops">Копы</button>
      <button type="button" class="dc-btn" data-case="decor" data-tooltip="Свои картинки шара и книжки">Декор</button>
      <button type="button" class="dc-btn" data-case="bg">Сменить задник</button>
    </span>` : "";
  const now = isGM ? `<button type="button" class="dc-now" data-case="time-set" data-tooltip="Поставить время">${hhmm(c.now)}</button>` : `<span class="dc-now">${hhmm(c.now)}</span>`;
  const day = isGM ? `<button type="button" class="dc-day" data-case="day" data-tooltip="Изменить">${esc(c.day)}</button>` : `<span class="dc-day">${esc(c.day)}</span>`;
  return `<section class="dc-time" aria-label="Время">
    <div class="dc-time-top">${now}${day}<span class="dc-player" role="group" aria-label="Музыка"></span><span class="dc-sp"></span>${gm}</div>
    <div class="dc-track"><span class="dc-rail"></span><span class="dc-past" style="width: ${nowX + TRACK.lead}px"></span>${ticks.join("")}${flags}<span class="dc-dot" style="left: ${nowX - 8}px"></span></div>
  </section>`;
}

const ICON = {
  prev: `<path d="M3 2 H5 V12 H3 Z M12 2 V12 L5.5 7 Z"></path>`,
  next: `<path d="M9 2 H11 V12 H9 Z M2 2 V12 L8.5 7 Z"></path>`,
  play: `<path d="M3 1.5 V12.5 L12 7 Z"></path>`,
  stop: `<path d="M2.5 2.5 H11.5 V11.5 H2.5 Z"></path>`,
  note: `<path d="M5 2 L12 1 V9.6 A2 1.7 0 1 1 10.7 8 V3.8 L6.3 4.4 V11 A2 1.7 0 1 1 5 9.4 Z"></path>`,
};
const icon = (k) => `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">${ICON[k]}</svg>`;

/** Плеер на ленте (как в холле Надграда). m: { name, exists, isGM, canControl, playing, track, count }. Заполняется отдельно от слоя: смена трека не перерисовывает сцену. */
export function musicHtml(m) {
  if (!m.exists) return m.isGM ? `<button type="button" class="dc-btn hot" data-case="music-pick" data-tooltip="Какой плейлист играет на этой сцене">+ Плейлист</button>` : "";
  const ctl = m.canControl && m.count ? `<button type="button" class="dc-pl" data-case="music-prev" aria-label="Предыдущий трек">${icon("prev")}</button>
    <button type="button" class="dc-pl main${m.playing ? " on" : ""}" data-case="music-toggle" aria-label="${m.playing ? "Стоп" : "Играть"}">${icon(m.playing ? "stop" : "play")}</button>
    <button type="button" class="dc-pl" data-case="music-next" aria-label="Следующий трек">${icon("next")}</button>` : "";
  const text = m.playing ? m.track : m.count ? "тишина" : "в плейлисте нет треков";
  const pick = m.isGM ? `<button type="button" class="dc-btn dc-pl-name" data-case="music-pick" data-tooltip="Сменить плейлист сцены">${esc(m.name)}</button>` : "";
  return `${ctl}<span class="dc-track-name${m.playing ? " on" : ""}" title="${esc(text)}">${icon("note")}<span>${esc(text)}</span></span>${pick}`;
}

/** Соседний трек по кругу; ничего не играет — «вперёд» даёт первый, «назад» — последний. */
export function neighbourTrack(ids, current, dir) {
  if (!ids.length) return null;
  const i = ids.indexOf(current);
  if (i < 0) return dir > 0 ? ids[0] : ids.at(-1);
  return ids[(i + dir + ids.length) % ids.length];
}

/** Кнопка мастера прямо на месте шара или книжки: выбрать свою картинку. Поставлена — кнопка исчезает. */
const artButton = (key, label, own, style) => own ? "" : `<button type="button" class="dc-mini dc-own" data-case="own-art" data-art="${key}" style="${style}" aria-label="Поставить свою картинку: ${label.toLowerCase()}">+ ${label}</button>`;

/** Крестик мастера на своей картинке шара или книжки: снять её, вернётся рисунок из модуля и кнопка «+». */
const artClear = (key, label, own, style) => own ? `<button type="button" class="dc-own-x" data-case="own-art-clear" data-art="${key}" style="${style}" title="Снять свою картинку: ${label}" aria-label="Снять свою картинку: ${label}">×</button>` : "";

/** Записная книжка под верхним краем своей карточки. Скрыта карточка — игроки не видят и книжку. */
function notebookHtml(c, isGM, src, own) {
  const shown = c.cards[NOTEBOOK.card].shown;
  if (!shown && !isGM) return "";
  const n = NOTEBOOK;
  return `<img class="dc-notebook${shown ? "" : " is-dim"}" src="${esc(src)}" alt="" style="left: ${n.x}px; top: ${n.y}px; width: ${n.w}px; height: ${n.h}px; transform: rotate(${n.r}deg)">${isGM ? artButton("notebook", "Книжка", own, `left: ${n.x + 44}px; top: ${n.y + 66}px`) + artClear("notebook", "книжка", own, `left: ${n.x + 2}px; top: ${n.y + 2}px`) : ""}`;
}

/** Цветные осколки света вокруг шара, неподвижный фон (анимация в 0.3.7–0.3.8 тормозила): [x, y, ширина, цвет, прозрачность, поворот]. */
export const SHARDS = [
  [92, 196, 15, "#E8827A", .8, -14], [176, 182, 12, "#E6E2B8", .85, 10], [238, 176, 14, "#5FB7B2", .75, 18], [60, 262, 14, "#E06A2C", .6, 12],
  [300, 158, 13, "#F0B9AE", .7, -16], [84, 340, 16, "#5FB7B2", .5, 8], [266, 206, 16, "#E06A2C", .65, -20], [342, 210, 12, "#E6E2B8", .6, 24],
  [70, 452, 17, "#E8827A", .4, 14], [344, 330, 15, "#5FB7B2", .5, -10], [150, 480, 18, "#E6E2B8", .4, -10], [344, 470, 16, "#E8827A", .45, 16],
  [430, 142, 13, "#E06A2C", .55, 9], [560, 150, 14, "#5FB7B2", .45, -18], [700, 143, 13, "#E8827A", .4, 20], [840, 240, 15, "#E6E2B8", .4, -12],
  [400, 562, 17, "#F0B9AE", .4, 12], [600, 588, 18, "#E06A2C", .32, -15], [836, 440, 16, "#5FB7B2", .35, 14], [820, 596, 18, "#E6E2B8", .28, -8],
  [92, 600, 18, "#5FB7B2", .32, -18], [84, 760, 19, "#F0B9AE", .24, 11], [44, 120, 12, "#5FB7B2", .7, -12],
  [36, 40, 12, "#E6E2B8", .65, 15], [606, 700, 18, "#E8827A", .22, 10],
  [206, 208, 13, "#5FB7B2", .8, -22], [322, 184, 15, "#E8827A", .7, 12], [116, 178, 13, "#E06A2C", .8, 16], [246, 196, 12, "#E6E2B8", .8, -9],
  [48, 206, 15, "#F0B9AE", .7, 20], [98, 410, 15, "#E6E2B8", .5, -15], [250, 480, 17, "#E06A2C", .45, 10], [320, 520, 16, "#E6E2B8", .45, -20],
  [470, 556, 17, "#5FB7B2", .4, 18], [700, 566, 17, "#F0B9AE", .35, -12], [130, 560, 18, "#E8827A", .4, -16], [342, 270, 14, "#E06A2C", .55, 22],
];
function shardsHtml() {
  return `<div class="dc-shards" aria-hidden="true">${SHARDS.map(([x, y, w, color, o, r]) => `<i style="left: ${x}px; top: ${y}px; width: ${Math.round(w * 1.25)}px; height: ${w}px; background: ${color}; opacity: ${o}; transform: rotate(${r}deg) skewX(${-r}deg)"></i>`).join("")}</div>`;
}

/** Весь слой. own — какие картинки мастер уже поставил свои: { ball, notebook }. cops — места по порядку: { id, name, img, rank, health: {max, value}, morale: {max, value} } или null (пусто). */
export function caseStageHtml(raw, { isGM = false, cops = [], art = {}, own = {} } = {}) {
  const pic = { ...CASE_ART, ...Object.fromEntries(Object.entries(art).filter(([, v]) => v)) };
  const c = normCase(raw);
  const defs = placedCards(isGM ? Math.max(ID_CARD.slots, cops.length) : cops.filter(Boolean).length);
  const threads = threadLines(c.cards, isGM).map((t) => `<span class="dc-thread${t.dim ? " is-dim" : ""}" style="left: ${t.x}px; top: ${t.y}px; width: ${t.len}px; transform: rotate(${t.angle}deg)"></span>`).join("");
  const pins = defs.filter((d) => isGM || c.cards[d.id].shown)
    .map((d) => `<span class="dc-pin${c.cards[d.id].shown ? "" : " is-dim"}" style="left: ${d.x + d.w / 2 - 6 + (d.pdx ?? 0)}px; top: ${d.y - 1 + (d.pdy ?? 0)}px"></span>`).join("");
  const bg = c.bg ? `<img class="dc-bg" src="${esc(c.bg)}" alt="">` : "";
  return `<div class="dc-stage${isGM ? " is-gm" : ""}">
    <div class="dc-bgwrap">${bg}<div class="dc-shade"></div></div>
    ${timeHtml(c, isGM)}
    <span class="dc-ball" aria-hidden="true"><i></i><img src="${esc(pic.ball)}" alt="" decoding="sync"></span>
    ${shardsHtml()}
    ${isGM ? artButton("ball", "Шар", own.ball, "left: 119px; top: 112px") + artClear("ball", "шар", own.ball, "left: 200px; top: 6px") : ""}
    ${threads}
    ${notebookHtml(c, isGM, pic.notebook, own.notebook)}
    ${defs.map((d) => cardHtml(d, c.cards[d.id], isGM)).join("")}
    ${pins}
    ${copsHtml(cops, isGM, pic.plate)}
  </div>`;
}
