/**
 * Bereitet die Einträge, die beim Erstellen einer Einkaufs- oder Materialliste
 * fehlten, für den Hinweis-Dialog auf: Fundorte, Stand (deaktiviert oder neu angelegt) und
 * was die Köch*innen jetzt tun können.
 */
import * as TEXT from "../../../constants/text";
import {
  DeactivatedItem,
  ItemDeactivationReason,
} from "../../Product/Matching/productMatching.types";
import {DeactivatedItems} from "../../Product/NameRules/toMatchCandidates";
import {Product} from "../../Product/product.types";
import {Material} from "../../Material/material.types";
import {ItemType} from "./shoppingList.class";
import {MissingListItem, MissingListKind} from "./missingListItems";

/** Aktive Produkte und Materialien, um den Namen eines Ersatzes zu finden. */
export type ActiveListItems = {
  /** Geladene, aktive Produkte. */
  products: Product[];
  /** Geladene, aktive Materialien. */
  materials: Material[];
};

/** Eine Zeile im Hinweis-Dialog. */
export type MissingListItemLine = {
  /** Eindeutiger Schlüssel für React. */
  key: string;
  /** Name des fehlenden Eintrags. */
  name: string;
  /** Wo der Eintrag vorkommt, als Satzteil. */
  sources: string;
  /** Stand des Eintrags; `null`, wenn er nicht bekannt ist. */
  status: string | null;
};

/** Inhalt des Hinweis-Dialogs. */
export type MissingListItemsDescription = {
  /** Eine Zeile je fehlendem Eintrag. */
  lines: MissingListItemLine[];
  /** Was als Nächstes zu tun ist. */
  nextStep: string;
};

/** Stand eines fehlenden Eintrags. */
type MissingItemState = "deactivated" | "notLoaded" | "unknown";

/**
 * Beschreibt die fehlenden Einträge für den Hinweis-Dialog.
 *
 * @param params.missingItems Fehlende Einträge aus der Listengenerierung.
 * @param params.deactivatedItems Deaktivierte Produkte und Materialien;
 *   `null`, wenn sie nicht geladen werden konnten.
 * @param params.activeItems Aktive Einträge, für den Namen des Ersatzes.
 * @param params.listKind Liste, für die der Hinweis erscheint.
 * @returns Zeilen und den nächsten Schritt.
 * @example
 * describeMissingListItems({missingItems, deactivatedItems, activeItems, listKind: "shoppingList"})
 * // {lines: [{key: "1:p-phil", name: "Philadelphia", sources: "Rezept «Cheesecake»",
 * //   status: "Deaktiviert (Grund: Marke). Ersatz: «Frischkäse»."}], nextStep: "Ersetze …"}
 */
export const describeMissingListItems = ({
  missingItems,
  deactivatedItems,
  activeItems,
  listKind,
}: {
  missingItems: MissingListItem[];
  deactivatedItems: DeactivatedItems | null;
  activeItems: ActiveListItems;
  listKind: MissingListKind;
}): MissingListItemsDescription => {
  const states = new Set<MissingItemState>();
  const lines = missingItems.map((missingItem) => {
    const deactivated = findDeactivated(missingItem, deactivatedItems);
    const state = stateOf(deactivated, deactivatedItems);
    states.add(state);
    return {
      key: `${missingItem.itemType}:${missingItem.uid}`,
      name: missingItem.name,
      sources: TEXT.MISSING_LIST_ITEM_SOURCES(
        missingItem.recipeNames,
        missingItem.inMenuplan,
      ),
      status: statusText(missingItem, state, deactivated, activeItems),
    };
  });
  return {lines, nextStep: nextStepText(states, listKind)};
};

/**
 * Sucht den Eintrag unter den deaktivierten seiner Art.
 *
 * @returns Den deaktivierten Eintrag oder `undefined`.
 */
const findDeactivated = (
  missingItem: MissingListItem,
  deactivatedItems: DeactivatedItems | null,
): DeactivatedItem | undefined => {
  const candidates =
    missingItem.itemType === ItemType.food
      ? deactivatedItems?.products
      : deactivatedItems?.materials;
  return candidates?.find((candidate) => candidate.uid === missingItem.uid);
};

/**
 * Leitet den Stand ab. Ist der Eintrag nicht deaktiviert und trotzdem nicht
 * geladen, wurde er nach dem Öffnen des Anlasses angelegt: Löschen ist nicht
 * möglich, solange Rezepte oder der Menüplan ihn verwenden.
 */
const stateOf = (
  deactivated: DeactivatedItem | undefined,
  deactivatedItems: DeactivatedItems | null,
): MissingItemState => {
  if (deactivatedItems === null) return "unknown";
  return deactivated ? "deactivated" : "notLoaded";
};

/**
 * Text zum Stand eines Eintrags; der Grund «anderes» wird wie beim Speichern
 * eines Rezepts nicht genannt.
 */
const statusText = (
  missingItem: MissingListItem,
  state: MissingItemState,
  deactivated: DeactivatedItem | undefined,
  activeItems: ActiveListItems,
): string | null => {
  if (state === "notLoaded") return TEXT.MISSING_LIST_ITEM_NOT_LOADED;
  if (!deactivated) return null;
  const {reason, note, replacementUid} = deactivated.deactivation;
  return TEXT.MISSING_LIST_ITEM_DEACTIVATED({
    reasonLabel:
      reason === ItemDeactivationReason.OTHER
        ? null
        : TEXT.DEACTIVATION_REASON_LABEL[reason],
    note,
    replacementName: replacementName(missingItem, replacementUid, activeItems),
  });
};

/** Name des Ersatzes aus den aktiven Einträgen derselben Art. */
const replacementName = (
  missingItem: MissingListItem,
  replacementUid: string | null,
  activeItems: ActiveListItems,
): string | undefined => {
  if (!replacementUid) return undefined;
  const candidates: {uid: string; name: string}[] =
    missingItem.itemType === ItemType.food
      ? activeItems.products
      : activeItems.materials;
  return candidates.find((candidate) => candidate.uid === replacementUid)?.name;
};

/** Nächster Schritt, passend zu den vorkommenden Ständen. */
const nextStepText = (
  states: Set<MissingItemState>,
  listKind: MissingListKind,
): string => {
  if (states.has("unknown")) return TEXT.MISSING_LIST_ITEMS_CHECK(listKind);
  return [
    states.has("deactivated")
      ? TEXT.MISSING_LIST_ITEMS_REPLACE(listKind)
      : null,
    states.has("notLoaded") ? TEXT.MISSING_LIST_ITEMS_RELOAD(listKind) : null,
  ]
    .filter(Boolean)
    .join(" ");
};
