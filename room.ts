import { MAPS, floorBounds, KEY_LABEL, LORE, type ItemDef, type MapDef, type TaskDef } from "@/game/maps";
import { CAT_BY_ID, CATALOG, MONSTERS, type AbilityKind, type MonsterKind } from "@/game/catalog";
import type { Act, ChatS, EventS, InvItem, MSnap, MeS, PSnap, Phase, ResultS, Snap, SyncIn, TSnap } from "@/game/types";

const rnd = Math.random;
const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ANS = ["yes", "no", "normal", "hurry", "silent"];

export const ANSWER_HINTS: Record<string, string> = {
  yes: "Записка: «Не спорь с ней. Согласись — и она отвернётся».",
  no: "Записка: «Она слышит только отрицание. Скажи „нет“ — и маска упадёт сама».",
  normal: "Записка: «Ни лести, ни грубости. Назови себя обычной — и она успокоится».",
  hurry: "Записка: «У неё нет власти над тем, кто спешит. Скажи, что опаздываешь».",
  silent: "Записка: «Не отвечай. Тишина — единственное, что она не может разрезать».",
};

interface Mon {
  id: string;
  k: MonsterKind;
  x: number;
  f: number;
  d: number;
  mv: number;
  s: string;
  ctrl: string | null;
  tx: number;
  tf: number;
  target: string | null;
  until: number;
  pause: number;
  waitUntil: number;
  dg: boolean;
  mem: Record<string, number>;
  last: { x: number; f: number } | null;
  cd: Record<string, number>;
  asked: Record<string, number>;
  imm: Record<string, number>;
  lastNoise: number;
  knocks: number;
  knockT: number;
  dashUntil: number;
  home: { x: number; f: number } | null;
  summoned: boolean;
  rewarded: boolean;
  noFinish: number;
}

interface Player {
  pid: string;
  token: string;
  profileId: string;
  name: string;
  look: { ch: string; sk: string; fx: string; bd: string; tt: string };
  owned: Set<string>;
  x: number;
  f: number;
  d: number;
  mv: number;
  run: number;
  fl: number;
  hid: string | null;
  st: "alive" | "down" | "dead";
  bleed: number;
  role: "s" | "m";
  mk: string;
  monPref: string;
  inv: InvItem[];
  sel: number;
  bat: number;
  lastSeen: number;
  conn: boolean;
  ready: boolean;
  tpSeq: number;
  dlg: { until: number; rep: number; mon: string } | null;
  hold: string | null;
  em: string | null;
  emT: number;
  voice: boolean;
  slowUntil: number;
  foUntil: number;
  rvUntil: number;
  revT: number;
  revProg: number;
  finishT: number;
  stepT: number;
  cd1: number;
  cd2: number;
  dashUntil: number;
  atkCd: number;
  toasts: { id: number; t: string }[];
  sig: { from: string; d: unknown }[];
  journal: { id: string; text: string; round: number }[];
  stats: { downs: number; revives: number; items: number; tasks: number };
  joinedAt: number;
}

interface TS { done: boolean; prog: number; have: number; pp: number[]; held: (string | null)[] }
interface Noise { x: number; f: number; r: number; t: number }
interface Lure { x: number; f: number; until: number; name: string; to: string }

export interface JoinInfo {
  profileId: string;
  name: string;
  equipped: Record<string, string>;
  owned: string[];
}

export class Room {
  code: string;
  players = new Map<string, Player>();
  tokens = new Map<string, string>();
  hostId = "";
  set = { mode: "ai" as "ai" | "player", dur: 15, diff: 2, pub: true };
  phase: Phase = "lobby";
  phaseUntil = 0;
  ch = 0;
  map: MapDef = MAPS[0];
  round = 0;
  answer = "normal";
  roundAt = 0;
  power = false;
  tod = 0.7;
  weather = "clear";
  special: string | null = null;
  fx: { n: string; u: number }[] = [];
  chTime = 0;
  chBudget = 225;
  mons: Mon[] = [];
  doors: Record<string, number> = {};
  jam: Record<string, number> = {};
  items: ItemDef[] = [];
  tasks: Record<string, TS> = {};
  flags: Record<string, boolean> = {};
  lampOff: Record<string, number> = {};
  noises: Noise[] = [];
  events: (EventS & { t: number })[] = [];
  evId = 1;
  chatId = 1;
  toastId = 1;
  chat: ChatS[] = [];
  lures: Lure[] = [];
  vote: { until: number; votes: Record<string, string> } | null = null;
  result: ResultS | null = null;
  codes: Record<string, string> = {};
  nextEvent = 0;
  nextTrain = 0;
  dynId = 0;
  chaptersDone = 0;
  banner: string | null = null;
  bannerUntil = 0;
  intro: string[] | null = null;
  created = Date.now();
  emptySince: number | null = null;
  dead = false;
  onEnd?: (room: Room, res: ResultS) => void;
  monId = 0;

  constructor(code: string) {
    this.code = code;
    this.map = MAPS[0];
  }

  // ---------------- утилиты ----------------
  private ev(k: string, x: number, f: number, a?: string) {
    this.events.push({ id: this.evId++, k, x, f, a, t: Date.now() });
    if (this.events.length > 60) this.events.shift();
  }
  private toast(p: Player, t: string) {
    p.toasts.push({ id: this.toastId++, t });
    if (p.toasts.length > 6) p.toasts.shift();
  }
  private toastAll(t: string) {
    for (const p of this.players.values()) this.toast(p, t);
  }
  private sys(t: string, k: ChatS["k"] = "sys") {
    this.chat.push({ id: this.chatId++, n: "", t, k });
    if (this.chat.length > 40) this.chat.shift();
  }
  private noise(x: number, f: number, r: number) {
    this.noises.push({ x, f, r: r * (this.special === "silence" ? 1.8 : 1), t: Date.now() });
  }
  get threat(): number {
    const base = [0.85, 1, 1.2][this.set.diff - 1] ?? 1;
    let th = base * (1 + 0.16 * this.ch);
    if (this.chTime > this.chBudget) th *= 1.25;
    if (this.special === "hunt") th *= 1.3;
    return th;
  }
  private survivors(): Player[] {
    return [...this.players.values()].filter((p) => p.role === "s");
  }
  private alive(): Player[] {
    return this.survivors().filter((p) => p.st === "alive");
  }
  private near(p: { x: number; f: number }, o: { x: number; f: number }, r: number) {
    return p.f === o.f && Math.abs(p.x - o.x) <= r;
  }
  private isLit(f: number, x: number): boolean {
    if (!this.power) return false;
    const t = Date.now();
    return this.map.lamps.some((l) => l.f === f && Math.abs(l.x - x) < 70 && !(this.lampOff[l.id] > t));
  }

  // ---------------- игроки ----------------
  addPlayer(info: JoinInfo): { pid: string; token: string } | { error: string } {
    if (this.players.size >= 6) return { error: "Комната заполнена (6/6)" };
    if (this.phase !== "lobby") return { error: "Матч уже идёт" };
    for (const q of this.players.values()) if (q.profileId === info.profileId) {
      q.name = info.name;
      q.lastSeen = Date.now();
      return { pid: q.pid, token: q.token };
    }
    const pid = "p" + Math.random().toString(36).slice(2, 8);
    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    const eq = info.equipped;
    const owned = new Set<string>([...CATALOG.filter((c) => c.price === 0).map((c) => c.id), ...info.owned]);
    const p: Player = {
      pid, token, profileId: info.profileId, name: info.name.slice(0, 14) || "Игрок",
      look: { ch: eq.character || "yuki", sk: eq.skin || "base", fx: eq.flashlight || "classic", bd: eq.badge || "b_none", tt: eq.title || "t_newbie" },
      owned, x: 0, f: 0, d: 1, mv: 0, run: 0, fl: 0, hid: null, st: "alive", bleed: 0, role: "s", mk: "kuchisake",
      monPref: owned.has(eq.monster) ? eq.monster : "kuchisake", inv: [], sel: 0, bat: 100, lastSeen: Date.now(), conn: true, ready: false,
      tpSeq: 0, dlg: null, hold: null, em: eq.emote || "wave", emT: 0, voice: false, slowUntil: 0, foUntil: 0, rvUntil: 0, revT: 0,
      revProg: 0, finishT: 0, stepT: 0, cd1: 0, cd2: 0, dashUntil: 0, atkCd: 0, toasts: [], sig: [], journal: [],
      stats: { downs: 0, revives: 0, items: 0, tasks: 0 }, joinedAt: Date.now(),
    };
    p.em = null;
    this.players.set(pid, p);
    this.tokens.set(token, pid);
    if (!this.hostId) this.hostId = pid;
    this.sys(`${p.name} входит в комнату.`);
    return { pid, token };
  }

  removePlayer(pid: string) {
    const p = this.players.get(pid);
    if (!p) return;
    this.sys(`${p.name} покидает комнату.`);
    this.players.delete(pid);
    this.tokens.delete(p.token);
    if (this.hostId === pid) this.hostId = [...this.players.keys()][0] || "";
    const m = this.mons.find((q) => q.ctrl === pid);
    if (m) this.mons = this.mons.filter((q) => q !== m);
  }

  // ---------------- синхронизация ----------------
  sync(token: string, inp: SyncIn): Snap | null {
    const pid = this.tokens.get(token);
    const p = pid ? this.players.get(pid) : undefined;
    if (!p) return null;
    const t = Date.now();
    p.lastSeen = t;
    p.conn = true;
    this.applyInput(p, inp, t);
    for (const a of inp.acts || []) {
      try {
        this.act(p, a);
      } catch {
        /* ignore */
      }
    }
    return this.snapshot(p);
  }

