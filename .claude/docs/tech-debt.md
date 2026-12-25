# Tech Debt

This file tracks code that violates current conventions but is not urgent enough to fix immediately. Claude Code appends new entries here automatically when encountered during work. Items are grouped by category, with priority and complexity to help with planning.

**Priority:** hoch (every release), mittel (when area is touched), tief (when time allows)
**Complexity:** klein (< 30 min, isolated change), mittel (1–3h, multiple files), gross (half day+, cross-cutting, needs thorough testing)

---

## Enums

Numeric TypeScript enums that need conversion to string enums matching PostgreSQL ENUM labels. See `database-and-supabase.md` for the target convention.

- **`MaterialType`** in `src/components/Material/material.types.ts` / `MaterialRepository.ts` — Uses numeric values (`none = 0, consumable = 1, usage = 2`). Convert to string enum, delete `MATERIAL_TYPE_TO_DB` / `MATERIAL_TYPE_FROM_DB` lookup maps, simplify `toRow()` / `toDomain()` to direct pass-through. Update `MaterialRow.type` and `MaterialDomain.type` types.
  **Priorität:** mittel · **Komplexität:** mittel

- **`Allergen` + `Diet`** in `src/components/Product/product.types.ts` / `ProductRepository.ts` — Uses numeric values. Convert to string enums, delete lookup maps, simplify `toRow()` / `toDomain()`, update `ProductRow` and `ProductDomain` types. Note: `Allergen.None` was a sentinel for "empty array" — after conversion, rely on empty array instead.
  **Priorität:** mittel · **Komplexität:** mittel

- **`EventTabs`** in `src/components/Event/Event/event.tsx` — Uses implicit numeric values (`menuplan = 0, quantityCalculation = 1, …`). Convert to string enum per project conventions. Currently used as MUI `<Tabs>` value and in multiple `useEffect` comparisons.
  **Priorität:** tief · **Komplexität:** mittel

- **`MenuType`** in `src/components/Recipe/recipe.class.ts` — Numerischer Enum, braucht String-Konvertierung für PostgreSQL ENUM. Betrifft ~15 Dateien + Repository-Mapping.
  **Priorität:** mittel · **Komplexität:** mittel

## Missing DB Functions

- **`increment_field` RPC** — `BaseRepository.increment()` calls `rpc("increment_field", {...})` but no migration creates this function. Any code path calling `BaseRepository.increment()` will fail at runtime. Create migration with allowlist guard (see `security-guidelines.md` for pattern). Add tables to allowlist as needed. **Stand 2026-12-23:** Kein Code ruft `increment()`/`incrementFields()` auf; die beiden Methoden löschen statt die Funktion anzulegen.
  **Priorität:** hoch · **Komplexität:** klein

## Security / Auth

- **`payment-webhook` prüft Fehler beim Bestätigen nicht** (gefunden beim Security-Review Story 10.7, 2026-11-02) — `supabase/volumes/functions/payment-webhook/index.ts:299-313` ignoriert Fehler von `generate_donation_receipt_number` und vom Update auf `donations`. Zeigt die Sequenz auf eine schon vergebene Nummer (lokal so vorgefunden), lehnt `donations_receipt_number_key` das Update ab: Die Spende bleibt `pending`, obwohl bezahlt, ohne Fehlermeldung. Fix liegt auf Branch `fix/bugfixes-after-abrechnung` (2026-11-02); Sequenz auf TEST und PROD geprüft, aktuell unkritisch. Eintrag nach dem Merge entfernen. **Stand 2026-12-23:** auf `develop` behoben (`confirmDonation` mit Tests), Eintrag löschen.
  **Priorität:** hoch · **Komplexität:** klein

