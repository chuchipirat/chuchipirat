/**
 * Rückfrage beim Speichern umbenannter Einträge: alte Namen als Alias behalten?
 */
import React, {useEffect, useState} from "react";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import {useTheme} from "@mui/material/styles";

import {MatchSource} from "../Matching/productMatching.types";
import {Rename} from "./findRenames";
import {
  BUTTON_SAVE as TEXT_SAVE,
  CANCEL as TEXT_CANCEL,
  RENAME_ALIAS_INTRO as TEXT_RENAME_ALIAS_INTRO,
  RENAME_ALIAS_ROW as TEXT_RENAME_ALIAS_ROW,
  RENAME_ALIAS_TITLE as TEXT_RENAME_ALIAS_TITLE,
} from "../../../constants/text";

/** Eigenschaften von `DialogRenameAliases`. */
export type DialogRenameAliasesProps = {
  /** Umbenennungen; der Dialog ist offen, solange es welche gibt. */
  renames: Rename[];
  /** Liste der Seite (Text). */
  target: MatchSource;
  /** Speichern; IDs der Einträge, deren alter Name Alias wird. */
  onConfirm: (keepUids: string[]) => void;
  /** Abbrechen: nichts speichern. */
  onCancel: () => void;
};

/**
 * Fragt je umbenanntem Eintrag, ob der alte Name als Alias bleibt.
 * Vorausgewählt ist «behalten» (Nutzer-Entscheid); nur bei Tippfehlern abwählen.
 *
 * @param props Siehe `DialogRenameAliasesProps`.
 * @returns Dialog.
 * @example
 * <DialogRenameAliases renames={confirmation.pendingRenames} target="product"
 *   onConfirm={confirmation.confirm} onCancel={confirmation.cancel} />
 */
export const DialogRenameAliases = ({
  renames,
  target,
  onConfirm,
  onCancel,
}: DialogRenameAliasesProps) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [keepUids, setKeepUids] = useState<string[]>([]);

  // Bei jeder neuen Rückfrage alle vorausgewählt
  useEffect(() => {
    setKeepUids(renames.map((rename) => rename.uid));
  }, [renames]);

  const toggle = (uid: string, keep: boolean) =>
    setKeepUids((current) =>
      keep ? [...current, uid] : current.filter((keptUid) => keptUid !== uid),
    );

  return (
    <Dialog
      open={renames.length > 0}
      onClose={onCancel}
      fullScreen={isMobile}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>{TEXT_RENAME_ALIAS_TITLE}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" gutterBottom>
          {TEXT_RENAME_ALIAS_INTRO(target)}
        </Typography>
        <FormGroup>
          {renames.map((rename) => (
            <FormControlLabel
              key={rename.uid}
              control={
                <Checkbox
                  checked={keepUids.includes(rename.uid)}
                  onChange={(event) => toggle(rename.uid, event.target.checked)}
                />
              }
              label={TEXT_RENAME_ALIAS_ROW(rename.oldName, rename.newName)}
            />
          ))}
        </FormGroup>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>{TEXT_CANCEL}</Button>
        <Button variant="contained" onClick={() => onConfirm(keepUids)}>
          {TEXT_SAVE}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