  private applyInput(p: Player, inp: SyncIn, t: number) {
    if (this.phase === "play" && inp.ack === p.tpSeq && p.st === "alive" && !p.dlg && !p.hid) {
      if (inp.f >= this.map.fmin && inp.f <= this.map.fmax && Number.isFinite(inp.x)) {
        const [lo, hi] = floorBounds(this.map, inp.f);
        const nx = clamp(inp.x, lo, hi);
        if (Math.abs(nx - p.x) < 600) {
          p.x = nx;
          p.f = inp.f;
        }
      }
    }
    p.d = inp.d >= 0 ? 1 : -1;
    p.mv = p.st === "alive" && !p.dlg && !p.hid ? (inp.mv ? 1 : 0) : 0;
    p.run = inp.run ? 1 : 0;
    const dead = this.special === "blind" || p.foUntil > t || p.bat <= 0;
    p.fl = inp.fl && !dead && p.st === "alive" && p.role === "s" ? 1 : 0;
    p.hold = inp.hold || null;
    if (p.em && p.emT < t) p.em = null;
  }

  // ---------------- действия ----------------
  private act(p: Player, a: Act) {
    const t = Date.now();
    const isHost = p.pid === this.hostId;
    switch (a.t) {
      case "chat": {
        const text = String(a.text || "").slice(0, 120).trim();
        if (text) {
          this.chat.push({ id: this.chatId++, n: p.name, t: text, k: "chat" });
          if (this.chat.length > 40) this.chat.shift();
        }
        break;
      }
      case "ready":
        if (this.phase === "lobby") p.ready = !!a.v;
        break;
      case "mpref":
        if (this.phase === "lobby" && p.owned.has(a.k) && MONSTERS[a.k]) {
          p.monPref = a.k;
          p.mk = a.k;
        }
        break;
      case "voice":
        p.voice = !!a.on;
        break;
      case "sig": {
        const to = this.players.get(a.to);
        if (to) to.sig.push({ from: p.pid, d: a.d });
        break;
      }
      case "set":
        if (!isHost) return;
        if (a.k === "reset" && this.phase === "ended") this.resetLobby();
        if (this.phase !== "lobby") return;
        if (a.k === "mode") this.set.mode = a.v === "player" ? "player" : "ai";
        if (a.k === "dur") this.set.dur = [8, 15, 20, 25].includes(Number(a.v)) ? Number(a.v) : 15;
        if (a.k === "diff") this.set.diff = clamp(Number(a.v) || 2, 1, 3);
        if (a.k === "pub") this.set.pub = !!a.v;
        break;
      case "start":
        if (isHost && this.phase === "lobby") this.startMatch();
        break;
      case "sel":
        p.sel = clamp(a.i | 0, 0, 3);
        break;
      case "emote":
        if (p.owned.has(a.id) && CAT_BY_ID[a.id]?.type === "emote" && p.emT < t + 3000) {
          p.em = a.id;
          p.emT = t + 3500;
          this.ev("emote", p.x, p.f, a.id);
        }
        break;
      case "adm":
        if (isHost && this.phase !== "lobby") this.admin(p, a.c, a.a);
        break;
      default:
        if (this.phase === "play") this.playAct(p, a, t);
    }
  }

  private playAct(p: Player, a: Act, t: number) {
    switch (a.t) {
      case "int":
        this.interact(p, a.id);
        break;
      case "give":
        this.give(p, a.slot);
        break;
      case "use":
        this.useItem(p, a.slot);
        break;
      case "ans":
        if (p.dlg) this.resolveDialog(p, a.a);
        break;
      case "ab":
        if (p.role === "m" && p.st === "alive") this.ability(p, a.n);
        break;
      case "atk":
        if (p.role === "m" && p.st === "alive") this.monsterAttack(p, t);
        break;
      case "code":
        this.enterCode(p, a.task, a.v);
        break;
      case "vote":
        if (this.vote && p.role === "s" && p.st !== "dead" && (a.v === "escape" || a.v === "destroy")) {
          this.vote.votes[p.pid] = a.v;
        }
        break;
    }
  }

  private pickup(p: Player, it: ItemDef) {
    if (it.type === "note") {
      let text = "";
      const c = it.clue || "";
      if (c === "answer") text = ANSWER_HINTS[this.answer];
      else if (c.startsWith("digit")) {
        const n = Number(c.slice(5));
        const task = this.map.tasks.find((q) => q.kind === "code");
        const code = task ? this.codes[task.id] : "";
        text = `На обрывке нацарапано: цифра №${n + 1} — «${code?.[n] ?? "?"}». Код для: ${task?.title ?? "сейфа"}.`;
      } else text = LORE[c] || "Пустая страница…";
      p.journal.push({ id: it.id + ":" + this.round, text, round: this.round });
      this.toast(p, "📜 " + text);
      p.stats.items++;
      this.items = this.items.filter((q) => q !== it);
      this.ev("pick", it.x, it.f, "note");
      return;
    }
    if (p.inv.length >= 4) return this.toast(p, "Инвентарь полон (4/4). Передай предмет напарнику.");
    const label =
      it.type === "key" ? KEY_LABEL[it.keyId || ""] || "Ключ" : it.type === "battery" ? "Батарейка" : it.type === "fuse" ? "Предохранитель" : "Фрагмент офуда";
    p.inv.push({ type: it.type, keyId: it.keyId, label });
    p.stats.items++;
    this.items = this.items.filter((q) => q !== it);
    this.toast(p, `Подобрано: ${label}`);
    this.ev("pick", it.x, it.f, it.type);
  }

  private interact(p: Player, id: string) {
    if (p.st !== "alive" || p.dlg || p.role !== "s") return;
    const t = Date.now();
    const [kind, a] = id.split(":");
    const m = this.map;
    switch (kind) {
      case "item": {
        const it = this.items.find((i) => i.id === a);
        if (it && this.near(p, it, 38) && !p.hid) this.pickup(p, it);
        break;
      }
      case "door": {
        const d = m.doors.find((q) => q.id === a);
        if (!d || d.solid || !this.near(p, d, 40) || p.hid) return;
        const st = this.doors[d.id];
        if (st === 2) {
          if (d.lock && !d.lock.includes(":")) {
            const idx = p.inv.findIndex((i) => i.type === "key" && i.keyId === d.lock);
            if (idx >= 0) {
              p.inv.splice(idx, 1);
              this.doors[d.id] = 1;
              this.toast(p, `🔓 ${d.label}: замок открыт`);
              this.ev("door", d.x, d.f);
              this.noise(d.x, d.f, 230);
              p.stats.tasks++;
              return;
            }
            this.toast(p, `${d.label}: заперто. Нужен ключ.`);
          } else this.toast(p, `${d.label}: заперто. Нужно решить задачу или вернуть питание.`);
          this.ev("lock", d.x, d.f);
          return;
        }
        if (this.jam[d.id] > t) {
          this.toast(p, "Дверь заклинило!");
          this.ev("lock", d.x, d.f);
          return;
        }
        this.doors[d.id] = st === 1 ? 0 : 1;
        this.ev(st === 1 ? "doorc" : "door", d.x, d.f);
        this.noise(d.x, d.f, st === 1 ? 90 : 240);
        break;
      }
      case "stair": {
        const s = m.stairs.find((q) => q.id === a);
        if (!s || !this.near(p, s, 40) || p.hid) return;
        p.x = s.toX;
        p.f = s.toF;
        p.tpSeq++;
        this.ev("stairs", s.x, s.f, s.kind);
        this.noise(s.x, s.f, 110);
        break;
      }
      case "hide": {
        const h = m.hides.find((q) => q.id === a);
        if (!h || !this.near(p, h, 40)) return;
        if (p.hid) {
          if (p.hid === h.id) {
            p.hid = null;
            this.ev("hideout", h.x, h.f);
          }
          return;
        }
        for (const q of this.players.values()) if (q.hid === h.id) return this.toast(p, "Здесь уже кто-то прячется.");
        p.hid = h.id;
        p.x = h.x;
        p.f = h.f;
        p.tpSeq++;
        p.fl = 0;
        this.ev("hide", h.x, h.f);
        // монстры запоминают укрытие, если видели игрока рядом
        for (const mo of this.mons) {
          if (mo.k !== "kuchisake" || mo.f !== h.f || mo.ctrl) continue;
          if (Math.abs(mo.x - h.x) < 240 && ["chase", "dlg_go", "search", "check"].includes(mo.s)) {
            mo.mem[h.id] = (mo.mem[h.id] || 0) + 1;
            if (mo.s === "chase" && mo.target === p.pid) {
              mo.s = "check";
              mo.tx = h.x;
              mo.tf = h.f;
              mo.until = t + 9000;
            }
          }
        }
        break;
      }
      case "task": {
        const tk = m.tasks.find((q) => q.id === a);
        if (!tk || !this.near(p, tk, 55) || !this.taskActive(tk)) return;
        const ts = this.tasks[tk.id];
        if (ts.done) return;
        if (tk.kind === "slot" && tk.need) {
          let moved = 0;
          while (ts.have < (tk.count || 1)) {
            const idx = p.inv.findIndex((i) => i.type === tk.need);
            if (idx < 0) break;
            p.inv.splice(idx, 1);
            ts.have++;
            moved++;
          }
          if (!moved) this.toast(p, `Нужно: ${tk.need === "fuse" ? "предохранитель" : "фрагмент офуда"} (${ts.have}/${tk.count})`);
          else {
            this.ev("slot", tk.x, tk.f);
            this.toastAll(`${p.name} вставляет предмет: ${ts.have}/${tk.count}`);
            if (ts.have >= (tk.count || 1)) this.completeTask(tk, p);
          }
        }
        break;
      }
      case "npc": {
        const dg = this.mons.find((q) => q.k === "kuchisake" && q.dg && !q.ctrl && q.f === p.f && Math.abs(q.x - p.x) < 46);
        if (dg && !p.hid) this.startDialog(p, dg);
        break;
      }
      case "knock": {
        const k = m.knocks?.find((q) => q.id === a);
        if (k && this.near(p, k, 36) && !p.hid) this.knockAt(p, k.x, k.f);
        break;
      }
    }
  }

  private enterCode(p: Player, taskId: string, v: string) {
    const tk = this.map.tasks.find((q) => q.id === taskId);
    if (!tk || tk.kind !== "code" || p.st !== "alive" || !this.near(p, tk, 70)) return;
    const ts = this.tasks[tk.id];
    if (ts.done) return;
    if (String(v) === this.codes[tk.id]) {
      this.completeTask(tk, p);
    } else {
      this.toast(p, "❌ Неверный код. Машина издаёт злой писк…");
      this.ev("bang", tk.x, tk.f);
      this.noise(tk.x, tk.f, 200);
    }
  }

