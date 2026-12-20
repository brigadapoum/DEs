// Чистая логика Disco: способности, навыки, бонусы, проверки. Без Foundry — проверяется тестами в node.

export const MODULE_ID = "disco";
export const COP_TYPE = `${MODULE_ID}.cop`;
export const THOUGHT_TYPE = `${MODULE_ID}.thought`;
export const GEAR_TYPE = `${MODULE_ID}.gear`;

/** Способности и навыки — термины официальной русской локализации игры. */
export const ABILITIES = [
  {
    key: "int", label: "Интеллект", color: "#4fb3bf",
    skills: [
      ["logic", "Логика"], ["encyclopedia", "Энциклопедия"], ["rhetoric", "Риторика"],
      ["drama", "Драма"], ["conceptualization", "Концептуализация"], ["visualCalculus", "Визуальный анализ"],
    ],
  },
  {
    key: "psy", label: "Психика", color: "#8a6bc9",
    skills: [
      ["volition", "Сила воли"], ["inlandEmpire", "Внутренняя империя"], ["empathy", "Эмпатия"],
      ["authority", "Авторитет"], ["espritDeCorps", "Полицейская волна"], ["suggestion", "Внушение"],
    ],
  },
  {
    key: "fys", label: "Физиология", color: "#c2463d",
    skills: [
      ["endurance", "Стойкость"], ["painThreshold", "Болевой порог"], ["physicalInstrument", "Грубая сила"],
      ["electrochemistry", "Электрохимия"], ["shivers", "Трепет"], ["halfLight", "Сумрак"],
    ],
  },
  {
    key: "mot", label: "Моторика", color: "#d6a23a",
    skills: [
      ["handEyeCoordination", "Координация"], ["perception", "Восприятие"], ["reactionSpeed", "Скорость реакции"],
      ["savoirFaire", "Эквилибристика"], ["interfacing", "Техника"], ["composure", "Самообладание"],
    ],
  },
];

export const SKILLS = ABILITIES.flatMap((a) => a.skills.map(([key, label]) => ({ key, label, ability: a.key })));
export const SKILL_KEYS = SKILLS.map((s) => s.key);
export const ABILITY_KEYS = ABILITIES.map((a) => a.key);
export const skillInfo = (key) => SKILLS.find((s) => s.key === key) ?? null;
export const abilityInfo = (key) => ABILITIES.find((a) => a.key === key) ?? null;

/** Сложности Random Rules (с. 7): значение по умолчанию для списка и название диапазона. */
export const DIFFICULTIES = [
  { value: 6, label: "Тривиальная" },
  { value: 8, label: "Простая" },
  { value: 10, label: "Средняя" },
  { value: 12, label: "Сложная" },
  { value: 13, label: "Очень сложная" },
  { value: 14, label: "Легендарная" },
  { value: 15, label: "Героическая" },
  { value: 16, label: "Божественная" },
  { value: 18, label: "Невозможная" },
];

export function difficultyLabel(n) {
  const v = Number(n);
  let label = DIFFICULTIES[0].label;
  for (const d of DIFFICULTIES) if (v >= d.value) label = d.label;
  return label;
}

// ── Бонусы вещей и мыслей ─────────────────────────────────────────────────────

const norm = (s) => String(s ?? "").toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();

const NAME_INDEX = (() => {
  const map = new Map();
  for (const s of SKILLS) map.set(norm(s.label), { kind: "skill", key: s.key });
  for (const a of ABILITIES) map.set(norm(a.label), { kind: "ability", key: a.key });
  map.set(norm("Физика"), { kind: "ability", key: "fys" }); // так в книге Random Rules
  map.set(norm("Внутренняя Империя"), { kind: "skill", key: "inlandEmpire" });
  map.set(norm("Здоровье"), { kind: "health" });
  map.set(norm("Мораль"), { kind: "morale" });
  return map;
})();

/**
 * «Энциклопедия +1, Драма −1; Интеллект +1» → [{kind, key, value, label}].
 * Порядок «+1 Логика» тоже понимаем. Нераспознанное возвращаем в unknown, чтобы показать на листе вещи.
 */
