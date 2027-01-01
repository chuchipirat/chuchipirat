/**
 * Unit-Tests für das Anonymisieren der Protokolle der Produkterkennung:
 * Stichtag und Ergebniszeilen.
 *
 * Ein zu später Stichtag behält Personen länger als versprochen, ein zu
 * früher entfernt sie zu früh. Darum die Randfälle einzeln.
 */
import {
  getAnonymizationCutoff,
  ITEM_LOG_RETENTION_YEARS,
  toAnonymizationResults,
} from "../itemLogAnonymization";

describe("getAnonymizationCutoff", () => {
  test("gleicher Zeitpunkt zwei Kalenderjahre zurück", () => {
    expect(ITEM_LOG_RETENTION_YEARS).toBe(2);
    expect(getAnonymizationCutoff(new Date("2026-12-13T03:00:00Z"))).toBe(
      "2024-12-13T03:00:00.000Z",
    );
  });

  test("über ein Schaltjahr hinweg zählen Kalenderjahre, nicht 730 Tage", () => {
    // Die zwei Jahre enthalten den 29.2.2024 und sind 731 Tage lang;
    // 730 Tage zurück wäre erst der 14.12.2023
    expect(getAnonymizationCutoff(new Date("2025-12-13T03:00:00Z"))).toBe(
      "2023-12-13T03:00:00.000Z",
    );
  });

  test("ein 29. Februar fällt auf den 1. März", () => {
    expect(getAnonymizationCutoff(new Date("2028-02-29T03:00:00Z"))).toBe(
      "2026-03-01T03:00:00.000Z",
    );
  });

  test("ändert das übergebene Datum nicht", () => {
    const now = new Date("2026-12-13T03:00:00Z");

    getAnonymizationCutoff(now);

    expect(now.toISOString()).toBe("2026-12-13T03:00:00.000Z");
  });
});

describe("toAnonymizationResults", () => {
  test("eine Zeile je Protokoll mit der Anzahl geänderter Zeilen", () => {
    expect(
      toAnonymizationResults({item_creation_logs: 3, item_decision_logs: 1}),
    ).toEqual([
      {task: "item_creation_logs anonymisiert (> 2 Jahre)", deleted: 3},
      {task: "item_decision_logs anonymisiert (> 2 Jahre)", deleted: 1},
    ]);
  });

  test("ohne Antwort je 0", () => {
    expect(toAnonymizationResults(null)).toEqual([
      {task: "item_creation_logs anonymisiert (> 2 Jahre)", deleted: 0},
      {task: "item_decision_logs anonymisiert (> 2 Jahre)", deleted: 0},
    ]);
  });
});
