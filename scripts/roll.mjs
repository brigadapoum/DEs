// Броски из листа: активная проверка с окном сложности, пассивная проверка, реплика навыка.
import {
  DIFFICULTIES, CHECK_KINDS, computeCop, skillInfo, abilityInfo, successChance,
  resolveCheck, resolvePassive, checkCardHtml, passiveCardHtml, voiceCardHtml, esc, signed, skillArtPath,
  entriesAsItems,
} from "./logic.mjs";

/**
 * Папка арта навыков как абсолютный адрес. Относительный путь в CSS-переменной браузер достроил бы
 * от папки стилей модуля (modules/disco/styles/…), поэтому превращаем его в путь от корня сервера.
 */
export const artFolder = () => {
  let f = "";
  try { f = String(game.settings.get("disco", "skillArt") ?? "").trim(); } catch { return ""; }
  if (!f || /^([a-z][a-z0-9+.-]*:)?\/\//i.test(f) || f.startsWith("/") || f.startsWith("data:")) return f;
  return foundry.utils.getRoute(f);
};

/** Мысли и вещи копа (из его данных) плюс настоящие предметы Foundry, если они вдруг есть. */
/** Адрес файла для <img>/CSS: полный URL оставляем, относительный путь — от корня сервера. */
export const absUrl = (u) => {
  const s = String(u ?? "");
  if (!s || /^([a-z][a-z0-9+.-]*:)?\/\//i.test(s) || s.startsWith("/") || s.startsWith("data:")) return s;
  return foundry.utils.getRoute(s);
};

/** Карта «навык → адрес», которую мастер собрал из папки арта (настройка skillArtUrls). Пусто — null. */
export const artUrls = () => {
  // Арт, загруженный кнопкой «Арт навыков», хранится в самом мире — он важнее папки.
  try {
    const data = game.settings.get("disco", "skillArtData");
    if (data && typeof data === "object" && Object.keys(data).length) return data;
  } catch { /* настройки ещё нет */ }
  let map = null;
  try { map = game.settings.get("disco", "skillArtUrls"); } catch { return null; }
  if (!map || typeof map !== "object" || !Object.keys(map).length) return null;
  return Object.fromEntries(Object.entries(map).map(([k, v]) => [k, absUrl(v)]));
};

export const itemsOf = (actor) => [
  ...entriesAsItems(actor.system),
  ...actor.items.contents.map((i) => ({ id: i.id, type: i.type, name: i.name, img: i.img, system: i.system })),
];

function difficultyOptions(selected = 10) {
  return DIFFICULTIES.map((d) => `<option value="${d.value}"${d.value === selected ? " selected" : ""}>${d.value} — ${esc(d.label)}</option>`).join("");
}

/** Значения формы окна броска. */
export function readRollForm(form) {
  const el = form?.elements ?? {};
  return {
    difficulty: Number(el.difficulty?.value ?? 10),
    mod: Number(el.mod?.value || 0),
    advice: !!el.advice?.checked,
    kind: el.kind?.value ?? "white",
  };
}

/** Живой пересчёт шанса в окне броска. Вешается из хука renderDialogV2. */
export function wireRollDialog(root) {
  const box = root?.querySelector?.(".disco-roll-dialog");
  if (!box || box.dataset.wired) return;
  box.dataset.wired = "1";
  const out = box.querySelector("[data-chance]");
  const base = Number(box.dataset.skill || 0);
  const passive = box.dataset.passive === "1";
  const get = (n) => box.querySelector(`[name="${n}"]`);
  const update = () => {
    const difficulty = Number(get("difficulty")?.value ?? 10);
    const mod = Number(get("mod")?.value || 0) + (get("advice")?.checked ? 2 : 0);
    if (out) out.textContent = passive ? (base + 6 >= difficulty ? "успех" : "провал") : `${successChance(base + mod, difficulty)}%`;
  };
  box.addEventListener("input", update);
  box.addEventListener("change", update);
  update();
}

/** Активная проверка: окно (сложность, модификатор, совет, белая/красная) → бросок 2к6 → карточка в чат. */
export async function rollSkill(actor, skillKey) {
  const c = computeCop(actor.system, itemsOf(actor));
  const skill = c.skills[skillKey];
  const info = skillInfo(skillKey);
  const ab = abilityInfo(info.ability);
  const D = foundry.applications.api.DialogV2;
  const kinds = Object.entries(CHECK_KINDS).map(([k, v]) => `<option value="${k}" title="${esc(v.hint)}">${esc(v.label)}</option>`).join("");
  const content = `
<div class="disco-roll-dialog" style="--ab:${ab.color}" data-skill="${skill.total}">
  <div class="disco-roll-skill"><span>${esc(info.label)}</span><b>${skill.total}</b></div>
  <label>Сложность <select name="difficulty">${difficultyOptions(10)}</select></label>
  <label>Модификатор <input type="number" name="mod" value="0" step="1"></label>
  <label class="disco-inline"><input type="checkbox" name="advice"> Совет навыка +2</label>
  <label>Проверка <select name="kind">${kinds}</select></label>
  <p class="disco-chance">Шанс успеха: <b data-chance>${successChance(skill.total, 10)}%</b></p>
</div>`;
  const data = await D.wait({
    window: { title: `Проверка: ${info.label}`, icon: "fa-solid fa-dice" },
    classes: ["disco", "disco-dialog"],
    content,
    rejectClose: false,
    buttons: [
      { action: "roll", label: "Бросить", icon: "fa-solid fa-dice", default: true, callback: (event, button) => readRollForm(button.form) },
      { action: "cancel", label: "Отмена" },
    ],
  });
  if (!data || typeof data !== "object") return null;

  const roll = new Roll("2d6");
  await roll.evaluate();
  const dice = roll.dice[0].results.map((r) => r.result);
  const mods = [
    { label: "модификатор", value: data.mod },
    { label: "совет навыка", value: data.advice ? 2 : 0 },
  ];
  const result = resolveCheck({ dice, skill: skill.total, mods, difficulty: data.difficulty });
  const content2 = checkCardHtml({
    skillKey, skillValue: skill.total, dice, mods, difficulty: data.difficulty, kind: data.kind, result,
    img: actor.img, actorName: actor.name,
  });
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: content2,
    rolls: [roll],
    sound: CONFIG.sounds?.dice,
    flags: { disco: { check: { skill: skillKey, difficulty: data.difficulty, kind: data.kind, success: result.success, crit: result.crit } } },
  });
}

