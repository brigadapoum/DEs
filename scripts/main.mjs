// Disco — модуль Мастерской: свой лист копа поверх любой системы (на Sqyre — Custom System Builder).
// Коп, мысль и вещь — собственные типы модуля (disco.cop, disco.thought, disco.gear), данные CSB не трогаем.
import { MODULE_ID, COP_TYPE, THOUGHT_TYPE, GEAR_TYPE, SKILL_KEYS, ABILITY_KEYS, artMapFromFiles } from "./logic.mjs";
import { makeCopSheet, makeItemSheet } from "./sheet.mjs";
import { wireRollDialog, rollSkill, rollPassive, skillVoice } from "./roll.mjs";

Hooks.once("init", async () => {
  const f = foundry.data.fields;
  const text = () => new f.StringField({ required: false, blank: true, initial: "" });

  class CopData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
      const ability = () => new f.NumberField({ required: true, integer: true, min: 0, max: 12, initial: 3 });
      const dev = () => new f.NumberField({ required: true, integer: true, min: -12, max: 12, initial: 0 });
      const track = () => new f.SchemaField({
        // null — «полное»: значение равно максимуму, пока по клеткам не кликнули.
        value: new f.NumberField({ required: false, nullable: true, integer: true, min: 0, initial: null }),
      });
      return {
        abilities: new f.SchemaField(Object.fromEntries(ABILITY_KEYS.map((k) => [k, ability()]))),
        skills: new f.SchemaField(Object.fromEntries(SKILL_KEYS.map((k) => [k, dev()]))),
        signature: text(),
        health: track(),
        morale: track(),
        thoughts: new f.ArrayField(new f.SchemaField({
          id: new f.StringField({ required: true, blank: false }),
          name: text(),
          img: text(),
          status: new f.StringField({ required: true, initial: "research", choices: ["research", "done"] }),
          time: text(),
          researchBonus: text(),
          bonus: text(),
          text: text(),
        })),
        gear: new f.ArrayField(new f.SchemaField({
          id: new f.StringField({ required: true, blank: false }),
          name: text(),
          img: text(),
          kind: new f.StringField({ required: true, initial: "keep", choices: ["keep", "consumable"] }),
          active: new f.BooleanField({ initial: true }),
          bonus: text(),
          damage: new f.NumberField({ required: true, integer: true, min: 0, max: 3, initial: 0 }),
          effect: text(),
          cost: text(),
          quantity: new f.NumberField({ required: true, integer: true, min: 0, initial: 1 }),
          inEffect: new f.BooleanField({ initial: false }),
          text: text(),
        })),
        rank: text(),
        archetype: text(),
        quote: text(),
        notes: text(),
        state: text(),
        // Пустышка для совместимости: Custom System Builder заглядывает в system.props у актёров.
        props: new f.ObjectField({ required: false, initial: {} }),
      };
    }
  }

  class ThoughtData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
      return {
        status: new f.StringField({ required: true, initial: "research", choices: ["research", "done"] }),
        time: text(),
        researchBonus: text(),
        bonus: text(),
        text: text(),
        props: new f.ObjectField({ required: false, initial: {} }),
      };
    }
  }

  class GearData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
      return {
        // keep — памятная вещь или оружие (бонусы, пока при себе); consumable — расходник (употребить → бонус на сцену)
        kind: new f.StringField({ required: true, initial: "keep", choices: ["keep", "consumable"] }),
        active: new f.BooleanField({ initial: true }),
        bonus: text(),
        damage: new f.NumberField({ required: true, integer: true, min: 0, max: 3, initial: 0 }),
        effect: text(),
        cost: text(),
        quantity: new f.NumberField({ required: true, integer: true, min: 0, initial: 1 }),
        inEffect: new f.BooleanField({ initial: false }),
        text: text(),
        props: new f.ObjectField({ required: false, initial: {} }),
      };
    }
  }

  game.settings.register(MODULE_ID, "skillArt", {
    name: "Папка с артом навыков",
    hint: "Папка в файлах мира с 24 картинками навыков: logic.webp, encyclopedia.webp и так далее. Пусто — карточки без арта. Арт в модуль не входит: загрузите его сами.",
    scope: "world",
    config: true,
    type: String,
    default: "",
    filePicker: "folder",
    onChange: () => refreshSkillArt({ notify: true }),
  });

  // Адреса картинок навыков, как их отдаёт файловый браузер Foundry. Собирает мастер, читают все.
  game.settings.register(MODULE_ID, "skillArtUrls", {
    scope: "world",
    config: false,
    type: Object,
    default: {},
    onChange: () => rerenderCopSheets(),
  });

  CONFIG.Actor.dataModels[COP_TYPE] = CopData;
  CONFIG.Item.dataModels[THOUGHT_TYPE] = ThoughtData;
  CONFIG.Item.dataModels[GEAR_TYPE] = GearData;
  if (CONFIG.Actor.typeIcons) CONFIG.Actor.typeIcons[COP_TYPE] = "fa-solid fa-user-secret";
  if (CONFIG.Item.typeIcons) {
    CONFIG.Item.typeIcons[THOUGHT_TYPE] = "fa-solid fa-brain";
    CONFIG.Item.typeIcons[GEAR_TYPE] = "fa-solid fa-briefcase";
  }

  const { HandlebarsApplicationMixin } = foundry.applications.api;
  const CopSheet = makeCopSheet(HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2));
  const ItemSheet = makeItemSheet(HandlebarsApplicationMixin(foundry.applications.sheets.ItemSheetV2));
  foundry.documents.collections.Actors.registerSheet(MODULE_ID, CopSheet, {
    types: [COP_TYPE], makeDefault: true, label: "Disco — лист копа",
  });
  foundry.documents.collections.Items.registerSheet(MODULE_ID, ItemSheet, {
    types: [THOUGHT_TYPE, GEAR_TYPE], makeDefault: true, label: "Disco — мысль или вещь",
  });
  await foundry.applications.handlebars.loadTemplates([
    `modules/${MODULE_ID}/templates/cop.hbs`,
    `modules/${MODULE_ID}/templates/item.hbs`,
  ]);

  // Для макросов: game.modules.get("disco").api.rollSkill(actor, "logic")
  game.modules.get(MODULE_ID).api = { rollSkill, rollPassive, skillVoice, createPregens, refreshSkillArt };
  console.log(`${MODULE_ID} | лист копа подключён`);
});

