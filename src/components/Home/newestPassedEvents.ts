/**
 * Auswahl der vergangenen Anlässe für die Startseite.
 */
import {EventDomain, getMaxDate} from "../Database/Repository/EventRepository";

/**
 * Wählt die neuesten vergangenen Anlässe. Bei mehreren Zeitscheiben zählt das
 * letzte Ende.
 *
 * @param events Vergangene Anlässe in beliebiger Reihenfolge, bleibt unverändert.
 * @param count Gewünschte Anzahl.
 * @returns Höchstens `count` Anlässe, der neueste zuerst.
 * @example
 * getNewestPassedEvents(passedEvents, 3)
 */
export const getNewestPassedEvents = (
  events: EventDomain[],
  count: number,
): EventDomain[] => {
  return [...events]
    .sort(
      (eventA, eventB) =>
        getMaxDate(eventB).getTime() - getMaxDate(eventA).getTime(),
    )
    .slice(0, count);
};
