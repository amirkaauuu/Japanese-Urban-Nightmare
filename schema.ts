import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const profiles = pgTable("profiles", {
  id: text("id").primaryKey(),
  name: text("name").notNull().default("Игрок"),
  coins: integer("coins").notNull().default(120),
  xp: integer("xp").notNull().default(0),
  unlocked: jsonb("unlocked").$type<string[]>().notNull().default([]),
  equipped: jsonb("equipped").$type<Record<string, string>>().notNull().default({}),
  stats: jsonb("stats").$type<Record<string, number>>().notNull().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type ProfileRow = typeof profiles.$inferSelect;
