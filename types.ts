// Протокол между клиентом и сервером
export type Phase = "lobby" | "intro" | "play" | "between" | "ended";

export interface PSnap {
  id: string;
  name: string;
  x: number;
  f: number;
  d: number; // направление 1/-1
  mv: number;
  run: number;
  fl: number; // фонарик включён
  hid: string | null;
  st: "alive" | "down" | "dead";
  bleed: number;
  role: "s" | "m";
  mk: string;
  ch: string;
  sk: string;
  fx: string;
  bd: string;
  tt: string;
  em: string | null;
  emT: number;
  voice: boolean;
  conn: boolean;
  ready: boolean;
  slow: number;
  rev: number;
  rv: number; // раскрыт монстру
}

export interface MSnap {
  id: string;
  k: string;
  x: number;
  f: number;
  d: number;
  mv: number;
  s: string;
  dg: number;
  ctrl: string | null;
}

export interface TSnap {
  id: string;
  done: boolean;
  active: boolean;
  prog: number;
  have: number;
}

export interface EventS { id: number; k: string; x: number; f: number; a?: string }
export interface ChatS { id: number; n: string; t: string; k: "chat" | "sys" | "fake" | "story" }

export interface VoteS { until: number; votes: Record<string, string>; need: number }

export interface InvItem { type: string; keyId?: string; label: string }

export interface MeS {
  inv: InvItem[];
  sel: number;
  bat: number;
  tpSeq: number;
  x: number;
  f: number;
  dlg: { until: number; rep: number; mon: string } | null;
  toasts: { id: number; t: string }[];
  journal: { id: string; text: string; round: number }[];
  sig: { from: string; d: unknown }[];
  cd1: number;
  cd2: number;
  fo: number;
  dsh: number;
  slw: number;
  st: "alive" | "down" | "dead";
  role: "s" | "m";
  mk: string;
  code: { task: string; ok: boolean } | null;
  stats: { downs: number; revives: number; items: number; tasks: number };
}

export interface ResultS {
  outcome: "escape" | "destroy" | "defeat" | "monster";
  chapters: number;
  rewards: Record<string, { name: string; xp: number; coins: number; lines: string[] }>;
  story: string[];
}

export interface Snap {
  t: number;
  code: string;
  phase: Phase;
  host: string;
  you: string;
  ch: number;
  map: string;
  round: number;
  set: { mode: "ai" | "player"; dur: number; diff: number; pub: boolean };
  power: boolean;
  tod: number;
  weather: string;
  special: string | null;
  fx: { n: string; u: number }[];
  tl: number;
  tt: number;
  frenzy: boolean;
  threat: number;
  pl: PSnap[];
  mo: MSnap[];
  doors: Record<string, number>;
  items: { id: string; type: string; x: number; f: number; k?: string }[];
  tasks: TSnap[];
  lampsOff: string[];
  lures: { x: number; f: number; u: number; name: string }[];
  ev: EventS[];
  chat: ChatS[];
  vote: VoteS | null;
  flags: Record<string, boolean>;
  intro: string[] | null;
  result: ResultS | null;
  banner: string | null;
  me: MeS;
}

export type Act =
  | { t: "int"; id: string }
  | { t: "give"; slot: number }
  | { t: "use"; slot: number }
  | { t: "sel"; i: number }
  | { t: "emote"; id: string }
  | { t: "ans"; a: string }
  | { t: "ab"; n: 1 | 2 }
  | { t: "atk" }
  | { t: "code"; task: string; v: string }
  | { t: "vote"; v: string }
  | { t: "chat"; text: string }
  | { t: "ready"; v: boolean }
  | { t: "set"; k: string; v: string | number | boolean }
  | { t: "start" }
  | { t: "adm"; c: string; a?: string | number }
  | { t: "sig"; to: string; d: unknown }
  | { t: "voice"; on: boolean }
  | { t: "mpref"; k: string }
  | { t: "look"; look: Record<string, string> };

export interface SyncIn {
  x: number;
  f: number;
  d: number;
  mv: number;
  run: number;
  fl: number;
  hold: string | null;
  ack: number;
  acts: Act[];
}
