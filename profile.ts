import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles, type ProfileRow } from "@/db/schema";
import { CAT_BY_ID, CATALOG, DEFAULT_EQUIPPED, levelFromXp } from "@/game/catalog";

export interface ProfileView {
  id: string;
  name: string;
  coins: number;
  xp: number;
  level: number;
  unlocked: string[];
  equipped: Record<string, string>;
  stats: Record<string, number>;
}

function view(row: ProfileRow): ProfileView {
  const free = CATALOG.filter((c) => c.price === 0).map((c) => c.id);
  return {
    id: row.id,
    name: row.name,
    coins: row.coins,
    xp: row.xp,
    level: levelFromXp(row.xp),
    unlocked: Array.from(new Set([...free, ...(row.unlocked || [])])),
    equipped: { ...DEFAULT_EQUIPPED, ...(row.equipped || {}) },
    stats: row.stats || {},
  };
}

export function validId(id: unknown): id is string {
  return typeof id === "string" && id.length >= 12 && id.length <= 64 && /^[a-zA-Z0-9-]+$/.test(id);
}

export async function getProfile(id: string, name?: string): Promise<ProfileView> {
  const rows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  const clean = (name || "").replace(/[<>]/g, "").trim().slice(0, 14);
  if (rows[0]) {
    if (clean && clean !== rows[0].name) {
      const up = await db.update(profiles).set({ name: clean, updatedAt: new Date() }).where(eq(profiles.id, id)).returning();
      return view(up[0]);
    }
    return view(rows[0]);
  }
  const ins = await db
    .insert(profiles)
    .values({ id, name: clean || "Игрок", unlocked: [], equipped: {}, stats: {} })
    .onConflictDoNothing()
    .returning();
  if (ins[0]) return view(ins[0]);
  const again = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  return view(again[0]);
}

export async function buyItem(id: string, itemId: string): Promise<{ ok: boolean; error?: string; profile?: ProfileView }> {
  const item = CAT_BY_ID[itemId];
  if (!item) return { ok: false, error: "Нет такого предмета" };
  const p = await getProfile(id);
  if (p.unlocked.includes(itemId)) return { ok: false, error: "Уже куплено" };
  if (p.level < item.lvl) return { ok: false, error: `Нужен уровень ${item.lvl}` };
  if (p.coins < item.price) return { ok: false, error: "Не хватает монет" };
  const rows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  const cur = rows[0].unlocked || [];
  const up = await db
    .update(profiles)
    .set({ coins: p.coins - item.price, unlocked: [...cur, itemId], updatedAt: new Date() })
    .where(eq(profiles.id, id))
    .returning();
  return { ok: true, profile: view(up[0]) };
}

export async function equipItem(id: string, itemId: string): Promise<{ ok: boolean; error?: string; profile?: ProfileView }> {
  const item = CAT_BY_ID[itemId];
  if (!item) return { ok: false, error: "Нет такого предмета" };
  const p = await getProfile(id);
  if (!p.unlocked.includes(itemId)) return { ok: false, error: "Предмет не куплен" };
  const eqp = { ...p.equipped, [item.type]: itemId };
  const up = await db.update(profiles).set({ equipped: eqp, updatedAt: new Date() }).where(eq(profiles.id, id)).returning();
  return { ok: true, profile: view(up[0]) };
}

export async function awardProfile(id: string, xp: number, coins: number, win: boolean, extra: Record<string, number>) {
  try {
    const rows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
    if (!rows[0]) return;
    const st = { ...(rows[0].stats || {}) };
    st.matches = (st.matches || 0) + 1;
    if (win) st.wins = (st.wins || 0) + 1;
    for (const [k, v] of Object.entries(extra)) st[k] = (st[k] || 0) + v;
    await db
      .update(profiles)
      .set({ xp: rows[0].xp + xp, coins: rows[0].coins + coins, stats: st, updatedAt: new Date() })
      .where(eq(profiles.id, id));
  } catch (e) {
    console.error("award failed", e);
  }
}