function rerenderCopSheets() {
  for (const app of foundry.applications.instances?.values?.() ?? []) {
    if (app.options?.classes?.includes("disco-cop")) app.render();
  }
}

/**
 * Мастер просматривает папку арта через файловый браузер Foundry (тем же путём, каким тот показывает превью)
 * и сохраняет карту «навык → адрес». Так картинки находятся на любом хостинге, включая Sqyre.
 */
export async function refreshSkillArt({ notify = false } = {}) {
  if (!game.user?.isGM) return rerenderCopSheets();
  const folder = String(game.settings.get(MODULE_ID, "skillArt") ?? "").trim().replace(/\/+$/, "");
  if (!folder) {
    await game.settings.set(MODULE_ID, "skillArtUrls", {});
    return;
  }
  const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  let files = [];
  for (const source of ["data", "public", "s3"]) {
    try {
      const res = await FP.browse(source, folder);
      if (res?.files?.length) { files = res.files; break; }
    } catch (err) { /* у этого хранилища такой папки нет — пробуем следующее */ }
  }
  const map = artMapFromFiles(files);
  const found = Object.keys(map).length;
  console.log(`${MODULE_ID} | арт навыков: в «${folder}» найдено ${found} из 24`, map);
  await game.settings.set(MODULE_ID, "skillArtUrls", map);
  if (notify || found < 24) {
    const msg = found
      ? `Disco: арт навыков — найдено ${found} из 24 картинок в «${folder}».`
      : `Disco: в папке «${folder}» не нашёл картинок навыков (logic.webp, encyclopedia.webp…).`;
    (found === 24 ? ui.notifications.info : ui.notifications.warn).call(ui.notifications, msg);
  }
}

// Мастер пересобирает карту арта при каждом входе в мир: вдруг файлы добавили.
Hooks.once("ready", () => { if (game.user.isGM) refreshSkillArt(); });

