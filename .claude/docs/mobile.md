# Mobile: Grundlagen und Prüfkriterien

Gilt für alle UI-Änderungen. Grundlage: Issue #272 und Abschnitt «Responsive Verhalten» im UI Styleguide (liegt im Claude Project, nicht im Repo).

## Grundsatz

Alle Funktionen sollen auf dem Smartphone gut ausführbar sein. Ausnahme sind die Admin-Bereiche: Dort sollen notfallmässige Arbeiten möglich sein, mit tieferer Priorität.

## Top-Aufgaben mobil

| Nr. | Aufgabe |
|---|---|
| T1 | Menü des Tages ansehen |
| T2 | Rezept öffnen und beim Kochen lesen |
| T3 | Rezept im Menüplan verschieben oder neu einplanen |
| T4 | Einkaufsliste generieren |
| T5 | Einkaufsliste abhaken |
| T6 | Produkt zur Einkaufsliste oder Material zur Materialliste hinzufügen |
| T7 | Materialliste prüfen |
| T8 | Ausgabe erfassen |

Die Taps ab der Startseite nach dem Login werden in #273 erhoben.

## Breakpoints

| Gerätetyp | Breite | MUI |
|---|---|---|
| Mobil | unter 600 px | `down("sm")` |
| Tablet | 600 bis 1199 px | `sm` und `md` |
| Laptop / Desktop | ab 1200 px | `up("lg")` |

- Die Grenzen kommen immer aus `theme.breakpoints`. Keine eigenen Pixelwerte.
- Ein Smartphone im Querformat fällt in den Bereich Tablet. Es muss bedienbar bleiben, wird aber nicht optimiert.
- Touch wird nicht aus der Breite abgeleitet: Auch ein grosses Tablet im Querformat wird mit dem Finger bedient. Nichts darf nur per Hover erreichbar sein.

## Keine doppelte Oberfläche

**Logik, Texte und Daten gibt es genau einmal. Verschieden sein darf nur die Anordnung.** Pro Ansicht gilt die tiefste Stufe, die reicht:

| Stufe | Wann | Wie | Beispiel |
|---|---|---|---|
| 1. Gleiche Komponente | Nur Abstände, Grössen, Spalten oder Richtung ändern | Breakpoints in `sx` | Startseite, `EventCard` als Karte oder Zeile |
| 2. Gleicher Inhalt, andere Hülle | Gleiches Formular, anders dargestellt | Baustein, der die Hülle wechselt | `ResponsiveDialog`, mobil im Vollbild |
| 3. Gemeinsame Teile, zwei Anordnungen | Die Bedienung ist wirklich anders | Gemeinsame Hooks und Einträge, je eine Ansicht | Menüplan: Tag gegenüber Woche (geplant) |

- **`useIsMobile` nur, wenn sich Aufbau oder Verhalten ändert.** Für das Aussehen reichen Breakpoints in `sx`. Keine neuen Abfragen mit `useMediaQuery(theme.breakpoints.down("sm"))`; die bestehenden in Dialogen fallen mit der Umstellung auf `ResponsiveDialog` weg.
- **Kein Paar aus «nur mobil» und «nur Desktop» über `display: none`.** Beides stünde im DOM, auch für Screenreader. Ein einzelnes Element ohne Gegenstück darf ausgeblendet werden, zum Beispiel eine Trennlinie, die zwischen zwei Spalten keinen Sinn ergibt.
- **Die Reihenfolge im DOM ist die Reihenfolge am Handy.** Spalten für den Desktop entstehen aus verschachtelten `Grid`-Containern, einer pro Spalte. So fliesst jede Spalte für sich.
- **Unterscheiden sich mehrere Eigenschaften nach Anordnung,** stehen beide Werte nebeneinander: als zwei Stil-Konstanten (`eventWeather.tsx`) oder über einen Helfer (`byLayout` in `eventCard.styles.ts`).
- **Stufe 3 braucht eine Begründung im Plan.** Der Zustand liegt immer über der Verzweigung, sonst gehen Eingaben verloren, wenn jemand das Handy dreht. Funktionen, die mobil bewusst fehlen, stehen im Plan.
- **Kurzformen** sind bei Platzmangel erlaubt: als eigene Konstante neben der Langform, die Langform bleibt als `aria-label`.
- Wird ein Handler oder ein Text ein zweites Mal geschrieben: anhalten.

### Welcher Baustein wofür

