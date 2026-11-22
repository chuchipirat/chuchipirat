---
name: ux-writing
description: UX-Writing-Styleguide von chuchipirat – Tonalität, Anrede, Terminologie, Gendering, Rechtschreibung. Pflichtlektüre für alle sichtbaren Texte.
version: 0.5
status: Diskussionsgrundlage
---

# UX-Writing-Styleguide chuchipirat

> [!note] Zweck
> Referenz, damit alle Texte in App, Website, Support und Newslettern mit einer Stimme sprechen. Lebendes Dokument – Ergänzungen und Korrekturen sind ausdrücklich erwünscht.

> [!tip] Für Claude Code
> Dieses Dokument gilt für alle sichtbaren Texte (Labels, Buttons, Platzhalter, Hilfetexte, Fehlermeldungen, Dialoge, `aria-label`). Texte gehören in `constants/text` und nicht direkt in Komponenten. Im Zweifel nach den Regeln unten entscheiden. Bei Widerspruch oder Lücken nachfragen, statt einen neuen Stil zu setzen. Wenn eine Entscheidung hier fehlt, am Ende der Arbeit als Vorschlag für Kapitel 8 festhalten.

---

## 1. Grundprinzipien

1. **Klarheit vor Persönlichkeit.** Chuchipirat wird von ehrenamtlichen Lagerköch*innen unter Zeitdruck genutzt. Die Person muss zuerst verstehen, was passiert und was zu tun ist – Charakter kommt danach.
2. **Eine Stimme, zwei Lautstärken.** Chuchipirat hat eine erkennbare, jugendlich-frische Persönlichkeit mit Piraten-/Koch-Metaphorik. Wie laut diese Stimme auftritt, hängt vom Kontext ab (siehe Kapitel 3).
3. **Schweizer Deutsch, keine Übersetzung aus dem Englischen.** Keine unübersetzten englischen Begriffe in nutzer*innensichtbaren Texten (zum Beispiel nicht «Users»).

---

## 2. Anrede

- Durchgängig **Du** – in der App, auf der Website, im Helpcenter, in E-Mails und Newslettern. Keine Ausnahmen.
- Begrüssungen dürfen locker sein («Hoi Daniel»), auch in transaktionalen E-Mails.

---

## 3. Tonalität nach Situationstyp

> [!tip] Grundregel
> Humor und Wortspiele nur bei positiven, unkritischen Momenten. Nie bei Fehlern, Warnungen oder Aktionen mit Konsequenzen (Löschen, Zahlungsfehler, Datenverlust). Dort zählt ausschliesslich Klarheit.

| Situationstyp | Tonalität | Beispiel |
|---|---|---|
| **Erfolgsmeldungen** | Verspielt erlaubt, Marken-Wortspiele willkommen | «Tätsch-Bäng-Meringue: Erledigt!» |
| **Leerzustände** | Freundlich-motivierend, leicht verspielt | «Noch keine Anlässe vorhanden. Erstelle deinen ersten Anlass!» |
| **Onboarding / Meilensteine** | Voll in der Markenstimme, Metaphorik ausgeschöpft | «Willkommen an Bord, der chuchipirat» |
| **Newsletter / Marketing** | Voll in der Markenstimme | wie bisher (funktioniert gut) |
| **Formularvalidierung** | Neutral, sachlich, kurz | «Bitte Einheit angeben.» |
| **Fehlermeldungen (technisch)** | Neutral, klar, ohne Wortwitz | «Ein unerwarteter Fehler ist aufgetreten.» |
| **Bestätigungsdialoge (kritisch, zum Beispiel Löschen)** | Neutral, präzise, benennt die Konsequenz | «Dadurch werden alle Daten endgültig gelöscht. Dieser Schritt kann nicht rückgängig gemacht werden.» |
| **Datenschutz / Zahlungen / Spenden** | Sachlich, vertrauensbildend, kein Humor | wie bisher (Donation-Modul ist bereits ein gutes Vorbild) |
| **Admin-Bereich** | Neutral, sachlich, knapp. Keine Markenstimme | «Du hast ungespeicherte Änderungen.» |

