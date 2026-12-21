// Общий каталог косметики, монстров и прогрессии (клиент + сервер)

export type CosmeticType = "character" | "skin" | "flashlight" | "emote" | "monster" | "badge" | "title";

export interface Cosmetic {
  id: string;
  type: CosmeticType;
  name: string;
  desc: string;
  price: number;
  lvl: number;
  d?: Record<string, string | number>;
}

const C = (
  id: string,
  type: CosmeticType,
  name: string,
  desc: string,
  price: number,
  lvl: number,
  d?: Record<string, string | number>,
): Cosmetic => ({ id, type, name, desc, price, lvl, d });

export const CATALOG: Cosmetic[] = [
  // персонажи
  C("yuki", "character", "Юки", "Тихая староста класса.", 0, 1, { hair: "#16161f", shirt: "#c9d6e8", pants: "#3a4260", skin: "#ecc7a4", style: "bob" }),
  C("haru", "character", "Хару", "Спортсмен, никогда не сдаётся.", 150, 1, { hair: "#6b3a1f", shirt: "#d9a441", pants: "#2b3a4d", skin: "#e2b48c", style: "short" }),
  C("ren", "character", "Рэн", "Скептик с острым языком.", 250, 2, { hair: "#262626", shirt: "#4a7a5a", pants: "#222530", skin: "#ecc7a4", style: "spiky" }),
  C("miku", "character", "Мику", "Любит городские легенды.", 350, 3, { hair: "#2fa6b8", shirt: "#e8e8f0", pants: "#c24a7a", skin: "#f0d0b4", style: "twin" }),
  C("kaito", "character", "Кайто", "Фотограф-неудачник.", 450, 4, { hair: "#1a2a6a", shirt: "#3a3a8a", pants: "#1c1c2c", skin: "#d9a982", style: "short" }),
  C("sakura", "character", "Сакура", "Дочь жрицы храма.", 600, 5, { hair: "#e68aa8", shirt: "#f1e4e8", pants: "#6a4a6a", skin: "#f3d6c0", style: "long" }),
  // скины
  C("base", "skin", "Повседневная", "Обычная одежда.", 0, 1, {}),
  C("uniform", "skin", "Школьная форма", "Тёмно-синий сейфуку.", 200, 2, { shirt: "#1f2f5a", pants: "#1f2f5a", acc: "tie" }),
  C("hoodie", "skin", "Красное худи", "Капюшон прячет лицо.", 300, 3, { shirt: "#8a2a2a", pants: "#2a2a34", acc: "hood" }),
  C("kimono", "skin", "Юката", "Праздничная юката с оби.", 500, 4, { shirt: "#8a2a5a", pants: "#8a2a5a", acc: "obi" }),
  C("night", "skin", "Ночной дозор", "Чёрная форма и кепка.", 800, 6, { shirt: "#26262e", pants: "#26262e", acc: "cap" }),
  // фонарики
  C("classic", "flashlight", "Обычный фонарик", "Тёплый свет, средний радиус.", 0, 1, { range: 105, ang: 0.42, col: "255,236,170", drain: 1 }),
  C("lantern", "flashlight", "Бумажный фонарь", "Круглый тёплый свет, малый радиус.", 250, 2, { range: 72, ang: 3.2, col: "255,160,80", drain: 0.7 }),
  C("cold", "flashlight", "Холодный LED", "Дальний голубоватый луч.", 350, 3, { range: 118, ang: 0.36, col: "170,210,255", drain: 1.1 }),
  C("red", "flashlight", "Красный свет", "Жутковатый алый луч.", 450, 4, { range: 95, ang: 0.5, col: "255,80,80", drain: 0.9 }),
  C("strong", "flashlight", "Тактический", "Мощный луч, жрёт батарейки.", 700, 6, { range: 160, ang: 0.28, col: "255,255,235", drain: 1.8 }),
  // эмоции
  C("wave", "emote", "Привет", "👋", 0, 1, { icon: "👋", pitch: 1.2 }),
  C("help", "emote", "Помогите!", "🆘", 0, 1, { icon: "🆘", pitch: 1.6 }),
  C("shh", "emote", "Тсс", "🤫", 80, 1, { icon: "🤫", pitch: 0.9 }),
  C("laugh", "emote", "Смех", "😆", 120, 2, { icon: "😆", pitch: 1.4 }),
  C("panic", "emote", "Паника", "😱", 150, 2, { icon: "😱", pitch: 1.8 }),
  C("bow", "emote", "Поклон", "🙇", 200, 3, { icon: "🙇", pitch: 0.8 }),
  C("pray", "emote", "Молитва", "🙏", 250, 4, { icon: "🙏", pitch: 0.7 }),
  // монстры
  C("kuchisake", "monster", "Кутисакэ-онна", "Женщина в маске. Спрашивает: «Я красивая?»", 0, 1),
  C("hanako", "monster", "Ханако-сан", "Дух школьного туалета. Хлопает дверями.", 400, 3),
  C("hachishaku", "monster", "Хатисаку-сама", "Высокая тень, зовущая голосами друзей.", 650, 5),
  C("teke", "monster", "Тэкэ-Тэкэ", "Быстрый призрак железных дорог.", 900, 7),
  // значки
  C("b_none", "badge", "Без значка", "Пусто.", 0, 1, { icon: "" }),
  C("b_moon", "badge", "Луна", "🌙", 100, 2, { icon: "🌙" }),
  C("b_lamp", "badge", "Тётин", "🏮", 150, 3, { icon: "🏮" }),
  C("b_mask", "badge", "Маска", "🎭", 250, 4, { icon: "🎭" }),
  C("b_torii", "badge", "Тории", "⛩️", 300, 5, { icon: "⛩️" }),
  C("b_ghost", "badge", "Призрак", "👻", 400, 6, { icon: "👻" }),
  // титулы
  C("t_newbie", "title", "Новичок", "Начало пути.", 0, 1, { text: "Новичок" }),
  C("t_runner", "title", "Ночной бегун", "Быстрые ноги спасают жизни.", 150, 2, { text: "Ночной бегун" }),
  C("t_hunter", "title", "Охотник за призраками", "Не боится ничего. Почти.", 400, 4, { text: "Охотник за призраками" }),
  C("t_saver", "title", "Спаситель", "Поднимет любого.", 500, 5, { text: "Спаситель" }),
  C("t_breaker", "title", "Разрушитель проклятий", "Для тех, кто дошёл до конца.", 1000, 8, { text: "Разрушитель проклятий" }),
];

