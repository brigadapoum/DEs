// Чистая логика Disco: способности, навыки, бонусы, проверки. Без Foundry — проверяется тестами в node.

export const MODULE_ID = "disco";
export const COP_TYPE = `${MODULE_ID}.cop`;
export const THOUGHT_TYPE = `${MODULE_ID}.thought`;
export const GEAR_TYPE = `${MODULE_ID}.gear`;

/** Способности и навыки — термины официальной русской локализации игры. */
export const ABILITIES = [
  {
    key: "int", label: "Интеллект", color: "#5a97a8",
    skills: [
      ["logic", "Логика"], ["encyclopedia", "Энциклопедия"], ["rhetoric", "Риторика"],
      ["drama", "Драма"], ["conceptualization", "Концептуализация"], ["visualCalculus", "Визуальный анализ"],
    ],
  },
  {
    key: "psy", label: "Психика", color: "#7f69b5",
    skills: [
      ["volition", "Сила воли"], ["inlandEmpire", "Внутренняя империя"], ["empathy", "Эмпатия"],
      ["authority", "Авторитет"], ["espritDeCorps", "Полицейская волна"], ["suggestion", "Внушение"],
    ],
  },
  {
    key: "fys", label: "Физиология", color: "#a8324a",
    skills: [
      ["endurance", "Стойкость"], ["painThreshold", "Болевой порог"], ["physicalInstrument", "Грубая сила"],
      ["electrochemistry", "Электрохимия"], ["shivers", "Трепет"], ["halfLight", "Сумрак"],
    ],
  },
  {
    key: "mot", label: "Моторика", color: "#c4a044",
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


/** Чем занят навык и какой у него нрав — подсказка на листе и строка в окне броска. Тексты свои, как в памятке игрокам. */
export const SKILL_ABOUT = {
  logic: "Сопоставляет факты и ловит на противоречиях. Обожает быть правой и легко ведётся на лесть.",
  encyclopedia: "Знает всё обо всём: историю, марки мотокарет, сорта сыра. Нужное вспоминает вперемешку с бесполезным.",
  rhetoric: "Ведёт споры, слышит подтекст и чужую политику. Хочет победить в разговоре, даже когда нужно просто узнать адрес.",
  drama: "Врёт и распознаёт враньё. Любую беседу считает сценой, а тебя — звездой труппы.",
  conceptualization: "Видит красоту, стиль и замысел. Беспощадный критик: банальность ранит её сильнее пули.",
  visualCalculus: "Восстанавливает события по следам: траектории, расстояния, кто где стоял. К людям равнодушен.",
  volition: "Держит тебя в строю и не даёт сдаться. От неё зависит Мораль. Самый здравый голос в голове и самый занудный.",
  inlandEmpire: "Предчувствия, сны и беседы с неживыми предметами. Иногда галстук действительно знает больше свидетеля.",
  empathy: "Чувствует, что у человека на душе и о чём он молчит. Чужая боль при этом становится и твоей.",
  authority: "Требует уважения и умеет давить. Срывается на крик, если уважения не дают.",
  espritDeCorps: "Чутьё на своих: понимаешь напарников без слов и знаешь, как думают копы.",
  suggestion: "Мягко подводит людей к нужной мысли, так что они считают её своей. Обаяние с лёгким привкусом стыда.",
  endurance: "Здоровье, сердце и выносливость. От неё зависит, сколько ударов переживёт твоё тело.",
  painThreshold: "Помогает терпеть боль и действовать через неё. Подозрительно часто просит добавки.",
  physicalInstrument: "Мышцы: выбить дверь, поднять тяжёлое, ударить. В драке бьёшь ею. Любой вопрос предлагает решать кулаком.",
  electrochemistry: "Знает всё о веществах, выпивке и удовольствиях. Хочет их прямо сейчас.",
  shivers: "Через него с тобой говорит Ревашоль: ветер, дождь, далёкие улицы. Мурашки приходят раньше улик.",
  halfLight: "Животный страх и готовность ударить раньше всех. Чует угрозу, даже когда её нет.",
  handEyeCoordination: "Точность рук: стрелять, бросать и ловить. В драке из неё стреляешь. Очень хочет достать пистолет.",
  perception: "Зрение, слух, нюх. Замечает мелочи, которые все пропустили, и не умеет отключаться.",
  reactionSpeed: "Уклоняется от пуль и острых слов. В драке защищает от выстрелов. Успевает ответить раньше, чем подумать.",
  savoirFaire: "Ловкость, скрытность и стиль. В драке защищает от ударов. Готова рискнуть шеей ради красивого трюка.",
  interfacing: "Замки, приборы, моторы и чужие карманы. С механизмами ей проще, чем с людьми.",
  composure: "Держит лицо и осанку, читает чужие позы. Не даёт показать, что внутри всё рушится.",
};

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
 * «Эмпатия +1 к напарнику» — условный бонус (conditional): сам не действует, в окне броска появляется галочка.
 */
export function parseBonuses(text) {
  const bonuses = [];
  const unknown = [];
  const conditional = [];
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
    if (!target) {
      const c = part.match(/^(.+?)\s*([+-]\s*\d+)\s+(\S.*)$/);
      const t = c && NAME_INDEX.get(norm(c[1]));
      if (t) conditional.push({ ...t, value: Number(c[2].replace(/\s+/g, "")), label: c[1].trim(), cond: c[3].trim() });
      else unknown.push(raw.trim());
      continue;
    }
    const value = Number(num.replace(/\s+/g, ""));
    bonuses.push({ ...target, value, label: name.trim() });
  }
  return { bonuses, unknown, conditional };
}

export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

// ── Мысли и вещи живут в данных копа (system.thoughts / system.gear), а не отдельными предметами ──
// Так их не может отменить система мира (Custom System Builder молча отменяет создание чужих предметов).

export const THOUGHT_DEFAULTS = { name: "Новая мысль", img: "icons/svg/daze.svg", status: "research", time: "", size: 3, filled: 0, when: "", researchBonus: "", bonus: "", note: "", rule: "", text: "" };
/** Мест в шкафчике: обдумываемые и усвоенные вместе. */
export const THOUGHT_SLOTS = 3;
export const GEAR_DEFAULTS = {
  name: "Новая вещь", img: "icons/svg/item-bag.svg", kind: "keep", active: true, bonus: "", damage: 0,
  effect: "", cost: "", substance: "", quantity: 1, pack: 0, inEffect: false, text: "",
};

/** Запись для system.thoughts / system.gear из документа списка (data/*.json) или перетащенного предмета. */
export function entryFromDoc(doc, id) {
  const thought = doc.type === THOUGHT_TYPE;
  const base = thought ? THOUGHT_DEFAULTS : GEAR_DEFAULTS;
  const sys = doc.system ?? {};
  const entry = { id, name: doc.name || base.name, img: doc.img || base.img };
  for (const k of Object.keys(base)) if (!(k in entry)) entry[k] = sys[k] ?? (k === "size" ? 0 : base[k]); // мысли до 0.4.2 — без счётчика
  return { list: thought ? "thoughts" : "gear", entry };
}

/** Записи копа в виде «предметов» {id, type, name, img, system} — так их понимают расчёт и шаблон. */
export function entriesAsItems(sys) {
  const wrap = (type) => (e) => ({ id: e.id, type, name: e.name, img: e.img, system: e });
  return [...(sys?.thoughts ?? []).map(wrap(THOUGHT_TYPE)), ...(sys?.gear ?? []).map(wrap(GEAR_TYPE))];
}

// ── Особые правила мыслей ─────────────────────────────────────────────────────
// То, что не записать как «Навык +1»: связь с веществами и проверками. Действует, когда мысль усвоена;
// research — отдельное действие, пока обдумывается.

export const RULES = {
  boiadeiro: { label: "Сигареты дают Интеллект +2 вместо +1", substance: { tobacco: { effect: "Интеллект +2" } } },
  nationhood: { label: "Алкоголь даёт Физиологию +2 вместо +1", substance: { alcohol: { effect: "Физиология +2" } } },
  lonesome: { label: "Амфетамины дают ещё и Психику +1", substance: { speed: { add: "Психика +1" } } },
  wasteland: { label: "Алкоголь больше не даёт бонусов", substance: { alcohol: { none: true } } },
  antagonist: { label: "Алкоголь не даёт штрафов, наркотики не дают бонусов", substance: { alcohol: { noPenalty: true }, speed: { none: true }, pyrholidon: { none: true } } },
  noGuarantees: { label: "Криты чаще: 11–12 на кубиках — успех, 2–3 — провал", research: "Все красные проверки провалены" },
  lawbringer: { label: "Пассивные проверки Координации всегда успешны" },
  remoteViewers: { label: "Пассивные проверки Психики легче на 1" },
  trivia: { label: "Удачная пассивная Энциклопедия: Мораль +1 и 2 реала" },
  artDegree: { label: "Удачная пассивная Концептуализация: Мораль +1" },
  mazov: { label: "Провал белой проверки возвращает всю Мораль" },
  bankruptcy: { label: "Провал белой проверки Интеллекта: +1 реал" },
  selfCritique: { label: "Провал красной лечит: Интеллект и Психика — Мораль +1, Физиология и Моторика — Здоровье +1" },
};

/** Какие особые правила сейчас у копа: { ключ: { done, source } }. */
export function activeRules(items) {
  const out = {};
  for (const it of items ?? []) {
    const s = it.system ?? {};
    if (it.type !== THOUGHT_TYPE || !Object.hasOwn(RULES, s.rule ?? "")) continue;
    const done = s.status === "done";
    if (!out[s.rule] || done) out[s.rule] = { done, source: it.name };
  }
  return out;
}

export const SUBSTANCES = { alcohol: "алкоголь", tobacco: "сигареты", speed: "амфетамины", pyrholidon: "пирролидон" };

/** Что это за вещество: поле расходника, а если пусто — по названию. */
export function substanceOf(name, s) {
  if (Object.hasOwn(SUBSTANCES, s?.substance ?? "")) return s.substance;
  const n = norm(name);
  if (/^алкогол/.test(n)) return "alcohol";
  if (/^сигарет/.test(n)) return "tobacco";
  if (/^(амфетамин|спид)/.test(n)) return "speed";
  if (/^пирролидон/.test(n)) return "pyrholidon";
  return "";
}

/** Применений в упаковке: поле pack, а если пусто (вещи до 0.5.5) — по названию. 1 — трекер не нужен. */
export function packOf(name, s) {
  const pack = clampInt(s?.pack, 0, 12, 0);
  if (pack) return pack;
  return substanceOf(name, s) || /^друамин/.test(norm(name)) ? 3 : 1;
}

/** Трекер применений: деления на все начатые упаковки, закрашены оставшиеся. Больше 12 — только число. */
export function usesTrack(name, s) {
  const pack = packOf(name, s);
  const left = Math.max(0, Math.round(Number(s?.quantity) || 0));
  const total = Math.max(1, Math.ceil(left / pack)) * pack;
  if (pack < 2 || total > 12) return null;
  return { left, total, segments: Array.from({ length: total }, (_, i) => ({ n: i + 1, on: i < left })) };
}

/**
 * Запись с листа или из «Предметов»: если в ней дословно прежний текст модуля, вернуть новый. Правленное руками не трогаем.
 * fresh — { имя: {when, text} }, legacy — { имя: {when: […], text: […]} }. → { when?, text? } или null.
 */
export function refreshedTexts(name, s, fresh, legacy) {
  const out = {};
  for (const k of ["when", "text"]) {
    const next = fresh[name]?.[k];
    if (next && s?.[k] !== next && legacy[name]?.[k]?.includes(s?.[k])) out[k] = next;
  }
  return Object.keys(out).length ? out : null;
}

/** Расходник с учётом усвоенных мыслей: { effect, cost, sources } — sources: какие мысли вмешались. */
export function consumableEffect(name, s, rules) {
  const sub = substanceOf(name, s);
  let effect = s?.effect ?? "", cost = s?.cost ?? "", none = false;
  const add = [], sources = [];
  if (sub) for (const [key, r] of Object.entries(rules ?? {})) {
    const m = r.done && RULES[key].substance?.[sub];
    if (!m) continue;
    sources.push(r.source);
    if (m.effect) effect = m.effect;
    if (m.add) add.push(m.add);
    if (m.none) none = true;
    if (m.noPenalty) cost = cost.split(/[,;]+/).map((t) => t.trim()).filter((t) => t && !(parseBonuses(t).bonuses[0]?.value < 0)).join(", ");
  }
  return { effect: none ? "" : [effect, ...add].filter(Boolean).join(", "), cost, sources };
}

/** Привести счётчик мысли в порядок: закрашено не больше делений, полный счётчик — мысль усвоена. Без счётчика (size 0) статус ставят руками. */
export function normThought(e) {
  const size = clampInt(e.size, 0, 12, 0);
  const filled = clampInt(e.filled, 0, size, 0);
  return { ...e, size, filled, status: size ? (filled >= size ? "done" : "research") : (e.status === "done" ? "done" : "research") };
}

/** Конец сессии: +1 деление каждой обдумываемой мысли. → { list, done } — done: имена усвоенных этим делением. */
export function sessionTick(thoughts) {
  const done = [];
  let ticked = 0;
  const list = (thoughts ?? []).map((e) => {
    if (!e.size || e.status === "done") return e;
    const next = normThought({ ...e, filled: (e.filled ?? 0) + 1 });
    ticked++;
    if (next.status === "done") done.push(next);
    return next;
  });
  return { list, done, ticked };
}

/** Что даёт мысль в своём нынешнем статусе — строкой для листа и чата. */
export function thoughtEffectText(s) {
  const rule = Object.hasOwn(RULES, s.rule ?? "") ? RULES[s.rule] : null;
  return s.status === "done"
    ? [s.bonus, rule?.label, s.note].filter(Boolean).join("; ")
    : [s.researchBonus, rule?.research].filter(Boolean).join("; ");
}

/** Какие строки бонусов сейчас действуют: вещь — если активна, мысль — по статусу обдумывания. */
export function activeBonusSources(items) {
  const out = [];
  const rules = activeRules(items);
  for (const it of items ?? []) {
    const s = it.system ?? {};
    if (it.type === GEAR_TYPE) {
      if (s.kind === "consumable") {
        if (s.inEffect) out.push({ name: it.name, text: consumableEffect(it.name, s, rules).effect });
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
  const conditional = [];
  for (const src of sources) {
    const parsed = parseBonuses(src.text);
    for (const b of parsed.conditional) if (b.key) conditional.push({ ...b, source: src.name });
    for (const b of parsed.bonuses) {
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
    /** Условные бонусы к навыку: галочки в окне броска. */
    conditionalFor: (key) => conditional.filter((b) => b.key === key || b.key === skillInfo(key).ability),
    rules: activeRules(items),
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
  return `${SKILL_ABOUT[skill.key] ? `${SKILL_ABOUT[skill.key]}\n` : ""}${parts.join(", ")} = ${skill.total}. Пассивно ${skill.passive}.`;
}

/** Клики по клеткам Здоровья/Морали: клик по n — заполнить до n, повторный по последней — снять одну. */
export function trackClick(value, n) {
  return n === value ? n - 1 : n;
}

/** Здоровье и Мораль в конце сцены: вещества больше не действуют, лишние клетки над максимумом сгорают. null — «полное», не трогаем. */
export function endSceneTracks(sys, after) {
  const out = {};
  for (const t of ["health", "morale"]) {
    const v = sys?.[t]?.value;
    if (v !== null && v !== undefined && v > after[t].max) out[`system.${t}.value`] = after[t].max;
  }
  return out;
}

// ── Чёрная проверка: Здоровье или Мораль на нуле ──────────────────────────────

export const BLACK_DIFFICULTY = 8;
export const BLACK_TRACKS = { health: "Здоровье", morale: "Мораль" };

/** 2к6 без навыка и бонусов против 8. */
export const resolveBlack = (dice) => ({ total: dice[0] + dice[1], success: dice[0] + dice[1] >= BLACK_DIFFICULTY });

/** Карточка чёрной проверки. end — результат к6, если провал; сама таблица финалов — в журнале мастера. */
export function blackCardHtml({ track, dice, result, end = 0, actorName, img }) {
  const die = (n) => `<span class="disco-die${n === 6 ? " d6" : n === 1 ? " d1" : ""}">${n}</span>`;
  return `
<div class="disco-card is-black ${result.success ? "is-success" : "is-fail"}" style="--ab:${track === "morale" ? "#7f69b5" : "#a8324a"}">
  ${portraitHtml(img, actorName)}
  <div class="disco-card-body"><div class="disco-card-main">
  <div class="disco-card-head"><span class="disco-card-skill">${esc(BLACK_TRACKS[track])} на нуле</span> <span class="disco-card-verdict">[${result.success ? "Успех" : "Провал"}]</span></div>
  <div class="disco-card-kind">Чёрная проверка</div>
  <div class="disco-card-dice">${die(dice[0])}${die(dice[1])}<span class="disco-card-total">= ${result.total}</span><span class="disco-card-vs">против ${BLACK_DIFFICULTY}</span></div>
  ${result.success
    ? `<div class="disco-card-crit">Полчаса игрового времени, чтобы восстановить хотя бы одну клетку.</div>`
    : `<div class="disco-card-crit">Трагичный финал. Строка таблицы, к6:</div><div class="disco-headline">${end}</div>`}
  </div></div>
</div>`;
}

// ── Проверки ──────────────────────────────────────────────────────────────────

/** Итог активной проверки: 2к6 + навык + модификаторы ≥ сложность; 6+6 — всегда успех, 1+1 — всегда провал. critShift 1 — криты с 11 и до 3; forcedFail — провал при любом броске. */
export function resolveCheck({ dice, skill, mods = [], difficulty, critShift = 0, forcedFail = false }) {
  const [a, b] = dice;
  const modSum = mods.reduce((t, m) => t + Number(m.value || 0), 0);
  const total = a + b + skill + modSum;
  let crit = null;
  if (a + b >= 12 - critShift) crit = "success";
  else if (a + b <= 2 + critShift) crit = "fail";
  if (forcedFail) return { total, modSum, success: false, crit: crit === "fail" ? crit : null };
  const success = crit === "success" ? true : crit === "fail" ? false : total >= difficulty;
  return { total, modSum, success, crit };
}

/** Шанс успеха в процентах (как в игре перед броском). */
export function successChance(bonus, difficulty, critShift = 0) {
  let ok = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    if (a + b >= 12 - critShift) ok++;
    else if (a + b <= 2 + critShift) continue;
    else if (a + b + bonus >= difficulty) ok++;
  }
  return Math.round((ok / 36) * 100);
}

/** Пассивная проверка: навык + 6 против сложности, без броска. */
export function resolvePassive(skill, difficulty) {
  return { total: skill + 6, success: skill + 6 >= difficulty };
}

/** Пассивная проверка с учётом мыслей: { total, success, notes }. */
export function passiveWithRules(c, skillKey, difficulty) {
  const { ability } = skillInfo(skillKey);
  const notes = [];
  let d = difficulty;
  if (ability === "psy" && c.rules.remoteViewers?.done) { d -= 1; notes.push(`${c.rules.remoteViewers.source}: легче на 1.`); }
  const r = resolvePassive(c.skills[skillKey].total, d);
  if (!r.success && skillKey === "handEyeCoordination" && c.rules.lawbringer?.done) {
    r.success = true;
    notes.push(`${c.rules.lawbringer.source}: Координация пассивно всегда успешна.`);
  }
  return { ...r, notes };
}

/**
 * Что мысли дают после проверки. kind: white | red | passive. → { health, morale, notes }:
 * health и morale — новые значения или null, если не изменились.
 */
export function afterCheck(c, { skillKey, kind, success }) {
  const { ability } = skillInfo(skillKey);
  const on = (k) => (c.rules[k]?.done ? c.rules[k].source : "");
  const notes = [];
  let health = c.health.value, morale = c.morale.value;
  const heal = (track, to, source) => {
    const cur = track === "health" ? health : morale;
    const next = Math.min(c[track].max, to);
    if (next > cur) { if (track === "health") health = next; else morale = next; }
    const label = track === "health" ? "Здоровье" : "Мораль";
    notes.push(`${source}: ${label} ${next > cur ? `${signed(next - cur)} (${next})` : "и так на максимуме"}.`);
  };
  if (kind === "passive" && success) {
    if (skillKey === "encyclopedia" && on("trivia")) { heal("morale", morale + 1, on("trivia")); notes.push("Ещё 2 реала."); }
    if (skillKey === "conceptualization" && on("artDegree")) heal("morale", morale + 1, on("artDegree"));
  }
  if (kind === "white" && !success) {
    if (on("mazov")) heal("morale", c.morale.max, on("mazov"));
    if (ability === "int" && on("bankruptcy")) notes.push(`${on("bankruptcy")}: +1 реал.`);
  }
  if (kind === "red" && !success && on("selfCritique")) {
    if (ability === "int" || ability === "psy") heal("morale", morale + 1, on("selfCritique"));
    else heal("health", health + 1, on("selfCritique"));
  }
  return { health: health !== c.health.value ? health : null, morale: morale !== c.morale.value ? morale : null, notes };
}

const notesHtml = (notes) => (notes ?? []).map((n) => `<div class="disco-card-crit">${esc(n)}</div>`).join("");

export const CHECK_KINDS = {
  plain: { label: "Обычная", hint: "просто бросок против сложности, без особых условий" },
  white: { label: "Белая", hint: "провал ничего не ломает; вернуться можно, когда что-то изменится" },
  red: { label: "Красная", hint: "один шанс; провал разыграется в сюжете" },
  black: { label: "Чёрная", hint: "Здоровье или Мораль на нуле: 2к6 без навыка и бонусов, нужно 8, попытка одна" },
};

/** Какая шкала под чёрной проверкой: та, что на нуле; если на нуле обе или ни одной — по навыку (тело — Здоровье, голова — Мораль). */
export function blackTrackFor(c, skillKey) {
  const zero = ["health", "morale"].filter((t) => c[t].value === 0);
  if (zero.length === 1) return zero[0];
  return ["int", "psy"].includes(skillInfo(skillKey).ability) ? "morale" : "health";
}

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
export function checkCardHtml({ skillKey, skillValue, dice, mods, difficulty, kind, result, actorName, img, notes = [], versus = false }) {
  const s = skillInfo(skillKey);
  const ab = abilityInfo(s.ability);
  const verdict = result.success ? "Успех" : "Провал";
  const critNote = result.crit === "success" ? `${dice[0] + dice[1] === 12 ? "Две шестёрки" : "11 на кубиках"} — успех при любой сложности.`
    : result.crit === "fail" ? `${dice[0] + dice[1] === 2 ? "Две единицы" : "3 на кубиках"} — провал при любой сложности.` : "";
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
    <span class="disco-card-verdict">[${versus ? "Против пассива" : esc(difficultyLabel(difficulty))}: ${verdict}]</span>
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
  ${critNote ? `<div class="disco-card-crit">${critNote}</div>` : ""}${notesHtml(notes)}
  </div>
  </div>
</div>`.trim();
}

/** HTML пассивной проверки. */
export function passiveCardHtml({ skillKey, skillValue, difficulty, result, actorName, img, notes = [] }) {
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
  ${notesHtml(notes)}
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
        time: s.time ?? "", bonusText: thoughtEffectText(s), when: done ? "" : (s.when ?? ""), about: s.text ?? "",
        counter: s.size > 0, filled: s.filled ?? 0, size: s.size ?? 0,
        segments: Array.from({ length: s.size ?? 0 }, (_, i) => ({ n: i + 1, on: i < (s.filled ?? 0) })),
      });
    } else if (it.type === GEAR_TYPE) {
      const consumable = s.kind === "consumable";
      const qty = Number(s.quantity ?? 0);
      const eff = consumable ? consumableEffect(it.name, s, c.rules) : null;
      gear.push({
        about: s.text ?? "",
        id: it.id, name: it.name, img: it.img, active: !!s.active, damage: s.damage || 0,
        consumable, quantity: qty, uses: consumable ? usesTrack(it.name, s) : null, empty: consumable && qty <= 0, inEffect: consumable && !!s.inEffect,
        bonusText: consumable ? [eff.effect && `${eff.effect} на сцену`, eff.cost, ...eff.sources.map((x) => `мысль «${x}»`)].filter(Boolean).join("; ") : (s.bonus || ""),
      });
    }
  }
  return {
    name, img, editMode: !!editMode, editable: !!editable,
    money: sys?.money ?? 0,
    rank: sys?.rank ?? "", rankLong: String(sys?.rank ?? "").length > 18,
    rankOptions: [...RANKS, ...(sys?.rank && !RANKS.includes(sys.rank) ? [sys.rank] : [])]
      .map((value) => ({ value, selected: value === sys?.rank })),
    archetype: sys?.archetype ?? "", quote: sys?.quote ?? "", notes: sys?.notes ?? "", state: sys?.state ?? "",
    abilities,
    health: { ...c.health, boxes: boxes(c.health), zero: c.health.value === 0 },
    morale: { ...c.morale, boxes: boxes(c.morale), zero: c.morale.value === 0 },
    savoirFaire: c.skills.savoirFaire.passive, reactionSpeed: c.skills.reactionSpeed.passive,
    signatureLabel: c.signature ? skillInfo(c.signature).label : "",
    thoughts, gear, slotsUsed: thoughts.length, slotsMax: THOUGHT_SLOTS, slotsFull: thoughts.length >= THOUGHT_SLOTS,
    freeSlots: Array.from({ length: Math.max(0, THOUGHT_SLOTS - thoughts.length) }), canTick: thoughts.some((t) => t.counter && !t.done),
    hasThoughts: thoughts.length > 0, hasGear: gear.length > 0,
    anyInEffect: gear.some((g) => g.inEffect),
    abilitySum: ABILITY_KEYS.reduce((t, k) => t + c.abilities[k], 0),
  };
}
