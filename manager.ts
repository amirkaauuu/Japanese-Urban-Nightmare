import { Room, type JoinInfo } from "./room";
import { awardProfile } from "./profile";
import type { ResultS } from "@/game/types";

interface Store {
  rooms: Map<string, Room>;
  timer: ReturnType<typeof setInterval> | null;
  last: number;
}

const g = globalThis as unknown as { __kuchiStore?: Store };

function store(): Store {
  if (!g.__kuchiStore) g.__kuchiStore = { rooms: new Map(), timer: null, last: Date.now() };
  return g.__kuchiStore;
}

function ensureLoop() {
  const s = store();
  if (s.timer) return;
  s.last = Date.now();
  s.timer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.12, (now - s.last) / 1000);
    s.last = now;
    for (const [code, r] of s.rooms) {
      try {
        r.tick(dt);
      } catch (e) {
        console.error("tick error", e);
      }
      if (r.dead) s.rooms.delete(code);
    }
  }, 50);
  if (typeof s.timer === "object" && s.timer && "unref" in s.timer) (s.timer as { unref: () => void }).unref();
}

function genCode(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const s = store();
  for (let i = 0; i < 50; i++) {
    let c = "";
    for (let k = 0; k < 4; k++) c += letters[Math.floor(Math.random() * letters.length)];
    if (!s.rooms.has(c)) return c;
  }
  return "R" + Math.floor(Math.random() * 9000 + 1000);
}

async function handleEnd(room: Room, res: ResultS) {
  const win = res.outcome === "escape" || res.outcome === "destroy";
  for (const p of room.players.values()) {
    const r = res.rewards[p.pid];
    if (!r) continue;
    const isWinner = p.role === "m" ? res.outcome === "monster" || res.outcome === "defeat" : win;
    await awardProfile(p.profileId, r.xp, r.coins, isWinner, {
      revives: p.stats.revives,
      downs: p.stats.downs,
      escapes: res.outcome === "escape" && p.role === "s" ? 1 : 0,
      curses: res.outcome === "destroy" && p.role === "s" ? 1 : 0,
    });
  }
}

export function createRoom(info: JoinInfo) {
  ensureLoop();
  const code = genCode();
  const room = new Room(code);
  room.onEnd = (r, res) => {
    void handleEnd(r, res);
  };
  store().rooms.set(code, room);
  const j = room.addPlayer(info);
  return { room, join: j };
}

export function getRoom(code: string): Room | undefined {
  ensureLoop();
  return store().rooms.get(code.toUpperCase());
}

export function listRooms() {
  const out = [];
  for (const r of store().rooms.values()) {
    if (r.set.pub && r.phase === "lobby" && r.players.size < 6) out.push(r.listInfo());
  }
  return out;
}
