// Disco — модуль Мастерской: свой лист копа поверх любой системы (на Sqyre — Custom System Builder).
// Коп, мысль и вещь — собственные типы модуля (disco.cop, disco.thought, disco.gear), данные CSB не трогаем.
import { MODULE_ID, COP_TYPE, THOUGHT_TYPE, GEAR_TYPE, SKILL_KEYS, ABILITY_KEYS, artMapFromFiles, skillArtPath } from "./logic.mjs";
import { makeCopSheet, makeItemSheet } from "./sheet.mjs";
import { wireRollDialog, rollSkill, rollPassive, skillVoice, artUrls, artFolder } from "./roll.mjs";
import { registerCase, createCaseScene } from "./case.mjs";

registerCase();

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
    hint: "Проще — кнопка «Арт навыков» вверху списка актёров: картинки загружаются с компьютера прямо в мир. Это поле — запасной путь: папка в файлах мира с logic.webp, encyclopedia.webp и так далее. Арт в модуль не входит.",
    scope: "world",
    config: true,
    type: String,
    default: "",
    filePicker: "folder",
    onChange: () => refreshSkillArt({ notify: true }),
  });

  // Арт навыков, загруженный кнопкой «Арт навыков»: картинки прямо в мире (data:-адреса), без папок и хостинга.
  game.settings.register(MODULE_ID, "skillArtData", {
    scope: "world",
    config: false,
    type: Object,
    default: {},
    onChange: () => { rerenderCopSheets(); ui.chat?.render?.(); },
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
  game.modules.get(MODULE_ID).api = { rollSkill, rollPassive, skillVoice, createPregens, refreshSkillArt, uploadSkillArt, createCaseScene };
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
  const uploaded = Object.keys(game.settings.get(MODULE_ID, "skillArtData") ?? {}).length;
  if (uploaded && !notify) return; // арт уже загружен в мир кнопкой — папка не нужна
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

// ── Арт навыков: загрузка картинок с компьютера прямо в мир ─────────────────

/** Файл → уменьшенная картинка data:image/webp (по высоте не больше 300 px). */
async function fileToDataUrl(file, maxH = 300) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxH / bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return canvas.toDataURL("image/webp", 0.82);
}

/**
 * Системное окно выбора файлов, созданное прямо из кода (без окна Foundry, которое может срезать multiple).
 * directory: true — выбрать папку целиком. Отмена — пустой список.
 */
function pickFiles({ directory = false } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = true;
    if (directory) input.webkitdirectory = true;
    input.style.display = "none";
    document.body.append(input);
    const done = (files) => { input.remove(); resolve(files); };
    input.addEventListener("change", () => done([...(input.files ?? [])].filter((f) => f.type.startsWith("image/") || /\.(webp|png|jpe?g|gif|avif)$/i.test(f.name))));
    input.addEventListener("cancel", () => done([]));
    input.click();
  });
}

/** Окно мастера: выбрать 24 картинки навыков с компьютера → они сохраняются в мире и видны всем. */
export async function uploadSkillArt() {
  if (!game.user.isGM) return;
  const have = Object.keys(game.settings.get(MODULE_ID, "skillArtData") ?? {}).length;
  const files = await foundry.applications.api.DialogV2.wait({
    window: { title: "Арт навыков", icon: "fa-solid fa-images" },
    classes: ["disco", "disco-dialog"],
    content: `<div class="disco-roll-dialog">
      <p><b>Выбрать папку</b> — укажите папку <b>disco-skills</b> целиком. <b>Выбрать картинки</b> — выделите все файлы (Ctrl+A).</p>
      <p class="disco-small">Имена — как в архиве: logic.webp, encyclopedia.webp… или по-русски: «Логика.webp». Картинки уменьшатся и сохранятся прямо в мире, их увидят все. Сейчас в мире: ${have} из 24.</p>
    </div>`,
    rejectClose: false,
    buttons: [
      { action: "dir", label: "Выбрать папку", icon: "fa-solid fa-folder-open", default: true, callback: () => pickFiles({ directory: true }) },
      { action: "files", label: "Выбрать картинки", icon: "fa-solid fa-images", callback: () => pickFiles() },
      ...(have ? [{ action: "clear", label: "Убрать арт из мира", icon: "fa-solid fa-trash" }] : []),
      { action: "cancel", label: "Отмена" },
    ],
  });
  if (files === "clear") {
    await game.settings.set(MODULE_ID, "skillArtData", {});
    return ui.notifications.info("Disco: арт навыков убран из мира.");
  }
  if (!Array.isArray(files) || !files.length) return;
  const byName = new Map(files.map((f) => [f.name, f]));
  const match = artMapFromFiles(files.map((f) => f.name)); // навык → имя файла
  const data = { ...(game.settings.get(MODULE_ID, "skillArtData") ?? {}) };
  let ok = 0;
  ui.notifications.info(`Disco: обрабатываю картинки (${Object.keys(match).length})…`);
  for (const [key, name] of Object.entries(match)) {
    try { data[key] = await fileToDataUrl(byName.get(name)); ok++; }
    catch (err) { console.warn(`${MODULE_ID} | не прочитал ${name}`, err); }
  }
  await game.settings.set(MODULE_ID, "skillArtData", data);
  const total = Object.keys(data).length;
  const skipped = files.length - ok;
  (total === 24 ? ui.notifications.info : ui.notifications.warn).call(ui.notifications,
    `Disco: загружено ${ok} картинок, в мире ${total} из 24.${skipped ? ` Не подошли по имени: ${skipped}.` : ""}`);
}

Hooks.on("renderActorDirectory", (app, html) => {
  if (!game.user.isGM) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".disco-pregens-btn")) return;
  const make = (cls, icon, label, fn) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = cls;
    btn.innerHTML = `<i class="fa-solid ${icon}"></i> ${label}`;
    btn.addEventListener("click", fn);
    return btn;
  };
  const row = document.createElement("div");
  row.className = "disco-dir-row";
  row.append(
    make("disco-pregens-btn", "fa-user-secret", "Прегены Disco", () => createPregens()),
    make("disco-art-btn", "fa-images", "Арт навыков", () => uploadSkillArt()),
  );
  const actions = root.querySelector(".header-actions") ?? root.querySelector(".directory-header");
  if (actions) actions.append(row);
  else root.prepend(row);
});

// ── Чат: сообщения Disco целиком в тёмном оформлении ────────────────────────
function markDiscoMessage(message, html) {
  const el = html instanceof HTMLElement ? html : html?.[0];
  if (!el || !message?.flags?.disco) return;
  el.classList.add("disco-msg");
  // Миниатюры навыков — из арта мира (кнопка «Арт навыков») или папки; нет арта — прячем место.
  const urls = artUrls() ?? {};
  const folder = artFolder();
  el.querySelectorAll(".disco-card-skillart[data-skill]").forEach((slot) => {
    const key = slot.dataset.skill;
    const url = urls[key] ?? (folder ? skillArtPath(folder, key) : "");
    if (url) slot.style.backgroundImage = `url("${url}")`;
    else slot.classList.add("is-empty");
  });
}
Hooks.on("renderChatMessageHTML", markDiscoMessage);
