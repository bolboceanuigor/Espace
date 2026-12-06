# Espace: analiză și plan până la produs de producție (06.12.2026)

Promptul „Professional Rental Management SaaS” comparat cu ce există deja în repo.

## 1. Ce există acum

| | |
|---|---|
| **Stack** | Cloudflare Pages + Pages Functions (TypeScript) + D1 (SQLite). Frontend vanilla JS: `public/app.html` (aplicația companiei), `admin.html` (super admin), `book.html` (rezervare publică), `site.html`. Aplicații native iOS/Android prin Capacitor (`mobile/`). |
| **Dimensiune** | `app.html` 6.192 linii, API 2.745 linii, 24 de module în `lib/`, 57 de tabele în `schema.sql`. |
| **Multi-tenant** | Fiecare tabel are `org_id`, care vine din sesiune pe server, niciodată din client. `tools/check_schema.py` oprește deploy-ul dacă lipsește un tabel. Fiecare companie are subdomeniul ei, `firma.espace.md`. |
| **Autentificare** | Email + parolă (PBKDF2), link de confirmare pe email, resetare, 2FA (TOTP), Google OAuth, sesiuni cu revocare. Menajerele și meșterii intră cu telefon + PIN. |
| **Roluri** | owner, manager, checker, viewer, prop + drepturi pe unități și secțiuni (`lib/access.ts`, `memberRights`). |
| **Deploy** | GitHub Actions → D1 schema + migrări → Pages. Backup zilnic al D1. Cron (`/api/cron`) prin GitHub, cu Worker-ul Cloudflare pregătit. |
| **Facturare** | Credite preplătite: 1 leu pe unitate pe zi, maib Checkout, perioadă de probă 14 zile, mod doar citire la sold 0. |

### Modulele din prompt față de Espace
| Modul din prompt | Stare | Ce lipsește |
|---|---|---|
| A. Dashboard | 🟡 | „Rezervări” (azi/mâine/7 zile) + Finanțe există. Lipsește un dashboard unic cu grafice: venit pe luni, ocupare, surse, performanța pe unitate. |
| B. Proprietăți | 🟡 | Aproape tot există (poze, paturi, dotări, ore, preț, curățenie, garanție, min/max nopți, arhivă). Lipsesc **statusurile Disponibil / Mentenanță / Inactiv** (doar arhivă) și orașul ca câmp separat. |
| C. Calendar | 🟡 | Timeline RealtyCalendar, tragere pe desktop, filtre, căutare, iCal. Lipsesc **vederile zi / săptămână / lună**, **întinderea barei ca să schimbi datele** și **conflictele verificate pe server**. |
| D. Rezervări | 🟡 | Statusuri azi: cerere / confirmată / anulată (+ plată: neachitat / avans / achitat). Lipsesc **Cazat, Plecat, No-show** și **interzicerea dublei rezervări în baza de date** (azi doar avertisment în ecran). |
| E. CRM oaspeți | 🟡 | Contactele, istoricul, suma totală, unirea duplicatelor, exportul există. Lipsesc **lista neagră** și reutilizarea profilului direct din formularul de rezervare. |
| F. Bani | 🟡 | Încasări în MDL/EUR/USD, avans, garanție, cheltuieli, rapoarte proprietar, profit. Lipsesc **jurnalul de plăți pe rezervare** (plăți separate, cu dată și metodă), **restituirile** și raportul P&L cu cursul afișat. |
| G. Prețuri | ✅/🟡 | Preț pe zi, weekend, sezoane, zile speciale, reducere pentru durată, minim nopți, editare în grup. Lipsesc **last-minute** și sărbătorile ca listă. |
| H. Curățenie | ✅/🟡 | Curățenii automate, atribuire, checklist, poze, istoric. Lipsește statusul „în lucru” vizibil managerului. |
| I. Mentenanță | 🟡 | Sarcini și reparații cu poze și meșteri. Lipsesc **prioritatea** și **costul legat de cheltuieli**. |
| J. Angajați | 🟡 | Rolurile acoperă owner / manager / verificare / vizualizare / menajeră / meșter. Lipsesc **Recepționer** și **Contabil** ca roluri gata făcute. |
| K. Rapoarte | 🟡 | Excel, raport proprietar, facturi PDF. Lipsesc **rapoartele PDF** (rezervări, financiar, curățenii, lunar). |
| L. Notificări | 🟡 | În aplicație, push (web + nativ), email (Resend). SMS și WhatsApp Business lipsesc (au nevoie de conturi plătite). Telegram e scos, prin decizia ta. |
| Integrări | 🟡 | iCal import/export ✅, Google Calendar ✅, Google login ✅ (cere chei), maib ✅. API Airbnb/Booking ⛔ (cer certificare de partener). |
| Multi-tenant + Super Admin | ✅ | Companii, utilizatori, plăți, sănătate, jurnal, mesaje către clienți, suspendare, export, ștergere. **Planurile pe trepte au fost respinse de tine (19.11):** rămâne 1 leu pe unitate pe zi. |
| Teste automate | ❌ | Doar `tools/smoke.ts` (33 de linii). Testele end-to-end le-am rulat local, dar **nu sunt în repo**. |

