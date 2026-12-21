// Общие определения карт (используются и сервером, и клиентом)
import type { MonsterKind } from "./catalog";

export const FH = 90; // высота этажа
export const gy = (f: number) => -f * FH; // y земли этажа f (мировые координаты)
export const WALK = 54;
export const RUN = 98;

export type ItemType = "key" | "battery" | "fuse" | "charm" | "note";

export interface Zone { x0: number; x1: number; f: number; kind: string; name: string }
export interface DoorDef { id: string; x: number; f: number; lock?: string; label?: string; solid?: boolean }
export interface StairDef { id: string; x: number; f: number; toF: number; toX: number; kind: "stairs" | "ladder" }
export interface HideDef { id: string; x: number; f: number; kind: string }
export interface ItemDef { id: string; type: ItemType; x: number; f: number; keyId?: string; clue?: string }
export interface TaskDef {
  id: string;
  kind: "slot" | "code" | "coop" | "ritual";
  title: string;
  hint: string;
  x: number;
  f: number;
  need?: ItemType;
  count?: number;
  digits?: number;
  points?: { x: number; f: number }[];
}
export interface LampDef { id: string; x: number; f: number }
export interface CamDef { id: string; x: number; f: number; name: string }
export interface NpcDef { id: string; x: number; f: number; lines: string[] }
export interface KnockDef { id: string; x: number; f: number }

export interface MapDef {
  id: string;
  name: string;
  sub: string;
  theme: "street" | "school" | "metro" | "forest";
  width: number;
  fmin: number;
  fmax: number;
  spawn: { x: number; f: number };
  zones: Zone[];
  doors: DoorDef[];
  stairs: StairDef[];
  hides: HideDef[];
  items: ItemDef[];
  tasks: TaskDef[];
  lamps: LampDef[];
  cams: CamDef[];
  monitor?: { x: number; f: number };
  exit: { x: number; f: number };
  exitNeeds: string[]; // id задач; "flag:escape" — особое условие
  patrol: { x: number; f: number }[];
  monsters: MonsterKind[];
  npcs: NpcDef[];
  knocks?: KnockDef[];
  hanakoHome?: { x: number; f: number };
  hachiRange?: [number, number];
  tekeRange?: [number, number];
  intro: string[];
}

export const INDOOR = new Set([
  "apt", "shop", "hall", "gym", "office", "classroom", "toilet", "basement", "train", "control", "hut", "temple", "station", "tunnel",
]);

function pair(id: string, x: number, f1: number, x2: number, f2: number, kind: "stairs" | "ladder" = "stairs"): StairDef[] {
  return [
    { id: id + "a", x, f: f1, toF: f2, toX: x2, kind },
    { id: id + "b", x: x2, f: f2, toF: f1, toX: x, kind },
  ];
}
function lamps(prefix: string, f: number, xs: number[]): LampDef[] {
  return xs.map((x, i) => ({ id: `${prefix}${f}_${i}`, x, f }));
}

export const LORE: Record<string, string> = {
  lore0: "Обрывок газеты: «Район Кагэмори исчез с карт в ночь, когда закрыли храм на холме. Ни одна улица не выходит наружу».",
  lore1: "Дневник дворника: «Каждую ночь я подметаю одну и ту же улицу. Фонари гаснут один за другим. Она всегда спрашивает. И ответ всегда другой».",
  lore2: "Школьный журнал: «Семеро учеников не вернулись с ночного дежурства. Ханако-сан отвечает только на третий стук. Не открывай, если слышишь свой голос».",
  lore3: "Записка машиниста: «Последний поезд не пришёл. В тоннеле кто-то ползёт — быстрее, чем бежит человек. Не шуми у путей».",
  lore4: "Дневник жрицы: «Кутисакэ — не проклятие. Она страж. Печать за алтарём держит то, что куда хуже неё. Она не выпускает вас — она не выпускает ЕГО».",
  lore5: "Табличка храма: «Весь Кагэмори — внутри проклятого пространства. Уйдёте — Оно выйдет вместе с вами. Разрушите проклятие — Оно придёт за вами сейчас».",
  lore6: "Заметка в лесу: «Хатисаку-сама зовёт голосами тех, кого ты любишь. Не иди на зов, даже если голос знаком».",
};

