/** Zahlenformat für Mengen der Einkaufsliste (max. 2 Nachkommastellen). */
const QUANTITY_FORMAT = new Intl.NumberFormat("de-CH", {
  maximumFractionDigits: 2,
});

/**
 * Formatiert eine Menge der Einkaufsliste. Einkaufsmodus (offene und abgehakte
 * Positionen) und PDF nutzen dieselbe Funktion, damit überall die gleiche
 * Menge steht.
 *
 * @param quantity Menge der Position.
 * @returns Formatierte Menge oder leerer Text, wenn keine Menge erfasst ist.
 * @example
 * formatItemQuantity(3.254) // "3.25"
 */
export const formatItemQuantity = (quantity: number): string =>
  quantity ? QUANTITY_FORMAT.format(quantity) : "";