  private give(p: Player, slot: number) {
    if (p.st !== "alive" || p.role !== "s") return;
    const item = p.inv[slot];
    if (!item) return;
    let best: Player | null = null;
    let bd = 60;
    for (const q of this.alive()) {
      if (q === p || q.f !== p.f || q.inv.length >= 4) continue;
      const d = Math.abs(q.x - p.x);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    if (!best) return this.toast(p, "Рядом нет напарника со свободным местом.");
    p.inv.splice(slot, 1);
    best.inv.push(item);
    this.toast(p, `Передано: ${item.label} → ${best.name}`);
    this.toast(best, `${p.name} передаёт: ${item.label}`);
    this.ev("pick", p.x, p.f, "give");
  }

  private useItem(p: Player, slot: number) {
    const it = p.inv[slot];
    if (!it || p.st !== "alive") return;
    if (it.type === "battery") {
      p.bat = Math.min(100, p.bat + 55);
      p.inv.splice(slot, 1);
      this.toast(p, "🔋 Фонарик заряжен.");
      this.ev("battery", p.x, p.f);
    } else this.toast(p, "Этот предмет используется у двери или механизма.");
  }

  // ---------------- задачи ----------------
  private taskActive(tk: TaskDef): boolean {
    if (tk.id === "ritual") return !!this.flags.destroy;
    return true;
  }

  private completeTask(tk: TaskDef, by: Player | null) {
    const ts = this.tasks[tk.id];
    if (ts.done) return;
    ts.done = true;
    ts.prog = 1;
    if (by) by.stats.tasks++;
    this.ev("task", tk.x, tk.f);
    this.toastAll(`✔ Выполнено: ${tk.title}`);
    this.sys(`Задача выполнена: ${tk.title}`);
    if (tk.id === "power") {
      this.power = true;
      this.ev("power", tk.x, tk.f);
      this.sys("Свет возвращается. Фонари мигают и загораются…");
    }
    if (tk.id === "altar") {
      this.vote = { until: Date.now() + 40000, votes: {} };
      this.ev("bell", tk.x, tk.f);
      this.sys("Печать собрана. Стены района рушатся — вы видите правду: весь Кагэмори существует внутри проклятого пространства.", "story");
      this.sys("Кутисакэ-онна не выпускала вас. Она держала взаперти нечто куда хуже. Решайте: БЕЖАТЬ (оно уйдёт с вами) или РАЗРУШИТЬ проклятие (оно придёт за вами сейчас).", "story");
      this.banner = "ФИНАЛЬНЫЙ ВЫБОР";
      this.bannerUntil = Date.now() + 6000;
    }
    if (tk.id === "ritual") {
      this.chaptersDone++;
      this.finish("destroy");
    }
  }

  private refreshDoors() {
    for (const d of this.map.doors) {
      if (!d.lock || this.doors[d.id] !== 2) continue;
      if (d.lock.startsWith("task:") && this.tasks[d.lock.slice(5)]?.done) this.doors[d.id] = 0;
      if (d.lock.startsWith("flag:") && this.flags[d.lock.slice(5)]) this.doors[d.id] = 0;
    }
  }

  private resolveVote(t: number) {
    if (!this.vote) return;
    const voters = this.survivors().filter((p) => p.st !== "dead");
    const all = voters.every((p) => this.vote!.votes[p.pid]);
    if (!all && t < this.vote.until) return;
    let e = 0;
    let d = 0;
    for (const v of Object.values(this.vote.votes)) v === "escape" ? e++ : d++;
    const destroy = d > 0 && d >= e;
    this.vote = null;
    if (destroy) {
      this.flags.destroy = true;
      this.sys("Решено: РАЗРУШИТЬ проклятие. Из-под алтаря поднимается Тьма…", "story");
      this.banner = "ОНО ПРОБУЖДАЕТСЯ";
      this.bannerUntil = t + 6000;
      this.ev("bell", 2250, 0);
      this.spawnMon("entity", 2000, 0);
      for (const m of this.mons) if (m.k === "kuchisake" && !m.ctrl) {
        m.s = "guard";
        m.x = 2260;
        m.f = 0;
        m.dg = false;
      }
      this.toastAll("Кутисакэ-онна замерла у алтаря. Она больше не нападает. Зажгите три фонаря!");
    } else {
      this.flags.escape = true;
      this.sys("Решено: БЕЖАТЬ. Печать на вратах Тории ослабла. Бегите!", "story");
      this.banner = "БЕГИТЕ К ВРАТАМ";
      this.bannerUntil = t + 6000;
      this.ev("bell", 2250, 0);
    }
  }

  // ---------------- матч ----------------
  private startMatch() {
    const ps = [...this.players.values()];
    if (this.set.mode === "player" && ps.length < 2) {
      const h = this.players.get(this.hostId);
      if (h) this.toast(h, "Для режима «игрок-монстр» нужно минимум 2 игрока.");
      return;
    }
    for (const p of ps) {
      p.role = "s";
      p.st = "alive";
      p.inv = [];
      p.journal = [];
      p.bat = 100;
      p.stats = { downs: 0, revives: 0, items: 0, tasks: 0 };
      p.ready = false;
    }
    if (this.set.mode === "player") {
      const m = pick(ps);
      m.role = "m";
      m.mk = m.owned.has(m.monPref) ? m.monPref : "kuchisake";
    }
    this.chaptersDone = 0;
    this.result = null;
    this.special = null;
    this.sys("Ночь начинается…");
    this.loadChapter(0);
  }

  private resetLobby() {
    this.phase = "lobby";
    this.result = null;
    this.mons = [];
    this.vote = null;
    this.flags = {};
    for (const p of this.players.values()) {
      p.role = "s";
      p.st = "alive";
      p.ready = false;
      p.hid = null;
      p.dlg = null;
    }
  }

  private spawnMon(k: MonsterKind, x: number, f: number, ctrl: string | null = null, summoned = false): Mon {
    const m: Mon = {
      id: "m" + this.monId++, k, x, f, d: 1, mv: 0, s: "patrol", ctrl, tx: x, tf: f, target: null, until: 0, pause: 0, waitUntil: 0,
      dg: false, mem: {}, last: null, cd: {}, asked: {}, imm: {}, lastNoise: Date.now(), knocks: 0, knockT: 0, dashUntil: 0, home: null, summoned, rewarded: false, noFinish: 0,
    };
    const t = Date.now();
    m.cd = { lamp: t + 15000, blink: t + 25000 / this.threat, dis: t + 40000 / this.threat, atk: 0 };
    if (k === "hanako") {
      m.s = "sleep";
      m.home = this.map.hanakoHome || { x, f };
      m.x = m.home.x;
      m.f = m.home.f;
    }
    if (k === "teke") {
      m.s = "lurk";
      m.f = -1;
    }
    if (k === "hachishaku") {
      m.s = "wander";
      m.cd.lure = t + 20000;
    }
    if (k === "entity") m.s = "hunt";
    if (k === "kuchisake" && !ctrl) this.pickWaypoint(m);
    this.mons.push(m);
    return m;
  }

  private loadChapter(i: number) {
    const t = Date.now();
    this.ch = i;
    this.map = MAPS[i];
    const m = this.map;
    this.doors = {};
    this.jam = {};
    for (const d of m.doors) this.doors[d.id] = d.lock ? 2 : 0;
    this.items = m.items.map((q) => ({ ...q }));
    this.tasks = {};
    this.codes = {};
    for (const tk of m.tasks) {
      this.tasks[tk.id] = { done: false, prog: 0, have: 0, pp: (tk.points || []).map(() => 0), held: (tk.points || []).map(() => null) };
      if (tk.kind === "code") {
        let c = "";
        for (let k = 0; k < (tk.digits || 3); k++) c += Math.floor(rnd() * 10);
        this.codes[tk.id] = c;
      }
    }
    this.flags = {};
    this.vote = null;
    this.lampOff = {};
    this.noises = [];
    this.lures = [];
    this.mons = [];
    this.power = i !== 0;
    this.tod = [0.7, 0.82, 0.88, 0.94][i] ?? 0.8;
    this.weather = ["clear", "rain", "clear", "fog"][i] ?? "clear";
    this.chTime = 0;
    this.chBudget = (this.set.dur * 60) / 4;
    this.nextEvent = t + 30000 + rnd() * 30000;
    this.nextTrain = t + 35000;
    this.newRound(true);
    const ps = this.players.values();
    let idx = 0;
    for (const p of ps) {
      p.hid = null;
      p.dlg = null;
      p.hold = null;
      p.fl = 0;
      p.revProg = 0;
      p.tpSeq++;
      if (p.role === "s") {
        p.st = "alive";
        p.inv = p.inv.filter((q) => q.type === "battery");
        p.bat = Math.min(100, p.bat + 35);
        p.x = m.spawn.x + idx * 16;
        p.f = m.spawn.f;
        idx++;
      } else {
        const w = m.patrol[Math.floor(m.patrol.length / 2)];
        p.x = w.x;
        p.f = w.f;
        p.st = "alive";
      }
    }
    // монстры
    const ctrl = [...this.players.values()].find((p) => p.role === "m");
    for (const k of m.monsters) {
      if (ctrl && k === (ctrl.mk as MonsterKind)) continue;
      if (k === "kuchisake") {
        const w = m.patrol[Math.floor(m.patrol.length * 0.6)];
        this.spawnMon(k, w.x, w.f);
      } else if (k === "hachishaku") this.spawnMon(k, (m.hachiRange?.[0] ?? 500) + 300, 0);
      else if (k === "teke") this.spawnMon(k, (m.tekeRange?.[0] ?? 400) + 500, -1);
      else this.spawnMon(k, m.patrol[0].x, 0);
    }
    if (ctrl) {
      const mm = this.spawnMon(ctrl.mk as MonsterKind, ctrl.x, ctrl.f, ctrl.pid);
      mm.s = "ctrl";
    }
    this.phase = "intro";
    this.phaseUntil = t + 3800 + m.intro.length * 1900;
    this.intro = [m.sub, m.name, ...m.intro];
    this.banner = null;
    this.sys(`${m.sub}: ${m.name}`, "story");
  }

  private newRound(silent = false) {
    this.round++;
    let a = pick(ANS);
    while (a === this.answer) a = pick(ANS);
    this.answer = a;
    this.roundAt = Date.now();
    if (!silent) {
      this.ev("round", 0, 0);
      this.sys("Что-то изменилось. Правила ночи сменились — прежние подсказки больше не верны.");
      this.toastAll("🌀 Раунд " + this.round + ": правильный ответ Кутисакэ изменился.");
    }
  }

  private finish(outcome: ResultS["outcome"]) {
    if (this.phase === "ended") return;
    this.phase = "ended";
    this.vote = null;
    const victory = outcome === "escape" || outcome === "destroy";
    const rewards: ResultS["rewards"] = {};
    for (const p of this.players.values()) {
      const lines: string[] = [];
      let xp = 20;
      if (p.role === "s") {
        xp += 45 * this.chaptersDone;
        if (this.chaptersDone) lines.push(`Глав пройдено: ${this.chaptersDone}`);
        if (p.stats.revives) lines.push(`Спасено товарищей: ${p.stats.revives}`);
        if (p.stats.tasks) lines.push(`Задач выполнено: ${p.stats.tasks}`);
        xp += 15 * p.stats.revives + 8 * p.stats.items + 10 * p.stats.tasks;
        if (victory) {
          xp += 180;
          lines.push("Победа!");
        }
        if (outcome === "destroy") {
          xp += 100;
          lines.push("Проклятие разрушено");
        }
      } else {
        xp += 35 * p.stats.downs;
        lines.push(`Повержено выживших: ${p.stats.downs}`);
        if (outcome === "monster") {
          xp += 150;
          lines.push("Монстр победил!");
        }
      }
      rewards[p.pid] = { name: p.name, xp, coins: Math.round(xp * 0.55), lines };
    }
    const story: Record<string, string[]> = {
      escape: [
        "Вы пересекаете врата Тории. Район Кагэмори тает за спиной.",
        "Рассвет… но в отражении окна на миг мелькнуло нечто чужое.",
        "Оно вышло вместе с вами.",
      ],
      destroy: [
        "Каменные фонари вспыхивают. Печать трескается, и Тьма с воем рассыпается пеплом.",
        "Кутисакэ-онна снимает маску — впервые за сто лет она улыбается.",
        "Проклятие разрушено. Над Кагэмори встаёт настоящее солнце.",
      ],
      defeat: ["Ночь поглотила вас.", "Район Кагэмори запомнил ещё несколько имён…"],
      monster: ["Монстр победил. Улицы пусты.", "Район снова ждёт гостей."],
    };
    this.result = { outcome, chapters: this.chaptersDone, rewards, story: story[outcome] };
    this.sys(story[outcome].join(" "), "story");
    this.onEnd?.(this, this.result);
  }

  // ---------------- администрирование ----------------
  private admin(p: Player, c: string, a?: string | number) {
    const t = Date.now();
    const A = String(a ?? "");
    switch (c) {
      case "weather":
        if (["clear", "rain", "fog", "storm", "snow"].includes(A)) this.weather = A;
        if (A === "storm") this.ev("thunder", 0, 0);
        break;
      case "power":
        this.power = !this.power;
        this.ev(this.power ? "power" : "flick", p.x, p.f);
        break;
      case "tod": {
        const map: Record<string, number> = { dusk: 0.5, night: 0.72, midnight: 0.94, dawn: 0.3 };
        this.tod = map[A] ?? clamp(Number(A) || 0.7, 0, 1);
        break;
      }
      case "summon": {
        if (this.mons.filter((m) => m.summoned).length >= 6) return this.toast(p, "Лимит призванных монстров (6).");
        if (!["kuchisake", "hanako", "hachishaku", "teke", "entity"].includes(A)) return;
        const side = rnd() < 0.5 ? -1 : 1;
        const [lo, hi] = floorBounds(this.map, p.f);
        const m = this.spawnMon(A as MonsterKind, clamp(p.x + side * 260, lo, hi), A === "teke" ? -1 : p.f, null, true);
        if (m.k === "hanako") {
          m.home = { x: m.x, f: m.f };
          m.s = "chase";
          m.until = t + 20000;
        }
        if (m.k === "teke") m.s = "lurk";
        this.toast(p, `Призван: ${A}`);
        break;
      }
      case "clearmon":
        this.mons = this.mons.filter((m) => !m.summoned);
        break;
      case "tp": {
        if (A === "bring") {
          for (const q of this.alive()) if (q !== p) {
            q.x = p.x + (rnd() - 0.5) * 40;
            q.f = p.f;
            q.hid = null;
            q.tpSeq++;
          }
        } else if (A === "exit") {
          p.x = this.map.exit.x - 40;
          p.f = this.map.exit.f;
          p.hid = null;
          p.tpSeq++;
        } else if (A === "spawn") {
          p.x = this.map.spawn.x;
          p.f = this.map.spawn.f;
          p.hid = null;
          p.tpSeq++;
        } else {
          const q = this.players.get(A);
          if (q) {
            p.x = q.x;
            p.f = q.f;
            p.hid = null;
            p.tpSeq++;
          }
        }
        break;
      }
      case "event":
        this.randomEvent(A, t);
        break;
      case "doors":
        for (const d of this.map.doors) {
          if (d.solid) continue;
          if (A === "open") this.doors[d.id] = 1;
          if (A === "close") this.doors[d.id] = this.doors[d.id] === 2 ? 2 : 0;
          if (A === "lock") this.doors[d.id] = 2;
          if (A === "unlock" && this.doors[d.id] === 2) this.doors[d.id] = 0;
        }
        this.ev("door", p.x, p.f);
        break;
      case "diff":
        this.set.diff = clamp(Number(A) || 2, 1, 3);
        break;
      case "special": {
        this.special = ["blind", "hunt", "silence", "dark"].includes(A) ? A : null;
        if (this.special === "dark") {
          this.tod = 1;
          for (const l of this.map.lamps) this.lampOff[l.id] = t + 120000;
        }
        const names: Record<string, string> = { blind: "СЛЕПАЯ НОЧЬ: фонарики не работают", hunt: "ОХОТА: монстры яростны", silence: "ТИШИНА: каждый шорох слышен", dark: "ЧЁРНАЯ НОЧЬ: свет погас" };
        this.banner = this.special ? names[this.special] : "Особый раунд завершён";
        this.bannerUntil = t + 5000;
        if (this.special) this.ev("round", 0, 0);
        break;
      }
      case "chapter": {
        const i = clamp(Number(A) | 0, 0, 3);
        this.loadChapter(i);
        break;
      }
      case "heal":
        for (const q of this.survivors()) {
          q.st = "alive";
          q.bleed = 0;
          q.bat = 100;
        }
        break;
      case "item":
        if (["battery", "fuse", "charm"].includes(A) && p.inv.length < 4) {
          p.inv.push({ type: A, label: A === "battery" ? "Батарейка" : A === "fuse" ? "Предохранитель" : "Фрагмент офуда" });
        }
        break;
      case "solve":
        for (const tk of this.map.tasks) if (tk.id !== "ritual" && !this.tasks[tk.id].done) this.completeTask(tk, null);
        break;
      case "round":
        this.newRound();
        break;
    }
  }

  private randomEvent(name: string, t: number) {
    const ps = this.alive();
    const any = ps.length ? pick(ps) : null;
    const n = name === "random" || !name ? pick(["flicker", "whisper", "doorslam", "bell", "phone", "thunder", "quake", "blackout"]) : name;
    const x = any?.x ?? 0;
    const f = any?.f ?? 0;
    switch (n) {
      case "flicker":
        this.fx.push({ n: "flicker", u: t + 4500 });
        this.ev("flick", x, f);
        break;
      case "blackout":
        for (const l of this.map.lamps) this.lampOff[l.id] = t + 14000;
        this.ev("flick", x, f);
        this.fx.push({ n: "flicker", u: t + 2000 });
        break;
      case "whisper":
        this.ev("whisper", x, f);
        break;
      case "doorslam": {
        const open = this.map.doors.filter((d) => !d.solid && this.doors[d.id] === 1);
        if (open.length) {
          const d = pick(open);
          this.doors[d.id] = 0;
          this.ev("doorc", d.x, d.f, "slam");
          this.noise(d.x, d.f, 260);
        }
        break;
      }
      case "bell":
        this.ev("bell", x, f);
        this.noise(x, f, 600);
        break;
      case "phone":
        this.ev("phone", x, f);
        this.noise(x, f, 300);
        break;
      case "thunder":
        this.ev("thunder", x, f);
        this.fx.push({ n: "flash", u: t + 600 });
        break;
      case "quake":
        this.ev("quake", x, f);
        this.fx.push({ n: "quake", u: t + 3000 });
        this.noise(x, f, 500);
        break;
      case "train":
        this.ev("train", x, f);
        this.fx.push({ n: "flicker", u: t + 3500 });
        this.fx.push({ n: "quake", u: t + 3500 });
        for (const m of this.mons) if (m.k === "teke" && !m.ctrl) {
          const s = ps.length ? pick(ps) : null;
          if (s) {
            m.s = "rush";
            m.tx = s.x;
            m.tf = -1;
            m.until = t + 8000;
          }
        }
        break;
    }
  }

  // ---------------- способности монстра-игрока ----------------
  private ctrlMon(p: Player): Mon | undefined {
    return this.mons.find((m) => m.ctrl === p.pid);
  }

  private ability(p: Player, n: 1 | 2) {
    const t = Date.now();
    const info = MONSTERS[p.mk];
    const m = this.ctrlMon(p);
    if (!info || !m) return;
    const ab = n === 1 ? info.a1 : info.a2;
    if ((n === 1 ? p.cd1 : p.cd2) > t) return;
    const targets = this.alive().filter((q) => !q.hid);
    const kind: AbilityKind = ab.kind;
    let ok = true;
    switch (kind) {
      case "blink": {
        let best: Player | null = null;
        let bd = 900;
        for (const q of targets) {
          const d = Math.abs(q.x - p.x) + Math.abs(q.f - p.f) * 300;
          if (d < bd) {
            bd = d;
            best = q;
          }
        }
        if (!best) {
          ok = false;
          break;
        }
        const [lo, hi] = floorBounds(this.map, best.f);
        p.x = clamp(best.x - best.d * 56, lo, hi);
        p.f = best.f;
        p.tpSeq++;
        this.ev("blink", p.x, p.f);
        break;
      }
      case "blackout":
        for (const l of this.map.lamps) if (l.f === p.f && Math.abs(l.x - p.x) < 320) this.lampOff[l.id] = t + 14000;
        for (const q of targets) if (q.f === p.f && Math.abs(q.x - p.x) < 280) q.foUntil = t + 7000;
        this.ev("flick", p.x, p.f);
        break;
      case "slam":
        for (const d of this.map.doors) {
          if (d.solid || d.f !== p.f || Math.abs(d.x - p.x) > 300) continue;
          if (this.doors[d.id] === 1) this.doors[d.id] = 0;
          this.jam[d.id] = t + 9000;
          this.ev("doorc", d.x, d.f, "slam");
        }
        break;
      case "knock": {
        const q = targets.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
        if (!q) {
          ok = false;
          break;
        }
        q.rvUntil = t + 5000;
        this.ev("knock", q.x + 30, q.f);
        this.toast(q, "Стук раздаётся совсем рядом…");
        this.noise(q.x, q.f, 100);
        break;
      }
      case "lure":
        this.lure(m, p.pid);
        break;
      case "slow":
        for (const q of targets) if (q.f === p.f && Math.abs(q.x - p.x) < 190) {
          q.slowUntil = t + 4000;
          this.toast(q, "Ноги наливаются свинцом…");
        }
        this.ev("scream", p.x, p.f, "low");
        break;
      case "dash":
        p.dashUntil = t + 1700;
        break;
      case "scream":
        for (const q of targets) if (Math.abs(q.f - p.f) <= 1 && Math.abs(q.x - p.x) < 300) {
          q.slowUntil = t + 2500;
          q.rvUntil = t + 5000;
        }
        this.ev("scream", p.x, p.f);
        this.fx.push({ n: "flicker", u: t + 2500 });
        break;
    }
    if (!ok) return;
    if (n === 1) p.cd1 = t + ab.cd * 1000;
    else p.cd2 = t + ab.cd * 1000;
  }

  private monsterAttack(p: Player, t: number) {
    const m = this.ctrlMon(p);
    if (!m || p.atkCd > t) return;
    p.atkCd = t + 1400;
    // проверка укрытий
    for (const h of this.map.hides) {
      if (h.f !== p.f || Math.abs(h.x - p.x) > 30) continue;
      const v = this.survivors().find((q) => q.hid === h.id && q.st === "alive");
      if (v) {
        v.hid = null;
        this.ev("scream", h.x, h.f);
        this.downPlayer(v, m, p);
        return;
      }
    }
    let best: Player | null = null;
    let bd = 40;
    for (const q of this.alive()) {
      if (q.hid || q.f !== p.f) continue;
      const d = Math.abs(q.x - p.x);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    if (!best) return;
    if (m.k === "kuchisake" && !(m.asked[best.pid] > t) && !best.dlg) {
      m.asked[best.pid] = t + 22000;
      this.startDialog(best, m);
      return;
    }
    this.downPlayer(best, m, p);
  }

  // ---------------- диалог Кутисакэ ----------------
  private startDialog(p: Player, m: Mon) {
    const t = Date.now();
    p.dlg = { until: t + 9000, rep: 0, mon: m.id };
    p.hold = null;
    p.mv = 0;
    m.s = "dialog";
    m.dg = false;
    m.mv = 0;
    m.target = p.pid;
    m.d = p.x >= m.x ? 1 : -1;
    this.ev("dialog", m.x, m.f);
  }

  private resolveDialog(p: Player, a: string) {
    const t = Date.now();
    const m = this.mons.find((q) => q.id === p.dlg?.mon);
    if (!p.dlg) return;
    const correct = a === this.answer;
    if (!m) {
      p.dlg = null;
      return;
    }
    if (a === "silent" && !correct && p.dlg.rep < 1) {
      p.dlg.rep++;
      p.dlg.until = t + 6000;
      this.ev("whisper", m.x, m.f);
      this.toast(p, "Она наклоняется ближе: «…Я красивая?»");
      return;
    }
    p.dlg = null;
    const ctrlP = m.ctrl ? this.players.get(m.ctrl) : undefined;
    if (correct) {
      this.toast(p, "Она замирает, кивает… и отступает во тьму.");
      this.ev("relief", m.x, m.f);
      m.imm[p.pid] = t + 90000;
      m.asked[p.pid] = t + 90000;
      if (!m.ctrl) {
        m.s = "gone";
        m.until = t + 1500;
        if (rnd() < 0.5 && !m.rewarded) {
          this.items.push({ id: "dyn" + this.dynId++, type: "battery", x: clamp(p.x + 20, 20, this.map.width - 20), f: p.f });
          this.toast(p, "Она оставила после себя батарейку.");
        }
      } else m.s = "ctrl";
    } else if (a === "hurry") {
      this.toast(p, "«Постой же…» — она бросается за тобой!");
      this.ev("scream", m.x, m.f);
      if (!m.ctrl) {
        m.s = "chase";
        m.target = p.pid;
        m.until = t + 12000;
        m.pause = t + 1500;
      } else m.s = "ctrl";
    } else {
      this.ev("scream", m.x, m.f, "cut");
      this.downPlayer(p, m, ctrlP);
      if (!m.ctrl) {
        m.s = "patrol";
        m.waitUntil = t + 3500;
        m.imm[p.pid] = t + 20000;
        m.asked[p.pid] = t + 60000;
        this.pickWaypoint(m);
      } else m.s = "ctrl";
    }
  }

  // ---------------- повреждение ----------------
  private downPlayer(p: Player, m: Mon | null, by?: Player) {
    if (p.st !== "alive" || p.role !== "s") return;
    p.st = "down";
    p.bleed = 45;
    p.hid = null;
    p.hold = null;
    p.dlg = null;
    p.fl = 0;
    p.tpSeq++;
    p.stats.downs++;
    if (by) by.stats.downs++;
    this.ev("down", p.x, p.f);
    this.toastAll(`💀 ${p.name} ранен! Поднимите его — удерживайте «Действие» рядом.`);
    this.noise(p.x, p.f, 260);
    if (m) m.noFinish = Date.now() + 6500;
  }

  // ---------------- тик ----------------
  tick(dt: number) {
    const t = Date.now();
    for (const p of this.players.values()) p.conn = t - p.lastSeen < 9000;
    const host = this.players.get(this.hostId);
    if (!host || !host.conn) {
      const n = [...this.players.values()].find((q) => q.conn);
      if (n) this.hostId = n.pid;
    }
    if (![...this.players.values()].some((p) => p.conn)) {
      if (this.emptySince === null) this.emptySince = t;
      if (t - this.emptySince > 60000) this.dead = true;
    } else this.emptySince = null;
    if (this.banner && t > this.bannerUntil) this.banner = null;
    this.fx = this.fx.filter((f) => f.u > t);
    this.noises = this.noises.filter((n) => t - n.t < 3500);
    this.lures = this.lures.filter((l) => l.until > t);
    this.events = this.events.filter((e) => t - e.t < 9000);

    if (this.phase === "lobby") {
      for (const p of [...this.players.values()]) if (!p.conn && t - p.lastSeen > 25000) this.removePlayer(p.pid);
      return;
    }
    if (this.phase === "intro") {
      if (t >= this.phaseUntil) {
        this.phase = "play";
        this.intro = null;
        this.banner = this.map.name;
        this.bannerUntil = t + 3500;
      }
      return;
    }
    if (this.phase === "between") {
      if (t >= this.phaseUntil) {
        if (this.ch >= 3) this.finish("escape");
        else this.loadChapter(this.ch + 1);
      }
      return;
    }
    if (this.phase !== "play") return;

    this.chTime += dt;
    if (this.chTime > this.chBudget && this.chTime - dt <= this.chBudget) {
      this.banner = "РАССВЕТ НЕ НАСТУПАЕТ. ОНА В ЯРОСТИ.";
      this.bannerUntil = t + 5000;
      this.ev("scream", 0, 0, "far");
      this.sys("Время вышло. Монстры становятся быстрее и злее.");
    }
    if (t - this.roundAt > 170000) this.newRound();
    if (t > this.nextEvent) {
      this.randomEvent("random", t);
      this.nextEvent = t + (45000 + rnd() * 50000) / Math.max(0.8, this.threat * 0.8);
    }
    if (this.ch === 2 && t > this.nextTrain) {
      this.randomEvent("train", t);
      this.nextTrain = t + 55000 + rnd() * 30000;
    }
    this.refreshDoors();
    this.updatePlayers(dt, t);
    this.updateHolds(dt, t);
    this.updateMonsters(dt, t);
    this.resolveVote(t);
    this.checkExit(t);
    if (this.phase === "play" && this.survivors().length && !this.alive().length) {
      this.finish(this.set.mode === "player" ? "monster" : "defeat");
    }
  }

  private updatePlayers(dt: number, t: number) {
    const th = this.threat;
    for (const p of this.players.values()) {
      if (p.role === "m") {
        const m = this.ctrlMon(p);
        if (m) {
          m.x = p.x;
          m.f = p.f;
          m.d = p.d;
          m.mv = p.mv;
          m.dg = false;
          // авто-открытие дверей
          for (const d of this.map.doors) {
            if (!d.solid && d.f === p.f && Math.abs(d.x - p.x) < 10 && this.doors[d.id] === 0) {
              this.doors[d.id] = 1;
              this.ev("door", d.x, d.f);
              this.noise(d.x, d.f, 200);
            }
          }
        }
        continue;
      }
      if (p.st === "alive") {
        const fxd = CAT_BY_ID[p.look.fx]?.d;
        const drain = Number(fxd?.drain ?? 1);
        if (p.fl) p.bat = Math.max(0, p.bat - dt * 0.45 * drain);
        if (p.mv && !p.hid) {
          p.stepT -= dt;
          if (p.stepT <= 0) {
            p.stepT = p.run ? 0.34 : 0.62;
            this.noises.push({ x: p.x, f: p.f, r: (p.run ? 170 : 62) * (this.special === "silence" ? 1.8 : 1), t });
          }
        }
        if (p.dlg && (t > p.dlg.until || !p.conn)) this.resolveDialog(p, "silent");
      } else if (p.st === "down") {
        p.bleed -= dt;
        p.dlg = null;
        let fin = false;
        for (const m of this.mons) {
          if (m.f === p.f && Math.abs(m.x - p.x) < 26 && t > m.noFinish && !["sleep", "gone", "guard", "dialog", "lurk"].includes(m.s) && !m.dg) fin = true;
        }
        p.finishT = fin ? p.finishT + dt : Math.max(0, p.finishT - dt);
        if (p.bleed <= 0 || p.finishT > 3.2) this.killPlayer(p);
      }
    }
    void th;
  }

  private killPlayer(p: Player) {
    p.st = "dead";
    p.bleed = 0;
    this.ev("death", p.x, p.f);
    this.toastAll(`☠ ${p.name} погиб. Он вернётся в следующей главе.`);
    for (const it of p.inv) {
      this.items.push({ id: "dyn" + this.dynId++, type: it.type as ItemDef["type"], keyId: it.keyId, x: clamp(p.x + (rnd() - 0.5) * 30, 20, this.map.width - 20), f: p.f });
    }
    p.inv = [];
  }

  private updateHolds(dt: number, t: number) {
    // сброс прогресса поднятия
    for (const p of this.survivors()) if (p.st === "down") p.revProg = Math.max(0, p.revProg - dt * 0.3);
    const alive = this.alive();
    for (const p of alive) {
      p.revT = p.hold?.startsWith("rev:") ? p.revT : 0;
      if (!p.hold || p.hid || p.dlg) continue;
      const [k, a, b] = p.hold.split(":");
      if (k === "rev") {
        const q = this.players.get(a);
        if (q && q.st === "down" && this.near(p, q, 44)) {
          q.revProg += dt / 3;
          p.revT += dt;
          if (q.revProg >= 1) {
            q.st = "alive";
            q.revProg = 0;
            q.bleed = 0;
            q.finishT = 0;
            q.slowUntil = t + 6000;
            p.stats.revives++;
            this.ev("revive", q.x, q.f);
            this.toastAll(`💚 ${p.name} поднимает ${q.name}!`);
          }
        }
      }
      void b;
    }
    // коопы и ритуал
    for (const tk of this.map.tasks) {
      const ts = this.tasks[tk.id];
      if (!tk.points || ts.done || !this.taskActive(tk)) continue;
      ts.held = tk.points.map(() => null);
      for (const p of alive) {
        if (!p.hold || p.hid || p.dlg) continue;
        const [k, id, idx] = p.hold.split(":");
        if (k !== "pt" || id !== tk.id) continue;
        const i = Number(idx);
        const pt = tk.points[i];
        if (pt && this.near(p, pt, 34) && !ts.held[i]) ts.held[i] = p.pid;
      }
      const heldN = ts.held.filter(Boolean).length;
      if (tk.kind === "coop") {
        const need = Math.min(tk.points.length, Math.max(1, alive.length));
        if (heldN >= need) ts.prog = Math.min(1, ts.prog + dt / 4);
        else ts.prog = Math.max(0, ts.prog - dt / 2);
        if (ts.prog >= 1) this.completeTask(tk, null);
      } else {
        tk.points.forEach((_, i) => {
          if (ts.held[i]) ts.pp[i] = Math.min(1, ts.pp[i] + dt / 8);
        });
        ts.prog = ts.pp.reduce((a, b) => a + b, 0) / ts.pp.length;
        if (ts.pp.every((v) => v >= 1)) this.completeTask(tk, null);
      }
      if (heldN && rnd() < dt * 2) this.noise(tk.points[0].x, tk.points[0].f, 120);
    }
  }

  private checkExit(t: number) {
    if (this.phase !== "play") return;
    const m = this.map;
    const ready = m.exitNeeds.every((n) => (n.startsWith("flag:") ? this.flags[n.slice(5)] : this.tasks[n]?.done));
    if (!ready) return;
    const surv = this.survivors();
    const living = surv.filter((p) => p.st === "alive");
    if (!living.length || surv.some((p) => p.st === "down")) return;
    if (living.every((p) => this.near(p, m.exit, 70))) {
      this.chaptersDone++;
      this.sys(`Глава «${m.name}» пройдена!`);
      if (this.ch >= 3) {
        this.phase = "between";
        this.phaseUntil = t + 2500;
        this.banner = "ВЫ СБЕЖАЛИ";
        this.bannerUntil = t + 4000;
        return;
      }
      this.phase = "between";
      this.phaseUntil = t + 3800;
      this.banner = "ГЛАВА ПРОЙДЕНА";
      this.bannerUntil = t + 3500;
      this.ev("chapter", m.exit.x, m.exit.f);
    }
  }

  // ---------------- ИИ монстров ----------------
  private updateMonsters(dt: number, t: number) {
    for (const m of this.mons) {
      m.mv = 0;
      if (m.ctrl) continue;
      switch (m.k) {
        case "kuchisake":
          this.aiKuchisake(m, dt, t);
          break;
        case "hanako":
          this.aiHanako(m, dt, t);
          break;
        case "hachishaku":
          this.aiHachi(m, dt, t);
          break;
        case "teke":
          this.aiTeke(m, dt, t);
          break;
        case "entity":
          this.aiEntity(m, dt, t);
          break;
      }
    }
  }

  private step(m: Mon, tx: number, speed: number, dt: number): "arr" | "mov" | "blk" {
    const dx = tx - m.x;
    if (Math.abs(dx) < 3) return "arr";
    const dir = Math.sign(dx);
    const nx = m.x + dir * Math.min(Math.abs(dx), speed * dt);
    for (const d of this.map.doors) {
      if (d.f !== m.f) continue;
      const crossing = (m.x < d.x && nx >= d.x) || (m.x > d.x && nx <= d.x);
      if (!crossing) continue;
      if (d.solid) return "blk";
      const st = this.doors[d.id];
      if (st === 2) {
        if (rnd() < dt * 0.5) this.ev("bang", d.x, d.f);
        return "blk";
      }
      if (st === 0 && m.k !== "entity") {
        this.doors[d.id] = 1;
        this.ev("door", d.x, d.f);
        this.noise(d.x, d.f, 180);
        m.pause = Date.now() + 750;
        return "mov";
      }
    }
    const [lo, hi] = floorBounds(this.map, m.f);
    m.x = clamp(nx, lo, hi);
    m.d = dir;
    m.mv = 1;
    return "mov";
  }

  private moveTo(m: Mon, tx: number, tf: number, speed: number, dt: number): "arr" | "mov" | "blk" {
    const t = Date.now();
    if (m.pause > t) return "mov";
    if (m.f !== tf) {
      const cand = this.map.stairs.filter((s) => s.f === m.f && Math.abs(s.toF - tf) < Math.abs(m.f - tf));
      if (!cand.length) return "blk";
      cand.sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x));
      const s = cand[0];
      const r = this.step(m, s.x, speed, dt);
      if (r === "arr") {
        m.f = s.toF;
        m.x = s.toX;
        m.pause = t + 900;
        this.ev("stairs", s.x, s.f, s.kind);
        return "mov";
      }
      return r === "blk" ? "blk" : "mov";
    }
    return this.step(m, tx, speed, dt);
  }

