/**
 * Text zu einem Artikel im Feed-Eintrag, der beim Erstellen einer Einkaufsliste
 * entsteht.
 */
import {formatItemQuantity} from "./formatItemQuantity";
import {ShoppingListItem} from "./shoppingList.class";

/**
 * Beschreibt einen Artikel für den Feed-Eintrag einer neuen Einkaufsliste. Die
 * Menge ist gerundet wie in der Einkaufsliste, weil der Text fertig gespeichert
 * und im Feed unverändert angezeigt wird.
 *
 * @param shoppingListItem Position mit Menge, Einheit und Artikel.
 * @returns Menge, Einheit (falls vorhanden) und Name, durch Abstände getrennt.
 * @example
 * formatFeedItem({quantity: 26.9375, unit: "TL", item: {uid: "1", name: "Backpulver"}})
 * // "26.94 TL Backpulver"
 */
export const formatFeedItem = (
  shoppingListItem: Pick<ShoppingListItem, "quantity" | "unit" | "item">,
): string => {
  const {quantity, unit, item} = shoppingListItem;

  return [formatItemQuantity(quantity), unit, item.name]
    .filter(Boolean)
    .join(" ");
};
