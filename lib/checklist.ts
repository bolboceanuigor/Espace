// the built-in cleaning checklist (ids c1–c12; texts stored in Russian) and its RO / EN wording for the maid
export const DEFAULT_CHECKLIST = [
  { id: "c1", text: "Всё работает: свет, вода, пульт, Wi-Fi", every: 0 },
  { id: "c2", text: "Свежее бельё и полотенца, мусор вынесен, холодильник пуст", every: 0 },
  { id: "c3", text: "Под кроватью и за диваном", every: 14 },
  { id: "c4", text: "Холодильник и морозилка внутри", every: 14 },
  { id: "c5", text: "Духовка и микроволновка внутри", every: 14 },
  { id: "c6", text: "Вытяжка и жир на кухне", every: 30 },
  { id: "c7", text: "Окна и подоконники", every: 30 },
  { id: "c8", text: "Слив в душе и сифон", every: 30 },
  { id: "c9", text: "Плинтусы и двери", every: 30 },
  { id: "c10", text: "Шторы — снять и постирать", every: 60 },
  { id: "c11", text: "Фильтр кондиционера", every: 60 },
  { id: "c12", text: "Матрас перевернуть, наматрасник постирать", every: 90 },
];
// the built-in items in the maid's language; items the company wrote itself stay as written
const CK_L: Record<string, Record<string, string>> = {
  ro: { c1: "Totul funcționează: lumina, apa, telecomanda, Wi-Fi", c2: "Lenjerie și prosoape curate, gunoiul scos, frigiderul gol", c3: "Sub pat și după canapea", c4: "Frigiderul și congelatorul pe dinăuntru", c5: "Cuptorul și microundele pe dinăuntru", c6: "Hota și grăsimea din bucătărie", c7: "Geamurile și pervazurile", c8: "Scurgerea din duș și sifonul", c9: "Plintele și ușile", c10: "Perdelele — scoase și spălate", c11: "Filtrul aerului condiționat", c12: "Întoarce salteaua, spală husa de saltea" },
  en: { c1: "Everything works: lights, water, remote, Wi-Fi", c2: "Fresh linen and towels, trash out, fridge empty", c3: "Under the bed and behind the sofa", c4: "Fridge and freezer inside", c5: "Oven and microwave inside", c6: "Hood and grease in the kitchen", c7: "Windows and sills", c8: "Shower drain and trap", c9: "Skirting boards and doors", c10: "Curtains — take down and wash", c11: "Air conditioner filter", c12: "Flip the mattress, wash the mattress cover" },
};
// a built-in text in any of the 3 languages → its id (the settings page saves the list in the owner's language)
const CK_ANY: Record<string, string> = Object.fromEntries([
  ...DEFAULT_CHECKLIST.map((c) => [c.text, c.id]),
  ...Object.values(CK_L).flatMap((m) => Object.entries(m).map(([id, t]) => [t, id])),
]);
const CK_RU: Record<string, string> = Object.fromEntries(DEFAULT_CHECKLIST.map((c) => [c.id, c.text]));
export function ckLocal(list: any[], lang?: string) {
  const L = lang === "ru" ? CK_RU : CK_L[lang || ""]; if (!L) return list;
  return list.map((c: any) => { const k = CK_ANY[c?.text]; return k && L[k] ? { ...c, text: L[k] } : c; });
}
