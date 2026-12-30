/**
 * Texte, die einen Anlass zeitlich einordnen: wie lange er noch entfernt ist oder
 * der wievielte Tag gerade läuft.
 */
import * as TEXT from "../../constants/text";
import {daysBetween} from "../../utils/dateUtils";
import {EventDateDomain} from "../Database/Repository/EventRepository";

/**
 * Formatiert die Anzahl Tage bis zu einem Anlass als lesbaren Countdown-Text.
 *
 * @param daysUntil - Anzahl Tage bis zum Anlass (0 = heute, negativ = bereits laufend).
 * @returns Formatierter Countdown-Text ("Heute", "Morgen" oder "In X Tagen").
 */
export function getCountdownLabel(daysUntil: number): string {
  if (daysUntil <= 0) return TEXT.EVENT_COUNTDOWN_TODAY;
  if (daysUntil === 1) return TEXT.EVENT_COUNTDOWN_TOMORROW;
  return TEXT.EVENT_COUNTDOWN_IN_DAYS(daysUntil);
}

/**
 * Beschreibt, am wievielten Tag ein laufender Anlass steht.
 *
 * @param dateSlice - Erster und letzter Tag der laufenden Zeitscheibe. Beide zählen mit.
 * @param today - Referenztag (Standard: heute).
 * @returns Text im Format «Tag 2 von 5».
 * @example
 * // Anlass vom 6. bis 10. Juli
 * getDayOfEventLabel(dateSlice, new Date(2026, 6, 7)) // "Tag 2 von 5"
 */
export function getDayOfEventLabel(
  dateSlice: Pick<EventDateDomain, "dateFrom" | "dateTo">,
  today: Date = new Date(),
): string {
  const totalDays = daysBetween(dateSlice.dateFrom, dateSlice.dateTo) + 1;
  const dayNumber = daysBetween(dateSlice.dateFrom, today) + 1;

  return TEXT.EVENT_DAY_OF_TOTAL(dayNumber, totalDays);
}
