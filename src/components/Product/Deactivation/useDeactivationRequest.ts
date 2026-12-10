/**
 * Abwählen von «Nutzbar» fragt erst nach dem Grund; Anwählen gilt sofort.
 */
import {useState} from "react";
import {ItemDeactivation} from "../Matching/productMatching.types";

/** Was ein Eintrag mindestens hat, damit er deaktiviert werden kann. */
type DeactivatableItem = {
  usable: boolean;
  deactivation?: ItemDeactivation | null;
};

/** Rückgabe von `useDeactivationRequest`. */
export type UseDeactivationRequestReturn<Item extends DeactivatableItem> = {
  /** Eintrag, für den gerade der Grund erfragt wird; `null` ohne offene Frage. */
  pendingItem: Item | null;
  /** Reaktion auf die Checkbox «Nutzbar». */
  toggleUsable: (item: Item, usable: boolean) => void;
  /** Grund-Dialog bestätigt: deaktivieren und schliessen. */
  confirm: (deactivation: ItemDeactivation) => void;
  /** Grund-Dialog abgebrochen: Eintrag bleibt nutzbar. */
  cancel: () => void;
};

/**
 * Führt das Deaktivieren über den Grund-Dialog.
 *
 * Für Raster und Bearbeiten-Dialoge gleich: Wer «Nutzbar» abwählt, ändert
 * noch nichts, bis der Grund bestätigt ist. Wieder anwählen leert die
 * Deaktivierung sofort (die DB täte es auch, der Zustand soll aber stimmen).
 *
 * @param onChange Übernimmt den geänderten Eintrag (Zustand der Seite bzw. des Formulars).
 * @returns Offener Eintrag und die drei Aktionen.
 * @example
 * const request = useDeactivationRequest<Product>(onProductChange);
 * <Checkbox onChange={(event) => request.toggleUsable(product, event.target.checked)} />
 */
export const useDeactivationRequest = <Item extends DeactivatableItem>(
  onChange: (item: Item) => void,
): UseDeactivationRequestReturn<Item> => {
  const [pendingItem, setPendingItem] = useState<Item | null>(null);

  const toggleUsable = (item: Item, usable: boolean) => {
    if (usable) {
      onChange({...item, usable: true, deactivation: null});
      return;
    }
    setPendingItem(item);
  };

  const confirm = (deactivation: ItemDeactivation) => {
    if (pendingItem === null) return;
    onChange({...pendingItem, usable: false, deactivation});
    setPendingItem(null);
  };

  const cancel = () => setPendingItem(null);

  return {pendingItem, toggleUsable, confirm, cancel};
};
