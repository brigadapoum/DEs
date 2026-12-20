// 12 прегенов «фонарей» — по «Архетипы копов — версия 2026-12-01» (Источники комнаты).
// Со старта чистые: без вещей, мыслей и заметок; Здоровье и Мораль полные (value: null).
import { MODULE_ID, COP_TYPE, SKILL_KEYS } from "../scripts/logic.mjs";

export const PREGENS = [
  { n: "01", slug: "marisa", name: "Мариса", archetype: "Безупречный коп", a: [3, 3, 3, 3], sig: "composure",
    quote: "Идеально отглаженный мундир и самообладание, подавляющее людей вокруг. Эталонная серая мышь, идеальная сотрудница РГМ." },
  { n: "02", slug: "diego", name: "Диего", archetype: "Пляжный коп", a: [3, 4, 2, 3], sig: "drama",
    quote: "Йоу. Этому району нужно больше солнца. Ты принес его в отражении своих черных очков." },
  { n: "03", slug: "gaston", name: "Гастон", archetype: "Суперкоп", a: [1, 3, 4, 4], sig: "physicalInstrument",
    quote: "Координация, мощь, непроходимая тупость. Ты ввязываешься в неприятности, потому что ты суперкоп — все должны это понять." },
  { n: "04", slug: "val", name: "Вал", archetype: "Винтаж-коп", a: [5, 4, 2, 1], sig: "visualCalculus",
    quote: "Дореволюционное, манерное, стильное. Нет, ты не старомодна — ты вневременная икона РГМ." },
  { n: "05", slug: "remi", name: "Реми", archetype: "Передающий дела коп", a: [3, 5, 2, 2], sig: "espritDeCorps",
    quote: "Три недели — и все, прощай, РГМ, здравствуй, старость." },
  { n: "06", slug: "laaz", name: "Лааз", archetype: "Сумеречный коп", a: [2, 2, 6, 2], sig: "halfLight",
    quote: "Ты играешь с людьми в тревожные игры. Часто им это не нравится. Для РГМ ты — находка!" },
  { n: "07", slug: "chloe", name: "Хлоя", archetype: "Архивный коп", a: [6, 2, 3, 1], sig: "encyclopedia",
    quote: "Угрожающе поправляя очки на переносице, ты мстительно утаскиваешь недоумков в бездонные недра пыльных хранилищ. Королева пыли. Повелительница тишины. Муза знаний." },
  { n: "08", slug: "noel", name: "Ноэль", archetype: "Арт-коп", a: [4, 2, 3, 3], sig: "conceptualization",
    quote: "Концептуализация восприятия рутинного бытия внушает воспринимающему грусть и созерцание. Всё не то, чем кажется. Сейчас ты это им объяснишь." },
  { n: "09", slug: "bruno", name: "Бруно", archetype: "Помятый коп", a: [2, 4, 4, 2], sig: "electrochemistry",
    quote: "Что вчера было-то? Это бухло..? Сигаретки не найдется? Где у вас уборная? Боже, ну и рожа! А, это моя..." },
  { n: "10", slug: "jeanne", name: "Жанна", archetype: "Технокоп", a: [4, 2, 2, 4], sig: "interfacing",
    quote: "Тыц-тыц. Пиу-пиу. Бип-бип. Музыка нечеловеческих объектов приятнее, чем бесконечное людское нытье." },
  { n: "11", slug: "jen", name: "Джен", archetype: "Бомбер-коп", a: [2, 4, 3, 3], sig: "shivers",
    quote: "Плоть от плоти города. Неясно, как тебя вообще занесло в РГМ. Твои шнурованные ботинки привыкли хрустеть по битому стеклу." },
  { n: "12", slug: "steban", name: "Стебан", archetype: "Уютный коп", a: [4, 4, 2, 2], sig: "empathy",
    quote: "Ты котик. Уютный свитер, приятный баритон и элегантный желтый блокнот." },
];

export const pregenId = (n) => `discopregen000${n}`; // 16 символов, как требует Foundry

/** Документ актёра для компендия. */
export function pregenDoc(p) {
  const img = `modules/${MODULE_ID}/art/portraits/${p.n}-${p.slug}.webp`;
  const [int, psy, fys, mot] = p.a;
  const _id = pregenId(p.n);
  return {
    _id,
    _key: `!actors!${_id}`,
    name: p.name,
    type: COP_TYPE,
    img,
    system: {
      abilities: { int, psy, fys, mot },
      skills: Object.fromEntries(SKILL_KEYS.map((k) => [k, 0])),
      signature: p.sig,
      thoughts: [],
      gear: [],
      health: { value: null },
      morale: { value: null },
      rank: "",
      archetype: p.archetype,
      quote: p.quote,
      notes: "",
      state: "",
      props: {},
    },
    prototypeToken: {
      name: p.name,
      actorLink: true,
      disposition: 1,
      texture: { src: img },
    },
    items: [],
    effects: [],
    folder: null,
    sort: Number(p.n) * 100,
    ownership: { default: 0 },
    flags: {},
  };
}