export function parseBonuses(text) {
  const bonuses = [];
  const unknown = [];
  for (const raw of String(text ?? "").split(/[,;\n]+/)) {
    const part = raw.replace(/[−–—]/g, "-").trim();
    if (!part) continue;
    let m = part.match(/^(.*?)\s*([+-]\s*\d+)$/);
    let name, num;
    if (m) { name = m[1]; num = m[2]; } else {
      m = part.match(/^([+-]\s*\d+)\s*(.+)$/);
      if (m) { num = m[1]; name = m[2]; }
    }
    const target = name !== undefined ? NAME_INDEX.get(norm(name)) : undefined;
    if (!target) { unknown.push(raw.trim()); continue; }
    const value = Number(num.replace(/\s+/g, ""));
    bonuses.push({ ...target, value, label: name.trim() });
  }
  return { bonuses, unknown };
}

export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

// ── Мысли и вещи живут в данных копа (system.thoughts / system.gear), а не отдельными предметами ──
// Так их не может отменить система мира (Custom System Builder молча отменяет создание чужих предметов).

export const THOUGHT_DEFAULTS = { name: "Новая мысль", img: "icons/svg/daze.svg", status: "research", time: "", researchBonus: "", bonus: "", text: "" };
export const GEAR_DEFAULTS = {
  name: "Новая вещь", img: "icons/svg/item-bag.svg", kind: "keep", active: true, bonus: "", damage: 0,
  effect: "", cost: "", quantity: 1, inEffect: false, text: "",
};

/** Запись для system.thoughts / system.gear из документа списка (data/*.json) или перетащенного предмета. */
export function entryFromDoc(doc, id) {
  const thought = doc.type === THOUGHT_TYPE;
  const base = thought ? THOUGHT_DEFAULTS : GEAR_DEFAULTS;
  const sys = doc.system ?? {};
  const entry = { id, name: doc.name || base.name, img: doc.img || base.img };
  for (const k of Object.keys(base)) if (!(k in entry)) entry[k] = sys[k] ?? base[k];
  return { list: thought ? "thoughts" : "gear", entry };
}

/** Записи копа в виде «предметов» {id, type, name, img, system} — так их понимают расчёт и шаблон. */
export function entriesAsItems(sys) {
  const wrap = (type) => (e) => ({ id: e.id, type, name: e.name, img: e.img, system: e });
  return [...(sys?.thoughts ?? []).map(wrap(THOUGHT_TYPE)), ...(sys?.gear ?? []).map(wrap(GEAR_TYPE))];
}

/** Какие строки бонусов сейчас действуют: вещь — если активна, мысль — по статусу обдумывания. */
export function activeBonusSources(items) {
  const out = [];
  for (const it of items ?? []) {
    const s = it.system ?? {};
    if (it.type === GEAR_TYPE) {
      if (s.kind === "consumable") {
        if (s.inEffect) out.push({ name: it.name, text: s.effect });
      } else if (s.active) out.push({ name: it.name, text: s.bonus });
    } else if (it.type === THOUGHT_TYPE) {
      out.push({ name: it.name, text: s.status === "done" ? s.bonus : s.researchBonus });
    }
  }
  return out;
}

const clampInt = (n, lo, hi, dflt) => {
  if (n === null || n === undefined || n === "") return dflt;
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return dflt;
  return Math.min(hi, Math.max(lo, v));
};

/**
 * Полный расчёт копа. sys — сырые данные (abilities, skills = очки развития, signature, health, morale),
 * items — вещи и мысли актёра. Навык = способность + коронный 1 + развитие + бонусы навыку и способности.
 */
export function computeCop(sys, items) {
  const abilities = {};
  for (const k of ABILITY_KEYS) abilities[k] = clampInt(sys?.abilities?.[k], 0, 12, 1);

  const sources = activeBonusSources(items);
  const skillBonus = Object.fromEntries(SKILL_KEYS.map((k) => [k, []]));
  const abilityBonus = Object.fromEntries(ABILITY_KEYS.map((k) => [k, []]));
  const trackBonus = { health: [], morale: [] };
  for (const src of sources) {
    for (const b of parseBonuses(src.text).bonuses) {
      const entry = { source: src.name, value: b.value };
      if (b.kind === "skill") skillBonus[b.key].push(entry);
      else if (b.kind === "ability") abilityBonus[b.key].push(entry);
      else trackBonus[b.kind].push(entry);
    }
  }
  const sum = (list) => list.reduce((t, e) => t + e.value, 0);

  const signature = SKILL_KEYS.includes(sys?.signature) ? sys.signature : "";
  const skills = {};
  for (const s of SKILLS) {
    const base = abilities[s.ability];
    const sig = signature === s.key ? 1 : 0;
    const dev = clampInt(sys?.skills?.[s.key], -12, 12, 0);
    const bonuses = [...abilityBonus[s.ability], ...skillBonus[s.key]];
    const total = Math.max(0, base + sig + dev + sum(bonuses));
    const cap = base * 2 + (signature && skillInfo(signature).ability === s.ability ? 1 : 0);
    skills[s.key] = {
      key: s.key, label: s.label, ability: s.ability, base, signature: sig === 1, dev,
      bonuses, total, passive: total + 6, overCap: base + sig + dev > cap,
    };
  }
  const healthMax = Math.max(0, skills.endurance.total + sum(trackBonus.health));
  const moraleMax = Math.max(0, skills.volition.total + sum(trackBonus.morale));
  return {
    abilities, signature, skills,
    health: { max: healthMax, value: clampInt(sys?.health?.value, 0, 99, healthMax) },
    morale: { max: moraleMax, value: clampInt(sys?.morale?.value, 0, 99, moraleMax) },
  };
}