// ===================== ГЛАВА 1: РАЙОН =====================
const M1: MapDef = {
  id: "district",
  name: "Японский район",
  sub: "Глава I · Бесконечная улица",
  theme: "street",
  width: 2400,
  fmin: 0,
  fmax: 1,
  spawn: { x: 70, f: 0 },
  zones: [
    { x0: 0, x1: 420, f: 0, kind: "street", name: "Улица Сакура" },
    { x0: 420, x1: 860, f: 0, kind: "apt", name: "Жилой дом · холл" },
    { x0: 420, x1: 860, f: 1, kind: "apt", name: "Жилой дом · 2 этаж" },
    { x0: 860, x1: 1280, f: 0, kind: "bus", name: "Автобусная остановка" },
    { x0: 1280, x1: 1760, f: 0, kind: "alley", name: "Тёмный переулок" },
    { x0: 1760, x1: 2160, f: 0, kind: "shop", name: "Конбини «24»" },
    { x0: 2160, x1: 2400, f: 0, kind: "street", name: "Конец улицы" },
  ],
  doors: [
    { id: "d_apt1", x: 420, f: 0, label: "Дверь дома" },
    { id: "d_apt2", x: 860, f: 0, label: "Дверь дома" },
    { id: "d_gate", x: 1280, f: 0, lock: "gate", label: "Решётка переулка" },
    { id: "d_shop", x: 1760, f: 0, lock: "shop", label: "Дверь конбини" },
    { id: "d_back", x: 2160, f: 0, lock: "task:power", label: "Электрозамок" },
    { id: "w_a1", x: 420, f: 1, solid: true },
    { id: "w_a2", x: 860, f: 1, solid: true },
  ],
  stairs: pair("s_apt", 780, 0, 780, 1),
  hides: [
    { id: "h1", x: 250, f: 0, kind: "vending" },
    { id: "h2", x: 700, f: 0, kind: "closet" },
    { id: "h3", x: 560, f: 1, kind: "closet" },
    { id: "h4", x: 1010, f: 0, kind: "bench" },
    { id: "h5", x: 1450, f: 0, kind: "dumpster" },
    { id: "h6", x: 1660, f: 0, kind: "crate" },
    { id: "h7", x: 1960, f: 0, kind: "shelf" },
    { id: "h8", x: 2310, f: 0, kind: "bush" },
  ],
  items: [
    { id: "i_b1", type: "battery", x: 330, f: 0 },
    { id: "i_kg", type: "key", keyId: "gate", x: 520, f: 1 },
    { id: "i_n1", type: "note", x: 610, f: 0, clue: "answer" },
    { id: "i_n0", type: "note", x: 140, f: 0, clue: "lore0" },
    { id: "i_b2", type: "battery", x: 1130, f: 0 },
    { id: "i_b3", type: "battery", x: 1390, f: 0 },
    { id: "i_ks", type: "key", keyId: "shop", x: 1540, f: 0 },
    { id: "i_fz", type: "fuse", x: 2030, f: 0 },
    { id: "i_n2", type: "note", x: 1900, f: 0, clue: "lore1" },
  ],
  tasks: [
    { id: "power", kind: "slot", title: "Вернуть электричество", hint: "Найди предохранитель в конбини и вставь в щиток в переулке", x: 1620, f: 0, need: "fuse", count: 1 },
  ],
  lamps: [
    ...lamps("L", 0, [110, 330, 980, 1150, 1400, 1600, 2260]),
    ...lamps("R", 0, [520, 720, 1860, 2000, 2100]),
    ...lamps("R", 1, [520, 700]),
  ],
  cams: [
    { id: "c1", x: 1000, f: 0, name: "Остановка" },
    { id: "c2", x: 1500, f: 0, name: "Переулок" },
    { id: "c3", x: 600, f: 0, name: "Холл" },
  ],
  monitor: { x: 1840, f: 0 },
  exit: { x: 2330, f: 0 },
  exitNeeds: ["power"],
  patrol: [
    { x: 300, f: 0 }, { x: 620, f: 0 }, { x: 560, f: 1 }, { x: 1000, f: 0 }, { x: 1450, f: 0 }, { x: 1900, f: 0 }, { x: 2300, f: 0 },
  ],
  monsters: ["kuchisake"],
  npcs: [
    { id: "n1", x: 240, f: 0, lines: ["…", "Говорят, улица повторяется. Я хожу по кругу уже час.", "Вы тоже слышите, как шуршит её плащ?"] },
    { id: "n2", x: 1070, f: 0, lines: ["Простите, не знаете, который час?", "Телефон не ловит. Здесь никто не ловит."] },
  ],
  intro: [
    "Поздний вечер. Вы возвращаетесь домой вместе.",
    "Внезапно весь район погружается во тьму. Сети нет.",
    "Улица за спиной повторяется. Выхода нет…",
    "Найдите способ вернуть свет и выбраться отсюда.",
  ],
};

