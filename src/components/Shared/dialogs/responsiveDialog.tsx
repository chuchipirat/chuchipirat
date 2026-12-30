/**
 * Grundlage für Dialoge, anstelle des MUI-Dialogs. Neue Dialoge bauen darauf auf,
 * damit Vollbild und Schliessen überall gleich funktionieren.
 */
import Dialog, {DialogProps} from "@mui/material/Dialog";
import {useIsMobile} from "../../../hooks/useIsMobile";
import {useCloseOnBack} from "../../../hooks/useCloseOnBack";

/**
 * Props von `ResponsiveDialog`: alle Props des MUI-Dialogs ausser `fullScreen`
 * (entscheidet der Dialog selbst) und dem `onClose` von MUI.
 *
 * @property onClose Schliesst den Dialog, ohne Argumente. Für Zurück, Esc und
 *   Klick daneben, wirkt also wie «Abbrechen».
 * @property closeOn Was den Dialog ausser den Buttons und Zurück schliesst.
 *   Standard: Esc und Klick daneben.
 * @property mobileLayout Darstellung auf dem Handy: ganzer Bildschirm (Standard,
 *   für Formulare) oder kleines Fenster (für kurze Fragen).
 * @property isCloseBlocked Solange `true`, tun Zurück, Esc und Klick daneben
 *   nichts, zum Beispiel während des Speicherns. Die Buttons sperrt der Aufrufer.
 */
export type ResponsiveDialogProps = Omit<
  DialogProps,
  "fullScreen" | "onClose"
> & {
  onClose: () => void;
  closeOn?: "escapeAndBackdrop" | "escape" | "buttonsOnly";
  mobileLayout?: "fullScreen" | "window";
  isCloseBlocked?: boolean;
};

/**
 * Dialog für Desktop und Handy: füllt auf dem Handy den Bildschirm und schliesst
 * mit «Zurück» im Browser, statt die Seite zu verlassen.
 *
 * Den Titel mit `DialogTitle` ohne eigene `id` setzen, dann liest ihn der
 * Screenreader als Namen des Dialogs vor.
 *
 * @param props Siehe `ResponsiveDialogProps`.
 * @returns Der Dialog.
 * @example
 * <ResponsiveDialog open={isOpen} onClose={closeDialog} isCloseBlocked={isSaving}>
 *   <DialogTitle>Budget</DialogTitle>
 * </ResponsiveDialog>
 */
export const ResponsiveDialog = ({
  open,
  onClose,
  closeOn = "escapeAndBackdrop",
  mobileLayout = "fullScreen",
  isCloseBlocked = false,
  ...dialogProps
}: ResponsiveDialogProps) => {
  const isMobile = useIsMobile();

  const requestClose = () => {
    if (isCloseBlocked) return;
    onClose();
  };

  // Ohne `closeOn`: Eine Zurück-Taste, die nichts tut, wirkt auf dem Handy defekt
  useCloseOnBack({open, onBack: requestClose});

  const handleDialogClose = (
    _event: object,
    reason: "escapeKeyDown" | "backdropClick",
  ) => {
    if (closeOn === "buttonsOnly") return;
    if (closeOn === "escape" && reason === "backdropClick") return;

    requestClose();
  };

  return (
    <Dialog
      {...dialogProps}
      open={open}
      onClose={handleDialogClose}
      fullScreen={isMobile && mobileLayout === "fullScreen"}
    />
  );
};
