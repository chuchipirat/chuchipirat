/**
 * Hinweise und Button-Zustand zum Namen im Produkt- oder Material-Dialog.
 */
import {useMemo} from "react";
import {NameHint} from "../Matching/nameHint.types";
import {MatchSource} from "../Matching/productMatching.types";
import {NameCheckBase} from "./nameCheck.types";
import {
  createButtonState,
  CreateButtonState,
  visibleHints,
} from "./nameHintDisplay";
import {buildNameHints} from "../Matching/buildNameHints";

/** Eingaben von `useNameHints`. */
export type UseNameHintsParams = {
  /** Index und Vokabular; `null`, solange die Prüfung vorbereitet wird. */
  checkBase: NameCheckBase | null;
  /** Name, wie er im Feld steht. */
  name: string;
  /** Liste, in der erstellt wird. */
  target: MatchSource;
};

/** Ergebnis von `useNameHints`. */
export type UseNameHintsReturn = {
  /** Sichtbare Hinweise in der Reihenfolge der Logik. */
  hints: NameHint[];
  /** Zustand des Buttons «Erstellen», aus den sichtbaren Hinweisen. */
  buttonState: CreateButtonState;
};

/**
 * Prüft den Namen und liefert, was der Dialog anzeigt.
 *
 * Ohne Prüfgrundlage oder ohne Namen gibt es keine Hinweise und der Button
 * bleibt «Erstellen»: gesperrt wird nur bei gleichem Namen, ein leeres Feld
 * meldet die Formular-Prüfung. Gemerkt über `useMemo`, damit andere Felder
 * des Dialogs nicht neu prüfen und `NameHints` dieselbe Liste bekommt.
 *
 * @param params Prüfgrundlage, Name und Liste.
 * @returns Sichtbare Hinweise und Button-Zustand.
 * @example
 * const {hints, buttonState} = useNameHints({checkBase, name: "Zimt", target: "product"});
 * // buttonState === CreateButtonState.BLOCKED
 */
export const useNameHints = ({
  checkBase,
  name,
  target,
}: UseNameHintsParams): UseNameHintsReturn => {
  return useMemo<UseNameHintsReturn>(() => {
    // Button-Zustand aus den sichtbaren Hinweisen: Eine ausgeblendete
    // Eigenschaft im Material-Dialog soll nicht «Trotzdem erstellen» auslösen
    const hints =
      !checkBase || name.trim() === ""
        ? []
        : visibleHints(buildNameHints(name, {...checkBase, target}), target);

    return {
      hints,
      buttonState: createButtonState(hints),
    };
  }, [checkBase, name, target]);
};