## 2. Arhitectura propusă
**Recomandare: rămânem pe Cloudflare + D1 și NU rescriem în Next.js + Supabase.**
- Promptul cere stack-ul Next/Supabase doar „dacă e compatibil” și spune „nu distruge funcționalitatea care merge”. Rescrierea ar însemna aproximativ 13.000 de linii refăcute, 57 de tabele migrate, aplicațiile iOS/Android refăcute și luni de muncă înainte de lansare.
- Ce cere promptul se poate face și pe stack-ul actual:
  - **RLS → izolare pe server:** `org_id` vine doar din sesiune. Adaug un test automat care încearcă să citească date dintr-o altă companie.
  - **Dubla rezervare în baza de date:** tabel nou `booking_nights(org_id, unit, night)` cu index UNIQUE, scris în aceeași tranzacție (`db.batch`) cu rezervarea. SQLite garantează atunci că două rezervări nu pot ocupa aceeași noapte, oricine ar trimite cererea.
  - **Tranzacții:** `db.batch` în D1 e atomic.
  - **Validare:** pe server pentru fiecare endpoint (există; se completează unde lipsește).
- Frontend-ul rămâne un singur fișier vanilla. Componentele comune (butoane, foi, tabele) sunt deja clase CSS refolosite.

## 3. Schimbări în baza de date (prima parte)
```sql
-- dubla rezervare imposibilă la nivel de bază de date
CREATE TABLE IF NOT EXISTS booking_nights (
  org_id TEXT NOT NULL, apt TEXT NOT NULL, night TEXT NOT NULL, booking_id TEXT NOT NULL,
  PRIMARY KEY (org_id, apt, night)
);
-- statusuri complete de rezervare
ALTER TABLE bookings ADD COLUMN stage TEXT NOT NULL DEFAULT '';   -- '' | checked_in | checked_out | no_show
-- plăți separate pe rezervare (inclusiv restituiri)
CREATE TABLE IF NOT EXISTS booking_payments (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, booking_id TEXT NOT NULL,
  date TEXT NOT NULL, amount REAL NOT NULL, cur TEXT NOT NULL, method TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'pay',   -- pay | refund | deposit | deposit_back
  note TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
-- statusul unității
-- units din app_config: status = available | maintenance | inactive
-- lista neagră
ALTER TABLE contacts ADD COLUMN blacklist INTEGER NOT NULL DEFAULT 0;
```

## 4. Plan de lucru
| Etapa | Ce | Gata când |
|---|---|---|
| **1 ✅ 06.12** | Cele 7 bugs importante din testul din 06.12 + **dubla rezervare blocată în baza de date** + **testele end-to-end puse în repo** | testele trec în GitHub la fiecare push; nu se poate crea o suprapunere nici prin API |
| 2 | Statusurile Cazat / Plecat / No-show; jurnalul de plăți + restituiri; restul celor 22 de probleme din test | soldul rezervării = Σ plăți − Σ restituiri, testat |
| 3 | Calendarul: vederile zi / săptămână / lună, întinderea barei, statusurile unității (mentenanță/inactiv) în calendar | test pe telefon și desktop |
| 4 | Dashboard unic cu grafice (venit pe luni, ocupare, surse, top unități) din datele reale | cifrele = cele din Finanțe, testat |
| 5 | CRM: lista neagră + alegerea oaspetelui existent în formular; mentenanță cu prioritate și cost; roluri Recepționer / Contabil | drepturile testate pe server |
| 6 | Rapoarte PDF (rezervări, financiar, curățenii, lunar); prețuri last-minute și sărbători | PDF descărcat, cifre verificate |
| 7 | Audit de securitate (izolare, rate limit, încărcări), performanță, documentația de producție | lista finală bifată |