> [!note] Beobachtung
> Einzelne bestehende Titel wie `ALERT_TITLE_UUPS = "Uups... da ging was schief."` lohnt es sich, gegen diese Tabelle zu prüfen: Erscheinen sie bei echten Fehlern (Serverfehler, Datenverlust), widersprechen sie der Regel. Erscheinen sie nur bei harmlosen Situationen, sind sie in Ordnung. Reine Beobachtung für die spätere Durchsicht, kein akuter Handlungsbedarf.

---

## 4. Terminologie / Glossar

### Zentrale Begriffe

| Begriff | Verwendung | Kontext |
|---|---|---|
| **Anlass** | Hauptbegriff für das zentrale Planungsobjekt **innerhalb der App/UI** | App, technische Texte, Formulare |
| **Lager** | Marketing, Website, Newsletter, Social Media – emotionaler, zielgruppennäher | Aussenkommunikation, Storytelling |
| Nicht mischen innerhalb eines Textes | Ein Newsletter darf «Lager» sagen, aber nicht mitten im selben Text zu «Anlass» wechseln – ausser ein konkretes UI-Element wird benannt (zum Beispiel «Klicke auf **Anlass erstellen**») | – |

### Weitere Begriffe (bereits konsistent – beibehalten)

`Rezept`, `Menüplan`, `Einkaufsliste`, `Materialliste`, `Zutaten`, `Zubereitung`, `Portionen`, `skaliert`

### Begriffe aus der Produkterkennung (Issue #249)

> [!note] Vorschlag
> Neu aus der Arbeit an «Wortliste und Synonyme». Mit Version 0.4 um die Entscheide aus der UX-Runde zum Tab «Wortliste» ergänzt.

| Begriff | Verwendung | Hinweis |
|---|---|---|
| **Wortliste** | Liste von Wörtern mit Art, die bei der Produkterkennung berücksichtigt werden | Tab im Admin-Dialog «Wortliste und Synonyme» |
| **Synonym** | Zwei Schreibweisen mit gleicher Bedeutung (zum Beispiel Rüebli ↔ Möhren) | Jedes Paar ist ein eigener Eintrag |
| **Wort** | Eintrag der Wortliste | Label im Formular der Wortliste. «Begriff» wäre dort neben «Allgemeiner Begriff» schwer zu unterscheiden |
| **Begriff** | Eintrag bei den Synonymen und allgemein für Einträge beider Listen | Label im Formular der Synonyme. Nicht «Term» verwenden |
| **Allgemeiner Begriff** | Ziel, auf das ein Wort der Art «Marke» abgebildet wird | Beschreibung in der Art-Auswahl: «allgemeiner Begriff statt Marke, zum Beispiel Haribo» |
| **gleichbedeutend mit** | Label für die Zielspalte bei Synonymen | Das Symbol ↔ trennt in der Liste die beiden Begriffe |

Die fünf **Arten** der Wortliste (Zubereitung, Eigenschaft, Marke, Füllwort, Notizwort) werden in `constants/text` definiert und mit je einer kurzen Beschreibung in der Auswahl angezeigt (nur im geöffneten Dropdown, nicht im geschlossenen Feld). Beschreibung: ein Halbsatz, Kleinschreibung, endet ohne Punkt, Beispiel mit «zum Beispiel». Beispiele: «gehört ins Rezept, zum Beispiel gehackt», «wird getrennt vom Namen geprüft, zum Beispiel vegan».

### Beobachtungen zur Terminologie

| Aktuell | Beobachtung | Empfehlung |
|---|---|---|
| `USERS = "Users"` | Unübersetztes Englisch | `"Nutzer*innen"` |
| `Benutzer*innen` (Dialogtexte) | Uneinheitlich zu «Users» | Vereinheitlichen auf `Nutzer*innen` |
| `Personen` (Welcome-Text) | Neutral, evtl. bewusst, evtl. inkonsistent | Prüfen, ob bewusst neutral gemeint (zum Beispiel Küchenteam) oder vereinheitlichen |
| `CONFIRM_DELETE_PICTURE` vs. `QUESTION_DELETE_IMAGE` | Zwei Formulierungen für denselben Vorgang | Auf einen Text konsolidieren, zum Beispiel «Bist du sicher, dass du dieses Bild löschen möchtest?» |

---

## 5. Gendering

**Konvention: Genderstern** (`Nutzer*in`, `Spender*in`, `Teilnehmer*in`, Plural: `Nutzer*innen`).

