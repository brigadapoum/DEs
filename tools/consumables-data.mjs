// Расходники Random Rules (с. 10–11): бонус на одну сцену и цена сразу при употреблении.
import { GEAR_TYPE } from "../scripts/logic.mjs";

export const CONSUMABLES = [
  { name: "Алкоголь", effect: "Физиология +1", cost: "Мораль −1" },
  { name: "Сигареты", effect: "Интеллект +1", cost: "Здоровье −1" },
  { name: "Пирролидон", effect: "Психика +1", cost: "Здоровье −1", text: "Даёт галлюцинации." },
  { name: "Амфетамины", effect: "Моторика +1", cost: "Мораль −1" },
  { name: "Нозафед", effect: "", cost: "Здоровье +1" },
  { name: "Магний", effect: "", cost: "Мораль +1" },
  { name: "Друамин", effect: "", cost: "Здоровье +3" },
  { name: "Еда", effect: "", cost: "Здоровье +1 или Мораль +1" },
];

export const consumableDoc = (c, i) => ({
  name: c.name,
  type: GEAR_TYPE,
  img: "icons/svg/item-bag.svg",
  sort: (i + 1) * 100,
  system: {
    kind: "consumable", active: true, bonus: "", damage: 0,
    effect: c.effect, cost: c.cost, quantity: 1, inEffect: false,
    text: c.text ?? "", props: {},
  },
  flags: { disco: { consumable: i + 1 } },
});
