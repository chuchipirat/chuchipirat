import React, {useEffect, useRef, useState} from "react";
import {ResponsiveDialog} from "./responsiveDialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Box from "@mui/material/Box";
import WarningIcon from "@mui/icons-material/Warning";
import {useCustomStyles} from "../../../constants/styles";
import * as TEXT from "../../../constants/text";

type ConfirmSecureDialogProps = {
  visible: boolean;
  title: string;
  subtitle: string;
  text: string | React.JSX.Element;
  buttonTextConfirm: string;
  buttonTextCancel: string;
  confirmationString?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Sicherer Lösch-Dialog — der Benutzer muss einen Bestätigungstext eingeben,
 * bevor die Löschung durchgeführt werden kann.
 *
 * @param visible Ob der Dialog sichtbar ist.
 * @param title Dialogtitel (mit Warn-Icon).
 * @param subtitle Untertitel mit weiteren Erklärungen.
 * @param text Anweisungstext (z.B. "Bitte tippe … ein").
 * @param buttonTextConfirm Text des Löschen-Buttons.
 * @param buttonTextCancel Text des Abbrechen-Buttons.
 * @param confirmationString Der exakte Text, den der Benutzer eingeben muss.
 * @param onConfirm Callback bei bestätigter Löschung.
 * @param onCancel Callback bei Abbruch.
 */
export const ConfirmSecureDialog = ({
  visible,
  title,
  subtitle,
  text,
  buttonTextConfirm,
  buttonTextCancel,
  confirmationString,
  onConfirm,
  onCancel,
}: ConfirmSecureDialogProps) => {
  const classes = useCustomStyles();

  const [inputValue, setInputValue] = useState("");
  const [inputMatches, setInputMatches] = useState(false);
  const [validation, setValidation] = useState({
    hasError: false,
    errorText: "",
  });

  // Ref für setTimeout-Cleanup
  const matchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Stoppt die Freigabe des Löschens, zum Beispiel weil weitergetippt wurde. */
  const clearMatchTimeout = (): void => {
    if (matchTimeoutRef.current !== null) {
      clearTimeout(matchTimeoutRef.current);
    }
  };

  useEffect(() => clearMatchTimeout, []);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    clearMatchTimeout();
    const value = event.target.value;
    setInputValue(value);
    setInputMatches(false);

    if (value === confirmationString) {
      // Kurzer Wait — macht einem nochmals klar, dass gelöscht wird!
      matchTimeoutRef.current = setTimeout(() => {
        setInputMatches(true);
      }, 300);
    }

    if (!value) {
      setValidation({hasError: true, errorText: TEXT.REQUIRED});
    } else if (value !== confirmationString) {
      setValidation({
        hasError: true,
        errorText: TEXT.DIALOG_DELETION_CONFIRMATION_STRING_DOES_NOT_MATCH,
      });
    } else {
      setValidation({hasError: false, errorText: ""});
    }
  };

  const handleConfirm = () => {
    resetState();
    onConfirm();
  };

  const handleCancel = () => {
    resetState();
    onCancel();
  };

  const resetState = () => {
    setInputValue("");
    setInputMatches(false);
    setValidation({hasError: false, errorText: ""});
  };

  return (
    <ResponsiveDialog
      open={visible}
      onClose={handleCancel}
      mobileLayout="window"
    >
      <DialogTitle sx={classes.dialogDeletionConfirmationTitle}>
        <Box
          component="div"
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <WarningIcon sx={classes.dialogDeletionConfirmationWarningIcon} />
          <span>{title}</span>
        </Box>
        <DialogContentText sx={classes.dialogDeletionConfirmationText}>
          {subtitle}
        </DialogContentText>
      </DialogTitle>
      <DialogContent>
        {text} <strong>{confirmationString}</strong>
        <TextField
          error={validation.hasError}
          margin="dense"
          id="confirmationString"
          name="confirmationString"
          value={inputValue}
          autoFocus
          required
          fullWidth
          onChange={handleInputChange}
          variant="outlined"
          placeholder={confirmationString}
          type="text"
          helperText={validation.errorText}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleCancel}>{buttonTextCancel}</Button>
        <Button
          sx={classes.dialogDeletedeleteButton}
          disabled={!inputMatches}
          onClick={handleConfirm}
          variant="contained"
        >
          {buttonTextConfirm}
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
};