- **Signierte Beleg-Links können in Sentry landen** (gefunden beim Security-Review Story 10.0, 2026-11-01) — `fetch` auf `/object/sign/receipts/…?token=…` kann als Breadcrumb oder Span in Sentry erscheinen. Die Links gelten nur 5 Minuten. **Vermutlich durch Sentry 11 gelöst (2026-11-06, #244):** Das SDK filtert URL-Parameter, deren Name `token` enthält, standardmässig (`dataCollection.urlQueryParams`, Liste `SENSITIVE_KEY_SNIPPETS` in `@sentry/core`), und zwar in Fetch-/XHR-Breadcrumbs, Fetch-Spans und damit auch in den Netzwerk-Einträgen des Replays. Offen: nach dem Merge von #261 auf TEST einen Beleg öffnen und im Event/Trace prüfen, dass `token=[Filtered]` steht; dann Eintrag löschen.
  **Priorität:** tief · **Komplexität:** klein

- **`signIn.tsx` `setTimeout` delay** — 1× hardcoded `setTimeout(resolve, 2000)` wartet, bis der Auth-Context die Session übernommen hat. Richtiger Fix erfordert ein "ready"-Signal im Auth-Context oder `onAuthStateChange`-Subscription.
  **Priorität:** mittel · **Komplexität:** mittel

- **`authUserContext.tsx` — Cache-Validierung akzeptiert leere `uid` und kein `loading`-Flag** — `isValidCachedAuthUser` (Zeile ~49) prüft nur `typeof obj.uid === "string"`, nicht dass `uid` nicht-leer ist. Der Context hat ausserdem kein `loading`/`isLoading`-Flag — `null` bedeutet laut Kommentar sowohl "ausgeloggt" als auch "lädt noch". Konsumenten prüfen fast überall nur `if (!authUser) return`, was einen (theoretisch) korrupten Cache-Eintrag mit `uid: ""` als vollständig eingeloggt behandeln würde. Zusätzlich fehlt ein try/catch um `JSON.parse` beim Cache-Lesen (Initializer Zeile ~78 und Listener Zeile ~124). Kein aktiver Schreibpfad gefunden, der `uid: ""` erzeugt (Stand 2026-08-24) — daher nicht akut, aber als Verteidigungslinie sinnvoll: `isValidCachedAuthUser` um Non-Empty-Check ergänzen, `JSON.parse` absichern, echtes `loading`-Flag einführen.
  **Priorität:** mittel · **Komplexität:** klein

- **HTTPS-Erzwingung: HSTS fehlt noch, `API_EXTERNAL_URL` prüfen** (CHUCHIPIRAT-HW, 2026-09-28) — `http://chuchipirat.ch` lieferte `200` ohne Redirect. Über HTTP ist die Seite kein *Secure Context*, `crypto.randomUUID()` (30 Aufrufe in 11 Dateien) ist dort `undefined` → `new Recipe()` crashte die ganze Rezeptseite; ausserdem wäre der Seiteninhalt per MITM manipulierbar. Gefixt über Cloudflare **"Always Use HTTPS"** (Zonen-Einstellung, im Dashboard aktiviert; verifiziert: `chuchipirat.ch`, `api.`, `test.`, `api-test.` antworten auf HTTP mit `301` → HTTPS, Pfad bleibt erhalten). Kein Code-Fix, da die App nach dem Redirect nie mehr unsicher läuft. Offen:
  1. **HSTS** in Cloudflare aktivieren — schrittweise mit kurzem `max-age` (1 Tag → 1 Woche → 6 Monate), vorerst **ohne** `includeSubDomains`/Preload (Browser merken sich HSTS für die ganze `max-age`, nicht remote rückgängig zu machen). Bisher sendet `https://chuchipirat.ch` keinen `Strict-Transport-Security`-Header.
  2. **Server-`.env` prüfen:** `supabase/.env.example` enthält `API_EXTERNAL_URL=http://…` und `SERVICE_URL_SUPABASEKONG=http://…`. Steht das auf TEST/PROD ebenso, baut GoTrue Bestätigungs-/Reset-Links und Storage-URLs mit `http://`. Funktioniert dank Redirect (alles GET), sollte aber `https://` sein; `.env.example` entsprechend korrigieren.
  3. Optional (nur falls HTTPS je wieder fehlen könnte): `generateUuid()`-Helper mit `crypto.getRandomValues`-Fallback statt direktem `crypto.randomUUID()` — deckt auch iOS < 15.4 ab.
  **Priorität:** mittel · **Komplexität:** klein

- **Supabase-Default-Privileges: `anon` hat `ALL` auf allen `public`-Tabellen** (gefunden bei Story 5.1, 2026-10-09, lokal auf `supabase-db-test`) — `20260401000007_grants_indexes.sql` Abschnitt "Default Privileges – prevent future anon grants" **vergibt** nur zusätzliche Rechte an `authenticated`/`service_role`, entzieht `anon` aber nichts. Die Supabase-eigenen Einträge in `pg_default_acl` (für `postgres` und `supabase_admin`) geben `anon` **und** `authenticated` weiterhin `arwdDxtm` (= `ALL` inkl. `TRUNCATE`) auf jede neue Tabelle. Beleg: `information_schema.role_table_grants` für `donations` zeigt `anon` mit `DELETE,INSERT,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE`. Daten sind trotzdem geschützt, weil RLS überall aktiv ist und keine anon-Policies existieren (anon sieht 0 Zeilen, Schreiben scheitert an RLS) — es fehlt aber die zweite Verteidigungslinie, die der Kommentar verspricht, und ein vergessenes `ENABLE ROW LEVEL SECURITY` wäre sofort öffentlich les- und schreibbar. Fix: neue Migration mit `ALTER DEFAULT PRIVILEGES FOR ROLE postgres|supabase_admin IN SCHEMA public REVOKE ALL ON TABLES FROM anon` (+ `TRUNCATE`/`REFERENCES`/`TRIGGER` von `authenticated`), plus `REVOKE … FROM anon` auf allen bestehenden Tabellen ausser den bewusst öffentlichen (`global_settings`, `system_messages`, ggf. weitere — vorher alle anon-Zugriffe der App inventarisieren). Auf TEST verifizieren, ob dort derselbe Zustand herrscht (PROD nicht anfassen). Neue Tabellen bis dahin selbst mit `REVOKE ALL … FROM anon, authenticated` + gezieltem `GRANT` anlegen (so gemacht in `20261009000001_add_user_payment_details.sql`).
  **Priorität:** mittel · **Komplexität:** mittel

- **`userPaymentDetailsCard.tsx:152` — Speicherfehler roh an Sentry** (gefunden bei Story 7.4, 2026-10-25) — `Sentry.captureException(error)` schickt den Supabase-Fehler unverändert. Lehnt ein CHECK-Constraint die Zeile ab, trägt `error.details` sie mit («Failing row contains (…, IBAN)»), also Adresse und IBAN. Praktisch selten, weil vorher `validatePaymentDetails` + `normalize` laufen. Fix wie in `Report/useOwnPaymentDetails.ts`: nur `new Error(toError(error).message)` melden (auch nicht `toError(error)`, das hängt den Rohfehler als `cause` an).
  **Priorität:** mittel · **Komplexität:** klein

- **Belege im öffentlichen `media`-Bucket** (gefunden beim Security-Review Story 8.4, 2026-10-31) — Belege liegen unter `events/<eventUid>/expenses/<expenseUid>.<ext>` im **öffentlichen** Bucket und werden per `getPublicUrl` geladen (Anzeige, PDF, ZIP). Wer beide UUIDs kennt, liest den Beleg ohne Login. Belege können Namen, Adressen oder Kartenendziffern zeigen. Die UUIDs sind kaum zu erraten, darum kein akutes Loch. Besser: privater Bucket bzw. SELECT-Policy mit `is_event_cook` und signierte URLs; dann `handleGetAttachmentUrl` (`expenseTracking.tsx`) auf `createSignedUrl` umstellen (async, betrifft Vorschau, PDF und ZIP). Wird in Epic 10 (Story 10.0) behoben.
  **Priorität:** mittel · **Komplexität:** gross

- **`authenticateCronRequest` prüft die JWT-Signatur nicht** (gefunden beim Security-Review Story 9.4, 2026-11-01) — `supabase/volumes/functions/_shared/cronJobHelper.ts:70` dekodiert das Token nur und vertraut `role`. Geprüft wird die Signatur nur in `functions/main/index.ts` bei `VERIFY_JWT=true`; `.env.example` setzt `FUNCTIONS_VERIFY_JWT=false`. Ist das auf einer Umgebung aus, kann ein gefälschtes Token alle Cron-Funktionen auslösen. Auf TEST und PROD am 2026-11-01 geprüft: `false`. Das Flag muss aus bleiben, weil `payment-webhook` und `unsubscribe-newsletter` ohne JWT aufgerufen werden. Fix liegt auf Branch `fix/bugfixes-after-abrechnung`; Eintrag nach dem Merge entfernen. **Stand 2026-12-23:** auf `develop` behoben (`jose.jwtVerify`), Eintrag löschen.
  **Priorität:** hoch · **Komplexität:** klein

- **`created_by` beim Einfügen frei wählbar** (gefunden bei Product Matching 1.1, 2026-11-08) — Die INSERT-Policies von `products`, `materials`, `recipes` und `events` (`20260401000006_rls_policies.sql` Z. 75, 84, 136, 194) prüfen nur `auth.uid() IS NOT NULL`. Der Default `auth.uid()` greift nur, wenn die Spalte fehlt; wer `created_by` mitschickt, kann eine fremde UUID eintragen (kein Trigger überschreibt sie). Bei `recipes` hängt das Bearbeitungsrecht an `created_by`. Fix: neue Migration mit `WITH CHECK (created_by = (SELECT auth.uid()))` bzw. `BEFORE INSERT`-Trigger, der `created_by` setzt; vorher prüfen, ob Admin-Funktionen (Zusammenführen, Import) bewusst fremde `created_by` schreiben. **In Arbeit:** Branch `fix/created-by-on-insert` (Plan in `.claude/tasks/Tech Debt/`); Eintrag nach dem Merge entfernen.
  **Priorität:** mittel · **Komplexität:** klein

- **Anlegen-Protokoll vertraut dem Client** (Security-Review Product Matching Epic 1, 2026-11-08, bewusst akzeptiert) — `item_creation_logs` (`20261107000001_add_item_creation_logs.sql`): (1) Kein Mengen-Limit pro Person; wer die API direkt aufruft, kann viele kleine Zeilen schreiben. Grösse pro Zeile ist seit `20261108000001_limit_item_creation_logs.sql` begrenzt. (2) `result_product_id`/`result_material_id` nehmen jede bestehende ID an, auch solche, die nichts mit dem Vorgang zu tun haben; nichts wird preisgegeben (Produkte/Materialien sind für alle Angemeldeten lesbar), aber die Auswertung kann verfälscht werden. Wie bei `created_by` oben: Ehrlichkeit des Clients. Fix bei Bedarf: Mengen-Limit per `BEFORE INSERT`-Trigger (z.B. max. N Zeilen pro Person und Stunde); in der Auswertung Ausreisser pro `created_by` erkennen. Aufräum-Job (Anonymisierung nach 2 Jahren) begrenzt das Wachstum ohnehin.
- **`created_by` beim Ändern frei wählbar** (Security-Review Product Matching Epic 3, 2026-11-22, Priorität tief, Komplexität klein) — Die UPDATE-Policy `product_name_words_update` (`20261114000001_add_product_name_words.sql`) prüft im `WITH CHECK` nur die Rolle; wer die API direkt aufruft, kann `created_by`, `created_at` oder `id` eines Worts umschreiben (`updated_by`/`updated_at` setzt der Trigger). Nur Admins und Community-Leader dürfen ändern, die App schickt diese Felder nie. Gleiches Muster bei anderen Tabellen mit Audit-Spalten. Fix projektweit: ein `BEFORE UPDATE`-Trigger, der `created_by`/`created_at` unveränderlich hält, statt jede Policy einzeln zu erweitern.
- **`normalize_name` für `PUBLIC` ausführbar** (Security-Review Product Matching Epic 3, 2026-11-22, Priorität tief, Komplexität klein) — Die Funktion hat kein `REVOKE EXECUTE … FROM PUBLIC`, also kann auch `anon` sie aufrufen. Sie liest keine Daten und ist rein, darum ohne Risiko. Bei der nächsten Rechte-Bereinigung (siehe Default-Privileges oben) mit `REVOKE … FROM PUBLIC, anon` + `GRANT … TO authenticated` mitnehmen. Hinweis dazu: Ändern sich DB-Locale oder ICU-Version, müssen die Indizes auf `normalize_name` neu aufgebaut werden (steht im Kommentar der Funktion).
  **Priorität:** tief · **Komplexität:** klein

## Performance

- **`event.tsx` — Hauptthread-Blockierung beim initialen Laden (CHUCHIPIRAT-AD)** — Sentry meldet "Degraded UI Performance": Hauptthread beim Navigieren zu `/event/*` bis zu 1.27s blockiert (7× seit 2026-06-09, 0 betroffene Nutzer, AI-detected, keine Regression). Ursache: ~14 unabhängige `useEffect`-Hooks in `event.tsx` laden Event-Daten separat und feuern beim initialen Laden ~13 parallele Requests; jeder `dispatch()` in den gemeinsamen Reducer re-rendert den kompletten 2'557-Zeilen-Baum inkl. des aktiven Tab-Panels (`MenuplanPage` als Default), da weder die Tab-Seiten (`MenuplanPage`, `EventShoppingListPage`, `EventMaterialListPage`, `EventUsedRecipesPage`, `EventGroupConfigurationPage`) noch die an sie durchgereichten Callback-Props (`onMenuplanUpdate`, `onRecipeUpdate`, `fetchMissingData`, `onMasterdataCreate` u.a.) memoisiert sind (`React.memo`/`useCallback`) — ~13 volle Re-Renders in <2s ergeben plausibel die gemeldeten Long-Animation-Frames. Fix: aktives Tab-Panel mit `React.memo` umschliessen und die an es durchgereichten Funktions-Props mit `useCallback` stabilisieren (analog zu bereits memoisierten Komponenten wie `MealPlanPanel`, `HomeOngoingEventSection`). Bewusst nicht sofort angegangen (2026-09-18) — Risiko/Aufwand in dieser zentralen, business-kritischen Datei steht in keinem Verhältnis zum Impact (0 betroffene Nutzer). Hängt mit dem bestehenden Split-Eintrag für `event.tsx` weiter unten zusammen — eine Aufteilung in Tab-Komponenten würde die Memoisierung natürlich mit sich bringen.
  **Priorität:** tief · **Komplexität:** mittel (Scoped: nur `MenuplanPage` + 4 Callbacks) bis gross (alle Tab-Panels)

- **Recipe loading: 5 parallel queries** — `recipe.tsx` and `recipe.edit.tsx` load a recipe via 4–5 separate parallel Supabase queries, plus a full products list just for name resolution. Refactor to use PostgREST embedded resources (single query with joins). Add `RecipeFullRow` interface, `getRecipeFull(id)` to `RecipeRepository`, `Recipe.fromFullRow()` factory method. Remove `getAllProducts()` workaround. See `database-and-supabase.md` for PostgREST embedded resource syntax.
  **Priorität:** mittel · **Komplexität:** gross

- **`BaseRepository.findMany()` — keine Pagination über PostgREST `db-max-rows` hinaus** — PostgREST begrenzt jede unpaginierte Anfrage serverseitig auf `db-max-rows` (aktuell 1000, siehe `supabase/config.toml` bzw. `PGRST_DB_MAX_ROWS` in den Docker-Compose-Dateien). `findMany()` reicht diese Begrenzung unverändert durch und schneidet Ergebnisse oberhalb der Grenze **stillschweigend** ab — kein Fehler, einfach fehlende Zeilen. Bereits behoben (eigene `fetchXPage()`-Helper mit `.range()`-Pagination statt unpaginiertem `.select()`): `ProductRepository.getAllProducts()`, `MaterialRepository.getAllMaterials()`, `FeedRepository.getAllFeeds()`, `UserRepository.findOverview()`, `EventRepository.getAllEventsShort()`, `DonationRepository.getAllDonations()` (2026-07-21, live in Feed-Übersicht aufgefallen — siehe [[FD-004]]), sowie `RecipeRepository.getAllRecipeShorts()`, `getAllPublicRecipeShorts()` und `getPrivateRecipeShortsForUser()` (2026-07-21, gemeinsamer `fetchAllRecipeShortRows()`-Helper — `getAllRecipeShorts()` war das riskanteste, da völlig ungefiltert über alle Rezepte aller User). Vollständiger Audit aller DataGrid-Seiten am 2026-07-21 durchgeführt: `overviewMailbox.tsx` (`MailLogRepository.getAll(limit)`) und `cronJobs.tsx` (`CronJobLogRepository.getAll/getByJobName(limit)`) sind sicher (expliziter `.limit()` unter 1000). `systemMessageOverview.tsx` (`SystemMessageRepository.getMessages()` via generisches `findMany()`) ist unpaginiert, aber unkritisch (Ankündigungstabelle, real nie über wenige Dutzend Zeilen). Noch nicht gefixt, da deutlich geringeres Risiko (durch Suchbegriff/Ersteller/Event bereits eingeschränkt, in der Praxis kleine Ergebnismengen): `RecipeRepository.searchByName()`, `searchByRecipeId()`, `searchByCreatorId()`, `searchByCreatorIds()`, `getVariantShortsForEvent()`. Eine generische Lösung direkt in `findMany()` wäre möglich, wurde aber bewusst vermieden, um den Blast-Radius klein zu halten (betrifft 15+ Repositories, die `findMany()` nutzen) — bei neuen Overview-/Listen-Seiten für potenziell grosse Tabellen weiterhin auf dieses Pattern prüfen.
  **Priorität:** mittel · **Komplexität:** mittel (pro betroffenem Repository klein, aber Audit über alle `findMany()`-Aufrufer nötig)

- **Ausgaben-Liste bei > 1000 Zeilen abgeschnitten** — `ExpenseRepository.getExpensesForEvent()` und `BudgetRepository.getBudgetsForEvent()` nutzen `findMany()` ohne eigene Pagination (siehe Eintrag oben). Hat ein Anlass mehr als 1000 Budgets oder Ausgaben, werden die überzähligen Zeilen stillschweigend nicht geladen und fehlen entsprechend in Summen und Fortschrittsanzeige. In der Praxis unkritisch (ein Lager hat Hunderte, nicht Tausende Ausgaben).
  **Priorität:** tief · **Komplexität:** klein

## Storage / Caching

- **`cover.jpg` (Event) und Profilbilder vermutlich vom gleichen Stale-Cache-Bug betroffen wie Ausgaben-Belege** — `StorageRepository.upload()` setzte bis zur Behebung für Ausgaben-Belege (Story 4.3) nirgends `cacheControl`, wodurch der Supabase-Client den Standardwert `"3600"` (`Cache-Control: max-age=3600`) setzt — eine Stunde lang cachen Browser **und** die Supabase-CDN die Antwort derselben URL. `EventStorageRepository`/`UserStorageRepository` laden Bild-Ersetzungen immer unter demselben, fixen Pfad hoch (`<eventId>/cover.jpg` bzw. Profilbild-Pfad, `upsert: true`) — beim Ersetzen bleibt die URL identisch, wodurch ein Browser/die CDN bis zu eine Stunde lang das **alte** Bild ausliefert, obwohl in Storage bereits das neue liegt. Konkret beobachtet und behoben für Ausgaben-Belege (derselbe Pfad-Wiederverwendungs-Mechanismus) — für Cover- und Profilbilder nicht verifiziert, aber aus Code-Analyse hochwahrscheinlich derselbe Bug. Fix wäre identisch: `cacheControl: "0"` bei den jeweiligen `upload()`-Aufrufen übergeben (`StorageRepository.upload()` hat den Parameter bereits, aktuell nur für `ExpenseStorageRepository`-Uploads genutzt).
  **Priorität:** tief · **Komplexität:** klein

## Bundle Size

Identifiziert via Sentry Bundle Size Analysis (Build vom 13.04.2026). Die grössten Chunks bieten das meiste Optimierungspotenzial.

- **Startladung → Issue #255** (2026-11-06) — Der frühere Eintrag «`index.js` 2.6 MB» ist in #255 aufgegangen (Bundle-Splitting, gemessen aus `build/index.html`). Stand nach #244: 66 Dateien, 2850 KB (gzip 1112). Ideen dort, unter anderem: Sentry-Replay/-Feedback nachladen (Sentry 11 kam mit +219 KB) und die zxcvbn-Wörterbücher erst bei Registrierung/Passwortwechsel laden.
  **Priorität:** mittel · **Komplexität:** gross

- **`pdfUtils.js` — 2.5 MB (gzip: 758 KB)** — `@react-pdf/renderer` ist sehr gross. Wird nur für Spendenquittung und Rezept-PDF benötigt. Bereits lazy-loaded (eigener Chunk), aber die Bibliothek selbst ist schwer. Alternative: Server-side PDF-Generierung via Edge Function (z.B. mit `jsPDF` oder Puppeteer). Oder: akzeptieren, da nur bei PDF-Download geladen.
  **Priorität:** tief · **Komplexität:** gross

- **`RichTextEditor.js` — 400 KB (gzip: 129 KB)** — TipTap/ProseMirror Editor. Nur auf der Rezept-Bearbeitungsseite benötigt. Bereits lazy-loaded. Optimierung: prüfen ob alle TipTap-Extensions nötig sind, unnötige entfernen.
  **Priorität:** tief · **Komplexität:** mittel

- **`deDE.js` — 345 KB (gzip: 104 KB)** — MUI DataGrid Deutsch-Lokalisierung. Wird für Admin-Übersichtsseiten verwendet. Bereits lazy-loaded. Kaum optimierbar (MUI-intern).
  **Priorität:** tief · **Komplexität:** klein

- **`event.js` — 227 KB (gzip: 62 KB)** — Event-Seite (Menuplan, Listen, Gruppenconfig) ist die grösste Einzelseite. Könnte in Sub-Tabs aufgeteilt werden (Tab-basiertes Code-Splitting).
  **Priorität:** mittel · **Komplexität:** gross

## Error Handling

_(Claude Code: append entries here when you encounter `console.log` / `console.error` used instead of Sentry, missing error boundaries, or swallowed errors.)_

- **Anlass kopieren prüft das Bild nicht** (`src/components/Event/Event/CopyEventDialog.tsx`, `handlePhotoChange` ~l.268) — Übernimmt jede Datei ohne Prüfung von Typ, Grösse und Lesbarkeit. Ein unlesbares Bild scheitert erst in `handleSubmit` beim `resizeImage`. Der Erstellungsassistent (`eventInfo.tsx`, `EventImageSection`) prüft seit 2.1.1 alle drei (CHUCHIPIRAT-JG, `canDecodeImage`). Gleiche Prüfung hier übernehmen. Priorität: mittel, Komplexität: klein.
- **DAL wirft rohe Nicht-`Error`-Objekte** — `BaseRepository.findById()` / `findMany()` / `create()` etc. reichen das Supabase-`error`-Objekt (`{code, details, hint, message}`) via `if (error) throw error` unverändert weiter. Aufrufer, die es an `Sentry.captureException()` geben, erzeugen unbrauchbare Gruppen ("Object captured as exception with keys ..."). Aktuell wird das an einer Stelle (`globalSettingsContext.tsx`) über `toError()` aus `src/utils/errorUtils.ts` normalisiert. Langfristig sollte die Normalisierung zentral in `BaseRepository` passieren (einmal `throw toError(error)` statt an jeder der ~263 `captureException`-Aufrufstellen). Gleiches gilt für `isTransientNetworkError()`: vorübergehende `Failed to fetch`-Fehler aus Hintergrund-Polls (`Home.tsx:806/1033`, weitere) sollten dort ebenfalls nicht nach Sentry.
  `DonationRepository` wurde am 2026-09-18 gefixt (CHUCHIPIRAT-FY: alle 9 `catch`-Blöcke filtern jetzt via `isTransientNetworkError()`/`isMissingSessionError()`, bevor sie an Sentry melden — Rohobjekt wird weiterhin ungefiltert geworfen). Ausnahme `getEventDonations()`: meldet nicht selbst, sondern wirft nur — die Aufrufer (`eventInfo.tsx`) melden mit Kontext und filtern selbst, sonst entstand pro Fehler ein doppelter Sentry-Eintrag. `MaterialListRepository` sowie die Hintergrund-Polls in `Home.tsx` (Bereitschafts-Checkliste, «Läuft gerade») am 2026-09-28 gleich gefixt (CHUCHIPIRAT-HS; im Repository via privatem `reportUnexpectedError()`). `MenuplanRepository` (alle 5 Stellen) sowie der Speicher-`catch` in `event.tsx` `onMenuplanUpdate` am 2026-09-28 auf `captureUnexpectedError` umgestellt (CHUCHIPIRAT-H8). Noch offen mit demselben unbedingten `Sentry.captureException(error)`-Muster: `RequestRepository`, `RecipeCommentRepository`, `RequestCommentRepository`. Seit CHUCHIPIRAT-HX (2026-09-28) gibt es dafür `captureUnexpectedError(error, extra?)` in `src/utils/errorUtils.ts` (Filter + `toError` in einem Aufruf; genutzt in `recipe.view.tsx` und `MaterialListRepository`). Die übrigen ~26 inline ausgeschriebenen `if (!isTransientNetworkError(e) && !isMissingSessionError(e)) Sentry.captureException(...)`-Guards (ca. 20 Dateien) bei Gelegenheit darauf umstellen — nicht als eigener Sweep, sondern wenn die Datei ohnehin angefasst wird.
  **Priorität:** tief · **Komplexität:** mittel

- **Kein flächendeckender `isUuid()`-Guard vor `.eq("*_uid"/"user_id", …)`** — Aus veralteten localStorage-Caches oder Links kann eine Firebase-UID als ID durchsickern und löst dann Postgres `22P02` ("invalid input syntax for type uuid") aus. Root Cause für `authUser.uid` ist per `isValidCachedAuthUser` (`authUserContext.tsx`) gefixt; als Defense-in-depth haben `EventRepository.getAllEventsForUser`, `EventRepository.getEvent` (2026-09-18, CHUCHIPIRAT-BF — veralteter `/event/<firebase-uid>`-Link führte zu einem 406 von PostgREST statt der erwarteten "nicht gefunden"-Meldung) und `DonationRepository.getMyDonations` einen `isUuid()`-Guard (`src/utils/uuid.ts`). Noch offen: ein Audit aller weiteren Repository-Methoden, die eine User-/Objekt-UID direkt in `.eq()` / `.in()` gegen eine `uuid`-Spalte reichen (z.B. `RecipeRepository.searchByCreatorId(s)`, diverse `*_uid`-Filter), und ggf. dort denselben Guard ergänzen.
  **Priorität:** tief · **Komplexität:** klein

- **`catch { Sentry.captureException(error); throw error; }`-Doppelmeldung in Repositories** — Etliche Repository-Methoden fangen den Fehler nur, um ihn zu melden, und werfen ihn dann weiter — der Aufrufer meldet ihn ein zweites (bei `insertFeed` → `getFeedById` sogar ein drittes) Mal. `FeedRepository` wurde bereinigt (meldet nicht mehr selbst; Aktivitäts-Feeds laufen über `postActivityFeed`, `src/components/Shared/feedActivity.ts`). `DonationRepository.getEventDonations()` wurde bereinigt (2026-09-05, im Zuge von Issue #86 / Epic 0.1 — meldet nicht mehr selbst; beide Aufrufer `eventInfo.tsx` und `expenseTracking.tsx` melden in der aufrufenden Schicht). Gleiches Muster noch in den übrigen `DonationRepository`-Methoden (`getMyDonations`, `getAllDonations` u.a.) sowie in `MaterialListRepository` und `MenuplanRepository` (seit CHUCHIPIRAT-HS/-H8 immerhin gefiltert; beim Menüplan-Speichern meldet ein echter Fehler weiterhin bis zu 3× — Repository, `onMenuplanUpdate`, `GENERIC_ERROR`-Reducer), `RequestRepository`, `RecipeRepository` u.a. Sweep: Die Repository-Schicht meldet nicht selbst an Sentry — sie normalisiert höchstens via `toError()` und wirft; die aufrufende Schicht entscheidet über die Meldung.
  **Priorität:** tief · **Komplexität:** mittel

- **Gleiche Doppelmeldung, aber component-seitig in `event.tsx`** (entdeckt 2026-09-18 bei CHUCHIPIRAT-HE) — ca. 10 der ~20 `dispatch(GENERIC_ERROR)`-Aufrufstellen rufen direkt davor bereits selbst `Sentry.captureException(error)` auf (z.B. Zeilen ~1081, ~1132, ~1213, ~1262, ~1484, ~1551, ~1610, ~1722, ~1856, ~2183) — der zentrale `GENERIC_ERROR`-Reducer-Fall (Zeile ~820) meldet danach **denselben** Fehler ein zweites Mal. Der Reducer-Fall selbst filtert seit CHUCHIPIRAT-HE bereits `isTransientNetworkError`/`isMissingSessionError`/`FieldValidationError` heraus — für alle anderen (echten) Fehler bleibt die Doppelmeldung aber bestehen. Nicht in diesem Zug behoben, da >10 Stellen in der grössten/kritischsten Datei der App und pro Stelle geprüft werden muss, ob der individuelle `Sentry.captureException`-Aufruf zusätzlichen Kontext (`extra: {...}`) trägt, der beim Entfernen verloren ginge (dann müsste dieser Kontext stattdessen in den `GENERIC_ERROR`-Payload wandern statt die Stelle einfach zu löschen).
  **Priorität:** tief · **Komplexität:** mittel

- **Unbehandelte Promise-Rejections per Lint verhindern** (2026-09-28, CHUCHIPIRAT-FV) — Ein einmaliger Sweep mit `@typescript-eslint/no-floating-promises` + `no-misused-promises` (typed linting) fand 233 Treffer, davon 7 echte Lücken (alle behoben) und 2 theoretische (`authUserContext.tsx` `getSession().then` ohne catch — rejected nur beim bereits ignorierten Web-Locks-Timeout; `event.tsx` `onEventSaveChanges` wirft Nicht-Validierungsfehler aus einer synchronen Prüfung weiter). Die übrigen sind Fehlalarme: v.a. 68× `navigate()` (react-router v7 typisiert es als `void | Promise<void>`, unter `BrowserRouter` aber synchron), `await customDialog()` (rejected nie), `removeChannel()` (resolved immer), async-Handler mit vollständigem try/catch. Damit neue Lücken nicht wieder als nicht lokalisierbare UnhandledRejection in Sentry landen: beide Regeln dauerhaft aktivieren (`parserOptions.project` nötig; `navigate`-Aufrufe mit `void` markieren oder per Regel-Option ausnehmen).
  **Priorität:** mittel · **Komplexität:** mittel

- **`src/sentryOptions.ts` — Sentry-Filter für Web-Locks-Timeouts vermutlich tot** (bis Sentry 11 in `src/index.jsx`) (gefunden beim Supabase-Update auf 2.119, 2026-11-04) — `ignoreErrors` enthält `/Navigator LockManager lock .* timed out/` für `@supabase/auth-js`. Seit supabase-js 2.107 nutzt Auth standardmässig keinen `navigator.locks`-Mutex mehr (wir setzen keine eigene `lock`-Option), der Fehler sollte also nicht mehr entstehen. Ebenso ist der `setTimeout(0)`-Umweg in `authUserContext.tsx` (`onAuthStateChange`) nicht mehr nötig, schadet aber nicht. Fix: einige Wochen nach dem Release in Sentry prüfen, ob der Filter noch greift; wenn nicht, Eintrag entfernen. Den `setTimeout` nur anfassen, wenn die Datei ohnehin geändert wird.
  **Priorität:** tief · **Komplexität:** klein

- **`Recipe/parseMenuTypeSelection.ts` — Regel «doppelt = abgewählt» vermutlich überflüssig** (2026-11-06, Abhängigkeits-Upgrade #244) — Die `MenuItem`s der Menüart-Auswahl (`recipe.edit.tsx`, `recipes.tsx`) tragen jetzt Zahlen wie der gespeicherte Wert; MUI erkennt die Auswahl selbst und entfernt beim Abwählen. Die Regel, einen doppelt vorkommenden Wert als «abgewählt» zu deuten, stammt aus der Zeit mit String-Werten. Fix: nach einigen Wochen ohne Auffälligkeiten den Sonderfall samt Tests entfernen, den Autofill-Fall (kommagetrennter String) behalten.
  **Priorität:** tief · **Komplexität:** klein

- **`Event/Menuplan/menuplan.menucard.list.tsx:99` — `getCardListItemData` verlangt `itemType` und ignoriert es** (2026-11-06) — Der Parametertyp `Omit<TListItemData, typeof cardListItemKey>` enthält `itemType`, die Funktion nimmt aber `listItem.type`. Aufrufer müssen einen Wert übergeben, der nie gelesen wird. Fix: `itemType` aus dem Parametertyp ausnehmen (`Omit<…, typeof cardListItemKey | "itemType">`) und beim Aufrufer weglassen.
  **Priorität:** tief · **Komplexität:** klein

- **`react-hooks/exhaustive-deps`: 160 Warnungen** (Stand nach #244) (seit ESLint 9 mit `eslint-plugin-react-hooks` 7 sichtbar, 2026-11-06, #244) — Die Regel meldet, dass ein Effekt/Callback Werte liest, die nicht in den Abhängigkeiten stehen. **Nicht blind ergänzen:** Beim Beheben der Hooks-Regeln wurden testweise Abhängigkeiten ergänzt und wieder zurückgenommen, weil sie Verhalten ändern: `Home.tsx` `navigationValuesContext` (Endlosschleife, steht im Kommentar), `state.snackbar.open` (Snackbar öffnet nach dem Schliessen wieder, weil `location.state` gesetzt bleibt), `activeSlice`/`nearestSlice` als Objekte in `EventCardWithLifecycle` (Checkliste lädt bei jeder neuen Referenz neu, darum bewusst per `uid`). Pro Stelle entscheiden: ergänzen, umbauen (`ref`, Funktion in den Effekt, Vergleich per ID) oder mit Begründung per `eslint-disable-next-line` ausnehmen. Datei für Datei, mit Browser-Test.
  **Priorität:** mittel · **Komplexität:** gross

- **`Product/dialogProduct.tsx`, `Material/dialogMaterial.tsx` — andere Fehler beim Anlegen ohne Meldung im Dialog** (2026-12-22, Produkterkennung) — Den gleichen Namen zeigt der Dialog jetzt am Feld. Jeder andere Fehler beim Insert geht nur an Sentry; der Dialog bleibt ohne Rückmeldung offen, die Person klickt nochmals oder gibt auf. Fehlermeldung im Dialog (zum Beispiel `AlertMessage` über den Buttons) ergänzen.
  **Priorität:** mittel · **Komplexität:** klein

## Comments / Documentation

_(Claude Code: append entries here when you encounter English comments that should be German, missing JSDoc, or outdated/misleading comments.)_

## Navigation Guards

- **In-App-Navigationsblockierung** — `react-router useBlocker` für Seiten mit ungespeicherten Änderungen fehlt. Derzeit deckt nur `beforeunload` das Schliessen/Aktualisieren des Browsers ab. Betroffene Seiten: `departments.tsx`, `units.tsx` und weitere Seiten mit Bearbeitungsmodus.
  **Priorität:** tief · **Komplexität:** mittel

## MUI Deprecated APIs

- **`departmentAutocomplete.tsx` Zeile 89** — Unsicherer Cast `event as unknown as React.ChangeEvent<HTMLInputElement>`. Fix erfordert Änderung des `onChange`-Prop-Typs zu `React.SyntheticEvent` und Aktualisierung von 2 Konsumenten (`dialogProduct.tsx`, `convertItem.tsx`).
  **Priorität:** tief · **Komplexität:** klein

- **Autocomplete `onChange` Double-Cast** — `productAutocomplete.tsx`, `materialAutocomplete.tsx`, `itemAutocomplete.tsx` verwenden alle den gleichen unsicheren doppelten Cast `event as unknown as React.ChangeEvent<HTMLInputElement>` im `onChange`-Handler. Fix erfordert Änderung des `onChange`-Prop-Typs zu `React.SyntheticEvent` in allen Autocomplete-Komponenten und ihren 10+ Konsumenten.
  **Priorität:** tief · **Komplexität:** mittel

## Large Files / Component Splitting

Dateien mit >1'000 LOC, die in kleinere Einheiten aufgeteilt werden sollten. Änderungen am Logikfluss erforderlich — nur bei gezieltem Refactoring angehen.

- **`src/components/Event/Event/event.tsx`** (2'365 LOC) — Zentrale Event-Seite mit Tab-Navigation, allen Sub-Komponenten-Importen und komplexem State-Management. Aufteilen in separate Tab-Komponenten.
  **Priorität:** tief · **Komplexität:** gross

- **`src/components/Event/ShoppingList/useShoppingListHandlers.tsx`** (1'786 LOC) — Handler-Hook mit 13+ Operationen. Aufteilen in domänenspezifische Hooks (CRUD, PDF, Department-Logik).
  **Priorität:** tief · **Komplexität:** gross

- **`src/components/Event/Menuplan/useMenuplanHandlers.tsx`** (1'535 LOC) — Handler-Hook mit Menü-, Mahlzeit- und Rezept-Operationen. Aufteilen in spezialisierte Hooks.
  **Priorität:** tief · **Komplexität:** gross

- **`src/components/Event/ShoppingList/shoppingList.tsx`** (1'329 LOC) — Seiten-Komponente mit eingebetteten Dialogen und PDF-Generierung. Dialoge extrahieren.
  **Priorität:** tief · **Komplexität:** gross

- **`src/components/Event/Menuplan/dialogPlanPortions.tsx`** (1'301 LOC) — Einzelner Dialog mit komplexer Portionsmatrix. Unterkomponenten extrahieren.
  **Priorität:** tief · **Komplexität:** gross

- **`src/components/Event/GroupConfiguration/groupConfiguration.tsx`** (1'017 LOC) — Gruppenkonfigurationsseite mit eingebetteten Dialogen.
  **Priorität:** tief · **Komplexität:** gross

- **`src/components/Event/MaterialList/materialList.tsx`** (1'006 LOC) — Materiallisten-Seite mit eingebetteten Dialogen.
  **Priorität:** tief · **Komplexität:** gross

- **`src/components/Recipe/recipe.edit.tsx`** (3'602 LOC) — RecipeIngredients, RecipePreparationSteps, RecipeMaterials in separate Dateien extrahieren.
  **Priorität:** tief · **Komplexität:** gross

- **`src/components/Recipe/recipe.view.tsx`** (2'648 LOC) — Kommentare, Bewertungen, Skalierungsbereiche in separate Dateien extrahieren.
  **Priorität:** tief · **Komplexität:** gross

## Type Safety

- **`React.FormEvent` ist seit `@types/react` 19 veraltet** (gefunden bei Wortliste 3.5c, 2026-11-19) — für `onSubmit` eines Formulars `React.SubmitEvent<HTMLFormElement>` verwenden. Betroffen: `Unit/dialogCreateUnitConversion.tsx`, `Unit/dialogCreateUnit.tsx`, `User/dialogAddUser.tsx`, `User/userPaymentDetailsDialog.tsx`, `AuthServiceHandler/__tests__/passwordReset.test.tsx`. Die Formulare unter `Product/NameRules/` werden im Feature selbst umgestellt.
  **Priorität:** tief · **Komplexität:** klein

- **`src/index.jsx` ist JavaScript** (gefunden bei Sentry 11, 2026-11-06) — Einstiegspunkt der App, weder von `tsc` geprüft noch von ESLint erfasst. Die Sentry-Optionen liegen seit Sentry 11 deshalb in `src/sentryOptions.ts`; übrig sind ErrorBoundary-Handler, Provider-Baum und `createRoot`. Fix: in `index.tsx` umbenennen, `index.html` anpassen, `handleErrorBoundaryError` typisieren, `document.getElementById("root")` auf `null` prüfen.
  **Priorität:** tief · **Komplexität:** klein

- **Edge Functions: `SupabaseAdminClient` in `_shared/cronJobHelper.ts` passt nicht zum Supabase-Client** (gefunden bei Story 9.2, 2026-11-01) — `deno check` meldet in jedem Cron-Job `TS2345` beim Übergeben von `supabaseAdmin` an `startCronJob`/`completeCronJob`/`failCronJob` (die eigene Typ-Schnittstelle erwartet `Promise`, supabase-js liefert `PostgrestBuilder`). `cron-housekeeping` hat zusätzlich eigene Fehler (`cleanupTable`-Filtertyp, `sentryCheckIn` mit 2 Argumenten). Läuft trotzdem, weil die Edge Runtime nicht typprüft; dadurch fallen aber echte Typfehler in neuen Jobs nicht auf. Fix: die Schnittstelle auf `PromiseLike` bzw. den echten `SupabaseClient`-Typ umstellen, dann `deno check` über alle `volumes/functions/*/index.ts` in CI.
  **Priorität:** tief · **Komplexität:** klein

- **`src/components/Shared/localStorageHandler.class.ts`** — `values: any` im Interface `LocalStorageValue`, keine localStorage-Validierung. Migration nach Supabase-Typen erforderlich. (Der ursprünglich hier vermerkte Firebase-`ValueObject`-Import wurde im Rahmen des Firebase-Abbaus, Issue #215, bereits behoben — `ValueObject` kommt jetzt aus `global.interface.ts`.) Zudem **keine Fehlerbehandlung**: `getItem`/`setItem`/`JSON.parse` stehen ohne `try/catch`, ein blockierter oder voller Speicher (privates Fenster, Cookies blockiert) oder kaputter Inhalt wirft bis in die aufrufende Komponente. Und es lassen sich **nur Objekte** speichern, keine Arrays oder einfachen Werte. Darum nutzt die Budget-Auswahl der Auswertung (Story 6.2b) stattdessen den Hook `src/hooks/useStoredIdSet.ts`, der alle drei Punkte löst; beim Aufräumen prüfen, ob der Handler auf dasselbe Muster umgestellt werden kann.
  **Priorität:** tief · **Komplexität:** klein

- **`ProductDomain` ↔ `Product` Typ-Vereinheitlichung** — `ProductRepository` verwendet `ProductDomain` mit `nameSingular`-Feld, die App verwendet `Product` (aus `product.types.ts`) ohne dieses Feld. Verursacht unsicheren Cast in `products.tsx` (`{...product, nameSingular: product.name}`). Vereinheitlichung erfordert Repository-Änderungen + alle Konsumenten.
  **Priorität:** mittel · **Komplexität:** mittel

- **`any`-Typ in Testdateien** — Folgende Testdateien verwenden `any` statt typisierter Mocks: `eventUsedRecipes.test.tsx`, `usedRecipesPdf.test.tsx`, `menuplan.menucard.test.ts`, `menuplanPdf.test.tsx`, `eventInfo.test.tsx`. Mit `unknown` und Type-Narrowing oder korrekt typisierten Mocks ersetzen.
  **Priorität:** tief · **Komplexität:** klein

## UX/UI Improvements

- **Bearbeiten-Dialog Produkt mit Button «OK»** — `src/components/Product/dialogProduct.tsx`: Der Bestätigen-Button heisst «OK» statt die Aktion zu nennen (Checkliste «Buttons nennen die Aktion», `BUTTON_*` aus `buttons.ts`, z.B. «Speichern» im Bearbeiten-Modus, «Erstellen» beim Anlegen). Tests des Dialogs suchen den Button teils über den Namen, beim Umbenennen mitziehen.
  **Priorität:** tief · **Komplexität:** klein

- **Drag-and-Drop Tastatur-Zugänglichkeit** — `src/components/Event/Menuplan/useMenuplanDragDrop.ts` implementiert Maus-DnD, aber Tastatur-Zugänglichkeit fehlt. Keyboard-Drag-Support für Accessibility-Compliance hinzufügen.
  **Priorität:** mittel · **Komplexität:** mittel

- **ShoppingList Offline-Modus** — Während des Lagers (mobile Nutzung) kann das Netzwerk unzuverlässig sein. Die Einkaufsliste könnte von optimistischen Updates oder Local-First-Patterns profitieren.
  **Priorität:** tief · **Komplexität:** gross

- **Einkaufsliste überspringt fehlende Produkte/Materialien stillschweigend** — `src/components/Event/ShoppingList/shoppingList.class.ts` (`addIngredientsFromRecipes`, `addProductsFromMenuplan`): Verweist ein Rezept oder der Menüplan auf ein Produkt/Material, das nicht in der geladenen Liste ist (`getAllProducts({onlyUsable: true})` in `event.tsx` — also inzwischen deaktiviert/gemergt, oder nach dem Laden der Produktliste erstellt), wird der Artikel seit dem Fix für CHUCHIPIRAT-HY übersprungen statt zu crashen. Die Köch:innen erfahren aber nicht, dass eine Zutat fehlt. Vorschlag: übersprungene Namen sammeln und nach dem Erstellen als Hinweis anzeigen; ggf. zusätzlich die Produktliste bei neu erstellten Produkten nachladen. Gleiche Ursache in der Rezeptbearbeitung (CHUCHIPIRAT-J0, 2026-09-28): Ein Rezept mit deaktiviertem Produkt lässt sich nicht speichern — seit dem Fix mit klarem Nutzer-Hinweis («… ist nicht mehr verfügbar. Bitte ersetze die Zutat …») statt Sentry-Meldung, Speichern bleibt aber blockiert (bewusste Entscheidung). Nachhaltige Lösung an der Quelle: Beim Deaktivieren eines Produkts (`dialogProduct.tsx`, Checkbox «usable») per Where-Used prüfen, ob Rezepte es noch verwenden, und dann warnen bzw. Zusammenführen (`mergeItems`) anbieten.
  **Priorität:** mittel · **Komplexität:** klein

- **`ConfirmSecureDialog` mit hartcodiertem Rot** — `src/components/Shared/dialogs/ConfirmSecureDialog.tsx` färbt den Löschen-Button über `dialogDeletedeleteButton` (`#C62828`/`#b71c1c` in `src/constants/styles.ts`) statt mit `color="error"` aus dem Theme. Der einfache `ConfirmDialog` nutzt seit `destructive: true` bereits `color="error"`. Vereinheitlichen und den Style-Eintrag entfernen.
  **Priorität:** tief · **Komplexität:** klein

- **Mail-Logo sprengt die Karte unter ~340px Breite** — `supabase/volumes/functions/_shared/templateRenderer.ts` (`HEADER`): Das Logo hat `width="220"`, die Header-Zelle `padding: 24px 40px`, die äussere Zelle `padding: 40px 20px`. Bei 320px Bildschirmbreite bleiben 200px für das 220px-Logo, die Karte wird rechts abgeschnitten (alle Mails betroffen; bei 375px ok). Vorschlag: `style="width: 100%; max-width: 220px; height: auto;"` am `<img>`, damit es mitschrumpft.
  **Priorität:** tief · **Komplexität:** klein

- **Mail-Versand ohne destruktive Bestätigung** — `src/components/Admin/mailConsole.tsx` bestätigt den (unumkehrbaren) Versand mit `DialogType.Confirm` ohne `destructive`: Fokus liegt auf «Senden», Enter verschickt sofort. Prüfen, ob `destructive: true` (oder ein eigenes Flag ohne Rot) hier passt.
  **Priorität:** mittel · **Komplexität:** klein

- **Diagrammfarben im dunklen Modus schwer unterscheidbar** — `src/components/App/customTheme.ts` (`CHART_CATEGORY_COLORS.dark`): Der Paletten-Check des dataviz-Skills (2026-12-15) meldet für die dunklen Kategorienfarben zu hell (OKLCH L über 0.70), zu wenig Farbsättigung (Türkis 300, Indigo 200) und Türkis neben Indigo mit ΔE 12.5 auch bei normalem Sehen unter 15. Im hellen Modus fällt nur Türkis 700 knapp unter die Sättigung. Betrifft die Ausgabenauswertung (Donut). Die Seite «Produkterkennung» nutzt deshalb eigene, geprüfte Stufen (`decisionShareColors.ts`). Vorschlag: Palette mit dem Validator neu stufen (dunkel um Stufe 400–600) und beide Stellen auf eine Quelle bringen.
  **Priorität:** tief · **Komplexität:** klein

## Migration Debts

- **Menuplan-Bridge (Domain ↔ UI Transformation)** — `src/components/Database/Repository/MenuplanRepository.ts` (Methoden `menuplanDomainToUi` / `menuplanUiToDomain`). Die Menüplan-Daten werden bidirektional zwischen der flachen DB-Struktur (8 Tabellen mit `sort_order`) und der verschachtelten UI-Struktur (`MenuplanData` mit Maps + Order-Arrays) transformiert. Diese verschachtelte Struktur stammt aus der Firebase-Ära. Refactoring-Optionen: (A) UI auf flache Arrays umstellen oder (B) Transformation schrittweise eliminieren. Tests vorhanden: `menuplanBridge.test.ts`.
  **Priorität:** mittel · **Komplexität:** gross

## Convention

- **`recipe.class.ts` default → named export** — 62 Dateien importieren diese Klasse. Konvertierung sollte ein eigenständiger Commit/PR sein wegen massivem Blast-Radius.
  **Priorität:** mittel · **Komplexität:** mittel (mechanisch, aber hoher Blast-Radius)

- **`Request` Klasse → Standalone-Funktionen** — `src/components/Request/request.class.ts` ist eine statische Utility-Klasse ohne Instanz-State. Könnte in einfache exportierte Funktionen konvertiert werden, um dem modernen Pattern zu entsprechen. Funktioniert korrekt, daher niedrige Dringlichkeit.
  **Priorität:** tief · **Komplexität:** klein

- **`dialogReauthenticate.tsx` `User.registerSignIn` statische Methode** — Wird als statische Klassenmethode aufgerufen statt über das Repository-Pattern. Sollte direkt `UserRepository.registerSignIn()` verwenden.
  **Priorität:** tief · **Komplexität:** klein

- **`Admin/migration.tsx` default export** — Verwendet `export default MigrationPage`. Sollte als Teil eines breiteren Admin-Folder-Refactorings zu Named Export konvertiert werden.
  **Priorität:** tief · **Komplexität:** klein

- **Reducer-Dateinamen und -Ablage uneinheitlich** — Neue ausgelagerte Reducer heissen `<feature>.reducer.ts` (`Event/ExpenseTracking/expenseTracking.reducer.ts`, passend zu `.class.ts`/`.types.ts`); diese Punkt-Schreibweise ist der neue Standard. Bestehende ausgelagerte Reducer folgen dem älteren Muster `<feature>Reducer.ts` und sollten bei Gelegenheit umbenannt werden (`git mv` samt Tests und Imports): `Home/homeReducer.ts`, `Event/UsedRecipes/usedRecipesReducer.ts`, `Request/requestOverviewReducer.ts`, `Unit/unitConversionReducer.ts`. Die meisten übrigen Seiten (ca. 40, z.B. `materials.tsx`, `event.tsx`, `shoppingList.tsx`) definieren ihren Reducer noch inline in der Seitendatei — beim nächsten grösseren Umbau der jeweiligen Seite in eine `<feature>.reducer.ts` auslagern, nicht als eigene Aktion. Ausserdem heissen Typen im neuen Reducer noch generisch `State`/`DispatchAction`; sie sollten `ExpenseTrackingState`/`ExpenseTrackingAction` heissen, sobald weitere Reducer im selben Feature dazukommen (Kollisionsgefahr beim Import).
  **Priorität:** tief · **Komplexität:** klein (Umbenennen der 4 Dateien), mittel (Inline-Reducer auslagern)

- **Hilfsfunktionen auf zwei `utils`-Ordner plus lose Dateien verteilt** (gefunden bei Story 5.2, 2026-10-09) — Es gibt `src/utils/` (`dateUtils.ts`, `errorUtils.ts`, `uuid.ts`, mit `__tests__/`) **und** `src/components/Shared/utils/` (nur noch `currencyUtils.ts`, ohne Tests; `ibanUtils.ts` wurde in Story 5.2 bereits nach `src/utils/` verschoben), dazu lose in `src/components/Shared/`: `pdfUtils.ts` (`generateAndDownloadPdf`, 7 Importer), `qaUtils.ts` (Namens-Duplikat-Logik der Admin-QA, 3 Importer) und `utils.class.ts` (Sammelklasse `Utils` mit statischen Methoden, 477 Zeilen, 64 Importer). Für neue Hilfsfunktionen ist nicht erkennbar, wohin sie gehören. **Ziel:** `src/utils/` als einziger Ort für reine, framework-freie Hilfsfunktionen (CLAUDE.md verweist bereits auf `src/utils/dateUtils.ts`); feature-spezifische Helfer bleiben im Feature-Ordner. Schritte, je ein eigener Commit (`refactor:`), `git mv` + Imports + Tests mitziehen:
  1. `Shared/utils/currencyUtils.ts` nach `src/utils/` verschieben, `Shared/utils/` löschen — klein, ~10 Importer.
  2. `Shared/pdfUtils.ts` nach `src/utils/` (reiner Blob-/Download-Helfer).
  3. `Shared/qaUtils.ts` prüfen: wird nur von der Admin-QA genutzt → eher in den Admin-Feature-Ordner statt nach `src/utils/`.
  4. `Shared/utils.class.ts` aufteilen: statische Methoden thematisch in einzelne Funktions-Module unter `src/utils/` (z.B. `urlUtils.ts`, `validationUtils.ts`, Datum → `dateUtils.ts`), Sammelklasse danach entfernen. Grösster Brocken (64 Importer) — schrittweise, pro Thema ein Commit; dabei auf Überschneidungen mit `dateUtils.ts` achten.
  **Priorität:** tief · **Komplexität:** klein (Schritte 1–3), mittel (Schritt 4)

- **Ternärer Ausdruck als Anweisung in `dialogMaterial.tsx`** (gefunden bei Product Matching 1.5, 2026-11-08) — `onOkClick` (~Z. 224–236) setzt `tempValidation.name`/`.type` mit `bedingung ? (x = …) : (x = …);`. Prettier muss die Zuweisungen in Klammern setzen, das Semikolon steht dann hinter der schliessenden Klammer und wirkt verirrt. Besser: `tempValidation.name = bedingung ? {…} : {…};` oder `if`/`else`.
  **Priorität:** tief · **Komplexität:** klein

- **Spendenwährung «CHF» hart codiert** (aus dem Eintrag «Fixe Währung», 2026-11-02) — `Donate/DonationResult.tsx` meldet `currency: "CHF"` an Analytics. Bewusst nicht auf `DEFAULT_CURRENCY` umgestellt: Das ist die Standardwährung der Abrechnung, Spenden laufen aber über Payrexx in CHF. Falls nötig eigene Konstante für die Spendenwährung.
  **Priorität:** tief · **Komplexität:** klein

## Architecture

- **`src/components/Shared/customDialogContext.tsx`** — Modul-Level `resolveCallback` Variable ist fragil bei gleichzeitigen Dialogen. Funktioniert in der Praxis (App zeigt nur einen Dialog gleichzeitig), aber ein `useRef`-basiertes Rewrite wäre robuster. Würde 26 Konsumenten betreffen.
  **Priorität:** tief · **Komplexität:** gross

- **`BaseRepository.subscribe()` nutzt noch das naive Realtime-Muster** — Alle UI-genutzten Realtime-Subscriptions laufen inzwischen über `subscribeWithRetry` (`realtimeSubscription.ts`, Backoff-Reconnect, Breadcrumb statt Exception bei transientem `CHANNEL_ERROR`). `BaseRepository.subscribe()` (Z. ~273) meldet dagegen bei `CHANNEL_ERROR` sofort `onError` und reconnectet nicht. Aktuell kein UI-Consumer (`grep '.subscribe({'` leer), daher nicht dringend. Bei Umstellung Semantik-Unterschiede beachten: Einzelsatz-Subscription, `DELETE`-Event → `onError("Record deleted")`, `cacheUpsert` im Change-Handler.
  **Priorität:** tief · **Komplexität:** klein

- **`recipe.edit.tsx`-Reducer mutiert State in-place** — Der `recipeEditReducer` (und `onPostionMoreContextMenuClick`) kopieren `state.recipe.ingredients` / `preparationSteps` / `materials` nur flach (`{...state.recipe.ingredients}`) und mutieren dann `.entries[uid][field] = …` bzw. `.order.push()/.splice()` direkt auf den State-Referenzen (z.B. Z. ~355–381, ~433–460, ~1496–1546, Z. 392 kopiert gar nicht). Dadurch können `order` und `entries` bei rasch aufeinanderfolgenden oder unterbrochenen Aktionen desynchronisieren — ein `order`-Eintrag ohne passenden `entries`-Eintrag (bzw. ein `entries`-Eintrag mit nur `uid` aus `regenerateEntryUids`) hat CHUCHIPIRAT-G3 (Render, `ingredient.uid` auf `undefined`), CHUCHIPIRAT-H0 (`ON_INGREDIENT_CHANGE`-Reduce über `order` mit `entries[uid].posType`), CHUCHIPIRAT-H5 (`Recipe.deleteEmptyIngredients` / `checkRecipeData` beim Speichern) und CHUCHIPIRAT-H6 (`ProductAutocomplete`-Render, `product.name` auf `undefined`) ausgelöst. Übergangsweise: Render-Guard (`if (!ingredient) return null`), `LastCardMoved`-Guard, `entries[uid]?.posType`-Optional-Chaining in den `*_CHANGE`-Reduces, **`Recipe.repairPositionStructure()`** (normalisiert `order`/`entries`: verwaiste order-Einträge raus, order-Duplikate raus, entries-ohne-order raus, `product`/`material` auffüllen) aufgerufen in `fromRepositoryData`, `prepareSave` sowie im Reducer bei `ON_UPDATE_LIST`/`DRAG_AND_DROP_UDPATE`, plus `!entry`-Guards in `deleteEmpty*` / `to*Rows` / `regenerateEntryUids`. Sauberer Fix bleibt: Reducer vollständig immutabel machen (`order` als `[...]`, `entries` als `{...}` kopieren, Positions-Objekte vor Mutation klonen) — grösserer, eigener PR, alle 3 Blöcke betroffen.
  **Priorität:** mittel · **Komplexität:** gross

- **Menuplan-Editor mutiert State in-place** — Gleiche Klasse wie der `recipe.edit`-Reducer. `menuplanService.ts`-Funktionen (`addMealType` war betroffen, gefixt; `deleteMealType`, `onMealTypeUpdate`/`tempMealTypes` in `useMenuplanHandlers.tsx` u.a.) kopieren `{...mealTypes}` flach und mutieren dann `.order`/`.entries`. `order.push()` ohne Guard konnte eine `uid` doppelt in `mealTypes.order` legen → beim Speichern `duplicate key … event_meal_types_pkey` (23505, CHUCHIPIRAT-GE). Übergangsweise: `addMealType` immutabel + `!order.includes`-Guard, und `MenuplanRepository.saveMenuplan` dedupliziert alle Collections via `dedupeByUid` (heilt auch bereits verdoppelten Client-State). Es existiert bereits eine Render-Zeit-Telemetrie (`menuplan.tsx` Z. ~219: `captureMessage("Doppelte MealTypes im Menüplan")`). Sauberer Fix: `useMenuplanHandlers` + `menuplanService` durchgängig immutabel — bleibt offen (verbessert React-Renderverhalten/Korrektheit generell, ist aber für die 23505-Fehlerklasse nicht mehr die kritische Ursache, siehe folgender Eintrag).
  **Priorität:** tief · **Komplexität:** gross

- **~~`save_menuplan()` hatte keine Sperre gegen konkurrierende Aufrufe~~ — GELÖST (CHUCHIPIRAT-H8, 2026-09-18)** — Trotz des `dedupeByUid`-Fixes oben (Aug 28) trat `duplicate key … event_meal_types_pkey` am 9. Sept. erneut auf. Root Cause war nicht (nur) In-Place-Mutation: `dedupeByUid` schützt nur vor Duplikaten INNERHALB eines Aufrufs, nicht vor zwei echten, unabhängigen `save_menuplan`-Aufrufen für dasselbe Event (mehrere Köch:innen/Tabs, schnelle Doppel-Saves) — unter READ COMMITTED sehen sich zwei gleichzeitige Transaktionen nicht, beide löschen "alles", beide fügen dieselbe (stabile, clientseitig wiederverwendete) mealType-UID neu ein, wer zuletzt committet verletzt den Unique-Key. `save_shopping_list_items()` hatte exakt dasselbe Muster bereits am 6. Sept. mit einem transaktionsgebundenen Advisory Lock (`pg_advisory_xact_lock(hashtext(p_list_id))`) gelöst — dessen Migrationskommentar nennt `save_menuplan` sogar explizit als Vorbild, wurde aber nie nachgezogen. Gefixt in `20260918000001_save_menuplan_advisory_lock.sql` (gleiches Muster, Lock-Key = `event_id`). Lokal verifiziert: zwei Sessions mit `pg_advisory_xact_lock` auf dieselbe `event_id` serialisieren korrekt (zweite Session blockiert bis COMMIT der ersten).

- **~~Einkaufsliste/Materialliste: Item-Edits über whole-list delete+re-insert~~ — GELÖST (PR #227)** — Track B (`fix/shopping-list-save-race`, RPC mit `pg_advisory_xact_lock`, Save-Zähler, Realtime-Skip, Kontextmenü-Delete-Persist, Subscription-Leak) hat die reproduzierten Symptome entschärft. Track A (`refactor/shopping-list-surgical-writes`, PR #227) hat das Grundmuster ersetzt: **stabile client-generierte Row-IDs** (`crypto.randomUUID()`, Muster `save_menuplan`) ab Erstellung + `ShoppingList/MaterialList.carryOverItemIds` bei der Neuberechnung; **nebenläufigkeitssichere Diff-RPCs** `save_shopping_list_items` / `save_material_list_items(p_list_id, p_items, p_known_ids)` — löschen serverseitig nur IDs, die der Client kannte und weglässt (Fremd-Adds überleben), `ON CONFLICT DO UPDATE … WHERE row-is-distinct` (unveränderte Zeilen = kein Write/Echo); `knownIds` aus DB-Snapshot-Refs (`shoppingListRef` / neuer `materialListRef`) via `getPersistedItemIds`-Prop; `shoppingListItemKey`/Render-Keys/Highlight auf `item.id`; Materiallisten-Positionen jetzt für alle angezeigten Listen live (`subscribeToItemsForLists`); `moveItemToDepartment`-unit-Bug mitgefixt. Statt per-Handler-Chirurgie bewusst „Client schickt weiterhin die ganze Liste, Server difft" — hält das Regressionsrisiko am 1800-Zeilen-Handler klein. Toten `ShoppingListRepository.updateItem` entfernt (Checkbox-Schnellspur `updateItemChecked` bleibt).
  **Offener Rest:** `state.shoppingList.unsubscribe` / `SHOPPINGLIST_FETCH_SUCCESS_LISTENER` (durch `shoppingListItemsUnsubRef` abgelöst, aber noch als toter State im Reducer); `createList` weiterhin direkter Insert; Debounce für rapide Saves (Diff-RPC macht jeden Call billig — nur bei Bedarf).
  **Priorität:** tief (nur noch Restcleanup) · **Komplexität:** klein

- **Antworten der API sind vermutlich unkomprimiert** — Weder nginx (`infra/app/`), Kong (`supabase/volumes/api/kong.yml`) noch die Compose-Dateien schalten gzip ein, PostgREST komprimiert selbst nicht. Ob PROD komprimiert, hängt vom Proxy vor der API ab (nicht im Repo) und ist unbekannt. Lokal gemessen: 5.9-fach kleinere JSON-Antworten; die Rezeptliste von 570 Rezepten wäre statt 272 KB nur 23 KB gross. Vor dem Umsetzen im Browser prüfen: DevTools → Network → Header `Content-Encoding` der Anfrage `recipes`. Betrifft alle Listen (Produkte, Materialien, Events …), nicht nur Rezepte.
  **Priorität:** mittel · **Komplexität:** klein

- **Rezeptlisten-Cache wird nach Bearbeiten/Bewerten nicht invalidiert** (`src/components/Recipe/recipeListCache.ts`, wird nur bei «Neues Rezept» und nach dem Löschen geleert) — Öffnet man ein Rezept, bewertet oder ändert es und geht zurück, zeigt die wiederhergestellte Liste bis zu 5 Minuten den alten Namen, das alte Bild bzw. die alte Bewertung. Lösung: `clearRecipeListCache()` beim Speichern/Bewerten eines Rezepts aufrufen oder die Karte des geänderten Rezepts beim Zurückkehren einzeln aktualisieren.
  **Priorität:** tief · **Komplexität:** klein

- **Ungenutzte «lade alle Rezepte»-Methoden** (`RecipeRepository.getAllPublicRecipeShorts`, `getPrivateRecipeShortsForUser`, `getVariantShortsForEvent`) — Seit der seitenweisen Rezeptliste ruft sie im Produktivcode niemand mehr auf (`getAllRecipeShorts` nutzt weiterhin der Verwendungsnachweis im Admin, dafür bleibt `fetchAllRecipeShortRows`). Entfernen samt Tests.
  **Priorität:** tief · **Komplexität:** klein

- **Rezeptsuche findet nur Name, Variantenname und Tags** — Eine Suche nach Zutaten (Rezepte mit Zucchini) oder nach dem Ersteller gibt es nicht. Machbar mit einem RPC über `recipe_ingredients` → `products` (Trigram) bzw. `user_profiles`; der Suchtext-Index (`recipe_search_text`, Migration `20260920000001`) deckt das nicht ab.
  **Priorität:** tief · **Komplexität:** mittel

- **CORS-Preflight wird nicht zwischengespeichert (`Access-Control-Max-Age` fehlt)** (`supabase/volumes/api/kong.yml`, Plugin `cors` ohne `config.max_age`) — Jeder API-Aufruf mit `apikey`/`Authorization`-Header löst im Browser zuerst eine `OPTIONS`-Anfrage aus. Ohne `max_age` gilt der Browser-Standard (Chrome/Brave: 5 Sekunden), fast jede Anfrage kostet also zwei Round-Trips. Auf schlechter Verbindung verdoppelt das die Latenz aller Aufrufe, bei der seitenweisen Rezeptliste (mehrere kleine Anfragen beim Scrollen) besonders. Lösung: `max_age` (z.B. 3600) im Kong-`cors`-Plugin setzen. Im Browser beobachtet: jede `POST /rest/v1/rpc/list_recipe_shorts` hat eine `OPTIONS`-Anfrage davor. Betrifft PROD-Infrastruktur, Deploy der Kong-Konfiguration nötig.
  **Priorität:** mittel · **Komplexität:** klein

- **Anlass atomar anlegen und Zeitscheiben atomar ersetzen (Ursache der Anlässe ohne Zeitscheibe)** — Die Datenintegritätsseite findet und löscht solche Anlässe seit der Migration `20260919000001`, die Ursache bleibt und erzeugt weiter Waisen. Realer Auslöser auf PROD: CHUCHIPIRAT-HB (6× bei 5 Personen bis 2.0.8) — ein eingetipptes, ungültiges Datum liess `saveDates` mit `NaN-NaN-NaN` scheitern, nachdem Anlass und Koch schon gespeichert waren. Die Validierung fängt das seit 2.1.1 ab, die fehlende Transaktion bleibt.
  **Ist-Zustand:** `createNewEvent.tsx` `saveEvent()` (~l.353–437) besteht aus 7 getrennten Requests: `createEvent` → `addCook` (Ersteller) → `addCook` (weitere) → `saveDates` → Bild-Upload + `updateEvent` → `saveGroupConfig` → `initializeMenuplan`. Bricht es dazwischen ab (Verbindung, geschlossener Tab, RLS-Fehler), bleibt ein halber Anlass zurück: ohne Zeitscheibe, ohne Koch (für normale Nutzer:innen dann unsichtbar), ohne Gruppenkonfiguration oder ohne Menüplan-Tracking. `EventRepository.saveDates()` (~l.532–556, auch von `event.tsx:1718` beim Bearbeiten aufgerufen) löscht erst alle Zeitscheiben und fügt dann neu ein und akzeptiert eine leere Liste still.
  **Lösung:**
  1. RPC `create_event(...)`: Event, Ersteller und weitere Köch:innen, Zeitscheiben, Gruppenkonfiguration und Menüplan-Initialisierung in **einer** Transaktion. Vorbild ist `copy_event(TEXT, JSONB, JSONB)` (`20260415000001_copy_event_function.sql`) für Aufbau, Sicherheitsmodell und Fehlermeldungen. Prüfen, ob sich `initializeMenuplan` sauber hineinziehen lässt (Baustein `save_menuplan`).
  2. RPC `save_event_dates(event_id, dates jsonb)`: Zeitscheiben atomar ersetzen, mindestens eine Zeitscheibe Pflicht (`RAISE EXCEPTION`), `date_from <= date_to`.
  3. Bild-Upload bleibt ausserhalb der Transaktion (Storage) und folgt nach `create_event`. Scheitert er, existiert ein vollständiger Anlass ohne Cover.
  4. Frontend: `saveEvent()` auf einen RPC-Aufruf reduzieren (Feed und Analytics bleiben), `event.tsx` nutzt `save_event_dates`.
  5. Optional, sobald PROD bereinigt ist: Sicherheitsnetz in der DB (verzögerter Constraint-Trigger «jeder Anlass hat mindestens eine Zeitscheibe»).
  6. Tests: SQL-Transaktionstest (ungültiger Bereich → nichts wird angelegt), Repository-Test, Wizard-Test.
  7. Nach dem Deploy: Datenintegrität auf PROD ausführen und verbliebene Waisen löschen.
  **Priorität:** mittel · **Komplexität:** gross

- **Produkte/Materialien lassen sich löschen, obwohl Rezepte sie noch verwenden** (`src/components/Product/products.tsx` ~l.225–262, `src/components/Material/materials.tsx` ~l.505–535; FKs `recipe_ingredients.product_id` und `recipe_materials.material_id` sind `ON DELETE SET NULL`) — Die Where-Used-Warnung verhindert das Löschen nicht, nur die Verwendung im Menüplan blockiert (`RESTRICT`). Die Rezeptzeile bleibt mit Menge, Einheit und Detail-Text bestehen, aber ohne Produkt, und der **Name geht verloren**. Solche Rezepte zeigen eine Zutat ohne Namen. Nach Code-Lektüre (nicht ausgeführt) wirft die Einkaufslisten-Erzeugung dabei einen `TypeError`: `shoppingList.class.ts` ~l.300 findet das Produkt per ID nicht, `addItem` kehrt bei fehlendem Item still zurück, aber `addTraceEntry` (~l.559) liest danach `item.uid` von `undefined`. Einkaufs- und Materiallisten sind nicht betroffen: Ihr `CHECK` (`chk_item_source`, `chk_material_item_source`) lässt kein `NULL`-Produkt zu, das Löschen schlägt dort fehl. **In Arbeit:** Branch `fix/item-delete-in-use` (DB `RESTRICT` + Dialog). Zweite Quelle (Rezept-Editor) und `TypeError` in der Einkaufsliste sind schon behoben (`checkRecipeData`, `if (!product) return`); Eintrag nach dem Merge entfernen.
  **Optionen:** (a) Löschen im UI sperren, solange Rezepte das Element verwenden, und auf «Items zusammenführen» verweisen (`merge_products`/`merge_materials` setzen die Referenzen um); (b) die beiden FKs auf `RESTRICT` ändern (Schemaänderung auf PROD, betrifft Merge- und Cleanup-Funktionen); (c) beim Löschen den Namen mitspeichern (Vorbild `event_menue_recipes.deleted_recipe_name`), damit die Zeile für den Admin lesbar bleibt. Erkennen lassen sich die Fälle mit den Prüfungen «Rezept-Zutaten ohne Produkt» und «Rezept-Materialien ohne Material» auf der Datenintegritätsseite (Migration `20260919000002`).
  **Zweite Quelle für Zutaten ohne Produkt:** Der Rezept-Editor speichert eine Zutat, sobald Menge oder Einheit gesetzt sind, auch ohne Produkt (`Recipe.deleteEmptyIngredients` in `recipe.class.ts` ~l.842 entfernt nur Zeilen ohne Menge, Einheit *und* Produkt). Eine Validierung «Produkt ist Pflicht» beim Speichern würde diese Quelle schliessen, unabhängig von den Optionen oben. Bei Materialien gibt es sie nicht (`deleteEmptyMaterials` entfernt Zeilen ohne Material).
  **Priorität:** mittel · **Komplexität:** mittel

- **Löschen eines Anlasses hinterlässt Storage- und Feed-Waisen** — Die Cleanups `cleanup_events_without_dates/-cooks` (und das normale Löschen über die Event-Seite) entfernen das Cover-Bild im Storage nicht, wenn die löschende Person nicht Koch des Anlasses ist: `media_events_delete` (`20260401000007_grants_indexes.sql` ~l.393) erlaubt nur `is_event_cook(folder)`, kein Admin. Ausserdem verweist `feeds` nur per Text-ID (`source_object_uid`) auf Anlässe, Feed-Einträge gelöschter Anlässe bleiben stehen. Lösung: `OR is_admin()` in der Storage-Policy und ein Housekeeping-Schritt für verwaiste Feed-Einträge (siehe `cron-housekeeping`).
  **Priorität:** tief · **Komplexität:** klein

- **`check_duplicate_emails()` liefert `NULL` statt `[]`, wenn es keine Duplikate gibt** (`supabase/migrations/20260401000003_functions.sql`, ~l.1174) — Das `COALESCE(jsonb_agg(...), '[]')` steht in einer Unterabfrage mit `GROUP BY`, die bei null Zeilen gar keine Zeile liefert. Die Seite fängt das mit `data ?? []` ab, andere Aufrufer würden `NULL` erhalten. Lösung: Aggregation ohne `GROUP BY` oder äusseres `COALESCE` um die Unterabfrage.
  **Priorität:** tief · **Komplexität:** klein

- **`materialList.tsx` — Realtime-Effect subscribt bei jedem Render neu** — `useRealtimeConnectionStatus()` (`Shared/useRealtimeConnectionStatus.ts`) gibt bei jedem Render ein **neues Objekt** zurück (`return {overallStatus, register, unregister, setStatus, retryAll}`), nur die enthaltenen Funktionen sind per `useCallback` stabil (per Test verifiziert). Der Item-Subscription-Effect in `materialList.tsx` (~Z. 421) führt `realtime` im Dependency-Array, wodurch Channel und Bindings bei jedem Re-Render ab- und neu aufgebaut werden. Fix: `const {setStatus, register, unregister} = realtime;` und nur diese Funktionen als Dependencies verwenden (oder den Hook-Rückgabewert mit `useMemo` stabilisieren — behebt alle Aufrufer auf einmal).
  **Priorität:** mittel · **Komplexität:** klein

## Error Handling — Where-Used / FK-Verletzung

- **`recipe.view.tsx` `onDeleteRecipe` hat keine Where-Used-Prüfung und meldet FK-Verletzungen weiterhin an Sentry** — Anders als `products.tsx`/`materials.tsx` (die vor dem Löschen `database.adminOps.whereUsed()` aufrufen und die Referenzen im Bestätigungsdialog anzeigen) löscht `onDeleteRecipe` ein Rezept direkt ohne Vorprüfung. `event_menue_recipes_recipe_id_fkey` ist ebenfalls `ON DELETE RESTRICT` — ein Rezept, das noch in einem Menüplan verwendet wird, kann also mit derselben `23503`-FK-Verletzung wie CHUCHIPIRAT-GW scheitern. Der Fehler läuft über eine `onError`-Prop (nicht direkt `Sentry.captureException` in dieser Datei) — wo genau die Meldung an Sentry geht, wurde nicht weiter verfolgt. Sollte bei Gelegenheit denselben `isForeignKeyViolationError()`-Guard (`src/utils/errorUtils.ts`) und idealerweise auch eine Where-Used-Prüfung vor dem Löschen bekommen.
  **Priorität:** tief · **Komplexität:** klein

## Other

- **Frontend-Deploy räumt alte Build-Dateien nie auf** (`.github/workflows/deploy-test.yml`, Schritt „Copy build to server": `scp` nach `/opt/chuchipirat/test/app/html/` ohne vorheriges Löschen) — Auf TEST liegen alle je gebauten Chunks (Stand 2026-11-11: 7497 Dateien in `assets/`, zurück bis Juni). Vorteil: offene alte Tabs finden ihre Chunks weiterhin, darum treten fehlgeschlagene Chunk-Importe nach einem Deploy praktisch nicht auf. Die Annahme in `index.jsx`/`sentryOptions.ts` („Chunk nach Deploy gelöscht") stimmt deshalb nicht. Nachteil: Speicher wächst unbegrenzt. Lösung: beim Deploy Dateien älter als z.B. 14 Tage löschen, dann bleiben alte Tabs trotzdem eine Weile lauffähig. PROD-Workflow (`deploy-prod.yml`) auf dasselbe Verhalten prüfen (nicht direkt auf dem Server).
  **Priorität:** tief · **Komplexität:** klein

- **Jest-Polyfill für `structuredClone` verliert Dates** (`src/__mocks__/jestSetup.ts`) — Der Polyfill ist `JSON.parse(JSON.stringify(value))` und macht aus `Date` einen String, aus Klasseninstanzen plain Objects und verliert `undefined`/`Map`/`Set`. Browser klonen korrekt, Tests sehen damit ein anderes Verhalten als die App. Aufgefallen bei der Gruppenkonfiguration: Vergleiche mit einem Snapshot mussten beide Seiten durch `structuredClone` schicken. Ersatz z.B. über `v8.serialize`/`deserialize` oder `core-js`, danach prüfen, ob Tests auf die String-Dates angewiesen sind.
  **Priorität:** tief · **Komplexität:** klein

- **Gruppenkonfiguration: Client-UUIDs als DB-IDs mit `upsert` auf `id`** (`src/components/Database/Repository/EventGroupConfigRepository.ts`, `saveGroupConfig`; RLS-Policy `event_groupconfiguration_diets_update`/`_intolerances_update`) — Der Client schickt seine `crypto.randomUUID()`-IDs als `id` und speichert per `upsert(..., {onConflict: "id"})`. Die UPDATE-Policies prüfen nur `is_event_cook(event_id)`, ein Upsert darf eine Zeile also auf ein anderes Event umhängen, wenn man in beiden Koch ist. Genau das ist passiert, als der Erstellungsassistent IDs zwischen zwei Anlässen wiederverwendete (behoben im Assistenten). Absicherung in der DB: `event_id` per Trigger unveränderlich machen oder die Policy um einen `WITH CHECK` gegen Wechsel ergänzen. Ausserdem stimmt der Kommentar in `createNewEvent.tsx` (`mapGroupConfigToGroupConfigDomain`, „Repository erkennt anhand der Länge …") nicht mehr, seit die IDs volle UUIDs sind.
  **Priorität:** mittel · **Komplexität:** mittel

- **Duplikate Produkte in `products`-Tabelle** — Mind. 7 Produkte existieren als zwei separate DB-Zeilen mit identischem Namen, aber unterschiedlicher `uid` (bestätigt: Äpfel, Birnen, Diverse Früchte, Frühstücksflocken, Mascarpone vegan, Rotkabis, Weisswein alkoholfrei — siehe [[RC-001 Rezept erstellen]]). Hat einen React-Key-Kollisions-Bug im Produkt-Autocomplete verursacht (behoben via `getOptionKey`), macht Produktauswahl in Zutaten-/Einkaufslisten aber weiterhin für Nutzer verwirrend (zwei identisch benannte, evtl. unterschiedlich klassifizierte Einträge zur Auswahl). Bereinigung (Duplikate zusammenführen oder eindeutig benennen) erfordert Prüfung, ob beide Zeilen bereits in Rezepten/Einkaufslisten referenziert werden.
  **Priorität:** mittel · **Komplexität:** mittel

- **`PasswordChangePage`'s `oobCode`/`resetCode`-Flow ist unerreichbar** (`src/components/PasswordChange/passwordChange.tsx`) — `AppRoutes.tsx` rendert Routen-Komponenten generisch ohne Props (`element={<Component />}`), und kein anderer Aufrufer übergibt `oobCode`. Der komplette `resetCode &&`-gated UI-Zweig (Reset-Header-Bild, "Bist du bereit?"-Titel, spezielles Reset-Flow-Verhalten) ist damit über die aktuelle Route `/passwordchange` nie erreichbar — nur der reguläre Login-Change-Flow (ohne `resetCode`) läuft. Der Firebase-spezifische Teil dieses toten Zweigs (`AuthMessages.EXPIRED_ACTION_CODE`/`INVALID_ACTION_CODE`-Check) wurde im Rahmen des Firebase-Abbaus (Issue #215) bereits entfernt; der Rest des toten `resetCode`-Zweigs bleibt bestehen, da unklar ist, ob dies beabsichtigt (Route wird noch woanders/zukünftig mit Prop verdrahtet) oder ein Überbleibsel ist — braucht Klärung, ob der Passwort-Reset-Link-Flow generell fehlt oder anders gelöst wird.
  **Priorität:** mittel · **Komplexität:** mittel

- **Mail-Konsole schreibt pro Versand zwei `mail_log`-Zeilen** (`src/components/Admin/mailConsole.tsx`, `sendMail()`: `database.mailLog.create` im Erfolgs- und im Fehlerpfad, `templateName: "newsletter"`) — Die Edge Function `send-mail` protokolliert jeden Versand bereits selbst (`template_name: "admin_console"`, inkl. `details` mit Transport und Footer-Einstellung). Die Mailbox-Übersicht zeigt jeden Versand deshalb doppelt, einmal mit zusätzlichen Details, einmal ohne. Client-seitiges Logging entfernen (Fehlerfall: die Edge Function loggt Fehler von `sendBulkEmail` selbst, nur Fehler *vor* dem Versand wie 400/403 hinterlassen heute nur den Client-Eintrag — vor dem Entfernen klären, ob diese sichtbar bleiben sollen).
  **Priorität:** mittel · **Komplexität:** klein

## Unit Folder

- **`unit.class.ts` — Klasse statt Type** — `Unit` ist eine Klasse mit Constructor, sollte aber gemäss Konvention ein `type` + standalone `getDimensionOfUnit`-Funktion sein. Betrifft 28 Import-Stellen + 3 `new Unit()`-Aufrufe ausserhalb des Unit-Ordners. Eigener kleiner PR.
  **Priorität:** mittel · **Komplexität:** mittel

- **`unitConversion.class.ts` — Klasse statt Funktionen** — Statische Methoden sollten als standalone exported Functions extrahiert werden. Betrifft 9+ Import-Stellen inkl. `recipe.class.ts`. Zusammen mit `unit.class.ts` refactoren.
  **Priorität:** mittel · **Komplexität:** mittel

- **`unitConversion.tsx` — DOM-ID-Encoding-Pattern** — `event.target.id.split("_")` ist fragil (bricht bei UIDs mit `_`). Besser: `data-*` Attribute verwenden.
  **Priorität:** tief · **Komplexität:** mittel

- **`Unit/__mocks__/` — Mock-Dateien** — Verwenden Default-Exports und `interface` statt `type`. Nach dem Hauptrefactoring aktualisieren.
  **Priorität:** tief · **Komplexität:** klein

## User Folder

- **User-Klasse → Standalone-Funktionen** — `user.class.ts` verwendet statische Methoden auf einer Klasse. Moderne Konvention: eigenständige exportierte Funktionen. Betrifft 13+ Import-Stellen.
  **Priorität:** tief · **Komplexität:** gross

## Constants Folder

- **`ImageRepository.getEnvironmentRelatedPicture()` — Namensrelikt** — Methode gibt seit der Migration auf `public/`-Assets keine umgebungsabhängigen Bilder mehr zurück; Name ist irreführend. Bei Gelegenheit zu einer einfachen exportierten Konstante (`IMAGE_PATHS`) umbauen und alle ~30 Aufrufstellen anpassen.
  **Priorität:** tief · **Komplexität:** mittel

- **`styles.ts` — 662 LOC in einer Datei** — Könnte in domänenspezifische Style-Module aufgeteilt werden (eventStyles, recipeStyles etc.). Aktuell 82 Konsumenten, daher riskant ohne grösseres Refactoring.
  **Priorität:** tief · **Komplexität:** gross

- **`text.ts` — kein i18n-Framework** — Alle UI-Strings sind hardcodierte deutsche Konstanten. Bei Bedarf an Internationalisierung zu `react-intl` oder `i18next` migrieren.
  **Priorität:** tief · **Komplexität:** gross

- **`defaultValues.ts` — hardcodierte Support-User-UIDs** — UIDs sind pro Umgebung hardcodiert. Sollten in Umgebungsvariablen oder eine DB-Konfigurationstabelle verschoben werden.
  **Priorität:** tief · **Komplexität:** klein

- **`enumMappings.ts` — numerische Enum-Brücke** — Diese Mappings existieren, weil `Allergen` und `Diet` Enums numerisch sind. Kann nach Migration zu String-Enums vollständig gelöscht werden.
  **Priorität:** mittel · **Komplexität:** klein (nach Enum-Migration löschen)

- **`APP_PRIMARY` mehrfach definiert** — `stylesMaterialListPdf.ts`, `stylesShoppingListPdf.ts`, `stylesMenuplanPdf.ts` und `stylesRecipePdf.ts` definieren je `APP_PRIMARY = "#006064"`. Seit Story 7.5 gibt es `PDF_TOKENS.color.primary` (genutzt von der Abrechnung); die vier Dateien sollten darauf umstellen.
  **Priorität:** tief · **Komplexität:** klein

- **`pdfFontRegistration.ts` — Roboto kursiv nur in Gewicht 100** — Kursiv ist nur als «thin» registriert und druckt sehr schwach. Die Abrechnung (Story 7.5) zeigt Kommentare darum grau statt kursiv. Für echte Kursivschrift Roboto Italic 400 registrieren (gleiche Quelle wie die übrigen Schnitte).
  **Priorität:** tief · **Komplexität:** klein

_(Claude Code: append entries here for anything that doesn't fit the categories above. If a pattern repeats, create a new category.)_