// Шанс успеха в окне броска пересчитывается на лету.
Hooks.on("renderDialogV2", (app, element) => {
  wireRollDialog(element instanceof HTMLElement ? element : app?.element);
});

// Новый коп: токен привязан к актёру и дружественный.
Hooks.on("preCreateActor", (actor) => {
  if (actor.type !== COP_TYPE) return;
  actor.updateSource({
    "prototypeToken.actorLink": true,
    "prototypeToken.disposition": CONST.TOKEN_DISPOSITIONS.FRIENDLY,
  });
});

// Картинки по умолчанию для мыслей и вещей.
Hooks.on("preCreateItem", (item, data) => {
  if (data.img) return;
  if (item.type === THOUGHT_TYPE) item.updateSource({ img: "icons/svg/daze.svg" });
  else if (item.type === GEAR_TYPE) item.updateSource({ img: "icons/svg/item-bag.svg" });
});

// ── Прегены без компендия: кнопка мастера в списке актёров ──────────────────

const PREGEN_FOLDER = "Прегены Disco";

async function pregenFolder() {
  const found = game.folders.find((f) => f.type === "Actor" && f.name === PREGEN_FOLDER);
  if (found) return found;
  return Folder.create({ name: PREGEN_FOLDER, type: "Actor", color: "#d9a63a" });
}

/** Окно с галочками по 12 прегенам → чистые копы в папке «Прегены Disco». Уже созданных не дублирует. */
export async function createPregens() {
  if (!game.user.isGM) return;
  let docs;
  try {
    const res = await fetch(foundry.utils.getRoute(`modules/${MODULE_ID}/data/pregens.json`));
    docs = await res.json();
  } catch (err) {
    console.error(`${MODULE_ID} | не прочитал data/pregens.json`, err);
    return ui.notifications.error("Disco: не удалось прочитать список прегенов.");
  }
  const exists = (d) => game.actors.some((a) => a.getFlag(MODULE_ID, "pregen") === d.flags.disco.pregen);
  const rows = docs.map((d, i) => {
    const has = exists(d);
    return `<label class="disco-inline disco-pregen-row${has ? " is-has" : ""}">
      <input type="checkbox" name="p${i}" ${has ? "disabled" : "checked"}>
      <img src="${d.img}" alt=""><b>${d.name}</b><span>${d.system.archetype}${has ? " — уже в мире" : ""}</span></label>`;
  }).join("");
  const picked = await foundry.applications.api.DialogV2.wait({
    window: { title: "Прегены Disco", icon: "fa-solid fa-user-secret" },
    classes: ["disco", "disco-dialog"],
    content: `<div class="disco-roll-dialog disco-pregen-list">${rows}</div>`,
    rejectClose: false,
    buttons: [
      { action: "ok", label: "Создать отмеченных", icon: "fa-solid fa-user-plus", default: true,
        callback: (event, button) => docs.filter((d, i) => button.form.elements[`p${i}`]?.checked) },
      { action: "cancel", label: "Отмена" },
    ],
  });
  if (!Array.isArray(picked) || !picked.length) return;
  const folder = await pregenFolder();
  const created = await Actor.implementation.createDocuments(
    picked.map((d) => ({ ...foundry.utils.deepClone(d), folder: folder?.id ?? null })),
  );
  ui.notifications.info(`Disco: созданы прегены — ${created.map((a) => a.name).join(", ")}.`);
}

Hooks.on("renderActorDirectory", (app, html) => {
  if (!game.user.isGM) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".disco-pregens-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "disco-pregens-btn";
  btn.innerHTML = `<i class="fa-solid fa-user-secret"></i> Прегены Disco`;
  btn.addEventListener("click", () => createPregens());
  const actions = root.querySelector(".header-actions") ?? root.querySelector(".directory-header");
  if (actions) actions.append(btn);
  else root.prepend(btn);
});

// ── Чат: сообщения Disco целиком в тёмном оформлении ────────────────────────
function markDiscoMessage(message, html) {
  const el = html instanceof HTMLElement ? html : html?.[0];
  if (!el || !message?.flags?.disco) return;
  el.classList.add("disco-msg");
}
Hooks.on("renderChatMessageHTML", markDiscoMessage);
