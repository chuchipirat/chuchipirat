import {WhereUsedEntry} from "../../Database/Repository/AdminOperationsRepository";

/**
 * Tabellen, deren Zeilen beim Löschen des Eintrags mitgelöscht werden
 * (ON DELETE CASCADE). Alle anderen Fundstellen lässt die DB nicht zu.
 */
const DELETE_ALONG_TABLES = new Set(["unit_conversion_products"]);

/**
 * Filtert die Fundstellen, die das Löschen eines Produkts oder Materials
 * verhindern: Rezepte, Menüpläne, Einkaufs- und Materiallisten.
 *
 * @param references - Fundstellen aus dem Verwendungsnachweis.
 * @returns Fundstellen, wegen denen die DB das Löschen ablehnt.
 * @example
 * blockingReferences([recipeEntry, conversionEntry]) // [recipeEntry]
 */
export const blockingReferences = (
  references: WhereUsedEntry[],
): WhereUsedEntry[] =>
  references.filter((entry) => !DELETE_ALONG_TABLES.has(entry.table_name));
