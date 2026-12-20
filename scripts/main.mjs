// Disco — модуль Мастерской: свой лист копа поверх любой системы (на Sqyre — Custom System Builder).
// Коп, мысль и вещь — собственные типы модуля (disco.cop, disco.thought, disco.gear), данные CSB не трогаем.
import { MODULE_ID, COP_TYPE, THOUGHT_TYPE, GEAR_TYPE, SKILL_KEYS, ABILITY_KEYS } from "./logic.mjs";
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
        active: new f.BooleanField({ initial: true }),
        bonus: text(),
        damage: new f.NumberField({ required: true, integer: true, min: 0, max: 3, initial: 0 }),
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
    onChange: () => {
      for (const app of foundry.applications.instances?.values?.() ?? []) {
        if (app.options?.classes?.includes("disco-cop")) app.render();
      }
    },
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
  game.modules.get(MODULE_ID).api = { rollSkill, rollPassive, skillVoice };
  console.log(`${MODULE_ID} | лист копа подключён`);
});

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
