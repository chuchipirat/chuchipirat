# Lessons Learned

## 2026-03-20: Always plan before coding — no exceptions (repeated mistake)

**What happened (1st time)**: User asked for changes to the where-used result display (grouping, navigation, different info). I immediately started coding (SQL migration, type changes, UI rewrite) without presenting a plan or getting confirmation.

**What happened (2nd time)**: Same session, different task. User asked to add unit conversion navigation and a recipe autocomplete. I again jumped straight into research + implementation without presenting a plan first. Even after being corrected once already.

**Rule**: CLAUDE.md says "Plan first, code second. Always create a plan before writing code. Discuss the approach, outline the steps, get confirmation. Never jump straight into implementation." This is a HARD rule, not a guideline. It applies to EVERY non-trivial change — including follow-up requests in the same conversation.

**How to apply**: When the user asks for a change: (1) Research/read code to understand the problem. (2) Enter plan mode and present the approach. (3) Wait for confirmation. (4) THEN implement. The only exception is truly trivial single-line fixes. If in doubt, plan first. Being corrected twice in the same session means this pattern is deeply ingrained — be extra vigilant.

## 2026-10-10: Never run `npx prettier --write` on whole files

**What happened**: To format my own additions I ran `npx prettier --write` on seven files. The repo has no prettier config — the style (`bracketSpacing: false`) lives only in the user's VS Code settings — so prettier reformatted every import (`{App}` → `{ App }`) and rewrapped existing lines, including files with the user's uncommitted work. Caught it in `git diff`, restored with `--no-bracket-spacing` and `git checkout` of a clean file.

**Rule**: Write new code already in the project style instead of formatting afterwards. If formatting is needed, use `npx prettier --no-bracket-spacing` and only on files where the diff afterwards shows nothing but my own lines.

**How to apply**: After any formatter run, check `git diff --stat` and the removed lines (`git diff | grep "^-"`) before going on. Untracked files can't be restored from git — never format those blind.

## 2026-10-11: UI wording is "Anlass", never "Lager"

**What happened**: My Epic 6 plans and JSDoc used "Lagertag", "Lagerende", "vor dem Lager". In review I even asked the user to change their correct "Anlasstage" to "Lagertage". The app uses "Anlass" consistently (~35× in `src/constants/text`).

**Rule**: User-facing texts, plans and German comments say "Anlass", "Anlasstag", "Anlassende". English identifiers (`campDays`) may stay.

**How to apply**: Before proposing UI wording, grep `src/constants/text` for the existing term instead of using my own vocabulary.

## 2026-10-15: Expense-Tracking plans go into the story file, not todo.md

**What happened**: For package 6.2c I prepended the plan to `.claude/tasks/todo.md`, following the global "write plan to todo.md" rule. The user wants feature work on expense tracking tracked only in `.claude/tasks/Expense Tracking.md`.

**Rule**: For the expense-tracking feature, plans, checklists, deviations and review notes go into the matching package section of `Expense Tracking.md`. Do not touch `todo.md` for this feature.

**How to apply**: Before writing a plan, check whether the feature has its own story/task file in `.claude/tasks/`; if so, plan there.

## 2026-10-16: Identifiers say "event", never "camp"

**What happened**: The 6.1–6.3 plans and my code sketches used `campDays`, `campDayKeys`, `elapsedCampDays`, `cumulativeByCampDay` etc. The user had these renamed throughout: the code always talks about the *event*, never about a camp.

**Rule**: English identifiers use `event` (`eventDays`, `eventDayCount`, `getEventDayIndex`), matching the German "Anlass" in UI and comments. Never `camp`, also not in plan sketches or test fixtures.

**How to apply**: Before naming anything, grep for the existing term (`grep -rn "eventDay" src`). Also my comments in code sketches must be German, even when I post them only in chat — the user copies them into the code.

## react-pdf: `wrap={false}` an `<Page>` macht die Seite so hoch wie ihr Inhalt (2026-10-25)

**What happened**: The Story 7.3a plan put `<Page size="A4" wrap={false}>` on each receipt page to guarantee "one receipt = one page". In the export the receipt pages were not A4 but only as tall as their content. Cause: `paginate` in `@react-pdf/layout` returns a `wrap={false}` page unchanged and skips `splitPage`, which is the step that sets the page box height from `size`.