  private pickWaypoint(m: Mon) {
    const surv = this.alive();
    if (surv.length && rnd() < 0.4) {
      const p = pick(surv);
      const [lo, hi] = floorBounds(this.map, p.f);
      m.tx = clamp(p.x + (rnd() - 0.5) * 500, lo, hi);
      m.tf = p.f;
    } else {
      const w = pick(this.map.patrol);
      m.tx = w.x;
      m.tf = w.f;
    }
  }

  private canSee(m: Mon, p: Player): boolean {
    if (p.st !== "alive" || p.hid || p.f !== m.f || p.role !== "s") return false;
    let r = 78;
    if (p.fl) r += 70;
    if (p.run) r += 30;
    if (this.isLit(p.f, p.x)) r += 40;
    r *= 0.9 + 0.12 * this.threat;
    return Math.abs(p.x - m.x) < r;
  }

  private heardNoise(m: Mon): Noise | null {
    let best: Noise | null = null;
    let bd = Infinity;
    for (const n of this.noises) {
      if (n.t <= m.lastNoise) continue;
      const df = Math.abs(n.f - m.f);
      if (df > 1) continue;
      const d = Math.abs(n.x - m.x) + df * 200;
      if (d < n.r * (0.85 + 0.15 * this.threat) && d < bd) {
        bd = d;
        best = n;
      }
    }
    return best;
  }