// ===================== ГЛАВА 2: ШКОЛА =====================
const M2: MapDef = {
  id: "school",
  name: "Заброшенная школа",
  sub: "Глава II · Ночное дежурство",
  theme: "school",
  width: 1800,
  fmin: -1,
  fmax: 1,
  spawn: { x: 60, f: 0 },
  zones: [
    { x0: 0, x1: 340, f: 0, kind: "street", name: "Школьный двор" },
    { x0: 340, x1: 800, f: 0, kind: "hall", name: "Вестибюль" },
    { x0: 800, x1: 1250, f: 0, kind: "gym", name: "Спортзал" },
    { x0: 1250, x1: 1650, f: 0, kind: "office", name: "Кабинет директора" },
    { x0: 1650, x1: 1800, f: 0, kind: "street", name: "Задний двор" },
    { x0: 340, x1: 800, f: 1, kind: "classroom", name: "Кабинет 2-А" },
    { x0: 800, x1: 1250, f: 1, kind: "toilet", name: "Туалет · 2 этаж" },
    { x0: 1250, x1: 1650, f: 1, kind: "classroom", name: "Кабинет 2-Б" },
    { x0: 340, x1: 800, f: -1, kind: "basement", name: "Подвал · котельная" },
  ],
  doors: [
    { id: "d_front", x: 340, f: 0, label: "Главный вход" },
    { id: "d_gym", x: 800, f: 0, label: "Дверь спортзала" },
    { id: "d_off", x: 1250, f: 0, lock: "office", label: "Кабинет директора" },
    { id: "d_back", x: 1650, f: 0, lock: "task:safe", label: "Чёрный ход" },
    { id: "d_c1", x: 800, f: 1, label: "Дверь класса" },
    { id: "d_c2", x: 1250, f: 1, label: "Дверь класса" },
    { id: "w1", x: 340, f: 1, solid: true },
    { id: "w2", x: 1650, f: 1, solid: true },
    { id: "w3", x: 340, f: -1, solid: true },
    { id: "w4", x: 800, f: -1, solid: true },
    { id: "d_boil", x: 620, f: -1, lock: "task:boiler", label: "Решётка котельной" },
  ],
  stairs: [...pair("s_up", 740, 0, 740, 1), ...pair("s_dn", 410, 0, 410, -1), ...pair("s_gm", 1200, 0, 1200, 1)],
  hides: [
    { id: "h1", x: 470, f: 0, kind: "locker" },
    { id: "h2", x: 980, f: 0, kind: "mat" },
    { id: "h3", x: 1100, f: 0, kind: "locker" },
    { id: "h4", x: 1420, f: 0, kind: "closet" },
    { id: "h5", x: 600, f: 1, kind: "desk" },
    { id: "h6", x: 1100, f: 1, kind: "locker" },
    { id: "h7", x: 1500, f: 1, kind: "desk" },
    { id: "h8", x: 700, f: -1, kind: "boiler" },
    { id: "h9", x: 230, f: 0, kind: "bush" },
  ],
  items: [
    { id: "i_b1", type: "battery", x: 270, f: 0 },
    { id: "i_n1", type: "note", x: 560, f: 0, clue: "answer" },
    { id: "i_d0", type: "note", x: 520, f: 1, clue: "digit0" },
    { id: "i_b2", type: "battery", x: 1010, f: 0 },
    { id: "i_d1", type: "note", x: 1020, f: 1, clue: "digit1" },
    { id: "i_d2", type: "note", x: 1450, f: 1, clue: "digit2" },
    { id: "i_b3", type: "battery", x: 480, f: -1 },
    { id: "i_ko", type: "key", keyId: "office", x: 740, f: -1 },
    { id: "i_n2", type: "note", x: 1340, f: 0, clue: "lore2" },
    { id: "i_b4", type: "battery", x: 1580, f: 1 },
  ],
  tasks: [
    { id: "boiler", kind: "coop", title: "Открыть решётку котельной", hint: "Нужны двое: удерживайте оба вентиля одновременно", x: 500, f: -1, points: [{ x: 470, f: -1 }, { x: 560, f: -1 }] },
    { id: "safe", kind: "code", title: "Открыть сейф директора", hint: "Найди 3 цифры в записках классов", x: 1520, f: 0, digits: 3 },
  ],
  lamps: [
    ...lamps("R", 0, [120, 500, 680, 900, 1150, 1350, 1540, 1730]),
    ...lamps("R", 1, [480, 680, 900, 1120, 1400, 1560]),
    ...lamps("R", -1, [450, 650]),
  ],
  cams: [
    { id: "c1", x: 560, f: 0, name: "Вестибюль" },
    { id: "c2", x: 1000, f: 1, name: "Туалет" },
    { id: "c3", x: 1000, f: 0, name: "Спортзал" },
  ],
  monitor: { x: 1340, f: 0 },
  exit: { x: 1740, f: 0 },
  exitNeeds: ["safe"],
  patrol: [
    { x: 200, f: 0 }, { x: 560, f: 0 }, { x: 1000, f: 0 }, { x: 1450, f: 0 }, { x: 560, f: 1 }, { x: 1000, f: 1 }, { x: 1450, f: 1 }, { x: 460, f: -1 },
  ],
  monsters: ["kuchisake", "hanako"],
  npcs: [{ id: "n1", x: 900, f: 0, lines: ["…Вы тоже остались на дежурство?", "Не стучите в третью кабинку. Что бы вы ни слышали."] }],
  knocks: [
    { id: "k1", x: 880, f: 1 },
    { id: "k2", x: 980, f: 1 },
    { id: "k3", x: 1080, f: 1 },
  ],
  hanakoHome: { x: 1030, f: 1 },
  intro: [
    "Район не отпускает. Единственная открытая дверь — школа.",
    "Внутри пахнет мелом и сыростью. В туалете на втором этаже кто-то плачет.",
    "Найдите ключ, разгадайте код сейфа директора и выйдите через чёрный ход.",
  ],
};

