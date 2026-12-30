/**
 * Verbindet Dialoge und Schubladen mit dem Zurück-Button des Browsers. Den Verlauf
 * selbst verwaltet `overlayHistory.ts`.
 *
 * Dialoge mit `ResponsiveDialog` haben das schon eingebaut.
 */
import {useEffect, useEffectEvent} from "react";
import {registerOverlay} from "../components/Navigation/overlayHistory";

/**
 * Parameter von `useCloseOnBack`.
 *
 * @property open Ob der Dialog oder die Schublade offen ist.
 * @property onBack Wird bei «Zurück» aufgerufen, wenn dieses Element zuoberst liegt.
 */
type UseCloseOnBackProps = {
  open: boolean;
  onBack: () => void;
};

/**
 * Lässt «Zurück» im Browser (auch die Zurück-Geste) einen Dialog oder eine
 * Schublade schliessen, statt die Seite zu verlassen.
 *
 * `onBack` darf den Dialog offen lassen, zum Beispiel für eine Rückfrage. Das
 * nächste «Zurück» fragt dann wieder.
 *
 * @param props Siehe `UseCloseOnBackProps`.
 * @example
 * useCloseOnBack({open: isOpen, onBack: () => setIsOpen(false)});
 */
export const useCloseOnBack = ({open, onBack}: UseCloseOnBackProps): void => {
  // Ruft immer die neuste Funktion auf, ohne dass eine neue Funktion den Dialog
  // neu anmeldet und so die Reihenfolge ändert
  const handleBack = useEffectEvent(onBack);

  useEffect(() => {
    if (!open) return;
    return registerOverlay(() => handleBack());
  }, [open]);
};
