// Лист копа и лист вещи/мысли. Base — HandlebarsApplicationMixin(ActorSheetV2 / ItemSheetV2).
import {
  MODULE_ID, COP_TYPE, THOUGHT_TYPE, GEAR_TYPE, buildCopContext, computeCop, trackClick, parseBonuses, esc,
  costAlternatives, applyCost, signed, entryFromDoc, THOUGHT_DEFAULTS, GEAR_DEFAULTS, THOUGHT_SLOTS, RULES, SUBSTANCES,
  consumableEffect, endSceneTracks, entriesAsItems, normThought, sessionTick, thoughtEffectText,
} from "./logic.mjs";
import { itemsOf, rollSkill, rollPassive, rollBlack, skillVoice, artFolder, artUrls } from "./roll.mjs";

const FP = () => foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;

function pickImage(doc) {
  const Picker = FP();
  return new Picker({ type: "image", current: doc.img, callback: (path) => doc.update({ img: path }) }).browse();
}

/** Арт навыков: один раз за сессию пробуем загрузить первую картинку и, если её нет, говорим, где искали. */
const artChecked = new Set();
function checkSkillArt(root) {
  const card = root.querySelector(".disco-skill.has-art");
  if (!card) return;
  const m = /url\("?(.*?)"?\)/.exec(card.style.getPropertyValue("--art"));
  const url = m?.[1];
  if (!url || artChecked.has(url)) return;
  artChecked.add(url);
  const img = new Image();
  img.onload = () => console.log(`disco | арт навыков найден: ${img.src}`);
  img.onerror = () => {
    console.warn(`disco | арт навыка не найден: ${img.src}`);
    ui.notifications.warn(`Disco: не нашёл картинку навыка по адресу ${img.src}. Проверьте «Папку с артом навыков» в настройках модуля: в ней должны лежать logic.webp, encyclopedia.webp и остальные.`, { permanent: true });
  };
  img.src = url;
}

