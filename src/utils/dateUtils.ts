/**
 * Hilfsfunktionen für die Datumverarbeitung.
 *
 * Postgres `date`-Spalten liefern Strings im Format "YYYY-MM-DD".
 * `new Date("YYYY-MM-DD")` parst als UTC-Mitternacht, was in CET/CEST
 * zum Vortag werden kann. Diese Funktionen stellen sicher, dass Daten
 * korrekt als lokale Daten interpretiert werden.
 */

/**
 * Parst einen Datums-String aus der Datenbank als lokales Datum.
 *
 * Hängt "T00:00:00" an, damit JavaScript das Datum als lokale
 * Mitternacht interpretiert statt als UTC-Mitternacht.
 *
 * @param dateStr - Datum als "YYYY-MM-DD" String aus der Datenbank
 * @returns Date-Objekt auf lokale Mitternacht
 *
 * @example
 * // Statt: new Date("2026-05-16")    → UTC-Mitternacht (falsch in CET)
 * // Verwende: parseLocalDate("2026-05-16") → lokale Mitternacht (korrekt)
 */
export function parseLocalDate(dateStr: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return new Date(dateStr + "T00:00:00");
  }
  return new Date(dateStr);
}

/**
 * Formatiert ein Date-Objekt als lokales "YYYY-MM-DD".
 *
 * Verwendet `.getFullYear()`, `.getMonth()`, `.getDate()` (lokale Zeitzone)
 * statt `.toISOString()` (UTC), damit das Datum in CET/CEST nicht zum
 * Vortag verschoben wird.
 *
 * @param date - Das zu formatierende Datum
 * @returns Datumsstring im Format YYYY-MM-DD
 *
 * @example
 * // Statt: date.toISOString().split("T")[0]  → kann falschen Tag geben
 * // Verwende: formatLocalDate(date)           → immer korrekter lokaler Tag
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Datum für die Anzeige im Schweizer Format, ohne Uhrzeit.
 *
 * @param date - Das anzuzeigende Datum.
 * @returns z.B. «09.07.2026».
 * @example
 * formatDisplayDate(new Date(2026, 6, 9)) // "09.07.2026"
 */
export function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString("de-CH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Zählt die Kalendertage zwischen zwei Daten. Die Uhrzeit spielt keine Rolle.
 *
 * Gerundet wird wegen der Zeitumstellung: Ein Tag hat dann 23 oder 25 Stunden.
 *
 * @param from - Startdatum.
 * @param to - Zieldatum.
 * @returns Anzahl Tage, negativ, wenn das Ziel vor dem Start liegt.
 * @example
 * daysBetween(new Date(2026, 6, 6, 23, 59), new Date(2026, 6, 7, 0, 1)) // 1
 */
export function daysBetween(from: Date, to: Date): number {
  const fromMidnight = new Date(from);
  fromMidnight.setHours(0, 0, 0, 0);
  const toMidnight = new Date(to);
  toMidnight.setHours(0, 0, 0, 0);
  return Math.round(
    (toMidnight.getTime() - fromMidnight.getTime()) / 86_400_000,
  );
}
