/**
 * Zeitraum der Auswertung: wenige feste Möglichkeiten statt Datumsfeldern,
 * auf dem Handy einfacher und für die Frage «wirkt es?» genau genug.
 */

/** Wählbarer Zeitraum. */
export enum StatisticsPeriod {
  LAST_30_DAYS = "last_30_days",
  LAST_12_MONTHS = "last_12_months",
  ALL = "all",
}

/** Zeitraum beim Öffnen der Seite. */
export const DEFAULT_STATISTICS_PERIOD = StatisticsPeriod.LAST_12_MONTHS;

/**
 * Erster Zeitpunkt eines Zeitraums, jeweils Tagesbeginn in lokaler Zeit.
 *
 * @param period Gewählter Zeitraum.
 * @param now Heute; als Parameter, damit Tests ein festes Datum geben können.
 * @returns Startzeitpunkt; `null` für «Alles».
 * @example
 * toPeriodStart(StatisticsPeriod.LAST_30_DAYS, new Date(2026, 11, 15, 14, 0))
 * // 15. November 2026, 00:00 lokal
 */
export const toPeriodStart = (
  period: StatisticsPeriod,
  now: Date,
): Date | null => {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  switch (period) {
    case StatisticsPeriod.LAST_30_DAYS:
      return new Date(year, month, day - 30);
    case StatisticsPeriod.LAST_12_MONTHS:
      return new Date(year - 1, month, day);
    case StatisticsPeriod.ALL:
      return null;
  }
};