**Rule**: Never put `wrap={false}` on a `<Page>`. Use it only on `View`s inside the page. A "fills the rest of the page" layout (`flexGrow: 1`, image `objectFit: "contain"`) already keeps the content on one page.

**How to apply**: Before planning a react-pdf prop on `Page`, check its handling in `node_modules/@react-pdf/layout/lib/index.js` (`paginate`, `splitPage`), not just the typings.

## pdf-lib: Fehlerklassen sind nicht erkennbar (2026-10-25)

**What happened**: The 7.3b plan said to filter encrypted PDFs with `error.name === "EncryptedPDFError"` or `instanceof`. Neither works: pdf-lib ships ES5 code (tslib `__extends`), where `_super.call(this, msg)` returns a plain `Error`, so `instanceof` is false and `name` is "Error". Same for every pdf-lib error class.

**Rule**: Never detect a library's custom error class without checking its compiled output first. For pdf-lib, avoid the throwing path (e.g. `ignoreEncryption: true` + `isEncrypted`) and throw an own error class.

**How to apply**: Before planning error handling around a third-party error class, write a 5-line probe test (`new LibError() instanceof LibError`, `.name`) and run it.

## Sammelansicht: bekannte eigene Daten nicht wegwerfen (2026-10-25)

**What happened**: The 7.4 plan (F8) gave every person blank lines under "Alle Personen", including the logged-in user, although their own payment details were already loaded. The user noticed in the export that their own section stayed empty.

**Rule**: When a feature has a "one person" and an "everyone" variant, ask per person which data is already known. Don't simplify the "everyone" case to "nothing filled" just because there is no form for it.

**How to apply**: When planning, write one line per case in the decisions (own person / other person / everyone → own section / everyone → others) and say what each one shows.

## Mutationsproben: Jest-Exit-Code sagt hier nichts (2026-10-27)

**What happened**: In Story 7.5 the probe scripts judged a mutant by Jest's exit code (`if npx jest …; then ÜBERLEBT; else gefangen`). In this repo Jest ends with exit code 1 even when every test passes (obsolete snapshot files), so every probe reported «gefangen». The plan file already said so (7.2: «nur ‹Tests: … failed› zählt»), but I didn't apply it. It surfaced only because a deliberately harmless mutant was «caught». After fixing the scripts, one real gap (comments in the card height estimate) survived and needed a new test.

**Rule**: A probe counts as caught only when the Jest output contains `Tests: … failed`. Never use the exit code.

**How to apply**: Every probe script uses `npx jest … 2>&1 | grep -aqE "^Tests:.* failed"` (`-a`: a test title with a control character, e.g. a NUL byte, makes grep treat the output as binary and miss the line, 2026-10-28). Before the first probe, run the script's test command once without a mutation and check that it reports «ÜBERLEBT».

## Keine Plan-Verweise im Code (2026-10-27)

**What happened**: The JSDoc I wrote for `ExpenseExport` contained "(E3, Epic 8 O1)". The user removed it: the plan file will be deleted later, so these references point nowhere.

**Rule**: Comments, JSDoc and test names never reference plan IDs (Epic, Story, E3, O1, X8). Write the reason itself.

**How to apply**: Before handing over code, `grep -nE "Epic|Story|\b[EOX][0-9]+\b"` over the changed files.

## Tests first: check planned values exactly, not with `expect.anything()`

**What happened**: In 8.2 the page test checked the Sentry context with `expect.anything()`. The plan said "CSV exportieren"; the implementation used "Abrechnung erstellen", copied from the neighbouring handler, and the test stayed green.

**Rule**: When tests are the definition of done, every value the plan names (context strings, analytics payloads, file names) is asserted exactly.

**How to apply**: In the mutation probes, also try "value copied from the neighbouring handler", not only "call missing".

## Caching: check the real header before explaining it (2026-10-31)

**What happened**: A deleted receipt still ended up in the ZIP. I explained it with Supabase's default `Cache-Control: max-age=3600`. But receipts are uploaded with `cacheControl: "0"` (the code says so, and `storage.objects.metadata` on DEV shows `max-age=0`), so the explanation was wrong. The workaround I gave (DevTools "Disable cache" / "Block request URL") still worked.

