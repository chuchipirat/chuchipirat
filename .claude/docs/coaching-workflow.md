# Coaching-Workflow für grössere Features

Arbeitsweise, die sich bei der Abrechnung (Issue #86, Release 2.1) bewährt hat. Gilt für jedes
Feature, das über mehrere Pakete läuft. Einstieg über den Skill `/coach`.

## Rollen

- **Nutzer schreibt den Code**, um das Architektur-Niveau des Projekts zu verinnerlichen.
- **Claude ist Coach:** plant Epics und Pakete, schreibt die Tests vorab, reviewt jeden Stand vor
  dem Commit und schreibt die JSDoc der neuen/geänderten Funktionen.
- Feedback ist ehrlich und konkret, auch wenn es unbequem ist. Claude zeigt Probleme auf und
  erklärt sie, schreibt den Code des Nutzers aber nicht stillschweigend um.
- **Variante «Claude setzt um»:** Für einzelne, vorher ausdrücklich so vereinbarte Pakete
  (z.B. Aufräumen, Politur) implementiert Claude, der Nutzer prüft und testet vor dem Commit.
  Erst nach Freigabe des Plans umsetzen.

## Story-Datei

- Ein Ordner pro Feature: `.claude/tasks/<Feature>/` (z.B. `.claude/tasks/Expense Tracking/`).
  Er ist **nicht in Git** (siehe `.gitignore`).
  - `<Feature>.md`: die Story-Datei, an der wir arbeiten (Aufbau unten).
  - `Epic NN - <Titel>.md`: das **vollständige Archiv** eines abgeschlossenen Epics.
- Pläne, Checklisten, Entscheidungen, Abweichungen und Review-Notizen stehen **nur dort**, nicht
  in `todo.md`.
- **Lebende Roadmap:** Das erste Epic wird bis auf Datei-/Funktionsebene ausgearbeitet, die
  weiteren nur mit Titel und Kurzbeschreibung. Feinplanung jeweils, wenn das Epic ansteht, mit den
  Erfahrungen aus den Reviews davor.
- Erledigtes mit `✅ (Datum: was geprüft wurde)` markieren.

### Epic abschliessen: archivieren statt löschen

Damit die Story-Datei kurz bleibt und trotzdem nichts verloren geht:

1. Den vollständigen Abschnitt des Epics (alle Pakete mit Entscheidungen, Schnittstellen, Tests,
   Abweichungen, Review-Notizen) unverändert nach `Epic NN - <Titel>.md` verschieben, oben mit
   einem Kopf: Zeitraum, Ziel, Ergebnis, PR.
2. In der Story-Datei bleibt pro Epic eine **Kurzfassung** (höchstens ca. 20 Zeilen): was gebaut
   wurde, die wichtigsten Entscheidungen mit einem Satz Begründung, Abweichungen vom Plan,
   PR-Nummer, Link auf die Archivdatei.
3. Rückblick des Epics schreiben (siehe Aufbau), neue Regeln in die Pre-Commit-Checkliste unten.

**Am Ende des Features** ist der Ordner das Logbuch: Story-Datei mit Kurzfassungen, Architektur-
Entscheidungen und Rückblicken als Übersicht, die Epic-Dateien als Detail. Der Nutzer kopiert ihn
in die Dropbox; erst danach wird er in `.claude/tasks/` gelöscht.

### Aufbau

1. **Context:** Ziel des Features, Umfang, Link aufs Issue.
2. **Arbeitsvereinbarung:** Verweis auf dieses Dokument plus feature-spezifische Abweichungen
   (Branch, PR-Zeitpunkt, Helpcenter-Commit).
3. **Architektur-Entscheidungen** (vorab, je mit Begründung).
4. **Out of Scope** (aus dem Issue übernommen).
5. **Epics → Pakete/Stories**, pro Paket:
   - **Worum es geht** (zwei, drei Sätze; bei UI eine ASCII-Skizze)
   - **Entscheidungen** (je mit *Warum*; offene Punkte als Frage an den Nutzer)
   - **Abweichungen vom Umriss** (nach Abgleich mit dem Code)
   - **Schnittstellen:** Dateipfade, Namen, Signaturen, Verhalten, API-Hinweise. **Kein fertiger Code.**
   - **Texte** (Konstanten mit genauem Wortlaut)
   - **Tests (vorab geschrieben, Definition of Done)**
   - **Mutationsproben:** welche absichtlichen Fehler die Tests rot machen müssen
   - **Schritte** mit ✋-Checkpoint nach jedem in sich testbaren Teil
   - **Im Browser ansehen:** Desktop, Handy, ggf. echte Geräte
   - **Typische Stolperfallen**, wo bekannt
6. **Rückblick** nach jedem Epic: was lief schief, welche Regel folgt daraus (neue Punkte in die
   Pre-Commit-Checkliste unten übernehmen).

## Ablauf pro Paket

1. **Feinplanung:** Claude gleicht den Umriss mit dem aktuellen Code ab, hält Abweichungen fest
   und klärt offene Entscheidungen mit dem Nutzer. Multi-User-Folgen vorher durchspielen
   («Was passiert, wenn zwei Köch:innen gleichzeitig …?»).
2. **Tests zuerst:** Claude schreibt die vollständigen Testdateien, prüft sie gegen eine
   Wegwerf-Umsetzung (danach löschen, nie Code in den Dateien des Nutzers lassen). `tsc` bleibt
   rot, bis der Nutzer die Module anlegt, und das wird so angesagt. Mit derselben Wegwerf-Umsetzung
   misst Claude **pro Schritt**, wie viele Tests danach grün und rot sind und welche Fehler `tsc`
   noch meldet. Bei UI-Paketen schaut Claude sie zudem im Browser an, bevor die Schritte feststehen:
   Umbrüche und Ausrichtung sieht kein Test.
3. **Umsetzung durch den Nutzer**, bis die Tests grün sind. Er prüft selbst `tsc`, Lint, Tests
   und die Pre-Commit-Checkliste und meldet **«Paket X.Y fertig, ungecommittet»**. Claude gibt
   **einen Schritt pro Nachricht**, mit Ziel, flach nummerierter Liste, Prüfbefehlen, erwarteten
   Zahlen (grün und rot) und dem, was im Browser zu sehen sein soll.
4. **Review (✋):** Claude liest den Working-Tree-Diff (`git status`, `git diff`) und gibt
   Feedback in vier Kategorien:
   1. Architektur/Pattern-Treue
   2. Namensgebung/Clean Code
   3. Testabdeckung (inkl. Mutationsprobe)
   4. übersehene Edge Cases (Multi-User, Mobile, Zeitzone, Fehlerfälle)

   Befunde nach **Muss** / **Kann** trennen. Jeder Befund nennt das **Prinzip dahinter** (warum
   es so besser ist, was sonst passiert), damit es beim nächsten Mal ohne Review sitzt. Das Review
   ist der wichtigste Lernteil für den Nutzer: gründlich und präzise, nicht nur «sieht gut aus».
   Danach schreibt Claude die JSDoc (Deutsch) direkt in die Dateien, ohne Nachfrage, bei neuen
   Dateien auch den Kopfkommentar über den Importen (`architecture.md`, «File header»).
5. **Fixes:** Nutzer wendet die Muss-Fixes an, Claude prüft nur die Fixes.
6. **Commit erst danach:** ein Commit pro Paket (conventional commit, Deutsch), keine
   «Fix Review Findings»-Nachträge. Claude committet nur auf Aufforderung.

## Regeln

- **Ein Paket = ein Ziel.** Braucht etwas Zusatzarbeit, wird sie ein eigenes Paket davor oder
  danach, nicht nebenbei. Das gilt auch fürs Feature: Neue Ideen ausserhalb des Issues (z.B. eine
  Admin-Funktion) bekommen einen eigenen Branch und PR.
- **Ein PR pro Epic** gegen `develop`, nicht ein grosser PR am Schluss. Unfertiges bleibt hinter
  einem Flag oder einer Admin-Sperre verborgen. *Warum:* Ein Feature-Branch über Monate führte bei
  der Abrechnung zu Cherry-picks, einem doppelten PR und einem riesigen Schluss-Review.
  Abhängigkeiten von anderen Branches zuerst mergen, dann darauf aufbauen, statt zu cherry-picken.
- **Dateigrösse in jedem Review:** Jede berührte Datei über ca. 500 Zeilen ist ein Befund, und das
  Aufteilen wird als nächstes Paket eingeplant, nicht erst im Abschluss-Epic.
- **Nein heisst stopp:** Lehnt der Nutzer einen Vorschlag ab, wird nichts davon gebaut, auch
  keine Tests.
- **Snippets nur auf Wunsch**, dann vollständig und kopierfertig (keine «…», keine erfundenen
  Helfer, deutsche Kommentare).
- **Keine Plan-IDs im Code:** JSDoc, Kommentare und Testnamen nennen nie Epic/Story/Paket-Nummern,
  sondern den Grund selbst.
- **Security-Review** (`security-reviewer`) am Ende jeder Story mit Migration, RLS, Auth,
  Formularen, Uploads, Repositories oder Edge Functions.
- **Abschluss-Epic:** aufräumen (grosse Dateien aufteilen, Styles/Texte ordnen), Regressionslauf
  (`ui-review`), manuelle Testfälle (`generate-testcases`), Helpcenter (`helpcenter-page`),
  Release Notes, Rebase auf `develop`, ein finaler PR.

## Pre-Commit-Checkliste

Allgemein, jedes Paket:

- [ ] `npx tsc --noEmit`, `npm run lint`, `npx vitest run <Muster>` grün
- [ ] `git status` durchgesehen: nur Dateien des Pakets, kein Formatter-Rauschen, keine Reste
- [ ] Nach dem Speichern `git diff --stat`: nur eigene Zeilen. Kommentare/JSDoc *zwischen*
      Methoden mit «Save without Formatting» (`⌘K S`) speichern, sonst formatiert Prettier die
      ganze Klasse
- [ ] Untracked Dateien im Repo: gezielt `git add <pfade>`, nicht `git add -A`
- [ ] Jede neue Datei beginnt mit einem Kopfkommentar, wofür sie da ist
- [ ] Dateinamen == Hauptexport; JSDoc-`@example` zeigt existierende Methodennamen
- [ ] Editor formatiert beim Speichern mit Prettier (nicht dem TypeScript-Formatter); nach dem
      Speichern `tsc` laufen lassen, bevor es weitergeht. `;;` oder `};` ohne `;` im Diff
      heisst «falscher Formatter»
- [ ] Keine Importe aus `__mocks__`/Tests in Produktivcode; nach dem Speichern den Import-Block
      ansehen (der Editor importiert beim Tippen eines Namens gern eine gleichnamige Mock-Datei)
- [ ] Named Imports (`import {AuthUser} from …`); der Auto-Import des Editors wählt gern den
      Default-Export
- [ ] Warum-Kommentare nie ersatzlos löschen; beim Vergleich mit der Referenz Kommentare mitlesen.
      Prop-Kommentare in `@param` verschieben ist in Ordnung, solange der Inhalt bleibt
- [ ] `npm run format:changed:check`: neue und vorher saubere Dateien müssen sauber sein. Vorher
      unsaubere Dateien erscheinen trotzdem in der Liste; **nie** `format:changed` oder
      `prettier --write` darauf (ganze Datei = Rauschen), sondern `git diff` lesen: jede geänderte
      Zeile gehört zum Paket. Ob eine Datei vorher sauber war:
      `git show HEAD:<datei> | npx prettier --stdin-filepath <datei> --check`
- [ ] Aufräumen gehört zum Paket: nach dem Entfernen `grep -rn` nach den alten Namen (Typ,
      Methode, Text) ist leer; steht über gelöschtem Code ein Kommentar, prüfen, ob er zu ihm
      oder zur nächsten Methode gehört
- [ ] Zwei gleichartige Werte (Zweige eines Ternärs, zwei Texte, zwei Props, zwei Callbacks):
      jede Zuordnung gegen ihren Namen lesen; spiegelbildlich rote Tests heissen fast immer
      «vertauscht»
- [ ] Bedingungen vergleichen einen Zustand mit der Konstante (`dialogType === Mode.CREATE`),
      nie die Konstante allein (`Mode.CREATE ? …` ist immer wahr); Eingaben nicht durch eine feste
      Konstante ersetzen (`LABEL[diet]`, nicht `LABEL[Diet.Vegan]`)
- [ ] Ändert sich der Wortlaut in der Oberfläche, die Bezeichner im Code im selben Schritt
      mitziehen (Funktionen, Typen, Text-Konstanten)

Domain-Logik/reine Funktionen:

- [ ] Helfer stehen vor ihren Aufrufern, die exportierte Funktion zuletzt (`const`-Funktionen
      werden nicht hochgezogen); nur die Schnittstelle exportieren
- [ ] `map`/`filter` nur, um ein neues Array zu bauen; Nebenwirkungen mit `forEach`; `Map`/`Set`
      direkt aus Paaren bauen (`new Map(list.map(…))`)
- [ ] Kein Name überdeckt eine äussere Variable (z.B. Parameter `matches` in einer Funktion, die
      selbst `matches` hat)
- [ ] `slice(start, end)` mit beiden Grenzen (`slice(3)` heisst «ab Position 3»); erst `filter`,
      dann zählen (ein `null` im Array zählt mit)

Repositories/Domain-Typen:

- [ ] Repository in `DatabaseService.ts` registriert (Import + Feld + Konstruktor)
- [ ] Cache-Konfiguration in `sessionStorageHandler.class.ts` (`excludeFromCaching: true` bei
      Multi-User/Event-Daten)
- [ ] `date`-Spalten über `formatLocalDate()`/`parseLocalDate()`, nie `.toISOString().split("T")[0]`
- [ ] `orderBy`/`filters`/`.eq(...)` mit DB-Spaltennamen (snake_case), nicht Domain-Feldnamen
- [ ] Domain-Typen importieren keine Domain-Klassen nur für einen Feldtyp
- [ ] Nullability der Domain-Felder == Tabellendefinition
- [ ] Zuordnungstabellen mit dem genauen Typ (`Record<number, WeatherCondition>`, nicht `string`);
      ein Type Guard (`day is …`) weiter unten verdeckt sonst einen Tippfehler vor `tsc`
- [ ] Row-Typ ohne Index-Signatur (`[key: string]: unknown` lässt fehlende oder vertippte Felder
      durch); ein `type` erfüllt `Record<string, unknown>` auch ohne

UI/Komponenten:

- [ ] Jeder Schreibaufruf in `try/catch` → zentrales `handleError`; Dialog schliesst nicht
      «erfolgreich», wenn nichts gespeichert wurde
- [ ] Keine Hooks nach frühem `return` (prüft ESLint `rules-of-hooks` als Fehler); `exhaustive-deps`-Warnungen nicht durch blosses Ergänzen der Abhängigkeiten «beheben», erst fragen, ob der Effekt bei jeder Änderung wirklich neu laufen soll
- [ ] Kein `console.log`, `debugger`, auskommentierter Code, ungenutzte Exporte
- [ ] Eigener Analytics-Event pro Aktion (kein kopiertes `..._CREATED`)
- [ ] Neues Pflichtfeld → alle Fixtures/Mocks nachgezogen
- [ ] `[...array].sort()`, nie in place auf State; `useMemo`-Dependencies vollständig
- [ ] `localStorage`-Zugriff in `try/catch` (kann werfen), ohne Sentry
- [ ] Komponenten mit eigener Logik in eigene Datei (Richtwert < 500 Zeilen)
- [ ] Dialoge über `ResponsiveDialog`, Schubladen mit `useCloseOnBack`, Formulare mit
      `useDiscardGuard`; Touch-Ziele gross genug
- [ ] Keine doppelte Oberfläche (`mobile.md`): `useIsMobile`, `useMediaQuery` und `display: none`
      im Diff einzeln begründen, sonst Breakpoints in `sx`
- [ ] Props in geschweiften Klammern entgegennehmen (`({condition}: Props)`); ohne sie ist der
      Parameter das ganze Props-Objekt
- [ ] Übrig gebliebene `{" "}` im JSX entfernen (Prettier setzt sie bei Leerzeichen am Zeilenende)
- [ ] Dialoge mit CREATE/EDIT: modusabhängige Logik dort an den Modus binden, wo sie startet
      (z.B. im Öffnen-Effekt), und den anderen Modus im Test prüfen
- [ ] Alles, was werfen kann, im `try`, auch das `await` einer Vorbereitung; Ladezustand im
      `finally` zurücksetzen
- [ ] Feld mit eigenem Zustand: immer `value` **und** `onChange` (sonst unkontrolliert)
- [ ] Kinder eines Layout-Containers (Stack, Grid, Flex) sind je ein Element, kein Fragment
- [ ] Breitere Inhalte als ein Icon (Chip, Text) im Fluss der Zeile, nicht als
      `secondaryAction` (MUI reserviert dort nur 48 px)
- [ ] In `sx` Pixel als Text («1px»): Zahlen bis 1 sind Anteile (`width: 1` = 100 %);
      `gridArea` nur mit `gridTemplateAreas`
- [ ] Nach rein optischen Änderungen die Tests des Bauteils laufen lassen (Buttons verlieren
      beim Umbauen gern `type="submit"` oder `disabled`)
- [ ] Ergebnis- und Vergleichsansichten: vor dem Plan ein Mockup (Desktop und Handy)
- [ ] Buttons nennen die Aktion (`BUTTON_*` aus `buttons.ts`, z.B. «Erstellen», «Speichern»),
      nie «OK»

Tests (Regeln: `.claude/docs/testing.md`):

- [ ] `vi.mock` nur auf oberster Ebene; `...Once`-Warteschlangen per `mockReset` in `beforeEach`
      leeren (`clearAllMocks` leert sie nicht)
- [ ] Realtime/Callbacks: Callback aus dem Mock lesen und selbst aufrufen
- [ ] Grüne Tests ersetzen `tsc` nicht: Vitest entfernt die Typen ungeprüft, ein falscher
      Typ-Import fällt nur `tsc` auf
- [ ] Mutationsprobe gemacht: Code absichtlich kaputt → Test wird rot
- [ ] Asynchrones Ergebnis: Entspricht der Startzustand schon dem erwarteten Ergebnis (z.B.
      Score 0 = «Schwach»), zuerst einen anderen Zustand herstellen und abwarten, dann wechseln
- [ ] Vorab geschriebene Tests nie an den Code anpassen; scheint ein Test falsch, im Review melden
- [ ] Jeder Wert eines Entscheidungs-/Ergebnis-Enums hat mindestens einen Test; auch bei «bleibt
      unverändert» jeden Eingabewert prüfen (`test.each`), nicht nur den naheliegenden
- [ ] Sortierung: Testdaten so wählen, dass jede Stufe der nächsttieferen widerspricht (sonst
      bleibt «Stufe weg» grün, weil z.B. alphabetisch zufällig dieselbe Reihenfolge ergibt)
- [ ] Algorithmen (Abstand, Index, Zwischenspeicher): zusätzlich gegen eine einfache Referenz
      über erzeugte kleine Eingaben prüfen, nicht nur Beispiele
- [ ] Erwartungen einer Fixture mit den schon vorhandenen Funktionen gegenrechnen (z.B. ist der
      Name nach der Normalisierung schon gleich?)
- [ ] Beträge mit Tausender-Apostroph/geschütztem Leerzeichen über die Formatierungsfunktion
      erwarten, nicht hart codiert
- [ ] Zwischenspeicher: jeden Teil des Schlüssels einzeln ändern und den Neuaufbau erwarten
- [ ] Browser-APIs, die jsdom fehlen (`scrollIntoView`, `matchMedia`), im Test gezielt mocken
- [ ] Vor dem Löschen einer Testdatei jedes `describe` lesen: Eine Datei mit dem Namen einer
      Funktion kann auch andere testen; deren Tests sonst verschieben, nicht mitlöschen
- [ ] Bauteile, die gemountet bleiben und nur `open` wechseln: zweimal öffnen testen; Effekte
      beim Öffnen lesen sonst Zustand, den ein `setState` im selben Durchlauf erst setzt

Abhängigkeits-Upgrades:

- [ ] Nutzungsstellen aus den echten Importen bestimmt (`grep` nach dem Paketnamen), Browser-Test
      daraus abgeleitet, nicht aus der Erinnerung
- [ ] Laufen die Tests die Bibliothek echt oder ist sie überall weggemockt? Wenn weggemockt: vor
      dem Upgrade einen Test mit der echten Bibliothek schreiben
- [ ] Nach `npm update --save`: Bereiche in `package.json` gegen `npm ls` abgeglichen (gemeinsam
      genutzte Pakete werden nicht immer angehoben)
- [ ] Risikobereich im Browser geprüft, auch wenn der Changelog harmlos aussieht
- [ ] Behauptetes Fehlverhalten einer Bibliothek im Quellcode (`node_modules/…`) nachgelesen, bevor
      es als Fehler gilt
- [ ] Bundle-Zahlen aus den Dateien gemessen, die `build/index.html` beim Start lädt (nicht nur
      der grösste Chunk)
- [ ] Jedes importierte Paket steht in `package.json` (nicht nur indirekt über ein anderes Paket);
      sonst springt es bei einem Update unbemerkt die Hauptversion
- [ ] Hauptversion einer UI-Bibliothek: CSS-Selektoren auf deren Klassen und Slot-/Toolbar-Props
      gezielt gesucht und im Browser geprüft (brechen still, ohne Typfehler); Selektoren über
      exportierte Klassen (`lineClasses`, `alertClasses` …) statt fester Namen
- [ ] Aus einer Bibliothek abgeleitete Typen geprüft: Mutationsprobe (falscher Wert → `tsc` rot);
      viele Bibliotheken typisieren Optionen als `any`
- [ ] SDK mit Datenschutz-Optionen (Sentry, Analytics): Vorgaben der neuen Version in den Typen
      bzw. im Quellcode gelesen (neue Version kann mehr sammeln) und im Quellcode nachgesehen,
      **wer** eine Option liest, bevor sie ausgeschaltet wird
- [ ] Vergleichsbuilds (vorher/nachher) mit derselben Node-Version, Node-Pfad explizit gesetzt
      (`.nvmrc` greift ausserhalb des Repos nicht)
- [ ] Vor jeder Messung `node -v` / `npm -v` geprüft (Hintergrund-Sitzungen erben nicht den
      nvm-Standard; npm 10 zeigt in `npm outdated` falsche «Latest»-Werte)
- [ ] Befund aus einem Regressionsrundgang erst als Regression werten, wenn er nicht älter ist
      als das Upgrade (`git log -L`, Code-Herkunft); ältere Befunde als eigenes Issue, nicht im
      Upgrade-PR beheben

Migrationen:

- [ ] Bestehende Migrationen nie ändern; Präfix eindeutig
      (`ls supabase/migrations | sed 's/_.*//' | sort | uniq -d` ist leer)
- [ ] Transaktional gegen die laufende `supabase-db-test` angewendet; RLS mit mehreren Rollen geprüft
- [ ] INSERT-Policy auf Tabellen mit `created_by`: `WITH CHECK (created_by = (SELECT auth.uid()))`
      (der `DEFAULT auth.uid()` greift nur, wenn die Spalte fehlt)
- [ ] Nach `REVOKE ALL … FROM anon, authenticated` nur die nötigen Rechte `GRANT`en, nie `GRANT ALL`
      (sonst bleibt z.B. `TRUNCATE` offen)
- [ ] Gleiche Längengrenzen für gleichartige Textspalten; die Client-Prüfung spiegelt jeden `CHECK`
- [ ] Neue Spalten, die andere Personen sehen: jede Policy der Tabelle (INSERT, UPDATE, DELETE)
      gegen die neuen Felder lesen, nicht nur den Weg der Oberfläche (z.B. darf nicht jede Person
      einen schon deaktivierten Eintrag mit eigenem Hinweistext anlegen)
- [ ] Zu jedem Prüfskript ein Rückbau-Skript in `checks/`, damit die Kette auch nach dem lokalen
      Anwenden in einer Transaktion neu läuft

UI-Pakete zusätzlich: im Browser auf Desktop, Tablet und Handy angesehen (`ui-review`).

Abschluss jedes Epics:

- [ ] `prettier --check` über alle Dateien des Epics (`git diff --name-only <Basis> HEAD`):
      vorher saubere Dateien müssen sauber sein (`format:changed:check` sieht nur Ungecommittetes)
- [ ] `fixup!`-Commits: Rebase-Basis = ältestes Ziel `~1`; danach ist
      `git log --oneline <Basis>..HEAD | grep fixup!` leer
