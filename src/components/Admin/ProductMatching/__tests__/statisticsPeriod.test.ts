/**
 * Tests für toPeriodStart: Beginn des Zeitraums als lokaler Tagesbeginn.
 */
import {StatisticsPeriod, toPeriodStart} from "../statisticsPeriod";

// Nachmittag, damit ein vergessener Tagesbeginn auffällt
const NOW = new Date(2026, 11, 15, 14, 30);

describe("toPeriodStart", () => {
  test("letzte 30 Tage beginnen 30 Tage vorher um Mitternacht", () => {
    expect(toPeriodStart(StatisticsPeriod.LAST_30_DAYS, NOW)).toEqual(
      new Date(2026, 10, 15, 0, 0),
    );
  });

  test("letzte 12 Monate beginnen am gleichen Tag des Vorjahres", () => {
    expect(toPeriodStart(StatisticsPeriod.LAST_12_MONTHS, NOW)).toEqual(
      new Date(2025, 11, 15, 0, 0),
    );
  });

  test("über den Jahreswechsel zählt der Kalender, nicht der Monat", () => {
    expect(
      toPeriodStart(StatisticsPeriod.LAST_30_DAYS, new Date(2027, 0, 10, 9, 0)),
    ).toEqual(new Date(2026, 11, 11, 0, 0));
  });

  test("«Alles» hat keinen Beginn", () => {
    expect(toPeriodStart(StatisticsPeriod.ALL, NOW)).toBeNull();
  });
});
