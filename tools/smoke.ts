// Minimal smoke tests (no network). Run: npm test
import { appLang } from "../lib/lang.ts";
import { roleAllows } from "../lib/access.ts";
import { ntr } from "../lib/ntr.ts";
import { DEFAULT_CHECKLIST, ckLocal } from "../lib/checklist.ts";

let failed = 0;
function ok(cond: boolean, msg: string) {
  if (!cond) { console.error("FAIL:", msg); failed++; }
  else console.log("ok:", msg);
}
const req = (h: Record<string, string>) => new Request("https://x.espace.md/", { headers: h });

ok(appLang(req({})) === "ro", "default language is Romanian");
ok(appLang(req({ cookie: "es_lang=en" })) === "en", "cookie es_lang wins");
ok(appLang(req({ cookie: "es_lang=ru", "accept-language": "ro" })) === "ru", "cookie beats Accept-Language");
ok(appLang(req({ "accept-language": "ro-MD,ro;q=0.9" })) === "ro", "Accept-Language ro");
ok(appLang(req({ "accept-language": "mo" })) === "ro", "mo maps to ro");
ok(appLang(req({ "accept-language": "ru-RU,ru;q=0.9" })) === "ru", "Accept-Language ru");

ok(roleAllows("owner", "kv_save") === true, "owner can write");
ok(roleAllows("owner", "team_add") === true, "owner can manage team");
ok(roleAllows("manager", "kv_save") === true, "manager can write");
ok(roleAllows("manager", "team_add") === false, "manager cannot manage team");
ok(roleAllows("viewer", "kv_load") === true, "viewer can read");
ok(roleAllows("viewer", "kv_save") === false, "viewer cannot write");
ok(roleAllows("checker", "kv_verify") === true, "checker can verify");
ok(roleAllows("checker", "kv_save") === false, "checker cannot save bookings");
ok(roleAllows("prop", "kv_prop_load") === true, "prop can load own portal");
ok(roleAllows("prop", "kv_load") === false, "prop cannot load full ops");
ok(roleAllows("viewer", "kv_contacts") === true, "viewer can read contacts");
ok(roleAllows("viewer", "kv_ical_status") === true, "viewer can read iCal status");

// the maid sees the built-in checklist in her language; items the company wrote stay as written
ok(ckLocal(DEFAULT_CHECKLIST, "ro")[0].text.startsWith("Totul funcționează"), "checklist c1 in Romanian");
ok(ckLocal(DEFAULT_CHECKLIST, "en")[11].text.startsWith("Flip the mattress"), "checklist c12 in English");
ok(ckLocal([{ id: "x", text: "Полить цветы" }], "ro")[0].text === "Полить цветы", "own checklist items are not touched");
ok(ckLocal(DEFAULT_CHECKLIST, "ru")[0].text === DEFAULT_CHECKLIST[0].text, "Russian stays Russian");
ok(ckLocal(ckLocal(DEFAULT_CHECKLIST, "ro"), "ru")[0].text === DEFAULT_CHECKLIST[0].text, "a list saved in Romanian shows in Russian to a Russian-speaking maid");
// notifications in the reader's language
ok(ntr("+200 кредитов", "ro") === "+200 credite", "card top-up title in Romanian");
ok(ntr("Оплата картой прошла · баланс 214", "en") === "Card payment received · balance 214", "card top-up body in English");

if (failed) { console.error(failed + " failed"); process.exit(1); }
console.log("smoke: all passed");
