// Сцена дела — чистая логика без Foundry (проверяется тестами).
// Макет: холст «Disco — экран дела», артборд «Б · Экран дела» (2026-12-21).
// Слой 1920×1080 поверх холста: задник во весь экран, сверху шкала дня, под ней домофон · фото копов · вырезка,
// ниже пять рамок для арта (две большие, три маленькие) с подписью в две строки. Скрытое видит только мастер.

export const STAGE = { w: 1920, h: 1080 };

/** Карточки на постоянных местах. kind: list — домофон (строки), paper — вырезка, photo — рамка для арта. */
export const CARDS = [
  { id: "list", kind: "list", x: 466, y: 144, w: 190, r: -1.5, bg: "#6E4E16" },
  { id: "paper", kind: "paper", x: 1262, y: 150, w: 250, r: 1.8, bg: "#D9BE7E" },
  { id: "big1", kind: "photo", x: 620, y: 384, w: 320, ih: 196, r: -1.6, bg: "#7C3421" },
  { id: "big2", kind: "photo", x: 1000, y: 396, w: 320, ih: 196, r: 1.4, bg: "#235457" },
  { id: "small1", kind: "photo", x: 596, y: 700, w: 210, ih: 118, r: 2.2, bg: "#46386A" },
  { id: "small2", kind: "photo", x: 866, y: 712, w: 210, ih: 118, r: -1.8, bg: "#2E5A47" },
  { id: "small3", kind: "photo", x: 1136, y: 700, w: 210, ih: 118, r: 1.6, bg: "#6E4E16" },
];
export const CARD_IDS = CARDS.map((c) => c.id);

/** Нити между карточками — постоянные; видны игрокам, когда открыты обе карточки. */
export const THREADS = [["big1", "big2"], ["big1", "small1"], ["big1", "small2"], ["big2", "small3"], ["list", "big1"]];

export const FITS = ["cover", "top", "bottom", "contain"];
export const FIT_LABEL = { cover: "по центру", top: "верх", bottom: "низ", contain: "целиком" };
export const nextFit = (fit) => FITS[(FITS.indexOf(fit) + 1) % FITS.length];

/** Шкала дня. */
export const DAY = { start: 8 * 60, end: 20 * 60, step: 30 };
export const TRACK = { left: 96, width: 1728 };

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
      base.lines = lines.length ? lines.slice(0, 9) : ["", "", "", "", "", "", ""];
    } else if (def.kind === "paper") {
      base.mast = str(s.mast, "Слово Джемрока");
      base.head = str(s.head);
    } else {
      base.src = str(s.src);
      base.fit = FITS.includes(s.fit) ? s.fit : "cover";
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
    cops: Array.isArray(r.cops) ? r.cops.filter((id) => typeof id === "string" && id) : null,
    cards,
  };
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
  const pos = Object.fromEntries(CARDS.map((d) => [d.id, { x: d.x + d.w / 2, y: d.y + 6 }]));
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