- Wo eine neutrale Formulierung genauso natürlich ist, darf sie verwendet werden (zum Beispiel «Küchenteam» statt «Köch*innen») – aber nicht als generelle Ausweichstrategie.
- Durchgängig anwenden, auch dort, wo aktuell «Users» oder ungegenderte Formen stehen.

---

## 6. Rechtschreibung & Zeichensetzung

| Regel | Richtig | Falsch |
|---|---|---|
| Schweizer Rechtschreibung, kein ß | Strasse, dass, muss | Straße, daß, muß |
| Anführungszeichen für Namen/Titel | «Klassenlager 6b» | "Klassenlager 6b" |
| Ellipsen: echtes Zeichen, nicht drei/vier Punkte | «Verbindung wird wiederhergestellt …» | «Warte mal kurz....» |
| Tausendertrennzeichen: gerader Apostroph | 1'400 | 1.400 / 1,400 / 1’400 (typografischer Apostroph) |
| «zum Beispiel» ausschreiben | zum Beispiel gehackt | z. B. gehackt |

> [!note] Beobachtung
> `ALERT_TITLE_WAIT_A_MINUTE = "Warte mal kurz...."` verwendet vier Punkte statt eines Ellipsis-Zeichens – vermutlich ein Tippfehler, für die spätere Durchsicht notiert.

### Abkürzungen

Grundsatz: **Abkürzungen werden so weit wie möglich vermieden.** Ausnahmen nur an sehr wenigen Stellen mit knappem UI-Platz (zum Beispiel `Einh.` für Einheit). Solche Ausnahmen bleiben Einzelfallentscheide, keine generelle Praxis.

### Emojis

- **Nur in Newslettern** und **teilweise in der Doku/im Helpcenter**.
- **Nicht** in der App-UI, nicht in transaktionalen System-Meldungen.

---

## 7. Markenstimme: Piraten-/Koch-Metaphorik

Chuchipirat = schweizerdeutsche Variante von «Küchenpirat» – die Marke ist grammatikalisch **maskulin** («der chuchipirat»).

- **Fliesstext / Standardartikel:** «der chuchipirat» (zum Beispiel «der chuchipirat unterstützt dich bei …»)
- **Genitiv:** «von chuchipirat» statt «des chuchipirat» (vermeidet falsche/unvollständige Deklination von «Pirat»)
- **Kurz & knackig (Titel, Newsletter-Header):** artikellos bleibt erlaubt, zum Beispiel «chuchipirat 2.0 ist da»

Wortspiel-Bibliothek (Einsatz gemäss Kapitel 3, nur bei positiven/unkritischen Momenten):

- an Bord, Kombüse, Meuterei, Ruder/Steuer übernehmen
- kulinarisch: Tätsch-Bäng-Meringue, kulinarische Grüsse, «Gerichte zaubern»

---

## 8. Muster für Formulare, Listen und Dialoge

> [!note] Vorschlag
> Aus dem Admin-Dialog «Wortliste und Synonyme». Gilt als Orientierung für weitere Admin-Screens, bis etwas anderes abgestimmt ist.

### Buttons und Aktionen

| Situation | Text | Hinweis |
|---|---|---|
| Eintrag im Formular zur Liste hinzufügen | **Hinzufügen** | Neuer Eintrag, noch nicht gespeichert |
| Geänderten Eintrag im Formular übernehmen | **Übernehmen** | Bearbeiteter Eintrag, noch nicht gespeichert |
| Alle Änderungen dauerhaft sichern | **Speichern** | Sammelspeichern, Änderungen werden gebündelt gespeichert |
| Bearbeiten abbrechen, Formular leeren | **Abbrechen** | |
| Eintrag bearbeiten | Klick auf die Zeile | `aria-label` wie beim Löschen, zum Beispiel «Eintrag Rüebli bearbeiten» |
| Eintrag entfernen | Papierkorb-Icon mit `aria-label` | Der Text im `aria-label` nennt den Eintrag, zum Beispiel «Eintrag Rüebli löschen» |

Hinzufügen/Übernehmen beziehen sich auf die Liste im Dialog. Erst «Speichern» schreibt in die Datenbank.

