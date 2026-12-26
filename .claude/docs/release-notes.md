# Release Notes (Helpcenter)

Wie am Ende eines Release-Batches (siehe `git-workflow.md` → «Release-Batch») die Release Notes im Helpcenter nachgeführt werden.

## Was dafür nötig ist

1. **Versionsnummer:** aus dem Branch-Namen (`release/x.y.z`) bzw. dem Commit `chore: Version auf x.y.z`.
2. **Umfang:** Standard sind nur Änderungen, die Nutzer\*innen sehen. Interne Fixes (zum Beispiel weniger Rauschen in der Fehlerüberwachung) gehören nicht hinein, ausser es wird ausdrücklich gewünscht.
3. **Quelle:** die Commits auf dem Release-Branch (`git log origin/develop..HEAD`). Fix-Commits beschreiben die technische Ursache und enden mit `Fixes CHUCHIPIRAT-XX`. Die Beschreibung wird **übersetzt**, nicht übernommen.
4. **Ton:** Du-Form nach `UX-Writing-Styleguide.md`. Keine Fachbegriffe wie «Sentry», «Reducer», «RPC» oder «Race Condition», sondern die Sicht der Person, die das Problem erlebt hat.

## Filter: Gehört das in die Release Notes?

| Frage | Beispiel |
|---|---|
| Hätte jemand das bemerkt (Absturz, falsche Anzeige, Fehlermeldung, hängender Zustand)? | ✅ Absturz bei gelöschter Diät |
| Ändert sich etwas an dem, was man sieht oder tun muss? | ✅ Neue Meldung «Sitzung abgelaufen» mit Button zum Neuladen |
| Ist es spürbar schneller? | ✅ Startseite lädt schneller |
| Nur interne Fehlerbehandlung oder Monitoring? | ❌ Abgelaufene Tokens werden nicht mehr an Sentry gemeldet |
| Analysiert, aber bewusst nicht behoben? | ❌ Gehört in `tech-debt.md` |

## Aufbau der Seite

Datei: `docs/others/release_notes.md` im Helpcenter-Repo `~/Developer/chuchipirat-helpcenter`.

Reihenfolge von oben nach unten:

1. Titel und Link «Alle Versionen mit Datum»
2. **Highlight-Kasten** mit der letzten grossen Funktion
3. **Ein Abschnitt pro Versionsreihe** (2.2, 2.1, 2.0), neueste zuerst
4. **Ältere Versionen** (frühere Hauptversionen), als Ganzes zugeklappt
5. **Tabelle «Alle Versionen»**

Es gibt kein automatisches Inhaltsverzeichnis.

## Was bei welchem Release zu tun ist

| Release | Highlight | Versionsabschnitt | Tabelle |
|---|---|---|---|
| Neue grosse Funktion | Ersetzen | Neuer Abschnitt oder ergänzen | Neue Zeile |
| Neue Reihe ohne grosse Funktion (x.y.0) | Unverändert | Neuer Abschnitt | Neue Zeile |
| Patch (x.y.z) | Unverändert | Bestehenden Abschnitt ergänzen | Neue Zeile |
| Nichts Sichtbares (zum Beispiel nur Sicherheitsupdates) | Unverändert | Unverändert | Neue Zeile |

Ob eine Funktion «gross» genug für das Highlight ist, im Zweifel nachfragen.

## Vorlagen

### Seitenkopf

```markdown
# Release Notes

[Alle Versionen mit Datum](#alle-versionen)
```

### Highlight-Kasten

Es gibt immer genau einen. Er wird überschrieben, nicht ergänzt.

```markdown
{: .note-title }
> Neu seit Version x.y.0: <Name der Funktion>
>
> <Ein bis zwei Sätze zum Nutzen.>
>
> - <Höchstens drei Punkte>
>
> [So funktioniert <Funktion>]({% link docs/<pfad>.md %})
```

Den Link nur setzen, wenn die Helpcenter-Seite existiert. Fehlt sie, darauf hinweisen.

### Versionsabschnitt

````markdown
## x.y — <Monat JJJJ>
{: #vx-y }

<Ein bis zwei Sätze: worum es in dieser Reihe geht.>

**Neu: <Name der Funktion>.** <Was man damit tun kann.>

<details markdown="block">
<summary>Verbesserungen (<Anzahl>)</summary>

**<Bereich, zum Beispiel Einkaufsliste>**

- <Ein Satz.> (x.y.z)

</details>

<details markdown="block">
<summary>Behobene Fehler (<Anzahl>)</summary>

**<Bereich>**

- <Ein Satz: was passiert ist und dass es jetzt klappt.> (x.y.z) [#123](https://github.com/chuchipirat/chuchipirat/issues/123)

</details>
````

- **Neue Funktionen** stehen sichtbar im Abschnitt, auch wenn sie gleichzeitig im Highlight sind. So geht beim Ersetzen des Kastens nichts verloren.
- **Zeitraum in der Überschrift:** bei Patches in einem neuen Monat erweitern («August bis November 2026»). Die ID `{: #vx-y }` bleibt gleich, damit Links nicht brechen.
- **Patch:** Einträge im passenden Bereich ergänzen, die neusten zuoberst. Anzahl in `<summary>` nachführen und prüfen, ob der Einleitungssatz noch stimmt.
- **Viele neue Funktionen** (mehr als acht in einer Reihe): nur eine fette Zeile mit den wichtigsten sichtbar lassen, alle Einträge in einen Block `Neue Funktionen (<Anzahl>)`.
- **Technische Änderungen**, die genannt werden sollen: in einen Block `Wartung und Technik` am Schluss des Abschnitts.
- **Leere Blöcke** weglassen.
- **Nur für Admins oder Community Leader:** in einen eigenen Block `<summary>Für Admins (<Anzahl>)</summary>` am Ende des Abschnitts.

### Tabelle «Alle Versionen»

Neue Zeile zuoberst. Jede Version bekommt eine Zeile, auch ohne sichtbare Änderungen.

```markdown
## Alle Versionen

| Version | Datum      | Das Wichtigste |
|:--------|:-----------|:---------------|
| [x.y.z](#vx-y) | DD.MM.YYYY | <Wenige Wörter, neue Funktionen **fett**> |
```

- **Datum:** `DD.MM.YYYY`. Ist der Tag noch offen, `xx.MM.YYYY`.

## GitHub-Links

- Nur am Ende eines Eintrags in den zugeklappten Blöcken, nie im Highlight oder in der Tabelle.
- Nur wenn es bereits ein Issue gibt. Keines dafür anlegen und keine Nummer raten.
- Adresse: `https://github.com/chuchipirat/chuchipirat/issues/<Nummer>`
- Sentry-IDs (`CHUCHIPIRAT-XX`) sind keine GitHub-Issues und erscheinen nie im Text.

## Schreibweise

- Schweizer Rechtschreibung, «Anführungszeichen», «zum Beispiel» ausschreiben
- Genderstern, im Markdown als `Köch\*innen`
- Keine Datei- oder Funktionsnamen
- Emojis höchstens vereinzelt

## Ausgabe

- `docs/others/release_notes.md` im Helpcenter-Repo **direkt bearbeiten**.
- **Nicht committen und nicht pushen.** Die Änderung wird zuerst geprüft.
- Danach kurz melden, welche Stellen geändert wurden und was unsicher ist.
- Ist die Seite noch nicht nach obigem Aufbau gegliedert, nachfragen, statt sie nebenbei umzubauen.