// ── Расходники ────────────────────────────────────────────────────────────────

/** «Здоровье +1 или Мораль +1» → ["Здоровье +1", "Мораль +1"]: из чего выбрать при употреблении. */
export function costAlternatives(text) {
  return String(text ?? "").split(/\s+или\s+|\s*\/\s*/i).map((t) => t.trim()).filter(Boolean);
}

/**
 * Употребить: что станет со Здоровьем и Моралью. c — результат computeCop, cost — выбранная строка цены.
 * Лечение не поднимает выше максимума, урон не опускает ниже нуля.
 */
export function applyCost(c, cost) {
  let health = c.health.value;
  let morale = c.morale.value;
  for (const b of parseBonuses(cost).bonuses) {
    if (b.kind === "health") health = Math.max(0, Math.min(c.health.max, health + b.value));
    if (b.kind === "morale") morale = Math.max(0, Math.min(c.morale.max, morale + b.value));
  }
  return { health, morale, healthDelta: health - c.health.value, moraleDelta: morale - c.morale.value };
}

/** Подсказка к навыку: из чего сложено значение. */
export function skillBreakdown(skill) {
  const parts = [`${abilityInfo(skill.ability).label} ${skill.base}`];
  if (skill.signature) parts.push("коронный +1");
  if (skill.dev) parts.push(`развитие ${signed(skill.dev)}`);
  for (const b of skill.bonuses) parts.push(`${b.source} ${signed(b.value)}`);
  return `${parts.join(", ")} = ${skill.total}. Пассивно ${skill.passive}.`;
}

/** Клики по клеткам Здоровья/Морали: клик по n — заполнить до n, повторный по последней — снять одну. */
export function trackClick(value, n) {
  return n === value ? n - 1 : n;
}

// ── Проверки ──────────────────────────────────────────────────────────────────

/** Итог активной проверки: 2к6 + навык + модификаторы ≥ сложность; 6+6 — всегда успех, 1+1 — всегда провал. */
export function resolveCheck({ dice, skill, mods = [], difficulty }) {
  const [a, b] = dice;
  const modSum = mods.reduce((t, m) => t + Number(m.value || 0), 0);
  const total = a + b + skill + modSum;
  let crit = null;
  if (a === 6 && b === 6) crit = "success";
  else if (a === 1 && b === 1) crit = "fail";
  const success = crit === "success" ? true : crit === "fail" ? false : total >= difficulty;
  return { total, modSum, success, crit };
}

/** Шанс успеха в процентах (как в игре перед броском). */
export function successChance(bonus, difficulty) {
  let ok = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    if (a === 6 && b === 6) ok++;
    else if (a === 1 && b === 1) continue;
    else if (a + b + bonus >= difficulty) ok++;
  }
  return Math.round((ok / 36) * 100);
}

/** Пассивная проверка: навык + 6 против сложности, без броска. */
export function resolvePassive(skill, difficulty) {
  return { total: skill + 6, success: skill + 6 >= difficulty };
}

export const CHECK_KINDS = {
  white: { label: "Белая", hint: "провал ничего не ломает; вернуться можно, когда что-то изменится" },
  red: { label: "Красная", hint: "один шанс; провал разыграется в сюжете" },
};

const esc = (s) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export { esc };

const DEFAULT_IMGS = ["icons/svg/mystery-man.svg", "icons/svg/mystery-man-black.svg"];

/** Большой портрет сверху карточки, как в CBR+PNK. Без портрета (или с заглушкой Foundry) — ничего. */
export function portraitHtml(img, name) {
  if (!img || DEFAULT_IMGS.includes(img)) return "";
  return `<div class="disco-card-portrait"><img src="${esc(img)}" alt="">${name ? `<span class="disco-card-name">${esc(name)}</span>` : ""}</div>`;
}