export const CAT_BY_ID: Record<string, Cosmetic> = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

export const DEFAULT_EQUIPPED: Record<string, string> = {
  character: "yuki",
  skin: "base",
  flashlight: "classic",
  emote: "wave",
  monster: "kuchisake",
  badge: "b_none",
  title: "t_newbie",
};

export const TYPE_LABEL: Record<CosmeticType, string> = {
  character: "Персонажи",
  skin: "Скины",
  flashlight: "Фонарики",
  emote: "Эмоции",
  monster: "Монстры",
  badge: "Значки",
  title: "Титулы",
};

export function levelFromXp(xp: number): number {
  return 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 60));
}
export function xpForLevel(l: number): number {
  return 60 * (l - 1) * (l - 1);
}
export function isFree(id: string): boolean {
  const c = CAT_BY_ID[id];
  return !!c && c.price === 0;
}

// ---------- Монстры и способности ----------
export type MonsterKind = "kuchisake" | "hanako" | "hachishaku" | "teke" | "entity";
export type AbilityKind = "blink" | "blackout" | "slam" | "knock" | "lure" | "slow" | "dash" | "scream";

export interface MonsterInfo {
  kind: MonsterKind;
  name: string;
  speed: number;
  a1: { kind: AbilityKind; name: string; desc: string; cd: number };
  a2: { kind: AbilityKind; name: string; desc: string; cd: number };
}

export const MONSTERS: Record<string, MonsterInfo> = {
  kuchisake: {
    kind: "kuchisake",
    name: "Кутисакэ-онна",
    speed: 68,
    a1: { kind: "blink", name: "Позади тебя", desc: "Телепорт за спину ближайшего выжившего", cd: 22 },
    a2: { kind: "blackout", name: "Погасить свет", desc: "Гасит фонари и фонарики рядом", cd: 28 },
  },
  hanako: {
    kind: "hanako",
    name: "Ханако-сан",
    speed: 62,
    a1: { kind: "slam", name: "Хлопок", desc: "Захлопывает двери рядом", cd: 16 },
    a2: { kind: "knock", name: "Стук", desc: "Стук рядом с жертвой, раскрывает её", cd: 20 },
  },
  hachishaku: {
    kind: "hachishaku",
    name: "Хатисаку-сама",
    speed: 50,
    a1: { kind: "lure", name: "Голос друга", desc: "Ложный зов от имени союзника", cd: 20 },
    a2: { kind: "slow", name: "Оцепенение", desc: "Замедляет выживших рядом", cd: 22 },
  },
  teke: {
    kind: "teke",
    name: "Тэкэ-Тэкэ",
    speed: 76,
    a1: { kind: "dash", name: "Рывок", desc: "Мгновенное ускорение", cd: 12 },
    a2: { kind: "scream", name: "Вопль", desc: "Замедляет и раскрывает выживших", cd: 24 },
  },
};

export const ANSWERS = [
  { id: "yes", label: "«Да»" },
  { id: "no", label: "«Нет»" },
  { id: "normal", label: "«Обычная»" },
  { id: "hurry", label: "«Я спешу»" },
  { id: "silent", label: "Промолчать" },
] as const;
export type AnswerId = (typeof ANSWERS)[number]["id"];
