/**
 * Hilfen für den Aufräum-Job: Personenbezug in den Protokollen der
 * Produkterkennung nach zwei Jahren entfernen (Datenschutzerklärung 4.4).
 *
 * Bewusst ohne Deno-Importe, damit Vitest die Funktionen testen kann.
 */

/** Nach so vielen Jahren verliert ein Protokolleintrag die Person. */
export const ITEM_LOG_RETENTION_YEARS = 2;

/** Antwort der DB-Funktion `anonymize_item_logs`: geänderte Zeilen je Tabelle. */
export type AnonymizedCounts = {
  item_creation_logs: number;
  item_decision_logs: number;
};

/** Eine Zeile im Ergebnis des Aufräum-Jobs (gleiche Form wie dort). */
export type AnonymizationResult = {
  task: string;
  deleted: number;
};

/**
 * Stichtag: gleicher Zeitpunkt zwei Kalenderjahre zurück, in UTC.
 *
 * Kalenderjahre statt 730 Tage, damit ein Schaltjahr die Frist nicht um einen
 * Tag verkürzt. Ein 29. Februar fällt auf den 1. März.
 *
 * @param now Aktueller Zeitpunkt.
 * @returns Stichtag als ISO-Text; ältere Einträge werden anonymisiert.
 * @example
 * getAnonymizationCutoff(new Date("2026-12-13T03:00:00Z"))
 * // "2024-12-13T03:00:00.000Z"
 */
export function getAnonymizationCutoff(now: Date): string {
  const cutoff = new Date(now.getTime());
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - ITEM_LOG_RETENTION_YEARS);
  return cutoff.toISOString();
}

/**
 * Macht aus der Antwort der DB-Funktion je Tabelle eine Ergebniszeile.
 *
 * `deleted` heisst hier «bereinigt»: Die Zeilen bleiben, nur die Person fällt
 * weg. Der Name passt zum gemeinsamen Ergebnis aller Aufräumschritte.
 *
 * @param counts Antwort von `anonymize_item_logs`; `null` ohne Antwort.
 * @returns Zwei Zeilen, eine je Protokoll.
 * @example
 * toAnonymizationResults({item_creation_logs: 3, item_decision_logs: 0})
 * // [{task: "item_creation_logs anonymisiert (> 2 Jahre)", deleted: 3}, …]
 */
export function toAnonymizationResults(
  counts: AnonymizedCounts | null,
): AnonymizationResult[] {
  return (["item_creation_logs", "item_decision_logs"] as const).map(
    (table) => ({
      task: `${table} anonymisiert (> ${ITEM_LOG_RETENTION_YEARS} Jahre)`,
      deleted: counts?.[table] ?? 0,
    }),
  );
}
