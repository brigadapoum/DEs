// Лист копа и лист вещи/мысли. Base — HandlebarsApplicationMixin(ActorSheetV2 / ItemSheetV2).
import {
  MODULE_ID, COP_TYPE, THOUGHT_TYPE, GEAR_TYPE, buildCopContext, computeCop, trackClick, parseBonuses, esc,
  costAlternatives, applyCost, signed, entryFromDoc, THOUGHT_DEFAULTS, GEAR_DEFAULTS,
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
        useItem: DiscoCopSheet.#onUseItem,
        endScene: DiscoCopSheet.#onEndScene,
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

    // ── Мысли и вещи: записи в system.thoughts / system.gear ────────────────

    /** Где лежит запись: {list, index, entry} или null. */
    #find(id) {
      for (const list of ["thoughts", "gear"]) {
        const arr = this.actor.system[list] ?? [];
        const index = arr.findIndex((e) => e.id === id);
        if (index >= 0) return { list, index, entry: arr[index] };
      }
      return null;
    }

    /** Копия списка в простых объектах — её меняем и отдаём в update целиком. */
    #list(list) {
      return foundry.utils.deepClone(this.actor._source.system?.[list] ?? []);
    }

    async #save(list, arr, extra = {}) {
      return this.actor.update({ [`system.${list}`]: arr, ...extra });
    }

    async #add(list, entries) {
      return this.#save(list, [...this.#list(list), ...entries]);
    }

    /** Окно правки записи: тот же шаблон, что у листа вещи/мысли. Возвращает запись, "delete" или null. */
    async #editDialog(list, entry, { isNew = false } = {}) {
      const type = list === "thoughts" ? THOUGHT_TYPE : GEAR_TYPE;
      const content = await foundry.applications.handlebars.renderTemplate(
        `modules/${MODULE_ID}/templates/item.hbs`,
        { ...buildItemContext({ type, name: entry.name, img: entry.img, system: entry }), inDialog: true },
      );
      const FDE = foundry.applications?.ux?.FormDataExtended ?? globalThis.FormDataExtended;
      const buttons = [
        { action: "save", label: isNew ? "Добавить" : "Сохранить", icon: "fa-solid fa-check", default: true,
          callback: (event, button) => foundry.utils.expandObject(new FDE(button.form).object) },
      ];
      if (!isNew) buttons.push({ action: "delete", label: "Убрать с листа", icon: "fa-solid fa-trash" });
      buttons.push({ action: "cancel", label: "Отмена" });
      const res = await foundry.applications.api.DialogV2.wait({
        window: { title: entry.name, icon: list === "thoughts" ? "fa-solid fa-brain" : "fa-solid fa-briefcase", resizable: true },
        position: { width: 480 },
        classes: ["disco", "disco-dialog", "disco-entry-dialog"],
        content,
        rejectClose: false,
        buttons,
      });
      if (res === "delete") return "delete";
      if (!res || typeof res !== "object") return null;
      const out = { ...entry, ...(res.system ?? {}), name: String(res.name ?? entry.name).trim() || entry.name };
      for (const k of ["damage", "quantity"]) if (k in out) out[k] = Math.max(0, Math.round(Number(out[k]) || 0));
      return out;
    }

    async #onDrop(event) {
      event.preventDefault();
      event.stopPropagation();
      if (!this.isEditable) return;
      const TE = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
      const data = TE.getDragEventData(event);
      if (data?.type !== "Item") return;
      const item = await Item.implementation.fromDropData(data);
      if (!item) return;
      if (![THOUGHT_TYPE, GEAR_TYPE].includes(item.type)) {
        ui.notifications.warn("На лист копа кладутся только вещи и мысли Disco.");
        return;
      }
      const { list, entry } = entryFromDoc(item.toObject(), foundry.utils.randomID());
      return this.#add(list, [entry]);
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

    /** «+»: окно новой мысли или вещи; «Добавить» — запись на лист. */
    static async #onCreateItem(event, target) {
      if (!this.isEditable) return ui.notifications.warn("Disco: у вас нет прав менять этот лист.");
      const list = target.dataset.kind === "thought" ? "thoughts" : "gear";
      const base = list === "thoughts" ? THOUGHT_DEFAULTS : GEAR_DEFAULTS;
      const entry = { id: foundry.utils.randomID(), ...base };
      const out = await this.#editDialog(list, entry, { isNew: true });
      if (out && out !== "delete") return this.#add(list, [out]);
    }

    /** Клик по названию: окно правки; там же «Убрать с листа». */
    static async #onOpenItem(event, target) {
      const found = this.#find(target.dataset.itemId);
      if (!found) return this.actor.items.get(target.dataset.itemId)?.sheet?.render({ force: true });
      if (!this.isEditable) return;
      const out = await this.#editDialog(found.list, found.entry);
      if (!out) return;
      const arr = this.#list(found.list);
      if (out === "delete") arr.splice(found.index, 1);
      else arr[found.index] = out;
      return this.#save(found.list, arr);
    }

    static async #onDeleteItem(event, target) {
      const found = this.#find(target.dataset.itemId);
      if (!found || !this.isEditable) return;
      const ok = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Убрать с листа?" },
        content: `<p>Убрать «${esc(found.entry.name)}» с листа ${esc(this.actor.name)}?</p>`,
        rejectClose: false,
      });
      if (!ok) return;
      const arr = this.#list(found.list);
      arr.splice(found.index, 1);
      return this.#save(found.list, arr);
    }

    static #onToggleItem(event, target) {
      const found = this.#find(target.dataset.itemId);
      if (!found || !this.isEditable) return;
      const arr = this.#list(found.list);
      const e = arr[found.index];
      if (found.list === "gear") e.active = !e.active;
      else e.status = e.status === "done" ? "research" : "done";
      return this.#save(found.list, arr);
    }

    /** Списки модуля (data/gear.json — предметы дела, data/consumables.json — расходники): галочки → вещи на листе. */
    static async #onPickGear(event, target) {
      if (!this.isEditable) return;
      const consumables = target?.dataset?.list === "consumables";
      let list;
      try {
        list = await (await fetch(foundry.utils.getRoute(`modules/${MODULE_ID}/data/${consumables ? "consumables" : "gear"}.json`))).json();
      } catch (err) {
        console.error("disco | не прочитал список", err);
        return ui.notifications.error("Disco: не удалось прочитать список.");
      }
      const has = new Set((this.actor.system.gear ?? []).map((e) => e.name));
      const rows = list.map((g, i) => `<label class="disco-inline disco-pregen-row${has.has(g.name) ? " is-has" : ""}">
        <input type="checkbox" name="g${i}" ${has.has(g.name) ? "disabled" : ""}>
        <b>${esc(g.name)}</b><span>${esc(consumables
          ? [g.system.effect && `${g.system.effect} на сцену`, g.system.cost].filter(Boolean).join("; ")
          : g.system.bonus || (g.system.damage ? `урон ${g.system.damage}` : ""))}${has.has(g.name) ? " — уже есть" : ""}</span></label>`).join("");
      const picked = await foundry.applications.api.DialogV2.wait({
        window: { title: consumables ? "Расходники" : "Предметы дела", icon: `fa-solid ${consumables ? "fa-wine-bottle" : "fa-list"}` },
        classes: ["disco", "disco-dialog"],
        content: `<div class="disco-roll-dialog disco-pregen-list"><p class="disco-small">${consumables
          ? "Каждый — одна порция. Количество меняется в окне вещи (клик по названию)."
          : "Обычно игрок берёт 1–2 вещи."}</p>${rows}</div>`,
        rejectClose: false,
        buttons: [
          { action: "ok", label: "Взять", icon: "fa-solid fa-briefcase", default: true,
            callback: (event, button) => list.filter((g, i) => button.form.elements[`g${i}`]?.checked) },
          { action: "cancel", label: "Отмена" },
        ],
      });
      if (!Array.isArray(picked) || !picked.length) return;
      return this.#add("gear", picked.map((g) => entryFromDoc(g, foundry.utils.randomID()).entry));
    }

    /** Употребить расходник: цена сразу (Здоровье/Мораль), бонус — до конца сцены, порция −1, строка в чат. */
    static async #onUseItem(event, target) {
      const found = this.#find(target.dataset.itemId);
      if (!found || !this.isEditable) return;
      const s = found.entry;
      if ((s.quantity ?? 0) <= 0) return ui.notifications.warn(`Disco: «${s.name}» кончилось.`);
      const alts = costAlternatives(s.cost);
      let cost = alts[0] ?? "";
      if (alts.length > 1) {
        cost = await foundry.applications.api.DialogV2.wait({
          window: { title: s.name, icon: "fa-solid fa-hand-holding-droplet" },
          classes: ["disco", "disco-dialog"],
          content: `<p>Что даёт «${esc(s.name)}»?</p>`,
          rejectClose: false,
          buttons: alts.map((a, i) => ({ action: `a${i}`, label: a, default: i === 0, callback: () => a })),
        });
        if (typeof cost !== "string") return;
      }
      const before = computeCop(this.actor.system, itemsOf(this.actor));
      const r = applyCost(before, cost);
      const arr = this.#list("gear");
      arr[found.index].quantity = s.quantity - 1;
      arr[found.index].inEffect = !!s.effect;
      await this.#save("gear", arr, { "system.health.value": r.health, "system.morale.value": r.morale });
      const parts = [];
      if (s.effect) parts.push(`${esc(s.effect)} до конца сцены`);
      if (r.healthDelta) parts.push(`Здоровье ${signed(r.healthDelta)} (${r.health})`);
      if (r.moraleDelta) parts.push(`Мораль ${signed(r.moraleDelta)} (${r.morale})`);
      return ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        content: `<div class="disco-voice" style="--ab:#d9a63a"><span class="disco-voice-skill">${esc(this.actor.name)}</span><span class="disco-voice-dash"> — </span><span class="disco-voice-text">${esc(s.name)}${parts.length ? `: ${parts.join(", ")}` : ""}.</span></div>`,
        flags: { disco: { use: { item: s.name } } },
      });
    }

    /** Конец сцены: бонусы всех расходников копа снимаются. */
    static async #onEndScene() {
      if (!this.isEditable) return;
      const arr = this.#list("gear");
      if (!arr.some((e) => e.inEffect)) return;
      return this.#save("gear", arr.map((e) => ({ ...e, inEffect: false })));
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
    isConsumable: !thought && s.kind === "consumable",
    bonusUnknown: parseBonuses(s.bonus).unknown,
    effectUnknown: thought ? [] : parseBonuses(s.effect).unknown,
    costUnknown: thought ? [] : costAlternatives(s.cost).flatMap((c) => parseBonuses(c).unknown),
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
