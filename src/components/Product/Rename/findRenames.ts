/**
 * Findet beim Speichern der Admin-Raster die umbenannten Einträge.
 */
import {normalizeName} from "../Matching/normalizeName";

/** Eintrag, nur mit ID und Name. */
type NamedItem = {uid: string; name: string};

/** Ein umbenannter Eintrag. */
export type Rename = {
  /** ID des Produkts bzw. Materials. */
  uid: string;
  /** Name vor dem Bearbeiten; wird zum Alias, wenn der Admin ihn behält. */
  oldName: string;
  /** Neuer Name. */
  newName: string;
};

/**
 * Vergleicht den Stand vor dem Bearbeiten mit den geänderten Einträgen.
 *
 * Nur echte Umbenennungen zählen: Ändern sich nur Gross-/Kleinschreibung,
 * Leerzeichen oder Umlaut-Schreibweise, wäre der Alias gleich dem neuen Namen
 * (die DB lehnt ihn ab). Neue Einträge ohne alten Stand fallen weg.
 *
 * @param before Einträge beim Start des Bearbeitens.
 * @param changed Geänderte Einträge, wie sie gespeichert werden.
 * @returns Umbenennungen in der Reihenfolge von `changed`.
 * @example
 * findRenames([{uid: "1", name: "Zimt, gemahlen"}], [{uid: "1", name: "Zimt"}])
 * // [{uid: "1", oldName: "Zimt, gemahlen", newName: "Zimt"}]
 */
export const findRenames = (
  before: NamedItem[],
  changed: NamedItem[],
): Rename[] => {
  const nameBefore = new Map(before.map((item) => [item.uid, item.name]));

  return changed.flatMap((item) => {
    const oldName = nameBefore.get(item.uid);
    if (oldName === undefined) return [];
    if (normalizeName(oldName) === normalizeName(item.name)) return [];
    return [{uid: item.uid, oldName, newName: item.name}];
  });
};