## 5. Riscuri
1. **D1 / SQLite nu are RLS.** Izolarea depinde de cod. Se acoperă cu teste automate de izolare și cu o regulă de review (`org_id` mereu din sesiune).
2. **Rezervările vechi suprapuse** (din iCal sau introduse manual) ar bloca migrarea indexului UNIQUE. Le găsesc și le raportez înainte, iar cele din iCal rămân marcate „conflict”, nu respinse.
3. **Importul iCal** poate aduce o rezervare peste una existentă. Ea trebuie primită și semnalată (Airbnb a vândut deja noaptea), nu aruncată.
4. **`app.html` e un singur fișier mare.** Modificările paralele (Cursor + Claude) au pierdut deja cod la unire pe 18.10. Se lucrează pe o singură ramură.
5. **Chei lipsă:** Resend (emailuri), dreptul Cloudflare pentru cron-ul la 5 minute, APNs/FCM. Fără ele, funcțiile există, dar nu livrează.
6. **Planurile de abonament** cerute de prompt contrazic decizia ta (1 leu pe unitate pe zi). Rămâne decizia ta.

## 6. Etapa 1, în detaliu
1. `booking_nights` + scriere atomică la creare, modificare, mutare, anulare și ștergere; răspuns 409 „taken” cu numele rezervării în conflict; iCal: rezervarea intră și primește marcajul conflict.
2. Bugs din test: lista de curățenie tradusă; notificările se deschid; cererile apar în „Rezervări”; câmpul de preț lat; notificarea de plată tradusă; „Ocupare” în loc de „Se încarcă”; media prețului pe noapte corectă.
3. `tests/e2e/`: flux complet de companie nouă, izolare între 2 companii, dubla rezervare respinsă prin API, sold 0. Rulate în GitHub Actions înainte de deploy.

### Etapa 1: ce s-a făcut (06.12)
- **Dubla rezervare e refuzată în baza de date** (`lib/clash.ts`): verificarea și scrierea sunt o singură instrucțiune SQL (`INSERT … SELECT … WHERE NOT EXISTS`, `UPDATE … AND NOT EXISTS`), deci nici două cereri trimise în aceeași clipă nu trec amândouă. Acoperă rezervarea manuală, mutarea în calendar, cererea de pe pagina publică și cererea din ofertă. Unitățile legate (apartament ↔ camere) se blochează reciproc.
  - Owner-ul sau managerul poate face supra-rezervare cu bună știință („Salvează oricum”), iar ea se scrie în istoric (`overbook`).
  - Importul iCal rămâne neblocat: Airbnb sau Booking au vândut deja noaptea.
  - Paturile din dormitoare (hostel) se verifică după numărul de paturi, în cod, nu prin această regulă.
  - Diferență față de calendar: aceeași unitate cu aceeași zi de sosire e acum conflict. Calendarul tolerează perechile vechi ca „sosire repetată”, dar perechile noi sunt refuzate.
- **Teste automate în repo:** `tests/api.test.mjs` (27 de verificări: înregistrare, suprapuneri, cursa a 6 cereri simultane, unități legate, mutare, anulare, supra-rezervare, izolarea între companii, sesiuni false) + `tools/smoke.ts` (traduceri). Rulează în GitHub înainte de fiecare deploy; dacă pică, nu se publică nimic.
- **Problemele A1–A7 din testul din 06.12 sunt reparate:**
  - lista de curățenie e în limba menajerei;
  - notificările se deschid la atingere;
  - cererile apar sus în „Rezervări”, cu Confirmă / Respinge;
  - câmpul de preț e lat;
  - notificarea de plată e tradusă;
  - „Ocupare” e corect;
  - prețul mediu pe noapte se calculează din valoarea nopților vândute.
