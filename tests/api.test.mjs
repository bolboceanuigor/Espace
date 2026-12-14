// End-to-end API tests against a local dev server (tests/run.sh starts it on a fresh local D1).
// Critical workflows: sign-up → password link → sign-in, bookings, double booking refused by the database,
// linked units, cancel frees the nights, overbooking only on purpose, isolation between two companies.
// Run: bash tests/run.sh     (or BASE=http://127.0.0.1:8788 node tests/api.test.mjs with a server already up)
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";

const BASE = process.env.BASE || "http://127.0.0.1:8788";
let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) { passed++; console.log("  ok  " + msg); } else { failed++; console.error("  FAIL " + msg); } };
const sql = (q) => JSON.parse(execFileSync("npx", ["wrangler", "d1", "execute", "espace", "--local", "--json", "--command", q], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results;

async function call(fn, body = {}, s = null) {
  const h = { "Content-Type": "application/json" };
  if (s) { h["X-Espace-Org"] = s.slug; h.Authorization = "Bearer " + s.token; }
  const r = await fetch(BASE + "/api/" + fn, { method: "POST", headers: h, body: JSON.stringify(body) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { j = t; }
  return { status: r.status, j };
}

// a new company the way a client makes one: sign-up, then the password link from the email (taken from the DB here)
async function newCompany(tag) {
  const slug = "t" + tag + randomBytes(3).toString("hex"), email = slug + "@test.md";
  const reg = await call("auth_register", { org_name: "TEST " + tag, name: "Test " + tag, email, slug, terms: true, lang: "ro" });
  if (reg.status !== 200) throw new Error("register " + JSON.stringify(reg));
  const uid = sql(`SELECT id FROM users WHERE email = '${email}'`)[0].id;
  const tok = randomBytes(32).toString("hex"), th = createHash("sha256").update(tok).digest("hex");
  sql(`INSERT INTO pw_resets(token_hash, user_id, expires_at) VALUES ('${th}', '${uid}', '2099-01-01T00:00:00Z')`);
  const rs = await call("auth_reset", { token: tok, password: "test-pass-123" });
  if (!rs.j?.token) throw new Error("reset " + JSON.stringify(rs));
  const login = await call("auth_login", { email, password: "test-pass-123" });
  return { slug, email, token: login.j.token, uid };
}

const B = (o) => ({ date: "2027-03-10", apt: "A1", guest: "TEST Guest", nights: 3, price: 150, price_cur: "EUR", tag: "booking", ...o });

console.log("Espace API tests → " + BASE);
const A = await newCompany("a");
ok(!!A.token, "sign-up → password link → sign-in gives a session");

// three units: A1 (an apartment with room A1-r inside it), A2
const ld = await call("kv_load", {}, A);
ok(ld.status === 200 && ld.j?.config, "kv_load works for the owner");
const cfg = { ...ld.j.config, apts: ["A1", "A1-r", "A2"], units: { A1: { price: 50 }, "A1-r": { price: 30, parent: "A1" }, A2: { price: 40 } } };
ok((await call("kv_set_config", { p_data: cfg }, A)).status === 200, "settings: 3 units saved (one is a room inside A1)");

// 1. a booking, then the same nights again
const b1 = await call("kv_save", { b: B({}) }, A);
ok(b1.status === 200 && typeof b1.j === "string", "new booking saved");
const clash = await call("kv_save", { b: B({ date: "2027-03-11", nights: 2, guest: "TEST Second" }) }, A);
ok(clash.status === 409 && clash.j?.message === "taken", "overlapping booking refused (409 taken)");
ok(clash.j?.with?.guest === "TEST Guest", "the refusal says who is in the way");
ok(sql("SELECT COUNT(*) AS n FROM bookings WHERE apt = 'A1' AND guest = 'TEST Second'")[0].n === 0, "nothing was written for the refused booking");

// 2. check-out day = next check-in day is fine
const adj = await call("kv_save", { b: B({ date: "2027-03-13", nights: 2, guest: "TEST Next" }) }, A);
ok(adj.status === 200, "a stay starting on the check-out day is allowed");
const before = await call("kv_save", { b: B({ date: "2027-03-07", nights: 3, guest: "TEST Before" }) }, A);
ok(before.status === 200, "a stay ending on the check-in day is allowed");

// 3. linked units: the room inside A1 is taken while A1 is
const room = await call("kv_save", { b: B({ apt: "A1-r", date: "2027-03-11", nights: 1, guest: "TEST Room" }) }, A);
ok(room.status === 409, "a room inside a booked apartment is refused");
const roomFree = await call("kv_save", { b: B({ apt: "A1-r", date: "2027-03-20", nights: 2, guest: "TEST Room" }) }, A);
ok(roomFree.status === 200, "the room on free nights is allowed");
const aptOverRoom = await call("kv_save", { b: B({ apt: "A1", date: "2027-03-21", nights: 1, guest: "TEST Whole" }) }, A);
ok(aptOverRoom.status === 409, "the whole apartment is refused while one of its rooms is booked");

// 4. a race: 6 requests for the same nights at once → exactly one wins
const race = await Promise.all([...Array(6)].map((_, i) => call("kv_save", { b: B({ apt: "A2", date: "2027-04-01", nights: 4, guest: "TEST Race " + i }) }, A)));
ok(race.filter((r) => r.status === 200).length === 1 && race.filter((r) => r.status === 409).length === 5, "6 parallel requests for the same nights: 1 saved, 5 refused");
ok(sql("SELECT COUNT(*) AS n FROM bookings WHERE apt = 'A2' AND date = '2027-04-01'")[0].n === 1, "the database holds exactly one of them");

// 5. edits: money/name changes on a stay never trip; moving onto taken nights does
const id1 = b1.j;
ok((await call("kv_save", { b: B({ id: id1, guest: "TEST Guest", eur: 150, pay: "Кэш", who: "Test" }) }, A)).status === 200, "editing money and name of a stay is allowed");
const mv = await call("kv_save", { b: B({ id: adj.j, date: "2027-03-12", nights: 2, guest: "TEST Next" }) }, A);
ok(mv.status === 409, "moving a stay onto taken nights is refused");
ok(sql(`SELECT date FROM bookings WHERE id = '${adj.j}'`)[0].date === "2027-03-13", "the refused move left the stay where it was");

// 6. overbooking on purpose: owner with force=true, logged in the history
const ob = await call("kv_save", { b: B({ date: "2027-03-11", nights: 1, guest: "TEST Overbook" }), force: true }, A);
ok(ob.status === 200, "owner can overbook on purpose (force)");
ok(sql(`SELECT COUNT(*) AS n FROM audit WHERE ref = '${ob.j}' AND action = 'overbook'`)[0]?.n === 1, "the overbooking is written in the history");

// 7. cancelling frees the nights
ok((await call("kv_save", { b: B({ id: ob.j, date: "2027-03-11", nights: 1, guest: "TEST Overbook", tag: "cancel" }) }, A)).status === 200, "cancel saved");
const r2 = await call("kv_save", { b: B({ apt: "A2", date: "2027-05-01", nights: 2, guest: "TEST C" }) }, A);
await call("kv_save", { b: B({ id: r2.j, apt: "A2", date: "2027-05-01", nights: 2, guest: "TEST C", tag: "cancel" }) }, A);
ok((await call("kv_save", { b: B({ apt: "A2", date: "2027-05-01", nights: 2, guest: "TEST D" }) }, A)).status === 200, "after a cancellation the same nights can be booked again");

// 8. 0 nights (an extra payment row) never blocks
ok((await call("kv_save", { b: B({ date: "2027-03-11", nights: 0, guest: "TEST Guest", eur: 10 }) }, A)).status === 200, "a 0-night payment row inside a stay is allowed");

// 9. isolation between companies
const C = await newCompany("b");
const ldC = await call("kv_load", {}, C);
ok(ldC.status === 200 && !(ldC.j.bookings || []).some((x) => /TEST/.test(x.guest)), "company B sees none of company A's bookings");
const steal = await call("kv_save", { b: B({ id: id1, apt: (ldC.j.config.apts || [])[0], guest: "HACKED" }) }, C);
ok(sql(`SELECT guest FROM bookings WHERE id = '${id1}'`)[0].guest === "TEST Guest", "company B cannot change company A's booking by its id");
const wrongOrg = await call("kv_load", {}, { slug: C.slug, token: A.token });
ok(wrongOrg.status === 401, "company A's session is refused on company B's address");
ok((await call("kv_load", {}, { slug: A.slug, token: "x".repeat(64) })).status === 401, "a made-up session is refused");

// 10. a viewer cannot write
ok((await call("kv_save", { b: B({ apt: "A2", date: "2027-06-01" }) }, { slug: A.slug, token: "" })).status === 401, "no session, no writing");

// 11. trash: a deleted booking can be restored, and not over a new booking
const tb = await call("kv_save", { b: B({ apt: "A2", date: "2027-08-01", nights: 2, guest: "TEST Trash" }) }, A);
await call("kv_delete", { p_id: tb.j }, A);
const tl = await call("kv_trash_list", {}, A);
ok(tl.status === 200 && tl.j.some((x) => x.id === tb.j && x.guest === "TEST Trash"), "deleted booking is in the trash");
ok((await call("kv_trash_list", {}, C)).j.every((x) => x.id !== tb.j), "company B does not see company A's trash");
const blocker = await call("kv_save", { b: B({ apt: "A2", date: "2027-08-02", nights: 1, guest: "TEST Blocker" }) }, A);
ok((await call("kv_trash_restore", { id: tb.j }, A)).status === 409, "restore refused when the nights are taken");
await call("kv_delete", { p_id: blocker.j }, A);
const rs = await call("kv_trash_restore", { id: tb.j }, A);
ok(rs.status === 200 && sql(`SELECT guest FROM bookings WHERE id = '${tb.j}'`)[0]?.guest === "TEST Trash", "restored booking is back with the same id");

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
