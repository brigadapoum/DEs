// Лист копа и лист вещи/мысли. Base — HandlebarsApplicationMixin(ActorSheetV2 / ItemSheetV2).
import {
  MODULE_ID, COP_TYPE, THOUGHT_TYPE, GEAR_TYPE, buildCopContext, computeCop, trackClick, parseBonuses, esc,
} from "./logic.mjs";
import { itemsOf, rollSkill, rollPassive, skillVoice, artFolder } from "./roll.mjs";

const FP = () => foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;

function pickImage(doc) {
  const Picker = FP();
  return new Picker({ type: "image", current: doc.img, callback: (path) => doc.update({ img: path }) }).browse();
}

export function makeCopSheet(Base) {
  return class DiscoCopSheet extends Base {
    static DEFAULT_OPTIONS = {
      classes: ["disco", "disco-cop"],
      position: { width: 1100, height: 800 },
      window: { resizable: true, icon: "fa-solid fa-user-secret" },
      form: { submitOnChange: true, closeOnSubmit: false },
      actions: {
        toggleEdit: DiscoCopSheet.#onToggleEdit,
        rollSkill: DiscoCopSheet.#onRollSkill,
        setSignature: DiscoCopSheet.#onSetSignature,
        setTrack: DiscoCopSheet.#onSetTrack,
        createItem: DiscoCopSheet.#onCreateItem,
        openItem: DiscoCopSheet.#onOpenItem,
        deleteItem: DiscoCopSheet.#onDeleteItem,
        toggleItem: DiscoCopSheet.#onToggleItem,
        editPortrait: DiscoCopSheet.#onEditPortrait,
        pickGear: DiscoCopSheet.#onPickGear,
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/cop.hbs`, scrollable: [""] } };

    discoEdit = false;

    async _prepareContext(options) {
      const context = await super._prepareContext(options);
      return Object.assign(context, buildCopContext({
        name: this.actor.name, img: this.actor.img, sys: this.actor.system, items: itemsOf(this.actor),
        editMode: this.discoEdit, editable: this.isEditable, artFolder: artFolder(),
      }));
    }

    async _onRender(context, options) {
      await super._onRender(context, options);
      const root = this.element.querySelector(".disco-sheet");
      if (!root) return;
      // ПКМ по навыку — пассивная проверка.
      root.querySelectorAll(".disco-skill[data-skill]").forEach((el) => {
        el.addEventListener("contextmenu", (event) => {
          if (this.discoEdit) return;
          event.preventDefault();
          event.stopPropagation();
          rollPassive(this.actor, el.dataset.skill);
        });
      });
      // Перетаскивание вещей и мыслей на лист.
      root.addEventListener("dragover", (event) => event.preventDefault());
      root.addEventListener("drop", (event) => this.#onDrop(event));
    }

    async #onDrop(event) {
      event.preventDefault();
      event.stopPropagation();
      if (!this.isEditable) return;
      const TE = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
      const data = TE.getDragEventData(event);
      if (data?.type !== "Item") return;
      const item = await Item.implementation.fromDropData(data);
      if (!item || item.parent === this.actor) return;
      if (![THOUGHT_TYPE, GEAR_TYPE].includes(item.type)) {
        ui.notifications.warn("На лист копа кладутся только вещи и мысли Disco.");
        return;
      }
      const source = item.toObject();
      delete source._id;
      return this.actor.createEmbeddedDocuments("Item", [source]);
    }

    static #onToggleEdit() {
      this.discoEdit = !this.discoEdit;
      this.render();
    }

    static #onRollSkill(event, target) {
      const key = target.dataset.skill;
      if (!key || this.discoEdit) return;
      if (event.shiftKey) return skillVoice(this.actor, key);
      return rollSkill(this.actor, key);
    }

    static #onSetSignature(event, target) {
      event.stopPropagation();
      if (!this.isEditable) return;
      const key = target.dataset.skill;
      return this.actor.update({ "system.signature": this.actor.system.signature === key ? "" : key });
    }

    static #onSetTrack(event, target) {
      if (!this.isEditable) return;
      const track = target.dataset.track;
      const c = computeCop(this.actor.system, itemsOf(this.actor));
      const value = trackClick(c[track].value, Number(target.dataset.n));
      return this.actor.update({ [`system.${track}.value`]: value });
    }

    static async #onCreateItem(event, target) {
      if (!this.isEditable) return ui.notifications.warn("Disco: у вас нет прав менять этот лист.");
      const thought = target.dataset.kind === "thought";
      const data = { name: thought ? "Новая мысль" : "Новая вещь", type: thought ? THOUGHT_TYPE : GEAR_TYPE };
      try {
        const [item] = await this.actor.createEmbeddedDocuments("Item", [data]);
        if (!item) throw new Error("Foundry не создал предмет (createEmbeddedDocuments вернул пусто)");
        item.sheet?.render({ force: true });
      } catch (err) {
        console.error("disco | не удалось создать", data, err);
        ui.notifications.error(`Disco: не удалось создать ${thought ? "мысль" : "вещь"} — ${err?.message ?? err}`, { permanent: true });
      }
    }

    static #onOpenItem(event, target) {
      this.actor.items.get(target.dataset.itemId)?.sheet?.render({ force: true });
    }

    static async #onDeleteItem(event, target) {
      const item = this.actor.items.get(target.dataset.itemId);
      if (!item || !this.isEditable) return;
      const ok = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Убрать с листа?" },
        content: `<p>Убрать «${esc(item.name)}» с листа ${esc(this.actor.name)}?</p>`,
        rejectClose: false,
      });
      if (ok) return item.delete();
    }

    static #onToggleItem(event, target) {
      const item = this.actor.items.get(target.dataset.itemId);
      if (!item || !this.isEditable) return;
      if (item.type === GEAR_TYPE) return item.update({ "system.active": !item.system.active });
      return item.update({ "system.status": item.system.status === "done" ? "research" : "done" });
    }

    /** Предметы дела из списка модуля (data/gear.json): галочки → вещи на листе. */
    static async #onPickGear() {
      if (!this.isEditable) return;
      let list;
      try {
        list = await (await fetch(foundry.utils.getRoute(`modules/${MODULE_ID}/data/gear.json`))).json();
      } catch (err) {
        console.error("disco | не прочитал data/gear.json", err);
        return ui.notifications.error("Disco: не удалось прочитать список предметов.");
      }
      const has = new Set(this.actor.items.map((i) => i.name));
      const rows = list.map((g, i) => `<label class="disco-inline disco-pregen-row${has.has(g.name) ? " is-has" : ""}">
        <input type="checkbox" name="g${i}" ${has.has(g.name) ? "disabled" : ""}>
        <b>${esc(g.name)}</b><span>${esc(g.system.bonus || (g.system.damage ? `урон ${g.system.damage}` : ""))}${has.has(g.name) ? " — уже есть" : ""}</span></label>`).join("");
      const picked = await foundry.applications.api.DialogV2.wait({
        window: { title: "Предметы дела", icon: "fa-solid fa-list" },
        classes: ["disco", "disco-dialog"],
        content: `<div class="disco-roll-dialog disco-pregen-list"><p class="disco-small">Обычно игрок берёт 1–2 вещи.</p>${rows}</div>`,
        rejectClose: false,
        buttons: [
          { action: "ok", label: "Взять", icon: "fa-solid fa-briefcase", default: true,
            callback: (event, button) => list.filter((g, i) => button.form.elements[`g${i}`]?.checked) },
          { action: "cancel", label: "Отмена" },
        ],
      });
      if (!Array.isArray(picked) || !picked.length) return;
      try {
        await this.actor.createEmbeddedDocuments("Item", picked.map((g) => foundry.utils.deepClone(g)));
      } catch (err) {
        console.error("disco | не удалось выдать предметы", err);
        ui.notifications.error(`Disco: не удалось выдать предметы — ${err?.message ?? err}`, { permanent: true });
      }
    }

    static #onEditPortrait() {
      if (!this.isEditable) return;
      return pickImage(this.actor);
    }
  };
}

/** Контекст листа вещи/мысли — отдельно, чтобы проверять тестом. */
export function buildItemContext(item) {
  const s = item.system ?? {};
  const thought = item.type === THOUGHT_TYPE;
  return {
    name: item.name, img: item.img, system: s,
    isThought: thought,
    kindLabel: thought ? "Мысль" : "Вещь",
    kindClass: thought ? "is-thought" : "is-gear",
    researching: s.status !== "done",
    textPlaceholder: thought ? "О чём эта мысль, откуда взялась" : "Как выглядит, откуда взялась",
    bonusUnknown: parseBonuses(s.bonus).unknown,
    researchUnknown: thought ? parseBonuses(s.researchBonus).unknown : [],
  };
}

export function makeItemSheet(Base) {
  return class DiscoItemSheet extends Base {
    static DEFAULT_OPTIONS = {
      classes: ["disco", "disco-item"],
      position: { width: 460, height: 520 },
      window: { resizable: true },
      form: { submitOnChange: true, closeOnSubmit: false },
      actions: { editImage: DiscoItemSheet.#onImage },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/item.hbs` } };

    async _prepareContext(options) {
      const context = await super._prepareContext(options);
      return Object.assign(context, buildItemContext(this.item));
    }

    static #onImage() {
      if (!this.isEditable) return;
      return pickImage(this.item);
    }
  };
}

export { COP_TYPE };
