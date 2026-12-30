/**
 * Schutz vor verlorenen Eingaben in Formularen und Dialogen.
 */
import {
  DialogType,
  useCustomDialog,
} from "../components/Shared/customDialogContext";
import * as TEXT from "../constants/text";

/**
 * Parameter von `useDiscardGuard`.
 *
 * @property hasUnsavedChanges Ob beim Schliessen Eingaben verloren gehen.
 * @property onClose Schliesst das Formular, ohne zu fragen.
 */
type UseDiscardGuardProps = {
  hasUnsavedChanges: boolean;
  onClose: () => void;
};

/**
 * Fragt vor dem Schliessen eines Formulars nach, wenn Eingaben verloren gingen.
 *
 * `requestClose` für alle Wege verwenden, die verwerfen (Zurück, Esc, Klick
 * daneben, «Abbrechen»). Nach dem Speichern oder Löschen direkt `onClose`
 * aufrufen, sonst fragt es dort auch.
 *
 * @param props Siehe `UseDiscardGuardProps`.
 * @returns `requestClose`: schliesst sofort oder erst nach der Bestätigung.
 * @example
 * const {requestClose} = useDiscardGuard({hasUnsavedChanges, onClose});
 * return <ResponsiveDialog open={open} onClose={requestClose} />;
 */
export const useDiscardGuard = ({
  hasUnsavedChanges,
  onClose,
}: UseDiscardGuardProps): {requestClose: () => Promise<void>} => {
  const {customDialog} = useCustomDialog();

  const requestClose = async () => {
    if (!hasUnsavedChanges) {
      onClose();
      return;
    }

    const isConfirmed = await customDialog({
      dialogType: DialogType.Confirm,
      // Fokus auf «Weiter bearbeiten»: Ein schnelles Enter verwirft nichts
      destructive: true,
      title: TEXT.UNSAVED_CHANGES,
      text: TEXT.CONFIRM_CHANGES_ARE_LOST,
      buttonTextConfirm: TEXT.BUTTON_DISCARD,
      buttonTextCancel: TEXT.BUTTON_KEEP_EDITING,
    });

    if (isConfirmed) onClose();
  };

  return {requestClose};
};