/**
 * Место под миниатюру навыка в сообщении. Сама картинка в сообщение не кладётся (иначе каждый бросок
 * тащил бы её с собой): модуль подставляет её при показе сообщения (хук renderChatMessageHTML).
 */
export const skillArtSlot = (key) => `<div class="disco-card-skillart" data-skill="${esc(key)}"></div>`;

/** HTML карточки проверки в чате. */
export function checkCardHtml({ skillKey, skillValue, dice, mods, difficulty, kind, result, actorName, img }) {
  const s = skillInfo(skillKey);
  const ab = abilityInfo(s.ability);
  const verdict = result.success ? "Успех" : "Провал";
  const critNote = result.crit === "success" ? "Две шестёрки — успех при любой сложности."
    : result.crit === "fail" ? "Две единицы — провал при любой сложности." : "";
  const modsHtml = mods.filter((m) => m.value).map((m) => `<span>${esc(m.label)} ${signed(m.value)}</span>`).join("");
  const kindInfo = CHECK_KINDS[kind];
  return `
<div class="disco-card ${result.success ? "is-success" : "is-fail"}${kind ? ` is-${kind}` : ""}" style="--ab:${ab.color}">
  ${portraitHtml(img, actorName)}
  <div class="disco-card-body">
  ${skillArtSlot(skillKey)}
  <div class="disco-card-main">
  <div class="disco-card-head">
    <span class="disco-card-skill">${esc(s.label)}</span>
    <span class="disco-card-verdict">[${esc(difficultyLabel(difficulty))}: ${verdict}]</span>
  </div>
  ${kindInfo ? `<div class="disco-card-kind" title="${esc(kindInfo.hint)}">${esc(kindInfo.label)} проверка</div>` : ""}
  <div class="disco-card-dice">
    <span class="disco-die${dice[0] === 6 ? " d6" : dice[0] === 1 ? " d1" : ""}">${dice[0]}</span>
    <span class="disco-die${dice[1] === 6 ? " d6" : dice[1] === 1 ? " d1" : ""}">${dice[1]}</span>
    <span class="disco-card-plus">+ ${skillValue}</span>
    <span class="disco-card-total">= ${result.total}</span>
    <span class="disco-card-vs">против ${difficulty}</span>
  </div>
  ${modsHtml ? `<div class="disco-card-mods">${modsHtml}</div>` : ""}
  ${critNote ? `<div class="disco-card-crit">${critNote}</div>` : ""}
  </div>
  </div>
</div>`.trim();
}

/** HTML пассивной проверки. */
export function passiveCardHtml({ skillKey, skillValue, difficulty, result, actorName, img }) {
  const s = skillInfo(skillKey);
  const ab = abilityInfo(s.ability);
  return `
<div class="disco-card is-passive ${result.success ? "is-success" : "is-fail"}" style="--ab:${ab.color}">
  ${portraitHtml(img, actorName)}
  <div class="disco-card-body">
  ${skillArtSlot(skillKey)}
  <div class="disco-card-main">
  <div class="disco-card-head">
    <span class="disco-card-skill">${esc(s.label)}</span>
    <span class="disco-card-verdict">[${esc(difficultyLabel(difficulty))}: ${result.success ? "Успех" : "Провал"}]</span>
  </div>
  <div class="disco-card-kind">Пассивная проверка: ${skillValue} + 6 = ${result.total} против ${difficulty}</div>
  </div>
  </div>
</div>`.trim();
}

/** HTML реплики навыка — как голос в голове в игре. */
export function voiceCardHtml({ skillKey, text, actorName }) {
  const s = skillInfo(skillKey);
  const ab = abilityInfo(s.ability);
  const body = esc(text).replace(/\n/g, "<br>");
  return `
<div class="disco-voice" style="--ab:${ab.color}">
  ${skillArtSlot(skillKey)}
  <div class="disco-voice-main"><span class="disco-voice-skill">${esc(s.label.toUpperCase())}</span><span class="disco-voice-dash"> — </span><span class="disco-voice-text">${body}</span>
  ${actorName ? `<div class="disco-card-who">${esc(actorName)}</div>` : ""}</div>
</div>`.trim();
}