**Rule**: Before blaming a cache, check the actual value: the upload call, `storage.objects.metadata->>'cacheControl'`, or the response header in DevTools.

**How to apply**: Grep for `cacheControl` at the upload call, or read the metadata read-only on the local DB, before answering.

## Before adding a rule the spec doesn't have, check who can act on it (2026-11-01)

**What happened**: For the receipt reminder (Epic 9, E5) I added "former cooks still get the mail, they're their receipts". The user corrected it: only cooks can see an event, so the link is useless to a former cook. The mail must then go to all current cooks.

**Rule**: When I extend a requirement, check access first: can the recipient actually open what the mail or button points to? In this app, events are visible only to `event_cooks`.

**How to apply**: For every new recipient or actor, ask "does this person pass RLS for the target page?" before writing the rule down.

## Tests first: never call the missing function while the file loads (2026-11-01)

**What happened**: In the 9.3 tests I built the mail text once inside `describe` (`const text = buildReminderText(…)`). As long as the function didn't exist yet, that threw while the file loaded. The whole file then reported "0 tests", and the user's 39 green tests from 9.1/9.2 disappeared with it.

**Rule**: In tests written before the implementation, call new functions only inside `test(…)` (or a helper called from there), never at module or `describe` level.

**How to apply**: After writing the tests, run them once against the user's current file (without the throwaway version). Expect "N passed, M failed", never "0 total".

## «Nein» heisst anhalten, nicht trotzdem umsetzen

Der Nutzer antwortete auf meinen Vorschlag `buildReminderGreeting` mit «No» und erklärte, was er gemeint hatte. Ich schrieb trotzdem sofort die Tests und gab ihm die Umbauschritte, statt nachzufragen. **Regel:** Lehnt der Nutzer einen Vorschlag ab, nichts dazu bauen, auch keine Tests. Auch wenn der Vorschlag nach der Klärung noch sinnvoll scheint: Begründung und einfachere Alternative nennen, dann auf sein Ja warten.

## Browser-Checklisten aus den Importen ableiten, nicht aus der Erinnerung (2026-11-05)

**What happened**: Im Abhängigkeits-Upgrade schrieb ich zweimal falsche Prüfschritte: Tiptap «im Rezept» (steckt nur in Mail-Konsole und Systemmeldungen) und Fuse «in der Rezeptsuche» (die sucht per Datenbank-`ilike`, Fuse nur im Duplikat-Hinweis). Der Nutzer suchte dann nach einem Fehler, der keiner war.

**Rule**: Bevor ich einen Browser-Test für ein Paket vorschlage, `grep -rln "<paket>" src` und daraus die Seiten ableiten.

**How to apply**: Die Fundstellen (Datei:Zeile) direkt in den Prüfschritt schreiben, damit der Nutzer sieht, woher er kommt.

## Behauptungen über Bibliotheken und Bundles erst messen (2026-11-06)

**What happened**: Im Tooling-Epic sagte ich zweimal etwas Falsches mit Überzeugung: «FeedbackFab-Farben wirken nie» (Sentry übernimmt sie zur Laufzeit doch, nur der Typ verbietet es) und «Haupt-Bundle 30 % kleiner mit Vite 8» (die Startladung war gleich, nur auf 65 Dateien verteilt). Dazu schlug ich einen abgeleiteten Typ vor, der in Wahrheit `any` war.

**Rule**: Vor einer Aussage über Bibliotheksverhalten den Code in `node_modules` lesen; Bundle-Gewinne an den Dateien messen, die `build/index.html` beim Start lädt; jeden aus einer Bibliothek abgeleiteten Typ mit einem falschen Wert gegen `tsc` prüfen.

**How to apply**: In Plänen kennzeichnen, was gemessen und was vermutet ist («Vermutung, prüfe ich beim Umsetzen»).

## «Darf nicht vorkommen»-Tests vollständig machen (2026-11-06)

**What happened**: Mein Test «`attachTo` bekommt nur Texte» prüfte `themeLight`/`themeDark`, nicht `colorScheme`; das doppelte `colorScheme` fiel erst im Review auf.

**Rule**: Bei Negativ-Tests jede Eigenschaft prüfen, die vor der Änderung an dieser Stelle stand.

## Commit nur hinter grünem Testlauf (2026-11-06)

