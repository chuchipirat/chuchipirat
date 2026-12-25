/**
 * Formular zum Hinzufügen und Bearbeiten eines Synonympaars.
 */
import React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import SwapHorizOutlined from "@mui/icons-material/SwapHorizOutlined";

import {
  BUTTON_ADD as TEXT_BUTTON_ADD,
  BUTTON_CANCEL as TEXT_BUTTON_CANCEL,
  NAME_RULES_APPLY as TEXT_NAME_RULES_APPLY,
  SYNONYM_EQUIVALENT as TEXT_SYNONYM_EQUIVALENT,
  SYNONYM_TERM as TEXT_SYNONYM_TERM,
} from "../../../constants/text";
import {useCustomStyles} from "../../../constants/styles";
import {SynonymFormValues} from "./useSynonymForm";

/** Eigenschaften von `SynonymForm`. */
type SynonymFormProps = {
  /** Aktuelle Eingaben. */
  values: SynonymFormValues;
  /** Hinweis unter dem ersten Feld (Fehler oder offene Eingabe); `null` = keiner. */
  helperText: string | null;
  /** Zeigt «Abbrechen», z.B. beim Bearbeiten oder mit offener Eingabe. */
  canCancel: boolean;
  /** Sperrt Felder und Buttons. */
  isDisabled: boolean;
  /**
   * Ref auf das erste Eingabefeld; der Tab holt es beim Bearbeiten ins Bild
   * und setzt den Fokus dorthin.
   */
  nameAInputRef: React.Ref<HTMLInputElement>;
  /** Ein Feld wurde geändert. */
  onChange: (field: "nameA" | "nameB", value: string) => void;
  /** Leert das Formular. */
  onCancel: () => void;
  /** Absenden per Button oder Enter. */
  onSubmit: () => void;
};

/**
 * Zeigt die beiden Begriffe und die Buttons; reine Anzeige ohne eigene Prüfung.
 *
 * Ist ein echtes `<form>`, damit Enter in einem Feld wie der Button wirkt.
 * Felder und Buttons sind klein, damit alles auf einer Zeile Platz hat.
 *
 * @returns Formular.
 * @example
 * <SynonymForm values={synonymForm.values} helperText={null}
 *   canCancel={false} isDisabled={false} onChange={synonymForm.updateField}
 *   onCancel={synonymForm.reset} onSubmit={synonymForm.submit} />
 */
export const SynonymForm = ({
  values,
  helperText,
  canCancel,
  isDisabled,
  nameAInputRef,
  onChange,
  onCancel,
  onSubmit,
}: SynonymFormProps) => {
  const classes = useCustomStyles();
  const isEditing = values.editingUid !== null;

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={classes.synonymFormGrid}>
      <TextField
        label={TEXT_SYNONYM_TERM}
        size="small"
        fullWidth
        value={values.nameA}
        inputRef={nameAInputRef}
        onChange={(event) => onChange("nameA", event.target.value)}
        error={helperText !== null}
        helperText={helperText ?? undefined}
        disabled={isDisabled}
      />
      <Box sx={classes.synonymFormArrow}>
        <SwapHorizOutlined />
      </Box>
      <TextField
        label={TEXT_SYNONYM_EQUIVALENT}
        size="small"
        fullWidth
        value={values.nameB}
        onChange={(event) => onChange("nameB", event.target.value)}
        disabled={isDisabled}
      />
      <Box sx={classes.synonymFormActions}>
        {canCancel && (
          <Button
            variant="outlined"
            size="small"
            onClick={onCancel}
            disabled={isDisabled}
          >
            {TEXT_BUTTON_CANCEL}
          </Button>
        )}
        <Button
          variant="contained"
          size="small"
          type="submit"
          disabled={isDisabled}
        >
          {isEditing ? TEXT_NAME_RULES_APPLY : TEXT_BUTTON_ADD}
        </Button>
      </Box>
    </Box>
  );
};