// ===================== ГЛАВА 3: МЕТРО =====================
const M3: MapDef = {
  id: "metro",
  name: "Последнее метро",
  sub: "Глава III · Рельсы в никуда",
  theme: "metro",
  width: 2600,
  fmin: -1,
  fmax: 0,
  spawn: { x: 80, f: 0 },
  zones: [
    { x0: 0, x1: 560, f: 0, kind: "platform", name: "Станция Минамидзима" },
    { x0: 560, x1: 1160, f: 0, kind: "train", name: "Пустой состав" },
    { x0: 1160, x1: 1760, f: 0, kind: "station", name: "Заброшенная станция Тоннэй" },
    { x0: 1760, x1: 2160, f: 0, kind: "control", name: "Диспетчерская" },
    { x0: 2160, x1: 2600, f: 0, kind: "platform", name: "Служебный перрон" },
    { x0: 300, x1: 2000, f: -1, kind: "tunnel", name: "Тёмный тоннель" },
  ],
  doors: [
    { id: "d_t1", x: 760, f: 0, label: "Дверь вагона" },
    { id: "d_t2", x: 960, f: 0, label: "Дверь вагона" },
    { id: "d_ctl", x: 1760, f: 0, lock: "task:switch", label: "Диспетчерская" },
    { id: "d_out", x: 2160, f: 0, lock: "task:train", label: "Служебный выход" },
    { id: "w1", x: 300, f: -1, solid: true },
    { id: "w2", x: 2000, f: -1, solid: true },
  ],
  stairs: [...pair("l1", 480, 0, 480, -1, "ladder"), ...pair("l2", 1400, 0, 1400, -1, "ladder"), ...pair("l3", 1700, 0, 1700, -1, "ladder")],
  hides: [
    { id: "h1", x: 220, f: 0, kind: "bench" },
    { id: "h2", x: 660, f: 0, kind: "seat" },
    { id: "h3", x: 880, f: 0, kind: "seat" },
    { id: "h4", x: 1060, f: 0, kind: "seat" },
    { id: "h5", x: 1260, f: 0, kind: "pillar" },
    { id: "h6", x: 1560, f: 0, kind: "locker" },
    { id: "h7", x: 1950, f: 0, kind: "locker" },
    { id: "h8", x: 800, f: -1, kind: "pipes" },
    { id: "h9", x: 1500, f: -1, kind: "pipes" },
    { id: "h10", x: 2400, f: 0, kind: "pillar" },
  ],
  items: [
    { id: "i_d0", type: "note", x: 300, f: 0, clue: "digit0" },
    { id: "i_n1", type: "note", x: 620, f: 0, clue: "answer" },
    { id: "i_b1", type: "battery", x: 250, f: 0 },
    { id: "i_d1", type: "note", x: 860, f: 0, clue: "digit1" },
    { id: "i_b2", type: "battery", x: 1050, f: 0 },
    { id: "i_d2", type: "note", x: 1500, f: 0, clue: "digit2" },
    { id: "i_b3", type: "battery", x: 700, f: -1 },
    { id: "i_d3", type: "note", x: 1100, f: -1, clue: "digit3" },
    { id: "i_b4", type: "battery", x: 1650, f: -1 },
    { id: "i_n2", type: "note", x: 1250, f: 0, clue: "lore3" },
  ],
  tasks: [
    { id: "switch", kind: "coop", title: "Перевести стрелку", hint: "Один рычаг на платформе, второй в тоннеле. Держите оба вместе", x: 1330, f: 0, points: [{ x: 1320, f: 0 }, { x: 1260, f: -1 }] },
    { id: "train", kind: "code", title: "Запустить дрезину", hint: "Введи 4 цифры из записок в диспетчерской", x: 1960, f: 0, digits: 4 },
  ],
  lamps: [
    ...lamps("R", 0, [150, 400, 650, 850, 1050, 1250, 1500, 1650, 1850, 2050, 2300, 2500]),
    ...lamps("R", -1, [600, 1000, 1400, 1800]),
  ],
  cams: [
    { id: "c1", x: 300, f: 0, name: "Платформа А" },
    { id: "c2", x: 1100, f: -1, name: "Тоннель" },
    { id: "c3", x: 1500, f: 0, name: "Станция Тоннэй" },
  ],
  monitor: { x: 1880, f: 0 },
  exit: { x: 2500, f: 0 },
  exitNeeds: ["train"],
  patrol: [
    { x: 300, f: 0 }, { x: 800, f: 0 }, { x: 1300, f: 0 }, { x: 1650, f: 0 }, { x: 1950, f: 0 }, { x: 2400, f: 0 }, { x: 900, f: -1 }, { x: 1500, f: -1 },
  ],
  monsters: ["kuchisake", "teke"],
  npcs: [{ id: "n1", x: 380, f: 0, lines: ["Поезд ушёл… давно. Или вообще не приходил.", "Слышите? Что-то стучит в тоннеле. Тэк-тэк-тэк…"] }],
  tekeRange: [320, 1980],
  intro: [
    "Школа выпустила вас прямо на пустую станцию метро.",
    "Табло показывает дату, которой не существует.",
    "В тоннеле что-то ползёт. Не шумите у путей.",
  ],
};

