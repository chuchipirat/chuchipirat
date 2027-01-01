/**
 * Hilfen zum Anzeigen von Zahlen.
 */

// Ganze Zahl in Dreiergruppen, von rechts gezählt
const THOUSANDS_GROUPS = /\B(?=(\d{3})+(?!\d))/g;

/**
 * Formatiert eine Anzahl mit Schweizer Tausendertrenner.
 *
 * Bewusst ohne `toLocaleString("de-CH")`: das liefert ein typografisches
 * Apostroph («1’400»), der UX-Leitfaden verlangt das gerade («1'400»).
 *
 * @param count Ganze, nicht negative Anzahl.
 * @returns Anzahl als Text, zum Beispiel «10'099».
 * @example
 * formatCount(1400) // "1'400"
 */
export const formatCount = (count: number): string =>
  String(count).replace(THOUSANDS_GROUPS, "'");