**What happened**: Im MUI-Epic committete ich, obwohl der volle Jest-Lauf 69 Fehler zeigte. Die Befehlskette prüfte nur die Ausgabe per `grep`, nicht den Exit-Code. Ursache der Fehler: Test-Mocks von `@mui/x-charts/LineChart` versteckten den neu importierten `lineClasses`.

**Rule**: `git commit` nur in einer Kette hinter `npx vitest run && npx tsc --noEmit && npm run lint`. Wird ein Modul in Tests gemockt, das neu auch Hilfswerte exportiert, im Mock `...(await vi.importActual(...))` behalten.

## zsh: Dateilisten nie als einfache Variable (2026-11-06)

**What happened**: Für eine Wegwerf-Prüfung legte ich `FILES="a b c"` an und sicherte mit `for f in $FILES`. zsh teilt unquotierte Variablen nicht auf; Sicherung und Rücksetzen schlugen fehl, die Dateien des Nutzers enthielten danach meine Probeänderungen. Wiederhergestellt per Gegen-Ersetzung.

**Rule**: Listen als Array (`files=(a b c)`, `for f in $files`) oder über `… | while read -r f`. Vor jedem Rücksetzen prüfen, dass die Sicherung existiert (`ls`), und danach mit `git diff` gegen den erwarteten Nutzerstand vergleichen.

## Realtime-Fehler gegen einen Ablauf testen, nicht gegen ein Echo (2026-11-06)

**What happened**: «Eigene Änderung leuchtet auf» behob ich zuerst mit einer längeren Nachlaufzeit. Die Ursache war, dass verworfene eigene Echos die Vergleichsbasis veralten liessen; das zeigte sich erst beim zweiten Klick.

**Rule**: Bei Realtime-/Echo-Fehlern klären, ob der Zeitpunkt oder die Verarbeitung des Echos falsch ist, und einen Test mit mehreren aufeinanderfolgenden Echos schreiben (eigenes, dann fremdes).


## Datenschutz-Option erst beim Leser prüfen (2026-11-06)

**What happened**: Für Sentry 11 schlug ich `httpHeaders: false` vor, um keine Header zu senden. Im Browser liest `httpContextIntegration` aber genau daraus den User-Agent; ohne ihn fehlen Browser/OS an jedem Event und Sentrys Crawler-Filter greift nicht mehr. Aufgefallen erst durch die Rückfrage des Nutzers.

**Rule**: Bevor eine SDK-Option ausgeschaltet wird, im Quellcode (`node_modules/@sentry/*/build/esm`) nachsehen, welche Integrationen sie lesen, und die Folgen nennen. Bei einem neuen Major die Vorgaben in den Typen lesen; sie können still mehr Daten sammeln.

## Asynchroner Test, der vor dem Ergebnis grün ist (2026-11-06)

**What happened**: Der zxcvbn-Test ohne Mock erwartete «Schwach» für «passwort» und ein deutsches Wort. Die Anzeige startet mit Score 0 = «Schwach», also war der Test grün, bevor die Bibliothek antwortete; die Mutation «ohne deutsches Wörterbuch» blieb grün.

**Rule**: Entspricht der Startzustand dem erwarteten Ergebnis, zuerst einen anderen Zustand herstellen und abwarten (starkes Passwort → «Stark»), dann per `rerender` auf das Ziel wechseln. Mutationsprobe vor dem Commit.

## Vergleichsbuilds mit explizitem Node (2026-11-06)

**What happened**: Ein Build im Worktree unter `$CLAUDE_JOB_DIR` lief mit Node 20 und brach ab; `.nvmrc` greift dort nicht.

**Rule**: Für Builds ausserhalb des Repos `PATH=~/.nvm/versions/node/v24.*/bin:$PATH` setzen und beide Seiten eines Vergleichs mit derselben Version bauen.

## Sitzungs-Node vor dem Messen prüfen (2026-11-06)

**What happened**: Die Hintergrund-Sitzung lief mit Node 20 / npm 10.8, obwohl `.nvmrc` und der nvm-Standard des Nutzers 24 sind. `npm outdated` zeigte darum «Latest»-Versionen, die älter waren als die installierten, und ich erklärte das zuerst falsch mit Registry-dist-tags.

