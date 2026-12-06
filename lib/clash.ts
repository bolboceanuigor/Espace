/* Double booking guard, enforced inside SQLite.
   The write itself carries "AND NOT EXISTS (another stay on these nights)", so two requests racing for the same nights
   cannot both land: D1 runs one write at a time and the check + write is one statement.
   Same rule as overlaps() in app.html:
   - cancelled stays and 0-night rows (extra payments) never block;
   - the unit itself, plus its linked units (an apartment and the rooms inside it);
   - stricter than overlaps() in app.html on one point: the same unit with the same check-in day IS a clash here
     (the calendar tolerates such old pairs as a repeat check-in; new ones are refused unless overbooked on purpose);
   - dorms are sold by the bed: they are checked by bed count in code, not here. */
import { one } from "./core";
import { EsPrice } from "./core";

export type Stay = { apt: string; date: string; nights: number; tag?: string };

export function guarded(cfg: any, v: Stay): boolean {
  if (!(v.nights > 0) || v.tag === "cancel") return false;
  const u = (cfg?.units || {})[v.apt] || {};
  return !EsPrice.isDorm(u);
}

const end = (date: string, n: number) => { const d = new Date(date + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/* SQL fragment + params: TRUE when another stay takes one of the nights of v. selfId = the row being edited (or ""). */
export function clashSql(cfg: any, O: string, v: Stay, selfId: string): { sql: string; p: unknown[] } {
  const L = EsPrice.linked(cfg?.units || {}, v.apt);
  const inL = L.length ? L : ["\u0000"];
  return {
    sql: `EXISTS (SELECT 1 FROM bookings o WHERE o.org_id = ? AND o.id != ? AND o.nights > 0 AND o.tag != 'cancel'
      AND (o.apt = ? OR o.apt IN (${inL.map(() => "?").join(",")}))
      AND o.date < ? AND date(o.date, '+' || o.nights || ' days') > ?)`,
    p: [O, selfId, v.apt, ...inL, end(v.date, v.nights), v.date],
  };
}

/* the stay in the way, to tell the user who it is */
export async function clashWith(db: D1Database, cfg: any, O: string, v: Stay, selfId: string) {
  const c = clashSql(cfg, O, v, selfId);
  const L = EsPrice.linked(cfg?.units || {}, v.apt);
  const inL = L.length ? L : ["\u0000"];
  return one(db, `SELECT o.id, o.apt, o.date, o.nights, o.guest, o.tag FROM bookings o WHERE o.org_id = ? AND o.id != ? AND o.nights > 0 AND o.tag != 'cancel'
      AND (o.apt = ? OR o.apt IN (${inL.map(() => "?").join(",")}))
      AND o.date < ? AND date(o.date, '+' || o.nights || ' days') > ? ORDER BY o.date LIMIT 1`, ...c.p);
}

/* INSERT INTO bookings(cols) only when free. Returns the id, or null when the nights are taken. */
export async function insertIfFree(db: D1Database, cfg: any, O: string, v: Stay, cols: string[], vals: unknown[], force = false): Promise<string | null> {
  const ph = cols.map(() => "?").join(",");
  if (force || !guarded(cfg, v)) {
    const r = await one(db, `INSERT INTO bookings(${cols.join(",")}) VALUES (${ph}) RETURNING id`, ...vals);
    return r?.id ?? null;
  }
  const c = clashSql(cfg, O, v, "");
  const r = await one(db, `INSERT INTO bookings(${cols.join(",")}) SELECT ${ph} WHERE NOT ${c.sql} RETURNING id`, ...vals, ...c.p);
  return r?.id ?? null;
}
