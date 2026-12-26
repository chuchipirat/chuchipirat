/**
 * Dialog beim Deaktivieren eines Produkts oder Materials: Grund (Pflicht),
 * Hinweis und Ersatz (beide optional).
 */

import React, {useEffect, useState} from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import {useTheme} from "@mui/material/styles";

import {
  ItemDeactivation,
  ItemDeactivationReason,
  MatchSource,
} from "../Matching/productMatching.types";
import {
  CANCEL as TEXT_CANCEL,
  DEACTIVATE_CONFIRM as TEXT_DEACTIVATE_CONFIRM,
  DEACTIVATE_INTRO as TEXT_DEACTIVATE_INTRO,
  DEACTIVATE_NOTE as TEXT_DEACTIVATE_NOTE,
  DEACTIVATE_REASON as TEXT_DEACTIVATE_REASON,
  DEACTIVATE_REPLACEMENT as TEXT_DEACTIVATE_REPLACEMENT,
  DEACTIVATE_TITLE as TEXT_DEACTIVATE_TITLE,
  DEACTIVATION_NOTE_MAX_LENGTH,
  DEACTIVATION_REASON_LABEL as TEXT_DEACTIVATION_REASON_LABEL,
} from "../../../constants/text";

/** Eintrag, der als Ersatz in Frage kommt. */
type ReplacementOption = {uid: string; name: string; usable: boolean};

/** Eigenschaften von `DialogDeactivateItem`. */
export type DialogDeactivateItemProps = {
  /** Ob der Dialog offen ist. */
  open: boolean;
  /** ID des Eintrags, der deaktiviert wird; er selbst ist kein Ersatz. */
  itemUid: string;
  /** Name für den Titel. */
  itemName: string;
  /** Liste des Eintrags (Texte). */
  target: MatchSource;
  /** Einträge derselben Liste; angeboten werden nur aktive. */
  replacementOptions: ReplacementOption[];
  /** Bestätigt mit Grund, Hinweis und Ersatz. */
  onConfirm: (deactivation: ItemDeactivation) => void;
  /** Abgebrochen: der Eintrag bleibt nutzbar. */
  onCancel: () => void;
};

/**
 * Fragt beim Deaktivieren nach Grund, Hinweis und Ersatz.
 *
 * Der Grund ist Pflicht und nicht vorausgewählt, damit er eine bewusste Wahl
 * ist; «Deaktivieren» bleibt bis dahin gesperrt. Ein Hinweis nur aus
 * Leerzeichen gilt als leer. Auf dem Handy als Vollbild.
 *
 * @param props Siehe `DialogDeactivateItemProps`.
 * @returns Dialog.
 * @example
 * <DialogDeactivateItem open itemUid={p.uid} itemName={p.name} target="product"
 *   replacementOptions={products} onConfirm={request.confirm} onCancel={request.cancel} />
 */
export const DialogDeactivateItem = ({
  open,
  itemUid,
  itemName,
  target,
  replacementOptions,
  onConfirm,
  onCancel,
}: DialogDeactivateItemProps) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [reason, setReason] = useState<ItemDeactivationReason | null>(null);
  const [note, setNote] = useState("");
  const [replacement, setReplacement] = useState<ReplacementOption | null>(
    null,
  );

  // Bei jedem Öffnen leer beginnen; der Dialog bleibt oft gemountet
  useEffect(() => {
    if (!open) return;
    setReason(null);
    setNote("");
    setReplacement(null);
  }, [open]);

  const options = replacementOptions.filter(
    (option) => option.usable && option.uid !== itemUid,
  );

  const confirm = () => {
    if (reason === null) return;
    onConfirm({
      reason,
      note: note.trim() === "" ? null : note.trim(),
      replacementUid: replacement?.uid ?? null,
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      fullScreen={isMobile}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>{TEXT_DEACTIVATE_TITLE(itemName)}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography variant="body2">
            {TEXT_DEACTIVATE_INTRO(target)}
          </Typography>
          <FormControl>
            <FormLabel id="deactivate-reason-label">
              {TEXT_DEACTIVATE_REASON}
            </FormLabel>
            <RadioGroup
              aria-labelledby="deactivate-reason-label"
              value={reason ?? ""}
              onChange={(event) =>
                setReason(event.target.value as ItemDeactivationReason)
              }
            >
              {Object.values(ItemDeactivationReason).map((value) => (
                <FormControlLabel
                  key={value}
                  value={value}
                  control={<Radio />}
                  label={TEXT_DEACTIVATION_REASON_LABEL[value]}
                />
              ))}
            </RadioGroup>
          </FormControl>
          <TextField
            label={TEXT_DEACTIVATE_NOTE}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            multiline
            minRows={2}
            fullWidth
            slotProps={{htmlInput: {maxLength: DEACTIVATION_NOTE_MAX_LENGTH}}}
          />
          <Autocomplete
            options={options}
            value={replacement}
            onChange={(_event, value) => setReplacement(value)}
            getOptionLabel={(option) => option.name}
            getOptionKey={(option) => option.uid}
            isOptionEqualToValue={(option, value) => option.uid === value.uid}
            renderInput={(params) => (
              <TextField
                {...params}
                label={TEXT_DEACTIVATE_REPLACEMENT(target)}
              />
            )}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>{TEXT_CANCEL}</Button>
        <Button
          variant="contained"
          onClick={confirm}
          disabled={reason === null}
        >
          {TEXT_DEACTIVATE_CONFIRM}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
