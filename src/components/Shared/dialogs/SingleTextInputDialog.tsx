import React, {useState} from "react";
import {ResponsiveDialog} from "./responsiveDialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";

type SingleTextInputDialogProps = {
  visible: boolean;
  title: string;
  text: string | React.JSX.Element;
  buttonTextConfirm: string;
  buttonTextCancel: string;
  initialValue?: string;
  textInputLabel?: string;
  textInputMultiline?: boolean;
  onConfirm: (input: string) => void;
  onCancel: (input: string) => void;
};

/**
 * Dialog mit einem einzelnen Textfeld für Benutzereingaben.
 *
 * @param visible Ob der Dialog sichtbar ist.
 * @param title Dialogtitel.
 * @param text Erklärungstext.
 * @param buttonTextConfirm Text des Bestätigen-Buttons.
 * @param buttonTextCancel Text des Abbrechen-Buttons.
 * @param initialValue Anfangswert des Textfeldes.
 * @param textInputLabel Label des Textfeldes.
 * @param textInputMultiline Mehrzeilige Eingabe erlauben.
 * @param onConfirm Callback bei Bestätigung mit dem eingegebenen Text.
 * @param onCancel Callback bei Abbruch.
 */
export const SingleTextInputDialog = ({
  visible,
  title,
  text,
  buttonTextConfirm,
  buttonTextCancel,
  initialValue,
  textInputLabel,
  textInputMultiline,
  onConfirm,
  onCancel,
}: SingleTextInputDialogProps) => {
  const [userInput, setUserInput] = useState(initialValue ?? "");

  const handleConfirm = () => {
    onConfirm(userInput);
    setUserInput("");
  };

  const handleCancel = () => {
    onCancel("");
    setUserInput("");
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setUserInput(event.target.value);
  };

  return (
    <ResponsiveDialog
      open={visible}
      mobileLayout="window"
      maxWidth="xs"
      closeOn="buttonsOnly"
      onClose={handleCancel}
      fullWidth
    >
      {title !== "" && <DialogTitle>{title}</DialogTitle>}
      <DialogContent>
        <Typography sx={{marginBottom: 1}}>{text}</Typography>
        <TextField
          fullWidth
          autoFocus
          id="userInput"
          name="userInput"
          label={textInputLabel}
          value={userInput}
          onChange={handleChange}
          multiline={textInputMultiline}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleCancel} color="primary" variant="outlined">
          {buttonTextCancel}
        </Button>
        <Button
          onClick={handleConfirm}
          color="primary"
          variant="contained"
          disabled={!userInput}
        >
          {buttonTextConfirm}
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
};
