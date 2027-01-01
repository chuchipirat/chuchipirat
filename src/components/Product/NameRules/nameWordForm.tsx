/**
 * Formular zum Hinzufügen und Bearbeiten eines Worts der Wortliste.
 */
import React from "react";
import {NameWordFormValues} from "./useNameWordForm";
import {NameWordProblem} from "./nameRules.types";
import {NameProperty, NameWordKind} from "../Matching/productMatching.types";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ListItemText from "@mui/material/ListItemText";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";

import {
  NAME_WORD_FIELD_WORD as TEXT_NAME_WORD_FIELD_WORD,
  NAME_WORD_FIELD_KIND as TEXT_NAME_WORD_FIELD_KIND,
  NAME_WORD_KIND as TEXT_NAME_WORD_KIND,
  NAME_WORD_FIELD_PROPERTY as TEXT_NAME_WORD_FIELD_PROPERTY,
  NAME_WORD_FIELD_GENERIC_TERM as TEXT_NAME_WORD_FIELD_GENERIC_TERM,
  NAME_PROPERTY as TEXT_NAME_PROPERTY,
  BUTTON_CANCEL as TEXT_BUTTON_CANCEL,
  BUTTON_ADD as TEXT_BUTTON_ADD,
  NAME_RULES_APPLY as TEXT_NAME_RULES_APPLY,
  NAME_WORD_PROBLEM as TEXT_NAME_WORD_PROBLEM,
  NAME_WORD_KIND_HELP as TEXT_NAME_WORD_KIND_HELP,
  NAME_RULES_PENDING_INPUT as TEXT_NAME_RULES_PENDING_INPUT,
} from "../../../constants/text";
import {useCustomStyles} from "../../../constants/styles";

/**
 * Reihenfolge der Arten in der Auswahl und in den Gruppen der Liste, damit
 * beide gleich aussehen. Häufigste und wichtigste Arten zuerst.
 */
export const NAME_WORD_KIND_ORDER: NameWordKind[] = [
  NameWordKind.DETAIL,
  NameWordKind.PROPERTY,
  NameWordKind.BRAND,
  NameWordKind.NOT_A_PRODUCT,
  NameWordKind.FILLER,
];

/** Feld, unter dem ein Problem erscheint. */
enum NameWordField {
  WORD = "word",
  PROPERTY = "property",
  GENERIC_TERM = "genericTerm",
}

/** Ordnet jedes Problem dem Feld zu, das der Nutzer korrigieren muss. */
const PROBLEM_FIELD: Record<NameWordProblem, NameWordField> = {
  [NameWordProblem.EMPTY]: NameWordField.WORD,
  [NameWordProblem.TOO_LONG]: NameWordField.WORD,
  [NameWordProblem.DUPLICATE]: NameWordField.WORD,
  [NameWordProblem.PROPERTY_MISSING]: NameWordField.PROPERTY,
  [NameWordProblem.GENERIC_TERM_EMPTY]: NameWordField.GENERIC_TERM,
  [NameWordProblem.GENERIC_TERM_TOO_LONG]: NameWordField.GENERIC_TERM,
};

/**
 * Fehlertext für ein Feld, falls das aktuelle Problem zu diesem Feld gehört.
 *
 * @param problem Problem aus dem Formular-Hook oder `null`.
 * @param field Feld, das seinen Text sucht.
 * @returns Fehlertext oder `null`.
 */
const getProblemText = (
  problem: NameWordProblem | null,
  field: NameWordField,
): string | null => {
  if (problem === null || PROBLEM_FIELD[problem] !== field) return null;
  return TEXT_NAME_WORD_PROBLEM[problem];
};

/** Eigenschaften von `NameWordForm`. */
type NameWordFormProps = {
  /** Aktuelle Eingaben. */
  values: NameWordFormValues;
  /** Problem nach dem letzten Absenden; erscheint am Feld, zu dem es gehört. */
  problem: NameWordProblem | null;
  /** Zeigt am Feld «Wort» den Hinweis auf eine offene Eingabe. */
  isPendingInputShown: boolean;
  /** Zeigt «Abbrechen», z.B. beim Bearbeiten oder mit offener Eingabe. */
  canCancel: boolean;
  /** Sperrt Felder, Auswahl und Buttons. */
  isDisabled: boolean;
  /**
   * Ref auf das Eingabefeld «Wort»; der Tab holt es beim Bearbeiten ins Bild
   * und setzt den Fokus dorthin.
   */
  wordInputRef: React.Ref<HTMLInputElement>;
  /** Das Wort wurde geändert. */
  onWordChange: (word: string) => void;
  /** Eine andere Art wurde gewählt. */
  onKindChange: (kind: NameWordKind) => void;
  /** Eine Eigenschaft wurde gewählt. */
  onPropertyChange: (property: NameProperty) => void;
  /** Der allgemeine Begriff wurde geändert. */
  onGenericTermChange: (genericTerm: string) => void;
  /** Leert das Formular. */
  onCancel: () => void;
  /** Absenden per Button oder Enter. */
  onSubmit: () => void;
};

