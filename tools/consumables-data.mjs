// Расходники Random Rules (с. 10–11): бонус на одну сцену и цена сразу при употреблении (cost).
// price — стоимость в реалах (0.4.3): из видеоигры, округлена вверх; пирролидон, амфетамины и еда — оценка Мастерской.
import { GEAR_TYPE } from "../scripts/logic.mjs";

export const CONSUMABLES = [
  { name: "Алкоголь", effect: "Физиология +1", cost: "Мораль −1", price: "Цена: пиво 3 реала, вино 5, выдержанная водка 30. Действуют одинаково." },
  { name: "Сигареты", effect: "Интеллект +1", cost: "Здоровье −1", price: "Цена: 3 реала." },
  { name: "Пирролидон", effect: "Психика +1", cost: "Здоровье −1", text: "Даёт галлюцинации.", price: "Цена: 10 реалов, из-под полы." },
  { name: "Амфетамины", effect: "Моторика +1", cost: "Мораль −1", price: "Цена: 8 реалов, из-под полы." },
  { name: "Нозафед", effect: "", cost: "Здоровье +1", price: "Цена: 1 реал." },
  { name: "Магний", effect: "", cost: "Мораль +1", price: "Цена: 1 реал." },
  { name: "Друамин", effect: "", cost: "Здоровье +3", price: "Цена: 3 реала." },
  { name: "Еда", effect: "", cost: "Здоровье +1 или Мораль +1", price: "Цена: 2 реала." },
];

export const consumableDoc = (c, i) => ({
  name: c.name,
  type: GEAR_TYPE,
  img: "icons/svg/item-bag.svg",
  sort: (i + 1) * 100,
  system: {
    kind: "consumable", active: true, bonus: "", damage: 0,
    effect: c.effect, cost: c.cost, quantity: 1, inEffect: false,
    text: [c.text, c.price].filter(Boolean).join(" "), props: {},
  },
  flags: { disco: { consumable: i + 1 } },
});
