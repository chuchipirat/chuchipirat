/**
 * Einträge aus Rezepten und dem Menüplan, die beim Erstellen einer Einkaufs-
 * oder Materialliste nicht geladen waren und darum fehlen.
 */
import type {ItemType} from "./shoppingList.class";

/**
 * Produkt oder Material aus Rezept oder Menüplan, das beim Erstellen der
 * Liste nicht geladen war und darum fehlt.
 *
 * Meist ist es inzwischen deaktiviert, seltener wurde es erst nach dem Öffnen
 * des Anlasses angelegt. Ohne Hinweis würden die Köch*innen es vergessen.
 */
export type MissingListItem = {
  /** ID des Produkts bzw. Materials. */
  uid: string;
  /** Name, wie ihn Rezept oder Menüplan gespeichert haben. */
  name: string;
  /** Produkt (`food`) oder Material. */
  itemType: ItemType.food | ItemType.material;
  /** Rezepte, in denen der Eintrag vorkommt, ohne Doppelte. */
  recipeNames: string[];
  /** `true`, wenn der Eintrag direkt im Menüplan steht. */
  inMenuplan: boolean;
};

/** Sammelt fehlende Einträge; Schlüssel aus Art und ID, damit jeder nur einmal erscheint. */
export type MissingListItemCollection = Map<string, MissingListItem>;

/** Liste, für die fehlende Einträge gemeldet werden. */
export type MissingListKind = "shoppingList" | "materialList";

/** Ein Fund eines fehlenden Eintrags. */
type MissingListItemOccurrence = {
  /** ID des Produkts bzw. Materials. */
  uid: string;
  /** Name, wie ihn Rezept oder Menüplan gespeichert haben. */
  name: string;
  /** Produkt (`food`) oder Material. */
  itemType: MissingListItem["itemType"];
  /** Rezept, in dem der Eintrag vorkommt; ohne steht er direkt im Menüplan. */
  recipeName?: string;
};

/**
 * Merkt sich einen Eintrag, der nicht geladen ist. Kommt er mehrfach vor,
 * werden nur die Fundorte ergänzt.
 *
 * @param missingItems Sammlung, wird ergänzt.
 * @param occurrence Der Eintrag und wo er vorkommt.
 * @example
 * noteMissingListItem(missingItems, {uid: "m-1", name: "Gaskartusche",
 *   itemType: ItemType.material, recipeName: "Risotto"});
 */
export const noteMissingListItem = (
  missingItems: MissingListItemCollection,
  {uid, name, itemType, recipeName}: MissingListItemOccurrence,
): void => {
  const key = `${itemType}:${uid}`;
  const missingItem = missingItems.get(key) ?? {
    uid,
    name,
    itemType,
    recipeNames: [],
    inMenuplan: false,
  };

  if (recipeName === undefined) {
    missingItem.inMenuplan = true;
  } else if (!missingItem.recipeNames.includes(recipeName)) {
    missingItem.recipeNames.push(recipeName);
  }
  missingItems.set(key, missingItem);
};

/**
 * Gibt die gesammelten Einträge nach Name sortiert zurück, Umlaute wie im
 * Deutschen.
 *
 * @param missingItems Gesammelte Einträge.
 * @returns Die Einträge als sortierte Liste.
 * @example
 * sortMissingListItems(missingItems).map((item) => item.name) // ["Messer", "Ölkanne"]
 */
export const sortMissingListItems = (
  missingItems: MissingListItemCollection,
): MissingListItem[] =>
  [...missingItems.values()].sort((itemA, itemB) =>
    itemA.name.localeCompare(itemB.name, "de"),
  );
