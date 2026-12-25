/**
 * Übersetzt die Deaktivierungs-Spalten von `products` und `materials` in das
 * gemeinsame Domain-Objekt und zurück.
 */

import {
  ItemDeactivation,
  ItemDeactivationReason,
} from "../../Product/Matching/productMatching.types";

/** Die drei Spalten einer Zeile; der Ersatz heisst je Tabelle anders. */
export type DeactivationColumns = {
  deactivation_reason: ItemDeactivationReason | null;
  deactivation_note: string | null;
  replacement_uid: string | null;
};

/**
 * Macht aus den Spalten einer Zeile die Deaktivierung.
 *
 * @param columns Grund, Hinweistext und Ersatz-ID der Zeile.
 * @returns `null` für einen aktiven Eintrag (kein Grund), sonst die Felder.
 * @example
 * toDeactivation({deactivation_reason: "brand", deactivation_note: null, replacement_uid: "p-1"})
 * // {reason: "brand", note: null, replacementUid: "p-1"}
 */
export const toDeactivation = (
  columns: DeactivationColumns,
): ItemDeactivation | null =>
  columns.deactivation_reason === null ||
  columns.deactivation_reason === undefined
    ? null
    : {
        reason: columns.deactivation_reason,
        note: columns.deactivation_note ?? null,
        replacementUid: columns.replacement_uid ?? null,
      };

/**
 * Macht aus der Deaktivierung die Spalten zum Speichern.
 *
 * `undefined` heisst «nicht anfassen»: Die Spalten fehlen im Ergebnis, die DB
 * behält ihre Werte. So überschreibt z.B. das Umbenennen eines deaktivierten
 * Produkts seinen Grund nicht.
 *
 * @param deactivation Deaktivierung, `null` für aktiv, `undefined` für unverändert.
 * @param replacementColumn Name der Ersatz-Spalte der Tabelle.
 * @returns Die drei Spalten oder ein leeres Objekt.
 * @example
 * toDeactivationColumns(null, "replacement_product_id")
 * // {deactivation_reason: null, deactivation_note: null, replacement_product_id: null}
 */
export const toDeactivationColumns = (
  deactivation: ItemDeactivation | null | undefined,
  replacementColumn: "replacement_product_id" | "replacement_material_id",
): Record<string, string | null> => {
  if (deactivation === undefined) return {};

  return {
    deactivation_reason: deactivation?.reason ?? null,
    deactivation_note: deactivation?.note ?? null,
    [replacementColumn]: deactivation?.replacementUid ?? null,
  };
};

/**
 * Deaktivierung eines Eintrags, der sicher deaktiviert ist.
 *
 * Der Trigger setzt bei deaktivierten Einträgen immer einen Grund; fehlt er
 * trotzdem (z.B. ältere Daten vor der Migration), gilt «anderes».
 *
 * @param reason Grund aus der Zeile.
 * @param note Hinweistext aus der Zeile.
 * @param replacementUid Ersatz-ID aus der Zeile.
 * @returns Immer eine Deaktivierung.
 * @example
 * toDeactivationOfDeactivated(null, null, null) // {reason: "other", note: null, replacementUid: null}
 */
export const toDeactivationOfDeactivated = (
  reason: ItemDeactivationReason | null,
  note: string | null,
  replacementUid: string | null,
): ItemDeactivation => ({
  reason: reason ?? ItemDeactivationReason.OTHER,
  note: note ?? null,
  replacementUid: replacementUid ?? null,
});