/** Строка в чат: мысль усвоена и что она теперь даёт. */
export function thoughtDoneMessage(actor, t) {
  const text = thoughtEffectText({ ...t, status: "done" });
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="disco-voice" style="--ab:#e2683f"><span class="disco-voice-skill">Мысль усвоена</span><span class="disco-voice-dash"> — </span><span class="disco-voice-text">${esc(actor.name)}: «${esc(t.name)}».${text ? ` ${esc(text)}.` : ""}</span></div>`,
    flags: { disco: { thought: { name: t.name } } },
  });
}

/** Список с пределом (data-max): отмечено сколько можно — остальные галочки гаснут. */
export function wirePickLimit(root) {
  const box = root?.querySelector?.(".disco-pregen-list[data-max]");
  if (!box || box.dataset.wired) return;
  box.dataset.wired = "1";
  const max = Number(box.dataset.max);
  const boxes = [...box.querySelectorAll("input[type=checkbox]")].filter((b) => !b.disabled);
  box.addEventListener("change", () => {
    const full = boxes.filter((b) => b.checked).length >= max;
    for (const b of boxes) b.disabled = full && !b.checked;
  });
}

const WORLD_FOLDER = "Disco";

/** Копия мысли или вещи в раздел «Предметы» мира (папка «Disco»), чтобы выдавать другим копам. */
async function toWorldItems(type, entry) {
  let folder = game.folders.find((f) => f.type === "Item" && f.name === WORLD_FOLDER);
  if (!folder) folder = await Folder.create({ name: WORLD_FOLDER, type: "Item", color: "#d9a63a" });
  const { id, name, img, ...system } = entry;
  if (type === GEAR_TYPE) system.inEffect = false;
  else if (system.size) Object.assign(system, { filled: 0, status: "research" }); // чужую голову начинают с нуля
  const item = await Item.implementation.create({ name, img, type, folder: folder?.id ?? null, system });
  if (item) ui.notifications.info(`Disco: «${name}» — копия в «Предметах», папка «${WORLD_FOLDER}».`);
  else ui.notifications.error("Disco: не удалось положить копию в «Предметы».");
}

export function makeCopSheet(Base) {
  return class DiscoCopSheet extends Base {
    static DEFAULT_OPTIONS = {
      classes: ["disco", "disco-cop"],
      position: { width: 1300, height: 920 },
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
        pickThought: DiscoCopSheet.#onPickThought,
        useItem: DiscoCopSheet.#onUseItem,
        endScene: DiscoCopSheet.#onEndScene,
        blackCheck: DiscoCopSheet.#onBlackCheck,
        tickThought: DiscoCopSheet.#onTickThought,
        tickUses: DiscoCopSheet.#onTickUses,
        endSession: DiscoCopSheet.#onEndSession,
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/cop.hbs`, scrollable: [""] } };

    discoEdit = false;

    async _prepareContext(options) {
      const context = await super._prepareContext(options);
      return Object.assign(context, buildCopContext({
        name: this.actor.name, img: this.actor.img, sys: this.actor.system, items: itemsOf(this.actor),
        editMode: this.discoEdit, editable: this.isEditable, artFolder: artFolder(), artUrls: artUrls(),
      }), { uid: this.id });
    }

    /** Прокрутка листа: перед перерисовкой запоминаем место, после — возвращаем. */
    #scroll = null;

    async _preRender(context, options) {
      await super._preRender(context, options);
      const box = this.element?.querySelector(".window-content");
      this.#scroll = box ? { top: box.scrollTop, left: box.scrollLeft } : null;
    }

    async _onRender(context, options) {
      await super._onRender(context, options);
      const root = this.element.querySelector(".disco-sheet");
      const box = this.element.querySelector(".window-content");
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
      // Цитата растёт под текст, без прокрутки.
      root.querySelectorAll("textarea.disco-autosize").forEach((t) => {
        const fit = () => {
          const top = box?.scrollTop ?? 0; // на миг цитата сжимается — лист внизу не должен прыгать
          t.style.height = "auto";
          t.style.height = `${t.scrollHeight + 2}px`;
          if (box) box.scrollTop = top;
        };
        fit();
        t.addEventListener("input", fit);
        document.fonts?.ready?.then(fit);
        requestAnimationFrame(fit);
      });
      if (box && this.#scroll) box.scrollTo({ ...this.#scroll, behavior: "instant" });
      checkSkillArt(root);
      // «Своё звание…» — окно для своего текста вместо пункта списка.
      root.querySelector("select.disco-rank")?.addEventListener("change", async (event) => {
        if (event.target.value !== "__custom__") return;
        event.stopPropagation();
        const prev = this.actor.system.rank ?? "";
        event.target.value = prev;
        const text = await foundry.applications.api.DialogV2.wait({
          window: { title: "Своё звание", icon: "fa-solid fa-id-badge" },
          classes: ["disco", "disco-dialog"],
          content: `<div class="disco-roll-dialog"><input type="text" name="rank" value="${esc(prev)}" placeholder="Например, лейтенант-сателлит" autofocus></div>`,
          rejectClose: false,
          buttons: [
            { action: "ok", label: "Готово", default: true, callback: (e, button) => button.form.elements.rank.value.trim() },
            { action: "cancel", label: "Отмена" },
          ],
        });
        if (typeof text === "string" && text !== "cancel" && text !== prev) await this.actor.update({ "system.rank": text });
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

    /** Сколько мест в шкафчике свободно. */
    get #freeSlots() {
      return Math.max(0, THOUGHT_SLOTS - (this.actor.system.thoughts?.length ?? 0));
    }

    /** Есть ли место для мысли; нет — сказать об этом. */
    #hasSlot() {
      if (this.#freeSlots > 0) return true;
      ui.notifications.warn(`Disco: в шкафчике ${THOUGHT_SLOTS} места, и все заняты. Чтобы взять новую мысль, забудьте одну из старых.`);
      return false;
    }

    async #add(list, entries) {
      if (list === "thoughts") {
        if (!this.#hasSlot()) return;
        entries = entries.slice(0, this.#freeSlots).map(normThought);
      }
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
      if (game.user.isGM) buttons.push({ action: "toWorld", label: "Копию в «Предметы»", icon: "fa-solid fa-box-archive",
        callback: (event, button) => ({ ...foundry.utils.expandObject(new FDE(button.form).object), toWorld: true }) });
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
      for (const k of ["damage", "quantity", "pack", "size", "filled"]) if (k in out) out[k] = Math.max(0, Math.round(Number(out[k]) || 0));
      if (res.toWorld) await toWorldItems(type, out);
      return list === "thoughts" ? normThought(out) : out;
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
      if (list === "thoughts" && !this.#hasSlot()) return;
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
      const learned = found.list === "thoughts" && out !== "delete" && out.size && out.status === "done" && found.entry.status !== "done";
      await this.#save(found.list, arr);
      if (learned) return thoughtDoneMessage(this.actor, out);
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

    /** Клик по делению счётчика: закрасить до него, повторный — снять. Полный счётчик — мысль усвоена. */
    static async #onTickThought(event, target) {
      const found = this.#find(target.dataset.itemId);
      if (!found || found.list !== "thoughts" || !this.isEditable) return;
      const arr = this.#list("thoughts");
      const next = normThought({ ...arr[found.index], filled: trackClick(arr[found.index].filled ?? 0, Number(target.dataset.n)) });
      const learned = next.status === "done" && found.entry.status !== "done";
      arr[found.index] = next;
      await this.#save("thoughts", arr);
      if (learned) return thoughtDoneMessage(this.actor, next);
    }

    /** Клик по делению расходника: поправить остаток руками, без действия вещества. */
    static #onTickUses(event, target) {
      const found = this.#find(target.dataset.itemId);
      if (!found || found.list !== "gear" || !this.isEditable) return;
      const arr = this.#list("gear");
      arr[found.index].quantity = trackClick(arr[found.index].quantity ?? 0, Number(target.dataset.n));
      return this.#save("gear", arr);
    }

    /** Конец сессии для этого копа: +1 деление каждой обдумываемой мысли. */
    static async #onEndSession() {
      if (!this.isEditable) return;
      const { list, done, ticked } = sessionTick(this.#list("thoughts"));
      if (!ticked) return;
      await this.#save("thoughts", list);
      for (const t of done) await thoughtDoneMessage(this.actor, t);
    }

    /** Окно с галочками. docs — [{doc, origin}], describe(doc) — серая подпись. Возвращает отмеченные doc. */
    async #pickDialog({ title, icon, hint, docs, has, describe, max = 0, stacked = false }) {
      const rows = docs.map(({ doc, origin }, i) => {
        const dup = has.has(doc.name);
        return `<label class="disco-inline disco-pregen-row${dup ? " is-has" : ""}">
        <input type="checkbox" name="g${i}" ${dup ? "disabled" : ""}>
        <b>${esc(doc.name)}</b><span>${esc(describe(doc))}${origin ? ` · ${esc(origin)}` : ""}${dup ? " — уже есть" : ""}</span></label>`;
      }).join("");
      const picked = await foundry.applications.api.DialogV2.wait({
        window: { title, icon },
        classes: ["disco", "disco-dialog"],
        content: `<div class="disco-roll-dialog disco-pregen-list${stacked ? " is-stacked" : ""}"${max ? ` data-max="${max}"` : ""}><p class="disco-small">${hint}</p>${rows}</div>`,
        rejectClose: false,
        buttons: [
          { action: "ok", label: "Взять", icon: "fa-solid fa-check", default: true,
            callback: (event, button) => docs.filter((d, i) => button.form.elements[`g${i}`]?.checked).map((d) => d.doc) },
          { action: "cancel", label: "Отмена" },
        ],
      });
      return Array.isArray(picked) ? picked : [];
    }

    /** Наши вещи и мысли из раздела «Предметы» мира. */
    static worldDocs(type, filter = () => true) {
      return (game.items?.contents ?? [])
        .filter((i) => i.type === type && filter(i.system ?? {}))
        .sort((a, b) => a.name.localeCompare(b.name, "ru"))
        .map((i) => ({ doc: i.toObject(), origin: "из предметов мира" }));
    }

    /**
     * Вещи на выбор: список модуля (data/gear.json — предметы дела, data/consumables.json — расходники)
     * и наши вещи из раздела «Предметы» мира того же вида.
     */
    static async #onPickGear(event, target) {
      if (!this.isEditable) return;
      const consumables = target?.dataset?.list === "consumables";
      let list = [];
      try {
        list = await (await fetch(foundry.utils.getRoute(`modules/${MODULE_ID}/data/${consumables ? "consumables" : "gear"}.json`))).json();
      } catch (err) {
        console.error("disco | не прочитал список", err);
      }
      const docs = [
        ...list.map((doc) => ({ doc, origin: "" })),
        ...DiscoCopSheet.worldDocs(GEAR_TYPE, (s) => (s.kind === "consumable") === consumables),
      ];
      const picked = await this.#pickDialog({
        title: consumables ? "Расходники" : "Предметы дела",
        icon: `fa-solid ${consumables ? "fa-wine-bottle" : "fa-list"}`,
        hint: consumables
          ? "Пачка, бутылка или упаковка целиком. Если такой расходник уже есть, применения прибавятся."
          : "Обычно игрок берёт 1–2 вещи. Свои вещи — «Вещь (Disco)» в разделе «Предметы».",
        docs,
        has: new Set(consumables ? [] : (this.actor.system.gear ?? []).map((e) => e.name)),
        stacked: true,
        describe: (g) => [
          consumables
            ? [g.system?.quantity > 1 && `×${g.system.quantity}`, g.system?.effect && `${g.system.effect} на сцену`, g.system?.cost].filter(Boolean).join("; ")
            : g.system?.bonus || (g.system?.damage ? `урон ${g.system.damage}` : ""),
          (g.system?.text ?? "").replace(/^Предмет дела\.\s*/, ""),
        ].filter(Boolean).join(" · "),
      });
      if (!picked.length) return;
      const arr = this.#list("gear");
      for (const g of picked) {
        const entry = entryFromDoc(g, foundry.utils.randomID()).entry;
        const same = consumables && arr.find((e) => e.kind === "consumable" && e.name === entry.name);
        if (same) same.quantity = (same.quantity ?? 0) + entry.quantity;
        else arr.push(entry);
      }
      return this.#save("gear", arr);
    }

    /** Мысли на выбор: список модуля (data/thoughts.json) и «Мысль (Disco)» из раздела «Предметы» мира. */
    static async #onPickThought() {
      if (!this.isEditable) return;
      if (!this.#hasSlot()) return;
      let list = [];
      try {
        list = await (await fetch(foundry.utils.getRoute(`modules/${MODULE_ID}/data/thoughts.json`))).json();
      } catch (err) {
        console.error("disco | не прочитал список мыслей", err);
      }
      const own = DiscoCopSheet.worldDocs(THOUGHT_TYPE);
      const ownNames = new Set(own.map((d) => d.doc.name)); // своя версия мысли важнее списка модуля
      const docs = [...own, ...list.filter((d) => !ownNames.has(d.name)).map((doc) => ({ doc, origin: "" }))];
      const free = this.#freeSlots;
      const picked = await this.#pickDialog({
        title: "Мысли", icon: "fa-solid fa-brain",
        hint: `Свободных мест в шкафчике: ${free} из ${THOUGHT_SLOTS}. Свои мысли — «Мысль (Disco)» в разделе «Предметы».`,
        docs, max: free, stacked: true,
        has: new Set((this.actor.system.thoughts ?? []).map((e) => e.name)),
        describe: (t) => {
          const s = t.system ?? {};
          return [s.text, s.size && `делений: ${s.size}`, `пока обдумывается: ${thoughtEffectText({ ...s, status: "research" }) || "—"}`, `усвоена: ${thoughtEffectText({ ...s, status: "done" }) || "—"}`].filter(Boolean).join(" · ");
        },
      });
      if (picked.length) return this.#add("thoughts", picked.map((t) => entryFromDoc(t, foundry.utils.randomID()).entry));
    }

    /** Употребить расходник: цена сразу (Здоровье/Мораль), бонус — до конца сцены, порция −1, строка в чат. */
    static async #onUseItem(event, target) {
      const found = this.#find(target.dataset.itemId);
      if (!found || !this.isEditable) return;
      const s = found.entry;
      if ((s.quantity ?? 0) <= 0) return ui.notifications.warn(`Disco: «${s.name}» кончилось.`);
      const before = computeCop(this.actor.system, itemsOf(this.actor));
      const eff = consumableEffect(s.name, s, before.rules); // мысли меняют действие веществ
      const alts = costAlternatives(eff.cost);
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
      const r = applyCost(before, cost);
      const arr = this.#list("gear");
      arr[found.index].quantity = s.quantity - 1;
      arr[found.index].inEffect = !!eff.effect;
      await this.#save("gear", arr, { "system.health.value": r.health, "system.morale.value": r.morale });
      const parts = [];
      if (eff.effect) parts.push(`${esc(eff.effect)} до конца сцены`);
      else if (s.effect) parts.push("бонуса нет");
      if (r.healthDelta) parts.push(`Здоровье ${signed(r.healthDelta)} (${r.health})`);
      if (r.moraleDelta) parts.push(`Мораль ${signed(r.moraleDelta)} (${r.morale})`);
      if (eff.sources.length) parts.push(`мысль «${esc(eff.sources.join("», «"))}»`);
      return ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        content: `<div class="disco-voice" style="--ab:#e2683f"><span class="disco-voice-skill">${esc(this.actor.name)}</span><span class="disco-voice-dash"> — </span><span class="disco-voice-text">${esc(s.name)}${parts.length ? `: ${parts.join(", ")}` : ""}.</span></div>`,
        flags: { disco: { use: { item: s.name } } },
      });
    }

    /** Чёрная проверка — кнопка под шкалой, упавшей до нуля. */
    static async #onBlackCheck(event, target) {
      if (!this.isEditable) return;
      return rollBlack(this.actor, target.dataset.track);
    }

    /** Конец сцены: бонусы всех расходников копа снимаются, клетки сверх обычного максимума сгорают. */
    static async #onEndScene() {
      if (!this.isEditable) return;
      const arr = this.#list("gear");
      if (!arr.some((e) => e.inEffect)) return;
      const next = arr.map((e) => ({ ...e, inEffect: false }));
      const sys = this.actor.system;
      const after = computeCop(sys, [...itemsOf(this.actor).filter((i) => i.type !== GEAR_TYPE), ...entriesAsItems({ gear: next })]);
      return this.#save("gear", next, endSceneTracks(sys, after));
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
    hasCounter: thought && Number(s.size) > 0,
    ruleOptions: Object.entries(RULES).map(([value, r]) => ({ value, label: [r.research && `пока обдумывается: ${r.research.toLowerCase()}; усвоена`, r.label].filter(Boolean).join(": "), selected: s.rule === value })),
    substanceOptions: Object.entries(SUBSTANCES).map(([value, label]) => ({ value, label, selected: s.substance === value })),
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