  private aiKuchisake(m: Mon, dt: number, t: number) {
    const T = this.threat;
    const surv = this.alive();
    const seen = surv.filter((p) => this.canSee(m, p));

    if (m.s !== "dialog" && m.s !== "guard" && t > (m.cd.lamp || 0)) {
      m.cd.lamp = t + (26000 / T) * (0.7 + rnd() * 0.6);
      const ls = this.map.lamps.filter((l) => l.f === m.f && Math.abs(l.x - m.x) < 280 && !(this.lampOff[l.id] > t));
      if (ls.length && this.power) {
        const l = pick(ls);
        this.lampOff[l.id] = t + 38000;
        this.ev("flick", l.x, l.f);
      }
    }

    const startChase = (p: Player, dur = 14000) => {
      m.s = "chase";
      m.target = p.pid;
      m.until = t + dur;
      m.last = { x: p.x, f: p.f };
      m.dg = false;
    };
    const react = (): boolean => {
      const v = seen.find((p) => !(m.imm[p.pid] > t));
      if (!v) return false;
      if (m.asked[v.pid] > t) startChase(v, 10000);
      else {
        m.s = "dlg_go";
        m.target = v.pid;
        m.dg = false;
        m.until = t + 8000;
      }
      return true;
    };

    switch (m.s) {
      case "patrol": {
        if (m.waitUntil > t) break;
        const r = this.moveTo(m, m.tx, m.tf, 36 * T, dt);
        if (r === "arr" || r === "blk") {
          m.waitUntil = t + 1500 + rnd() * 2500;
          this.pickWaypoint(m);
        }
        if (react()) break;
        const n = this.heardNoise(m);
        if (n) {
          m.lastNoise = n.t;
          m.s = "invest";
          m.tx = n.x;
          m.tf = n.f;
          m.until = t + 9000;
          break;
        }
        // проверка запомненных укрытий
        if (rnd() < dt * 0.25) {
          const spots = this.map.hides.filter((h) => h.f === m.f && m.mem[h.id] > 0 && Math.abs(h.x - m.x) < 260);
          if (spots.length) {
            const h = pick(spots);
            m.s = "check";
            m.tx = h.x;
            m.tf = h.f;
            m.until = t + 9000;
            break;
          }
        }
        if (t > (m.cd.blink || 0) && surv.length && rnd() < dt * 0.06 * T) {
          const tg = pick(surv.filter((p) => !p.hid && !(m.imm[p.pid] > t)));
          if (tg) {
            const [lo, hi] = floorBounds(this.map, tg.f);
            m.x = clamp(tg.x - tg.d * 70, lo, hi);
            m.f = tg.f;
            m.cd.blink = t + 45000 / T;
            m.s = "dlg_go";
            m.target = tg.pid;
            m.until = t + 8000;
            this.ev("blink", m.x, m.f);
          }
        }
        if (t > (m.cd.dis || 0) && surv.length && rnd() < dt * 0.04 * T) {
          const tg = pick(surv);
          const [lo, hi] = floorBounds(this.map, tg.f);
          m.x = clamp(tg.x + (rnd() < 0.5 ? -1 : 1) * (170 + rnd() * 90), lo, hi);
          m.f = tg.f;
          m.s = "disguise";
          m.dg = true;
          m.until = t + 24000;
          m.cd.dis = t + 65000 / T;
        }
        break;
      }
      case "disguise": {
        m.mv = 0;
        const v = surv.find((p) => p.f === m.f && Math.abs(p.x - m.x) < 40 && !p.hid && !(m.imm[p.pid] > t));
        if (v) this.startDialog(v, m);
        else if (t > m.until) {
          m.dg = false;
          m.s = "patrol";
          this.ev("vanish", m.x, m.f);
          this.pickWaypoint(m);
        }
        break;
      }
      case "dlg_go": {
        const p = this.players.get(m.target || "");
        if (!p || p.st !== "alive" || p.hid || t > m.until) {
          m.s = "search";
          m.until = t + 5000;
          break;
        }
        const r = this.moveTo(m, p.x, p.f, 46 * T, dt);
        if (r !== "blk" && p.f === m.f && Math.abs(p.x - m.x) < 34) this.startDialog(p, m);
        break;
      }
      case "dialog":
        m.mv = 0;
        if (!this.players.get(m.target || "")?.dlg) {
          m.s = "patrol";
          m.waitUntil = t + 2000;
        }
        break;
      case "chase": {
        const p = this.players.get(m.target || "");
        if (!p || p.st !== "alive" || t > m.until) {
          const nx = seen.find((q) => q !== p);
          if (nx && t <= m.until) {
            m.target = nx.pid;
            break;
          }
          m.s = "search";
          m.until = t + 5000;
          break;
        }
        if (p.hid) {
          if (m.mem[p.hid] > 0 && Math.abs(p.x - m.x) < 260 && p.f === m.f) {
            const h = this.map.hides.find((q) => q.id === p.hid);
            if (h) {
              m.s = "check";
              m.tx = h.x;
              m.tf = h.f;
              m.until = t + 9000;
              break;
            }
          }
          m.s = "search";
          m.until = t + 6000;
          break;
        }
        if (this.canSee(m, p) || Math.abs(p.x - m.x) < 120) m.last = { x: p.x, f: p.f };
        const tgt = m.last || { x: p.x, f: p.f };
        const r = this.moveTo(m, p.f === m.f ? p.x : tgt.x, p.f, 68 * T, dt);
        if (r === "blk" && t > (m.cd.blink || 0) - 20000) {
          m.cd.blink = t + 30000;
          m.x = p.x - p.d * 80;
          m.f = p.f;
          this.ev("blink", m.x, m.f);
        }
        if (p.f === m.f && Math.abs(p.x - m.x) < 15) {
          this.ev("scream", m.x, m.f, "cut");
          this.downPlayer(p, m);
          m.s = "patrol";
          m.waitUntil = t + 3000;
          m.imm[p.pid] = t + 14000;
          this.pickWaypoint(m);
        }
        break;
      }
      case "check": {
        const r = this.moveTo(m, m.tx, m.tf, 44 * T, dt);
        if (react()) break;
        if (r === "arr" || t > m.until) {
          const h = this.map.hides.find((q) => q.f === m.f && Math.abs(q.x - m.x) < 24);
          const v = h ? this.survivors().find((p) => p.hid === h.id && p.st === "alive") : undefined;
          if (h && v) {
            v.hid = null;
            this.ev("scream", m.x, m.f);
            this.toast(v, "Она нашла тебя!");
            this.downPlayer(v, m);
            m.mem[h.id] = Math.max(1, m.mem[h.id] || 1);
            m.s = "patrol";
            m.waitUntil = t + 3000;
          } else {
            if (h) m.mem[h.id] = 0;
            m.s = "search";
            m.until = t + 3000;
          }
        }
        break;
      }
      case "invest": {
        const r = this.moveTo(m, m.tx, m.tf, 48 * T, dt);
        if (react()) break;
        if (r === "arr" || r === "blk" || t > m.until) {
          m.s = "search";
          m.until = t + 3500;
        }
        break;
      }
      case "search": {
        if (react()) break;
        if (m.last && (m.last.f !== m.f || Math.abs(m.last.x - m.x) > 6)) {
          const r = this.moveTo(m, m.last.x, m.last.f, 44 * T, dt);
          if (r === "blk") m.last = null;
          break;
        }
        if (t > m.until) {
          m.last = null;
          m.s = "patrol";
          this.pickWaypoint(m);
        }
        break;
      }
      case "gone":
        if (t > m.until) {
          const far = [...this.map.patrol].sort((a, b) => {
            const da = Math.min(...surv.map((p) => Math.abs(p.x - a.x) + Math.abs(p.f - a.f) * 300), 9999);
            const db = Math.min(...surv.map((p) => Math.abs(p.x - b.x) + Math.abs(p.f - b.f) * 300), 9999);
            return db - da;
          })[0];
          this.ev("vanish", m.x, m.f);
          if (far) {
            m.x = far.x;
            m.f = far.f;
          }
          m.s = "patrol";
          m.waitUntil = t + 4000;
          this.pickWaypoint(m);
        }
        break;
      case "guard":
        break;
    }
  }

