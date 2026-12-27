// Броски из листа: активная проверка с окном сложности, пассивная проверка, реплика навыка.
import {
  DIFFICULTIES, CHECK_KINDS, computeCop, skillInfo, abilityInfo, successChance,
  resolveCheck, checkCardHtml, passiveCardHtml, voiceCardHtml, esc, signed, skillArtPath,
  entriesAsItems, passiveWithRules, afterCheck, SKILL_ABOUT, BLACK_TRACKS, BLACK_DIFFICULTY, resolveBlack, blackCardHtml, blackTrackFor,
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

/** Чем бьют и чем защищаются: у этих навыков в окне броска есть поле «пассив цели». */
export const ATTACKS = { handEyeCoordination: "Скорость реакции", physicalInstrument: "Эквилибристика" };

/** Значения формы окна броска. */
export function readRollForm(form) {
  const el = form?.elements ?? {};
  return {
    difficulty: Number(el.target?.value || el.difficulty?.value || 10),
    versus: !!Number(el.target?.value || 0),
    mod: Number(el.mod?.value || 0),
    kind: el.kind?.value ?? "plain",
    track: el.track?.value ?? "",
    conds: [...(form?.querySelectorAll?.("input[data-cond]") ?? [])].filter((i) => i.checked).map((i) => Number(i.dataset.cond)),
  };
}

/** Шанс чёрной проверки: 2к6 ≥ 8. */
const BLACK_CHANCE = successChance(0, BLACK_DIFFICULTY);

/** Живой пересчёт шанса в окне броска. Вешается из хука renderDialogV2. */
export function wireRollDialog(root) {
  const box = root?.querySelector?.(".disco-roll-dialog");
  if (!box || box.dataset.wired) return;
  box.dataset.wired = "1";
  const out = box.querySelector("[data-chance]");
  const base = Number(box.dataset.skill || 0);
  const passive = box.dataset.passive === "1";
  const get = (n) => box.querySelector(`[name="${n}"]`);
  const kindBox = get("kind");
  const update = () => {
    const kind = kindBox?.value ?? "";
    if (kindBox) {
      box.dataset.kind = kind; // чёрная прячет сложность, модификаторы и навык — см. disco.css
      const hint = box.querySelector("[data-kind-hint]");
      if (hint) hint.textContent = CHECK_KINDS[kind]?.hint ?? "";
      if (kind === "black") { if (out) out.textContent = `${BLACK_CHANCE}%`; return; }
    }
    const difficulty = Number(get("target")?.value || get("difficulty")?.value || 10);
    const mod = Number(get("mod")?.value || 0)
      + [...box.querySelectorAll("input[data-cond]")].reduce((t, i) => t + (i.checked ? Number(i.dataset.value) : 0), 0);
    const doomed = box.dataset.redfail === "1" && get("kind")?.value === "red";
    if (out) out.textContent = passive ? (base + 6 + Number(box.dataset.ease || 0) >= difficulty || box.dataset.sure === "1" ? "успех" : "провал") : doomed ? "0%" : `${successChance(base + mod, difficulty, Number(box.dataset.crit || 0))}%`;
  };
  box.addEventListener("input", update);
  box.addEventListener("change", update);
  update();
}

/** Здоровье и Мораль после проверки, если их изменила мысль. */
async function applyAfter(actor, { health, morale }) {
  const upd = { ...(health !== null && { "system.health.value": health }), ...(morale !== null && { "system.morale.value": morale }) };
  if (Object.keys(upd).length && actor.isOwner) await actor.update(upd);
}

/** Активная проверка: окно (вид проверки, сложность или пассив цели, модификатор) → бросок 2к6 → карточка в чат. */
export async function rollSkill(actor, skillKey) {
  const c = computeCop(actor.system, itemsOf(actor));
  const skill = c.skills[skillKey];
  const info = skillInfo(skillKey);
  const ab = abilityInfo(info.ability);
  const D = foundry.applications.api.DialogV2;
  const conds = c.conditionalFor(skillKey);
  const blackTrack = blackTrackFor(c, skillKey);
  const critShift = c.rules.noGuarantees?.done ? 1 : 0;
  const redFail = !!c.rules.noGuarantees && !c.rules.noGuarantees.done;
  const kinds = Object.entries(CHECK_KINDS).map(([k, v]) => `<option value="${k}" title="${esc(v.hint)}">${esc(v.label)}</option>`).join("");
  const content = `
<div class="disco-roll-dialog" style="--ab:${ab.color}" data-kind="plain" data-skill="${skill.total}" data-crit="${critShift}" data-redfail="${redFail ? 1 : 0}">
  <div class="disco-roll-skill"><span>${esc(info.label)}</span><b>${skill.total}</b></div>
  <p class="disco-small">${esc(SKILL_ABOUT[skillKey])}</p>
  <label>Проверка <select name="kind">${kinds}</select></label>
  <p class="disco-small disco-kind-hint" data-kind-hint>${esc(CHECK_KINDS.plain.hint)}</p>
  <label class="disco-only-black">Что на нуле <select name="track">${Object.entries(BLACK_TRACKS).map(([k, v]) => `<option value="${k}"${k === blackTrack ? " selected" : ""}>${v}</option>`).join("")}</select></label>
  <label>Сложность <select name="difficulty">${difficultyOptions(10)}</select></label>
  ${ATTACKS[skillKey] ? `<label title="Навык цели + 6. Заполнено — бросок идёт против этого числа вместо сложности; ничья в пользу нападающего.">Пассив цели: ${ATTACKS[skillKey]} <input type="number" name="target" value="" min="0" step="1" placeholder="в драке"></label>` : ""}
  <label>Модификатор <input type="number" name="mod" value="0" step="1"></label>
  ${conds.map((b, i) => `<label class="disco-inline"><input type="checkbox" data-cond="${i}" data-value="${b.value}"> ${esc(`${signed(b.value)} ${b.cond}`)} <span class="disco-small">${esc(b.source)}</span></label>`).join("")}
  ${redFail ? `<p class="disco-small">${esc(c.rules.noGuarantees.source)}: пока мысль обдумывается, все красные проверки провалены.</p>` : ""}
  <p class="disco-chance">Шанс успеха: <b data-chance>${successChance(skill.total, 10, critShift)}%</b></p>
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
  if (data.kind === "black") return rollBlack(actor, data.track || blackTrack);

  const roll = new Roll("2d6");
  await roll.evaluate();
  const dice = roll.dice[0].results.map((r) => r.result);
  const mods = [
    { label: "модификатор", value: data.mod },
    ...(data.conds ?? []).map((i) => conds[i]).filter(Boolean).map((b) => ({ label: `${b.source}, ${b.cond}`, value: b.value })),
  ];
  const forcedFail = redFail && data.kind === "red";
  const result = resolveCheck({ dice, skill: skill.total, mods, difficulty: data.difficulty, critShift, forcedFail });
  const after = afterCheck(c, { skillKey, kind: data.kind, success: result.success });
  const notes = [...(forcedFail ? [`${c.rules.noGuarantees.source}: красная проверка провалена при любом броске.`] : []), ...after.notes];
  const content2 = checkCardHtml({
    skillKey, skillValue: skill.total, dice, mods, difficulty: data.difficulty, kind: data.kind, result,
    img: actor.img, actorName: actor.name, notes, versus: data.versus,
  });
  await applyAfter(actor, after);
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: content2,
    rolls: [roll],
    sound: CONFIG.sounds?.dice,
    flags: { disco: { check: { skill: skillKey, difficulty: data.difficulty, kind: data.kind, success: result.success, crit: result.crit } } },
  });
}

/** Чёрная проверка: Здоровье или Мораль на нуле. 2к6 без навыка и бонусов против 8; провал — к6 по таблице трагичных финалов. */
export async function rollBlack(actor, track) {
  if (!Object.hasOwn(BLACK_TRACKS, track)) return null;
  const roll = new Roll("2d6");
  await roll.evaluate();
  const dice = roll.dice[0].results.map((r) => r.result);
  const result = resolveBlack(dice);
  const rolls = [roll];
  let end = 0;
  if (!result.success) {
    const fate = new Roll("1d6");
    await fate.evaluate();
    end = fate.dice[0].results[0].result;
    rolls.push(fate);
  }
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: blackCardHtml({ track, dice, result, end, img: actor.img, actorName: actor.name }),
    rolls,
    sound: CONFIG.sounds?.dice,
    flags: { disco: { black: { track, success: result.success, end } } },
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
<div class="disco-roll-dialog" style="--ab:${ab.color}" data-skill="${skill.total}" data-passive="1" data-ease="${info.ability === "psy" && c.rules.remoteViewers?.done ? 1 : 0}" data-sure="${skillKey === "handEyeCoordination" && c.rules.lawbringer?.done ? 1 : 0}">
  <div class="disco-roll-skill"><span>${esc(info.label)}</span><b>${skill.passive}</b></div>
  <label>Сложность <select name="difficulty">${difficultyOptions(10)}</select></label>
  <label class="disco-inline"><input type="checkbox" name="gm" checked> Только мастеру</label>
  <p class="disco-chance">Пассивно: <b data-chance>${passiveWithRules(c, skillKey, 10).success ? "успех" : "провал"}</b></p>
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
  const result = passiveWithRules(c, skillKey, data.difficulty);
  const after = afterCheck(c, { skillKey, kind: "passive", success: result.success });
  const msg = {
    speaker: ChatMessage.getSpeaker({ actor }),
    content: passiveCardHtml({ skillKey, skillValue: skill.total, difficulty: data.difficulty, result, img: actor.img, actorName: actor.name, notes: [...result.notes, ...after.notes] }),
    flags: { disco: { passive: { skill: skillKey, difficulty: data.difficulty, success: result.success } } },
  };
  await applyAfter(actor, after);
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
    content: voiceCardHtml({ skillKey, text: text.trim() }),
    flags: { disco: { voice: { skill: skillKey } } },
  });
}

export { signed };
