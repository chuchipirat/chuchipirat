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

## Testgeräte und Breiten

| Was | Wie | Wann |
|---|---|---|
| 360, 390, 430 px | Browser-Entwicklertools | jede geänderte Ansicht |
| 768 und 1024 px | Browser-Entwicklertools | jede geänderte Ansicht |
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
| K7 | Zurück | Browser-Zurück und Gerätegeste dorthin führen, wo man es erwartet |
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