  private knockAt(p: Player, x: number, f: number) {
    const t = Date.now();
    this.ev("knock", x, f);
    this.noise(x, f, 320);
    const m = this.mons.find((q) => q.k === "hanako" && !q.ctrl);
    if (!m) return this.toast(p, "Тишина. Здесь никого нет.");
    if (m.s !== "sleep") return;
    if (t - m.knockT > 25000) m.knocks = 0;
    m.knockT = t;
    m.knocks++;
    if (m.knocks === 1) this.toast(p, "Тук. …Тишина. Кто-то дышит за дверью.");
    else if (m.knocks === 2) {
      this.toast(p, "Тук-тук. «Хана-ко-сан… ты здесь?» — «…здесь…»");
      this.ev("hvoice", x, f);
    } else {
      m.knocks = 0;
      m.s = "chase";
      m.x = x;
      m.f = f;
      m.until = t + 15000;
      m.target = null;
      this.ev("scream", x, f, "hanako");
      this.toastAll("Дверь распахивается! Ханако-сан вышла!");
      if (!m.rewarded) {
        m.rewarded = true;
        this.items.push({ id: "dyn" + this.dynId++, type: "battery", x: (m.home?.x ?? x) + 24, f });
      }
    }
  }

  private aiHanako(m: Mon, dt: number, t: number) {
    if (m.s === "sleep") return;
    const T = this.threat;
    if (m.s === "chase") {
      let best: Player | null = null;
      let bd = 500;
      for (const p of this.alive()) {
        if (p.f !== m.f || p.hid) continue;
        const d = Math.abs(p.x - m.x);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      if (best) {
        this.step(m, best.x, 58 * T, dt);
        if (Math.abs(best.x - m.x) < 14) {
          this.ev("scream", m.x, m.f, "hanako");
          this.downPlayer(best, m);
          m.until = Math.min(m.until, t + 1500);
        }
      }
      if (t > m.until) {
        m.s = m.summoned ? "gone" : "sleep";
        if (m.summoned) this.mons = this.mons.filter((q) => q !== m);
        else if (m.home) {
          m.x = m.home.x;
          m.f = m.home.f;
        }
        this.ev("vanish", m.x, m.f);
      }
    }
  }

  private lure(m: Mon, ctrlPid?: string) {
    const t = Date.now();
    const surv = this.alive().filter((p) => !p.hid);
    if (!surv.length) return;
    const victim = pick(surv);
    const friends = this.survivors().filter((p) => p !== victim);
    const voice = friends.length ? pick(friends) : victim;
    const [lo, hi] = floorBounds(this.map, victim.f);
    let rx = clamp(victim.x + (rnd() < 0.5 ? -1 : 1) * (240 + rnd() * 100), lo, hi);
    const r = this.map.hachiRange;
    if (r && !ctrlPid) rx = clamp(rx, r[0], r[1]);
    if (!ctrlPid) {
      m.x = rx;
      m.f = victim.f;
    }
    m.s = ctrlPid ? "ctrl" : "bait";
    m.until = t + 17000;
    this.lures.push({ x: m.x, f: m.f, until: t + 17000, name: voice.name, to: victim.pid });
    this.toast(victim, `💬 ${voice.name}: «Помогите! Я здесь!..»`);
    this.ev("fakevoice", m.x, m.f);
    this.noise(m.x, m.f, 200);
  }

  private aiHachi(m: Mon, dt: number, t: number) {
    const T = this.threat;
    const range = this.map.hachiRange || [300, this.map.width - 300];
    const alive = this.alive();
    // захват
    for (const p of alive) {
      if (p.f === m.f && !p.hid && Math.abs(p.x - m.x) < 22) {
        this.ev("scream", m.x, m.f, "low");
        this.downPlayer(p, m);
        m.s = "wander";
        m.waitUntil = t + 4000;
      }
    }
    if (m.s === "wander") {
      if (t > (m.cd.lure || 0) && alive.length) {
        m.cd.lure = t + 26000 / T;
        this.lure(m);
        return;
      }
      if (m.waitUntil > t) return;
      let vis: Player | null = null;
      for (const p of alive) if (p.f === m.f && !p.hid && Math.abs(p.x - m.x) < 170 && (p.fl || this.isLit(p.f, p.x))) vis = p;
      if (vis) {
        this.step(m, vis.x, 26 * T, dt);
        return;
      }
      if (Math.abs(m.tx - m.x) < 5 || m.tx < range[0] || m.tx > range[1]) m.tx = range[0] + rnd() * (range[1] - range[0]);
      const r = this.step(m, m.tx, 16, dt);
      if (r !== "mov") {
        m.tx = range[0] + rnd() * (range[1] - range[0]);
        m.waitUntil = t + 3000;
      }
    } else if (m.s === "bait") {
      if (t > m.until) {
        m.s = "wander";
        this.ev("vanish", m.x, m.f);
        m.x = range[0] + rnd() * (range[1] - range[0]);
        m.f = 0;
      }
    }
  }

  private aiTeke(m: Mon, dt: number, t: number) {
    const T = this.threat;
    const range = this.map.tekeRange || [300, 1900];
    m.f = -1;
    const victims = this.alive().filter((p) => p.f === -1 && !p.hid);
    const near = victims.find((p) => Math.abs(p.x - m.x) < 300);
    if (m.s === "lurk") {
      if (near) {
        m.s = "rush";
        m.until = t + 7000;
        m.target = near.pid;
        this.ev("scream", m.x, m.f, "teke");
        return;
      }
      const n = this.heardNoise(m);
      if (n && n.f === -1) {
        m.lastNoise = n.t;
        m.s = "rush";
        m.tx = n.x;
        m.tf = -1;
        m.target = null;
        m.until = t + 6000;
        this.ev("tek", m.x, m.f);
        return;
      }
      if (m.waitUntil < t) {
        m.tx = range[0] + rnd() * (range[1] - range[0]);
        m.waitUntil = t + 5000 + rnd() * 4000;
      }
      this.step(m, m.tx, 14, dt);
      if (rnd() < dt * 0.35) this.ev("tek", m.x, m.f);
    } else if (m.s === "rush") {
      let tg = victims.find((p) => p.pid === m.target) || near || null;
      if (!tg && victims.length) tg = victims.sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0];
      const tx = tg ? tg.x : m.tx;
      const r = this.step(m, tx, 108 * (0.9 + 0.1 * T), dt);
      if (rnd() < dt * 4) this.ev("tek", m.x, m.f);
      if (tg && Math.abs(tg.x - m.x) < 14) {
        this.ev("scream", m.x, m.f, "teke");
        this.downPlayer(tg, m);
        m.s = "vanish";
        m.until = t + 2000;
      } else if (t > m.until || (!tg && r !== "mov")) {
        m.s = "vanish";
        m.until = t + 1000;
      }
    } else if (m.s === "vanish" && t > m.until) {
      const ps = this.alive();
      let nx = range[0] + rnd() * (range[1] - range[0]);
      for (let i = 0; i < 6; i++) {
        const c = range[0] + rnd() * (range[1] - range[0]);
        if (ps.every((p) => Math.abs(p.x - c) > 450)) {
          nx = c;
          break;
        }
      }
      m.x = nx;
      m.s = "lurk";
      m.waitUntil = t + 3000;
      this.ev("vanish", m.x, m.f);
    }
  }