// ── Звания РГМ (Источники/Звания РГМ.md): подсказки к полю, вписать можно любое ──
export const RANKS = [
  "Младший офицер", "Патрульный офицер", "Сержант", "Лейтенант",
  "Сержант-ефрейтор", "Лейтенант-ефрейтор", "Лейтенант-дважды-ефрейтор",
  "Лейтенант-детектив", "Сержант-детектив", "Сателлит-сержант", "Сателлит-лейтенант",
];

// ── Контекст листа ────────────────────────────────────────────────────────────

/** Всё, что нужно шаблону листа копа. Чистая функция: на вход — данные, на выход — объект для Handlebars. */
/** Путь к арту навыка в папке мира: <папка>/<ключ навыка>.webp. Пустая папка — без арта. */
export function skillArtPath(folder, key) {
  const f = String(folder ?? "").trim().replace(/\\/g, "/").replace(/\/+$/, "");
  return f ? encodeURI(`${f}/${key}.webp`) : "";
}

/**
 * Карта «навык → адрес картинки» из списка файлов папки (как его отдаёт файловый браузер Foundry).
 * Имя файла сравнивается без регистра и расширения: logic.webp, Logic.PNG, «Логика.webp» — всё подходит.
 */
export function artMapFromFiles(files) {
  const byName = new Map();
  for (const url of files ?? []) {
    const base = decodeURIComponent(String(url).split(/[?#]/)[0].split("/").pop() ?? "");
    const stem = norm(base.replace(/\.[a-z0-9]+$/i, ""));
    if (stem) byName.set(stem, url);
  }
  const out = {};
  for (const s of SKILLS) {
    const url = byName.get(norm(s.key)) ?? byName.get(norm(s.label));
    if (url) out[s.key] = url;
  }
  return out;
}

export function buildCopContext({ name, img, sys, items, editMode, editable, artFolder = "", artUrls = null }) {
  const c = computeCop(sys, items);
  const boxes = (track) => Array.from({ length: Math.max(track.max, track.value) }, (_, i) => ({
    n: i + 1, filled: i < track.value, over: i >= track.max,
  }));
  const abilities = ABILITIES.map((a) => ({
    key: a.key, label: a.label, color: a.color, value: c.abilities[a.key],
    skills: a.skills.map(([key]) => {
      const s = c.skills[key];
      return { ...s, tooltip: skillBreakdown(s), hasBonus: s.bonuses.length > 0 || s.dev !== 0, art: artUrls ? (artUrls[key] ?? "") : skillArtPath(artFolder, key) };
    }),
  }));
  const thoughts = [];
  const gear = [];
  for (const it of items ?? []) {
    const s = it.system ?? {};
    if (it.type === THOUGHT_TYPE) {
      const done = s.status === "done";
      thoughts.push({
        id: it.id, name: it.name, img: it.img, done,
        statusLabel: done ? "усвоена" : "обдумывается",
        time: s.time ?? "", bonusText: (done ? s.bonus : s.researchBonus) || "",
      });
    } else if (it.type === GEAR_TYPE) {
      const consumable = s.kind === "consumable";
      const qty = Number(s.quantity ?? 0);
      gear.push({
        id: it.id, name: it.name, img: it.img, active: !!s.active, damage: s.damage || 0,
        consumable, quantity: qty, empty: consumable && qty <= 0, inEffect: consumable && !!s.inEffect,
        bonusText: consumable ? [s.effect && `${s.effect} на сцену`, s.cost].filter(Boolean).join("; ") : (s.bonus || ""),
      });
    }
  }
  return {
    name, img, editMode: !!editMode, editable: !!editable,
    rank: sys?.rank ?? "",
    rankOptions: [...RANKS, ...(sys?.rank && !RANKS.includes(sys.rank) ? [sys.rank] : [])]
      .map((value) => ({ value, selected: value === sys?.rank })),
    archetype: sys?.archetype ?? "", quote: sys?.quote ?? "", notes: sys?.notes ?? "", state: sys?.state ?? "",
    abilities,
    health: { ...c.health, boxes: boxes(c.health), zero: c.health.value === 0 },
    morale: { ...c.morale, boxes: boxes(c.morale), zero: c.morale.value === 0 },
    savoirFaire: c.skills.savoirFaire.passive,
    signatureLabel: c.signature ? skillInfo(c.signature).label : "",
    thoughts, gear, hasThoughts: thoughts.length > 0, hasGear: gear.length > 0,
    anyInEffect: gear.some((g) => g.inEffect),
    abilitySum: ABILITY_KEYS.reduce((t, k) => t + c.abilities[k], 0),
  };
}