// ===================== ГЛАВА 4: ЛЕС =====================
const M4: MapDef = {
  id: "forest",
  name: "Проклятый лес",
  sub: "Глава IV · Храм Кагэмори",
  theme: "forest",
  width: 2800,
  fmin: 0,
  fmax: 1,
  spawn: { x: 70, f: 0 },
  zones: [
    { x0: 0, x1: 500, f: 0, kind: "forest", name: "Лесная тропа" },
    { x0: 500, x1: 1000, f: 0, kind: "statues", name: "Аллея статуй Дзидзо" },
    { x0: 1000, x1: 1300, f: 0, kind: "forest", name: "Старый колодец" },
    { x0: 1300, x1: 1700, f: 0, kind: "hut", name: "Деревянный дом" },
    { x0: 1300, x1: 1700, f: 1, kind: "hut", name: "Чердак" },
    { x0: 1700, x1: 2000, f: 0, kind: "forest", name: "Туманная поляна" },
    { x0: 2000, x1: 2500, f: 0, kind: "temple", name: "Храм Кагэмори" },
    { x0: 2500, x1: 2800, f: 0, kind: "gate", name: "Врата Тории" },
  ],
  doors: [
    { id: "d_h1", x: 1300, f: 0, label: "Дверь дома" },
    { id: "d_h2", x: 1700, f: 0, label: "Дверь дома" },
    { id: "w1", x: 1300, f: 1, solid: true },
    { id: "w2", x: 1700, f: 1, solid: true },
    { id: "d_tmp", x: 2000, f: 0, label: "Ворота храма" },
    { id: "d_gate", x: 2500, f: 0, lock: "flag:escape", label: "Печать врат" },
  ],
  stairs: pair("s_h", 1620, 0, 1620, 1),
  hides: [
    { id: "h1", x: 220, f: 0, kind: "bush" },
    { id: "h2", x: 640, f: 0, kind: "statue" },
    { id: "h3", x: 860, f: 0, kind: "statue" },
    { id: "h4", x: 1150, f: 0, kind: "well" },
    { id: "h5", x: 1400, f: 0, kind: "closet" },
    { id: "h6", x: 1840, f: 0, kind: "bush" },
    { id: "h7", x: 2140, f: 0, kind: "statue" },
    { id: "h8", x: 1500, f: 1, kind: "closet" },
    { id: "h9", x: 2650, f: 0, kind: "bush" },
  ],
  items: [
    { id: "i_b1", type: "battery", x: 320, f: 0 },
    { id: "i_n6", type: "note", x: 160, f: 0, clue: "lore6" },
    { id: "i_c1", type: "charm", x: 790, f: 0 },
    { id: "i_n1", type: "note", x: 580, f: 0, clue: "answer" },
    { id: "i_b2", type: "battery", x: 940, f: 0 },
    { id: "i_c2", type: "charm", x: 1180, f: 0 },
    { id: "i_b3", type: "battery", x: 1450, f: 0 },
    { id: "i_c3", type: "charm", x: 1500, f: 1 },
    { id: "i_n4", type: "note", x: 1380, f: 0, clue: "lore4" },
    { id: "i_b4", type: "battery", x: 1900, f: 0 },
    { id: "i_n5", type: "note", x: 2330, f: 0, clue: "lore5" },
  ],
  tasks: [
    { id: "altar", kind: "slot", title: "Собрать печать на алтаре", hint: "Найди 3 фрагмента офуда и принеси к алтарю", x: 2250, f: 0, need: "charm", count: 3 },
    { id: "ritual", kind: "ritual", title: "Разрушить проклятие", hint: "Зажги три каменных фонаря — удерживай каждый", x: 2250, f: 0, points: [{ x: 2100, f: 0 }, { x: 2330, f: 0 }, { x: 2440, f: 0 }] },
  ],
  lamps: [
    ...lamps("R", 0, [200, 700, 1200, 1900, 2100, 2250, 2400, 2650]),
    ...lamps("R", 1, [1450]),
  ],
  cams: [
    { id: "c1", x: 800, f: 0, name: "Статуи" },
    { id: "c2", x: 2250, f: 0, name: "Алтарь" },
    { id: "c3", x: 1500, f: 0, name: "Дом" },
  ],
  monitor: undefined,
  exit: { x: 2720, f: 0 },
  exitNeeds: ["flag:escape"],
  patrol: [
    { x: 300, f: 0 }, { x: 700, f: 0 }, { x: 1150, f: 0 }, { x: 1450, f: 0 }, { x: 1500, f: 1 }, { x: 1850, f: 0 }, { x: 2250, f: 0 }, { x: 2600, f: 0 },
  ],
  monsters: ["kuchisake", "hachishaku"],
  npcs: [],
  hachiRange: [500, 2000],
  intro: [
    "Выход из метро ведёт… в лес, которого нет на картах.",
    "Между деревьев белеют статуи. Далеко-далеко горит огонь храма.",
    "Кутисакэ идёт по вашим следам. Но она — не самое страшное, что здесь есть.",
  ],
};

export const MAPS: MapDef[] = [M1, M2, M3, M4];

export function floorBounds(m: MapDef, f: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const z of m.zones) {
    if (z.f !== f) continue;
    if (z.x0 < lo) lo = z.x0;
    if (z.x1 > hi) hi = z.x1;
  }
  if (lo === Infinity) return [0, 0];
  return [lo + 6, hi - 6];
}

export const KEY_LABEL: Record<string, string> = {
  gate: "Ключ от решётки",
  shop: "Ключ от конбини",
  office: "Ключ директора",
};