| Aufgabe | Baustein |
|---|---|
| Aufbau oder Verhalten nach Breite | `useIsMobile` (`src/hooks/`) |
| Dialog | `ResponsiveDialog` (`Shared/dialogs/`): mobil Vollbild, «Zurück» schliesst. Kurze Fragen mit `mobileLayout="window"` |
| Schublade oder eigenes Overlay | `useCloseOnBack` (`src/hooks/`), damit «Zurück» sie schliesst |
| Formular mit ungespeicherten Eingaben | `useDiscardGuard` (`src/hooks/`): fragt vor dem Verwerfen nach |
| Bild, das fehlen oder ausfallen kann | `ImageWithPlaceholder` (`Shared/`), nie ein CSS-Hintergrundbild (es meldet keinen Fehler) |
| Seitentitel | `PageTitle` (`Shared/`): unter 600 px von selbst kleiner, `align="left"` wenn der Inhalt links beginnt |

## Desktop-Prüfung

Mobile Änderungen dürfen den Desktop nicht unbemerkt verändern. Jedes Paket beantwortet vor der Umsetzung drei Fragen, geprüft bei 768, 1024 und 1440 px:

1. Was bleibt am Desktop unverändert?
2. Was verbessert sich durch den gemeinsamen Baustein von selbst?
3. Welche Feinheit lohnt sich zusätzlich?

Am Desktop wird nur geändert, was von selbst abfällt oder klar nützt und freigegeben ist. Grössere Ideen werden ein eigenes Issue.

## Testgeräte und Breiten

| Was | Wie | Wann |
|---|---|---|
| 360, 390, 430 px | Browser-Entwicklertools | jede geänderte Ansicht |
| 768, 1024 und 1440 px | Browser-Entwicklertools | jede geänderte Ansicht |
| iOS Safari | echtes iPhone | vor Abschluss einer Story |
| Android Chrome | echtes Gerät (im Team vorhanden) | vor Abschluss einer Story |

Gesten (Scrollen, Ziehen, Wischen), Tastatur und Zurück-Geste gelten nur auf echten Geräten als geprüft.

## Prüfkriterien pro Ansicht

| Nr. | Kriterium | Erfüllt, wenn |
|---|---|---|
| K1 | Kein seitliches Scrollen | die Seite bei 360 px nicht horizontal scrollt. Gewollte Scrollbereiche (z. B. Menüplan) sind als solche erkennbar |
| K2 | Lesbarkeit | nichts überlappt oder abgeschnitten ist, lange Namen umbrechen |
| K3 | Touch-Flächen | MUI-Standardgrössen verwendet werden, Hauptaktionen nicht `size="small"` sind und Aktionen nicht zu nah beieinander liegen |
| K4 | Einhändig | die wichtigste Aktion der Ansicht mit dem Daumen erreichbar ist |
| K5 | Tastatur | Eingabefeld und Speichern-Button bei offener Tastatur erreichbar sind, Zahlenfelder die Zahlentastatur öffnen |
| K6 | Dialoge | sie mobil bildschirmfüllend oder gut lesbar sind und sich schliessen lassen |
| K7 | Zurück | Browser-Zurück und Gerätegeste zuerst den obersten Dialog oder die Schublade schliessen und sonst dorthin führen, wo man es erwartet |
| K8 | Extremfälle | lange Texte, leere Liste, Laden und Fehler geprüft sind |
| K9 | Hell und Dunkel | beide Modi lesbar sind |
| K10 | Höhe | nichts hinter Browserleisten oder schwebenden Buttons verschwindet |

Wo sich beim Review etwas besser lösen lässt (z. B. ein passenderes UI-Element), wird von Fall zu Fall entschieden. Das gilt auch für bestehendes `100vh`. Neues `100vh` für Höhen auf Mobile wird nicht eingeführt.

Admin-Ansichten (#277): Pflicht sind K1, K2, K6 und K9.

## Befunde

- **Klein** (eine Ansicht, kein Konzeptentscheid): Checklistenpunkt in der Story.
- **Gross** (neues Muster, mehrere Ansichten betroffen oder mehr als ein halber Tag): eigenes Sub-Issue.

Vorlage:

```markdown
### <Ansicht>
Geprüft: <Breiten, Geräte, Modi>
- [ ] K<Nr.>: <Befund> (<Gerät oder Breite>)
Nicht geprüft: <was und warum>
```

## Theme und UI-Elemente

Die Bedienbarkeit steht im Vordergrund. Wenn nötig, wird mobil ein anderes MUI-Element eingesetzt. Die MUI-Standards werden nicht grossflächig überschrieben. Theme-Anpassungen sind möglich, derzeit besteht dafür kein Anlass.