  private aiEntity(m: Mon, dt: number, t: number) {
    const ps = this.alive();
    const ritual = this.tasks["ritual"];
    const prog = ritual?.prog ?? 0;
    if (!ps.length) return;
    let best = ps[0];
    for (const p of ps) if (Math.abs(p.x - m.x) + Math.abs(p.f - m.f) * 100 < Math.abs(best.x - m.x) + Math.abs(best.f - m.f) * 100) best = p;
    if (best.f !== m.f) {
      if (t > (m.cd.warp || 0)) {
        m.f = best.f;
        m.x = clamp(best.x + (rnd() < 0.5 ? -1 : 1) * 180, 40, this.map.width - 40);
        m.cd.warp = t + 6000;
      }
    }
    if (t > (m.cd.warp2 || 0)) {
      m.cd.warp2 = t + 32000;
      const p = pick(ps);
      m.x = clamp(p.x + (rnd() < 0.5 ? -1 : 1) * 160, 40, this.map.width - 40);
      m.f = p.f;
      this.ev("blink", m.x, m.f);
      for (const l of this.map.lamps) if (Math.abs(l.x - m.x) < 320) this.lampOff[l.id] = t + 20000;
    }
    const sp = (26 + 26 * prog) * this.threat;
    const dx = best.x - m.x;
    if (Math.abs(dx) > 4) {
      m.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt);
      m.d = Math.sign(dx);
      m.mv = 1;
    }
    for (const p of ps) {
      if (p.f === m.f && Math.abs(p.x - m.x) < 20) {
        p.hid = null;
        this.ev("scream", m.x, m.f, "low");
        this.downPlayer(p, m);
      }
    }
    if (rnd() < dt * 0.15) this.ev("whisper", m.x, m.f);
  }

  // ---------------- снимок ----------------
  private snapshot(me: Player): Snap {
    const t = Date.now();
    const pl: PSnap[] = [...this.players.values()].map((p) => ({
      id: p.pid, name: p.name, x: Math.round(p.x * 10) / 10, f: p.f, d: p.d, mv: p.mv, run: p.run, fl: p.fl, hid: p.hid, st: p.st,
      bleed: Math.round(p.bleed), role: p.role, mk: p.mk, ch: p.look.ch, sk: p.look.sk, fx: p.look.fx, bd: p.look.bd, tt: p.look.tt,
      em: p.em && p.emT > t ? p.em : null, emT: Math.max(0, p.emT - t), voice: p.voice, conn: p.conn, ready: p.ready,
      slow: p.slowUntil > t ? 1 : 0, rev: Math.round(p.revProg * 100) / 100, rv: p.rvUntil > t ? 1 : 0,
    }));
    const mo: MSnap[] = this.mons.map((m) => ({
      id: m.id, k: m.k, x: Math.round(m.x * 10) / 10, f: m.f, d: m.d, mv: m.mv, s: m.s, dg: m.dg ? 1 : 0, ctrl: m.ctrl,
    }));
    const tasks: TSnap[] = this.map.tasks.map((tk) => {
      const s = this.tasks[tk.id];
      return { id: tk.id, done: !!s?.done, active: this.taskActive(tk), prog: s ? (tk.kind === "slot" ? s.have / (tk.count || 1) : s.prog) : 0, have: s?.have ?? 0 };
    });
    const mp = this.ctrlMon(me);
    const meS: MeS = {
      inv: me.inv, sel: me.sel, bat: Math.round(me.bat), tpSeq: me.tpSeq, x: me.x, f: me.f,
      dlg: me.dlg ? { until: Math.max(0, me.dlg.until - t), rep: me.dlg.rep, mon: me.dlg.mon } : null,
      toasts: me.toasts.splice(0), journal: me.journal, sig: me.sig.splice(0),
      cd1: Math.max(0, me.cd1 - t), cd2: Math.max(0, me.cd2 - t), fo: this.special === "blind" ? 99999 : Math.max(0, me.foUntil - t),
      dsh: Math.max(0, me.dashUntil - t), slw: Math.max(0, me.slowUntil - t), st: me.st, role: me.role, mk: me.mk, code: null,
      stats: me.stats,
    };
    void mp;
    return {
      t, code: this.code, phase: this.phase, host: this.hostId, you: me.pid, ch: this.ch, map: this.map.id, round: this.round,
      set: this.set, power: this.power, tod: this.tod, weather: this.weather, special: this.special,
      fx: this.fx.map((f) => ({ n: f.n, u: f.u - t })),
      tl: Math.max(0, Math.round(this.chBudget - this.chTime)), tt: this.chBudget, frenzy: this.chTime > this.chBudget, threat: Math.round(this.threat * 100) / 100,
      pl, mo, doors: this.doors, items: this.items.map((i) => ({ id: i.id, type: i.type, x: i.x, f: i.f, k: i.keyId })),
      tasks, lampsOff: Object.keys(this.lampOff).filter((k) => this.lampOff[k] > t),
      lures: this.lures.filter((l) => l.to === me.pid).map((l) => ({ x: l.x, f: l.f, u: l.until - t, name: l.name })),
      ev: this.events.map((e) => ({ id: e.id, k: e.k, x: e.x, f: e.f, a: e.a })),
      chat: this.chat.slice(-30),
      vote: this.vote ? { until: Math.max(0, this.vote.until - t), votes: this.vote.votes, need: this.survivors().filter((p) => p.st !== "dead").length } : null,
      flags: this.flags, intro: this.intro, result: this.result, banner: this.banner, me: meS,
    };
  }

  listInfo() {
    const h = this.players.get(this.hostId);
    return { code: this.code, host: h?.name || "?", n: this.players.size, phase: this.phase, mode: this.set.mode, dur: this.set.dur };
  }
}