**Rule**: Am Anfang jeder Messung `node -v && npm -v` ausgeben. Weicht die Version ab, `PATH=~/.nvm/versions/node/v24.*/bin:$PATH` setzen und Messungen wiederholen. Unplausible Werte eines Werkzeugs zuerst auf die Umgebung prüfen, bevor eine Erklärung behauptet wird.

## Browser-Rundgang: Layoutverschiebung und Geräteansicht (2026-11-06)

**What happened**: Zwei gebündelte Klicks auf DataGrid-Zeilen trafen «alle auswählen», weil nach dem ersten Klick eine Auswahlleiste erschien und die Tabelle nach unten schob. In der DevTools-Geräteansicht liefen Mausklicks der Chrome-Erweiterung in einen 30-s-Timeout.

**Rule**: Nach einem Klick, der Layout ändern kann (Auswahl, Dialog, Leiste), vor dem nächsten Klick einen Screenshot nehmen. Bei offener Geräteansicht Buttons per `element.click()` über `javascript_tool` auslösen und nur das Layout per Screenshot prüfen.

## Gestapelte PRs: zuerst umhängen, dann Branch löschen (2026-11-07)

**What happened**: Beim Mergen des PR-Stapels (#252 → #261) löschte `gh pr merge --delete-branch` den Branch von #252. GitHub hat den darauf aufbauenden PR #254 dabei nicht umgehängt, sondern **geschlossen**. Reparatur: Branch aus dem Head-Commit wiederherstellen, #254 öffnen, Basis auf `develop`, Branch wieder löschen.

**Rule**: Vor jedem Merge eines gestapelten PRs den nächsten PR per `gh pr edit <next> --base develop` umhängen, erst dann mit `--delete-branch` mergen. CI startet nach einem Basiswechsel nicht von selbst (nur `opened`/`synchronize`/`reopened`), darum den umgehängten PR einmal schliessen und wieder öffnen. Zwischen zwei Merges auf den TEST-Deploy warten, der Workflow hat keine `concurrency`-Sperre. Und: `gh pr merge` wechselt lokal auf die Basis und löscht den lokalen Branch, wenn man auf dem Head-Branch steht.

## Before planning, prove claims about the code with grep/ls (2026-11-08)

**What happened**: In Product Matching 1.3/1.4 I justified a hook fallback with "the admin pages open the dialog in CREATE mode with an empty name". Both `/products` and `/materials` open it in EDIT mode only. In 1.5 the plan said "`dialogMaterial.test.tsx` doesn't exist yet"; it had 12 tests.

**Rule**: A statement in a plan about call sites, modes or existing files is backed by a command I actually ran, not by memory of the outline.

**How to apply**: For every call site in a plan, `grep -n "<Component"` and read the `dialogType`/mode prop. For every file the plan creates, `ls` it first.

## Bulk replace only on my own files (2026-11-08)

**What happened**: Renaming `product_creation_logs` → `item_creation_logs` with `sed` across the folder also changed the user's `creationLog.types.ts` in coaching mode.

**Rule**: In coaching mode, bulk edits (`sed`, scripts) touch only files I wrote. For the user's files, list the places and let the user change them.

**How to apply**: Before a `sed -i` over several files, `grep -l` first and drop every file that isn't mine.

## Sort tests: every level must contradict the next one (2026-11-14)

**What happened**: In Product Matching 2.4–2.7, twelve mutation probes on sort orders stayed green. The test data happened to give the same order with a level removed: alphabetical matched the position in the name, alphabetical matched the score ("Tomatem" < "Zimt"), contains/similar never had a counter-example.

**Rule**: For each sort level, the test data contains a pair where this level and the next lower one disagree.

**How to apply**: Before writing an order test, write down for each level: "without this level, the result would be …". If that equals the expected result, change the data.

## Check fixture expectations against existing functions (2026-11-14)

**What happened**: Case 14 of the matching fixture expected "similar, score 1" for "griechischer joghurt laktosefrei". After `normalizeName` it was the same name as an existing product, so it must block. Found only in 2.6.

**Rule**: When a fixture states an expected result, run its inputs through the functions that already exist (normalization, analysis) and check the expectation still makes sense.

**How to apply**: After writing a fixture case, run a one-off script with the existing functions on its input.

## Lists for people: look at volume and top entries on real data while planning (2026-11-14)

**What happened**: The plan for the duplicate search took "same matches as the creation check" literally. Only the measurement after the tests showed 15,964 pairs, the top 300 mostly property variants ("Rahm" ↔ "Rahm, vegan") that are never duplicates. A decision (same properties only) had to be added afterwards.

**Rule**: For any output a person works through (QA list, suggestions), check during planning how many entries real data gives and what the top 20 look like, not just the runtime.

**How to apply**: Run the throwaway implementation on the local data export before showing the plan, and put count + top examples into the plan.

## Prüfskripte für Migrationen pro Schritt schneiden (2026-11-14, Product Matching 3.1)

- **Fehler:** Ein Prüfskript für eine ganze Migration, die Schritte ✋ aber einzeln. Die Anleitung «Teil 1 auskommentieren» für Schritt 2 war falsch, weil Synonym-Prüfungen in vier Teilen steckten; zudem verdeckte ein Node-EPIPE-Stacktrace das `ERROR:` von psql, der Nutzer meldete «grün», obwohl `CREATE TABLE` scheiterte.
- **Regel:** Prüfskripte so aufteilen, dass jeder ✋-Schritt eine eigene Datei/einen eigenen Aufruf hat, und jede Anleitung «Schritt X prüfen» vorher selbst gegen eine Referenz nur mit den Schritten bis X laufen lassen. Erzeugende Skripte in einer Pipe übergehen EPIPE. Im Aufruf sagen, woran «grün» zu erkennen ist (letzte Zeile «… BESTANDEN»), und eine Meldung «grün» selbst nachprüfen.

## Text-Tabellen im Plan: eine Konstante pro Zeile (2026-11-22, Product Matching 3.6b)

- **Fehler:** Zwei Texte in einer Zelle mit Klammer-Notiz («… Teste nochmals. (Auswirkung: «… Berechne nochmals.»)»); die Notiz landete wörtlich im Code. Eine Text-Funktion, die die Tests importierten, fehlte ganz in der Tabelle.
- **Regel:** Jede Konstante eine eigene Zeile mit Namen und exaktem Wortlaut, keine Anmerkungen in der Wortlaut-Spalte. Vor dem Zeigen des Plans die Tabelle gegen die Importe der vorab geschriebenen Tests abgleichen.

## Zwischenspeicher: jeden Teil des Schlüssels testen (2026-11-21, Product Matching 3.6a)

- **Fehler:** Der gespeicherte Index hing an `saved` **und** `products`; getestet war nur `saved`. Die Mutation «Produkte ignorieren» blieb grün.
- **Regel:** Für jeden Teil eines Cache-Schlüssels einen eigenen Test: nur diesen Teil ändern, Neuaufbau erwarten.

## Layout-Fehler, die nur der Browser zeigt (2026-11-22, Product Matching 3.6b)

- **Fehler:** `sx={{width: 1}}` ist 100 %, nicht 1 px (unsichtbare Beschriftung wurde volle Breite, waagrechter Bildlauf); `gridArea` ohne `gridTemplateAreas` setzte Zellen falsch. Tests in jsdom sahen beides nicht.
- **Regel:** In `sx` Pixel als Text schreiben; Raster mit benannten Bereichen. Nach jeder Layout-Änderung im Browser `scrollWidth > clientWidth` des Dialogs prüfen.


## Umsetzungsschritte in Teilschritten erklären (2026-11-22, Product Matching 4.1)

- **Fehler:** Die «Deep Dive»-Erklärung zu Schritt 2 (`toMatchCandidates`) packte vier Änderungen, zwei Designfragen, Testtabelle und Stolperfallen in eine Nachricht. Nutzer: «i dont get it. lets do step by step».
- **Regel:** Ein Schritt mit mehreren Änderungen wird in Teilschritte zerlegt (2a, 2b, …), jeder mit einem Ziel in einem Satz, «Was du tust» als nummerierte Liste und einer Prüfung mit erwartetem Testbild (welcher Test grün/rot und warum). Erst den nächsten Teilschritt zeigen, wenn der Nutzer den vorherigen meldet. Vorher ein konkretes Ein-/Ausgabe-Beispiel des Ziels.

## Rückblick Epic 4 (2026-12-09, Product Matching)

- **Lazy geladene Listen:** Der Plan für den Material-Dialog nahm an, der Menüplan habe die Produkte schon; sie kamen erst später (B1, nur im Browser gesehen). **Regel:** Im Plan pro Aufrufer nachlesen, wann die übergebene Liste geladen wird, und den Fall «noch leer» als Test oder Browser-Schritt aufnehmen.
- **Eigene Regeln beim Planen anwenden:** `secondaryAction` für einen Button vorgegeben, obwohl die Checkliste UI das seit Epic 3 verbietet. **Regel:** Vor jedem UI-Plan die Checkliste UI durchgehen und die betroffenen Punkte im Plan nennen.
- **Probe-Skripte:** In zsh teilt `$FILES` nicht auf (kumulierte Proben, später leere Ergebnisse); macOS-bash 3 kennt keine assoziativen Arrays. **Regel:** Proben in `bash` mit Arrays (`"${T[@]}"`) und `case` statt `declare -A`; jede Probe muss eine «Tests:»-Zeile liefern, leer heisst «Skript kaputt», nicht «grün». Nach `git checkout --detach` zeigt `HEAD` auf den Commit, nicht mehr auf den Branch.
- **Versionen von Regeln:** `MATCHING_RULES_VERSION` im Plan erhöht, obwohl die Version nie live war (Nutzer hat es beanstandet). **Regel:** Versionen, die ins Protokoll oder in die DB gehen, erst nach einem Release erhöhen; vorher prüfen, was auf PROD tatsächlich steht.
- **Formatieren:** Selbst `prettier --write` auf vorher unsaubere Dateien laufen lassen. **Regel:** Vor dem Schreiben in eine bestehende Datei prüfen, ob sie sauber war; sonst nur die eigenen Zeilen formatieren.

## Rückblick Epic 6 (2026-12-10, Product Matching)

- **Policies beim Planen vollständig lesen:** Der Plan sicherte `usable` nur auf dem UPDATE-Weg ab; die bestehende INSERT-Policy liess alle Angemeldeten einen schon deaktivierten Eintrag mit eigenem Hinweistext anlegen (gefunden durch `security-reviewer`). **Regel:** Bei neuen Spalten, die andere Personen sehen, im Plan jede Policy der Tabelle gegen die neuen Felder prüfen und den Fall als Prüfung ins Prüfskript nehmen.
- **Prüfskripte wiederholbar halten:** Nach dem lokalen Anwenden brachen die Skripte an `CREATE TYPE` ab. **Regel:** Zu Migrations-Paketen gleich ein Rückbau-Skript in `checks/` legen.
- **Autosquash-Basis:** Die erste Runde ab `2a6d5ca1~1` übersah den `fixup!` auf ein älteres Epic-5-Commit. **Regel:** Basis = ältestes Ziel aller `fixup!`-Commits `~1`, danach `grep fixup!` im Log; vorher sagen, wenn dabei Commits eines früheren Epics neu geschrieben werden.
- **Review nach dem Flug:** Formatter-Reste und gelöschte Warum-Kommentare waren schon committet; `format:changed:check` fand sie nicht mehr. **Regel:** Beim Review eines ganzen Epics `prettier --check` über alle Dateien seit der Basis und den Diff gegen die Referenz auch auf gelöschte Kommentare lesen.
- **Abweichende Abläufe zur Entscheidung stellen:** Tab «Aliasse» speichert sofort, die Geschwister-Tabs über den Entwurf; als «Kann später» abgehakt, der Nutzer wollte es gleich. **Regel:** Weicht ein Tab oder Dialog im Ablauf von seinen Geschwistern ab, die Abweichung ausdrücklich zur Entscheidung stellen.

## 2026-12-30: Every new file gets a header comment

**What happened**: The files of Product Matching start with a comment saying what the file is for. In the mobile epic I wrote only the JSDoc of functions, so 24 new files had no header. The habit was never written down as a rule.

**Rule**: Every new source file starts with a short German comment above the imports (purpose, where used, what it leaves to others). Written at the review together with the JSDoc. See `architecture.md`, «File header».

**How to apply**: At each review, check the first line of new files: `git ls-files -o --exclude-standard src`. When a habit proves itself in a feature, write it into the docs at the end.