Ein deaktivierter Button nennt den Grund direkt daneben, als Satz mit «sobald»: «Du kannst Duplikate suchen, sobald du etwas geändert hast.»

### Status und Hinweise

- **Chips** an Listeneinträgen: **«Neu»**, **«Geändert»** und **«Entfällt»**. Ein Wort, kein Punkt, keine Farbe als einzige Information.
- **Fusszeile bei ungespeicherten Änderungen:** Der Zähler steht in einem Satz: «Du hast 2 ungespeicherte Änderungen.» Singular: «Du hast 1 ungespeicherte Änderung.»
- **Offene Eingabe im Formular** (Eintrag ist weder übernommen noch abgebrochen):
  - Am Feld: «Zuerst die Eingabe übernehmen oder abbrechen.»
  - In der Fusszeile mit Ort: «Offene Eingabe im Tab «Wortliste»: zuerst übernehmen oder abbrechen.»
  - Bei mehreren Tabs: «Offene Eingaben in den Tabs «Wortliste» und «Synonyme»: zuerst übernehmen oder abbrechen.» Die Reihenfolge entspricht den Tabs.
- **Suchfeld:** «[Liste] durchsuchen», zum Beispiel «Wortliste durchsuchen».
- **Verwerfen-Dialog:** neutral, nennt die Konsequenz (Kapitel 3, kritische Bestätigungsdialoge).

### Listen mit Gruppen

- Gruppenüberschriften (zum Beispiel die Arten der Wortliste) in der Einzahl oder als Sammelbegriff, ohne Doppelpunkt.
- Abbildungen zwischen zwei Einträgen werden mit `↔` (Synonym) beziehungsweise `→` (Wort wird zu allgemeinem Begriff oder Eigenschaft) dargestellt, mit sichtbarem Abstand.
- Ein Symbol hat pro Dialog genau eine Bedeutung. `↔` steht nur für Synonyme, `→` nur für «wird zu». Andere Beziehungen, zum Beispiel mögliche Duplikate, werden mit «und» geschrieben («Karotten und Rüebli»).
- Das Symbol ist dekorativ. Screenreader hören bei `↔` «gleichbedeutend mit» («Rüebli gleichbedeutend mit Karotten») und bei `→` «wird zu» («Haribo wird zu Gummibärli»).

### Vergleiche und Tests

- Abschnittsüberschriften bestehen aus Verb plus Objekt: «Name testen», «Produkte auf Duplikate prüfen».
- Vorher-nachher-Spalten heissen «Gespeichert» und «Mit deinen Änderungen». Ein unveränderter Wert steht als «gleich».
- Status-Chips wie oben («Neu», «Geändert», «Entfällt»).
- Zusammenfassungen nennen gegenläufige Zahlen getrennt, nie als Differenz: «Mit deinen Änderungen: 3 neue mögliche Duplikate, 1 fällt weg.»
- Eine gekürzte Liste bekommt darunter einen Satz: «3 weitere Paare werden nicht angezeigt.»
- Ein veraltetes Ergebnis bleibt sichtbar. Dazu kommt eine Aufforderung im Verb des Buttons: «Teste nochmals.» / «Suche nochmals.»

---

## 9. Offene Punkte für die nächste Runde

- [x] Artikel/Genus «chuchipirat» geklärt (Kapitel 7)
- [ ] Vollständige Liste aller «Users»/ungegenderten Stellen im gesamten Code (der bisherige Audit zeigt nur `shared.ts` + Donation-Modul)
- [ ] Weitere Module/Dateien zur Durchsicht (auf Zuruf)
- [x] Die fünf Arten der Wortliste festgelegt: Zubereitung, Eigenschaft, Marke, Füllwort, Notizwort (vorher «Kein Produkt»)
- [x] Kapitel 4 (Begriffe aus der Produkterkennung) und Kapitel 8 (Muster) bestätigen oder anpassen: Version 0.4 hat die Entscheide aus der UX-Runde zum Tab «Wortliste» übernommen

---

*Version 0.5 – Diskussionsgrundlage. Basis: Audit von `shared.ts`, Donation-Modul, Welcome-Text, Feedback-Mail und Newsletter, ergänzt um die Entscheide aus dem Admin-Dialog «Wortliste und Synonyme» (Issue #249) und die UX-Runde zum Tab «Wortliste».*