/** Ряд фото копов по центру: до четырёх — крупно, больше — помельче. */
export function copRow(n) {
  const w = n <= 4 ? 112 : n === 5 ? 98 : 86;
  const gap = n <= 4 ? 22 : 14;
  const total = n * w + Math.max(0, n - 1) * gap;
  return { w, gap, left: Math.round(960 - total / 2) };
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
const CLIP = `<svg class="dc-clip" width="14" height="34" viewBox="0 0 14 34" aria-hidden="true"><path d="M4 30 V6 a3 3 0 0 1 6 0 V26 a1.6 1.6 0 0 1 -3.2 0 V9" stroke="#8C9A98" stroke-width="2" fill="none"></path></svg>`;

function captionHtml(id, card, isGM, paper) {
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
    const rows = card.lines.map((l, i) => `<span class="dc-row${l.trim() ? "" : " is-blank"}"><b>${i + 1}</b>${esc(l) || "—"}</span>`).join("");
    const edit = isGM ? `<button type="button" class="dc-mini dc-edit" data-case="list-edit" aria-label="Править строки">Правка</button>` : "";
    return `<div class="dc-list">${rows}${edit}</div>`;
  }
  if (def.kind === "paper") {
    const edit = isGM ? `<button type="button" class="dc-mini dc-edit" data-case="paper-edit" aria-label="Править вырезку">Правка</button>` : "";
    return `<div class="dc-paper"><span class="dc-mast">${esc(card.mast)}</span><span class="dc-head">${esc(card.head) || (isGM ? "<i>заголовок</i>" : "")}</span><span class="dc-lines" aria-hidden="true"><span></span><span></span></span>${edit}</div>`;
  }
  const h = `height: ${def.ih}px`;
  if (card.src) {
    const gm = isGM ? `<span class="dc-gm"><button type="button" class="dc-mini" data-case="pick" data-id="${def.id}">Арт</button><button type="button" class="dc-mini" data-case="actor" data-id="${def.id}" aria-label="Портрет персонажа">Перс.</button><button type="button" class="dc-mini" data-case="fit" data-id="${def.id}" data-tooltip="Кадр: ${esc(FIT_LABEL[card.fit])}">Кадр</button><button type="button" class="dc-mini" data-case="clear" data-id="${def.id}" aria-label="Убрать арт">×</button></span>` : "";
    return `<span class="dc-art" style="${h}"><img class="fit-${card.fit}" src="${esc(card.src)}" alt="${esc(card.title)}"><button type="button" class="dc-zoom" data-case="zoom" data-id="${def.id}" aria-label="Открыть крупно"></button>${gm}</span>`;
  }
  if (isGM) {
    return `<span class="dc-art dc-empty-wrap" style="${h}">
      <button type="button" class="dc-empty" data-case="pick" data-id="${def.id}"><span class="dc-plus">+</span><span>Арт</span></button>
      <button type="button" class="dc-mini dc-empty-actor" data-case="actor" data-id="${def.id}">Персонаж</button>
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
  return `<div class="${cls}" data-card="${def.id}" data-kind="${def.kind}" style="left: ${def.x}px; top: ${def.y}px; width: ${def.w}px; transform: rotate(${def.r}deg); --dc-bg: ${def.bg}">
    ${cardBody(def, card, isGM)}${captionHtml(def.id, card, isGM, def.kind === "paper")}${tag}
  </div>`;
}

function copsHtml(cops) {
  if (!cops.length) return "";
  const row = copRow(cops.length);
  const rots = [-2, 1.5, -1, 2.2, -1.6, 1.2];
  const items = cops.map((c, i) => `<button type="button" class="dc-cop" data-case="cop" data-actor="${esc(c.id)}" style="width: ${row.w}px; transform: rotate(${rots[i % rots.length]}deg)" aria-label="${esc(`${c.name}: здоровье ${c.health.value} из ${c.health.max}, мораль ${c.morale.value} из ${c.morale.max}`)}">
      ${CLIP}
      <img src="${esc(c.img)}" alt="" style="height: ${Math.round(row.w * 1.1)}px">
      <span class="dc-cop-name">${esc(c.name)}</span>
      <span class="dc-pips h">${pips(c.health.max, c.health.value).map((p) => `<i class="${p.on ? "on" : ""}"></i>`).join("")}</span>
      <span class="dc-pips m">${pips(c.morale.max, c.morale.value).map((p) => `<i class="${p.on ? "on" : ""}"></i>`).join("")}</span>
    </button>`).join("");
  return `<section class="dc-cops" aria-label="Фонари" style="left: ${row.left}px; gap: ${row.gap}px">${items}</section>`;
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
      <button type="button" class="dc-btn" data-case="bg">Сменить задник</button>
    </span>` : "";
  const now = isGM ? `<button type="button" class="dc-now" data-case="time-set" data-tooltip="Поставить время">${hhmm(c.now)}</button>` : `<span class="dc-now">${hhmm(c.now)}</span>`;
  const day = isGM ? `<button type="button" class="dc-day" data-case="day" data-tooltip="Изменить">${esc(c.day)}</button>` : `<span class="dc-day">${esc(c.day)}</span>`;
  return `<section class="dc-time" aria-label="Время">
    <div class="dc-time-top">${now}${day}<span class="dc-sp"></span>${gm}</div>
    <div class="dc-track"><span class="dc-rail"></span><span class="dc-past" style="width: ${nowX}px"></span>${ticks.join("")}${flags}<span class="dc-dot" style="left: ${nowX - 8}px"></span></div>
  </section>`;
}

/** Весь слой. cops: [{ id, name, img, health: {max, value}, morale: {max, value} }]. */
export function caseStageHtml(raw, { isGM = false, cops = [] } = {}) {
  const c = normCase(raw);
  const threads = threadLines(c.cards, isGM).map((t) => `<span class="dc-thread${t.dim ? " is-dim" : ""}" style="left: ${t.x}px; top: ${t.y}px; width: ${t.len}px; transform: rotate(${t.angle}deg)"></span>`).join("");
  const pins = CARDS.filter((d) => isGM || c.cards[d.id].shown)
    .map((d) => `<span class="dc-pin${c.cards[d.id].shown ? "" : " is-dim"}" style="left: ${d.x + d.w / 2 - 6}px; top: ${d.y - 1}px"></span>`).join("");
  const bg = c.bg ? `<img class="dc-bg" src="${esc(c.bg)}" alt="">` : "";
  return `<div class="dc-stage${isGM ? " is-gm" : ""}">
    <div class="dc-bgwrap">${bg}<div class="dc-shade"></div></div>
    ${timeHtml(c, isGM)}
    ${threads}
    ${CARDS.map((d) => cardHtml(d, c.cards[d.id], isGM)).join("")}
    ${pins}
    ${copsHtml(cops)}
  </div>`;
}