/** Пассивная проверка: навык + 6 против сложности. По умолчанию видна только мастеру. */
export async function rollPassive(actor, skillKey) {
  const c = computeCop(actor.system, itemsOf(actor));
  const skill = c.skills[skillKey];
  const info = skillInfo(skillKey);
  const ab = abilityInfo(info.ability);
  const D = foundry.applications.api.DialogV2;
  const content = `
<div class="disco-roll-dialog" style="--ab:${ab.color}" data-skill="${skill.total}" data-passive="1">
  <div class="disco-roll-skill"><span>${esc(info.label)}</span><b>${skill.passive}</b></div>
  <label>Сложность <select name="difficulty">${difficultyOptions(10)}</select></label>
  <label class="disco-inline"><input type="checkbox" name="gm" checked> Только мастеру</label>
  <p class="disco-chance">Пассивно: <b data-chance>${skill.passive >= 10 ? "успех" : "провал"}</b></p>
</div>`;
  const data = await D.wait({
    window: { title: `Пассивно: ${info.label}`, icon: "fa-solid fa-eye" },
    classes: ["disco", "disco-dialog"],
    content,
    rejectClose: false,
    buttons: [
      { action: "ok", label: "Проверить", default: true, callback: (event, button) => ({
        difficulty: Number(button.form.elements.difficulty.value), gm: !!button.form.elements.gm?.checked,
      }) },
      { action: "cancel", label: "Отмена" },
    ],
  });
  if (!data || typeof data !== "object") return null;
  const result = resolvePassive(skill.total, data.difficulty);
  const msg = {
    speaker: ChatMessage.getSpeaker({ actor }),
    content: passiveCardHtml({ skillKey, skillValue: skill.total, difficulty: data.difficulty, result, img: actor.img, actorName: actor.name }),
    flags: { disco: { passive: { skill: skillKey, difficulty: data.difficulty, success: result.success } } },
  };
  if (data.gm) msg.whisper = ChatMessage.getWhisperRecipients("GM").map((u) => u.id);
  return ChatMessage.create(msg);
}

/** Реплика навыка в чат — голос в голове. */
export async function skillVoice(actor, skillKey) {
  const info = skillInfo(skillKey);
  const D = foundry.applications.api.DialogV2;
  const text = await D.wait({
    window: { title: `Голос: ${info.label}`, icon: "fa-solid fa-comment" },
    classes: ["disco", "disco-dialog"],
    content: `<div class="disco-roll-dialog" style="--ab:${abilityInfo(info.ability).color}">
      <textarea name="text" rows="4" placeholder="Что говорит ${esc(info.label)}?" autofocus></textarea></div>`,
    rejectClose: false,
    buttons: [
      { action: "say", label: "В чат", default: true, callback: (event, button) => button.form.elements.text.value },
      { action: "cancel", label: "Отмена" },
    ],
  });
  if (typeof text !== "string" || !text.trim() || text === "cancel") return null;
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: voiceCardHtml({ skillKey, text: text.trim(), art: artUrls()?.[skillKey] ?? skillArtPath(artFolder(), skillKey) }),
    flags: { disco: { voice: { skill: skillKey } } },
  });
}

export { signed };