/**
 * Zeigt Wort, Art und je nach Art Eigenschaft oder allgemeinen Begriff, dazu
 * die Buttons; reine Anzeige ohne eigene Prüfung.
 *
 * Ist ein echtes `<form>`, damit Enter in einem Feld wie der Button wirkt.
 * Ein Fehler erscheint nur am Feld, das ihn beheben kann.
 *
 * @returns Formular.
 * @example
 * <NameWordForm values={nameWordForm.values} problem={nameWordForm.problem}
 *   isPendingInputShown={nameWordForm.isPendingInputShown} canCancel={false}
 *   isDisabled={false} onWordChange={nameWordForm.updateWord}
 *   onKindChange={nameWordForm.updateKind}
 *   onPropertyChange={nameWordForm.updateProperty}
 *   onGenericTermChange={nameWordForm.updateGenericTerm}
 *   onCancel={nameWordForm.reset} onSubmit={nameWordForm.submit} />
 */
export const NameWordForm = ({
  values,
  problem,
  isPendingInputShown,
  canCancel,
  isDisabled,
  wordInputRef,
  onWordChange,
  onKindChange,
  onPropertyChange,
  onGenericTermChange,
  onCancel,
  onSubmit,
}: NameWordFormProps) => {
  const classes = useCustomStyles();
  const isEditing = values.editingUid !== null;

  const genericTermErrorText = getProblemText(
    problem,
    NameWordField.GENERIC_TERM,
  );
  const wordErrorText =
    getProblemText(problem, NameWordField.WORD) ??
    (isPendingInputShown ? TEXT_NAME_RULES_PENDING_INPUT : null);
  const propertyErrorText = getProblemText(problem, NameWordField.PROPERTY);

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={classes.nameWordFormGrid}>
      <TextField
        inputRef={wordInputRef}
        label={TEXT_NAME_WORD_FIELD_WORD}
        value={values.word}
        onChange={(event) => onWordChange(event.target.value)}
        error={wordErrorText !== null}
        helperText={wordErrorText ?? undefined}
        disabled={isDisabled}
        size="small"
        fullWidth
      />

      <TextField
        select
        label={TEXT_NAME_WORD_FIELD_KIND}
        value={values.kind}
        onChange={(event) => onKindChange(event.target.value as NameWordKind)}
        disabled={isDisabled}
        size="small"
        fullWidth
        slotProps={{
          select: {
            renderValue: (value) => TEXT_NAME_WORD_KIND[value as NameWordKind],
          },
        }}
      >
        {NAME_WORD_KIND_ORDER.map((kind) => (
          <MenuItem key={kind} value={kind}>
            <ListItemText
              primary={TEXT_NAME_WORD_KIND[kind]}
              secondary={TEXT_NAME_WORD_KIND_HELP[kind]}
              sx={classes.nameWordKindOption}
            />
          </MenuItem>
        ))}
      </TextField>

      {values.kind === NameWordKind.PROPERTY && (
        <TextField
          select
          label={TEXT_NAME_WORD_FIELD_PROPERTY}
          value={values.property ?? ""}
          onChange={(event) =>
            onPropertyChange(event.target.value as NameProperty)
          }
          helperText={propertyErrorText ?? undefined}
          disabled={isDisabled}
          size="small"
          fullWidth
          error={propertyErrorText !== null}
        >
          {Object.values(NameProperty).map((property) => (
            <MenuItem key={property} value={property}>
              {TEXT_NAME_PROPERTY[property]}
            </MenuItem>
          ))}
        </TextField>
      )}

      {values.kind === NameWordKind.BRAND && (
        <TextField
          label={TEXT_NAME_WORD_FIELD_GENERIC_TERM}
          fullWidth
          value={values.genericTerm ?? ""}
          onChange={(event) => onGenericTermChange(event.target.value)}
          error={genericTermErrorText !== null}
          helperText={genericTermErrorText ?? undefined}
          disabled={isDisabled}
          size="small"
        />
      )}
      <Box sx={classes.nameWordFormActions}>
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
