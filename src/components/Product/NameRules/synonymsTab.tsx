/**
 * Tab «Synonyme» im Pflege-Dialog: Erklärung, Formular zum Hinzufügen und
 * Bearbeiten, darunter die Liste. Reine Anzeige; den Formular-Zustand hält
 * `useSynonymForm` im Dialog.
 */
import React, {useRef} from "react";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import Typography from "@mui/material/Typography";

import {ProductSynonymDomain} from "../../Database/Repository/ProductSynonymRepository";
import {NameRulesChanges, NameRulesDraft} from "./nameRules.types";
import {getEntryStatus} from "./entryStatus";
import {SynonymForm} from "./synonymForm";
import {SynonymListItem} from "./synonymListItem";
import {UseSynonymFormReturn} from "./useSynonymForm";
import {
  NAME_RULES_PENDING_INPUT as TEXT_NAME_RULES_PENDING_INPUT,
  SYNONYM_EQUIVALENT as TEXT_SYNONYM_EQUIVALENT,
  SYNONYM_EXPLANATION as TEXT_SYNONYM_EXPLANATION,
  SYNONYM_PROBLEM as TEXT_SYNONYM_PROBLEM,
  SYNONYM_TERM as TEXT_SYNONYM_TERM,
  SYNONYMS_ALL as TEXT_SYNONYMS_ALL,
  SYNONYMS_EMPTY as TEXT_SYNONYMS_EMPTY,
} from "../../../constants/text";
import {useCustomStyles} from "../../../constants/styles";
import {scrollToElementAndFocus} from "../../../utils/scrollUtils";

/** Eigenschaften von `SynonymsTab`. */
type SynonymsTabProps = {
  /** Entwurf mit allen ungespeicherten Änderungen. */
  draft: NameRulesDraft;
  /** Gespeicherter Stand, für die Markierung «neu»/«geändert». */
  saved: NameRulesDraft;
  /** Änderungen aus `diffNameRules`. */
  changes: NameRulesChanges;
  /** Sperrt Formular und Liste, z.B. während des Speicherns. */
  isDisabled: boolean;
  /** Zustand und Aktionen des Formulars aus `useSynonymForm`. */
  form: UseSynonymFormReturn;
};

/**
 * Sortiert die Paare alphabetisch nach dem ersten Begriff, auf einer Kopie.
 *
 * @param synonyms Paare im Entwurf; werden nicht verändert.
 * @returns Neue, sortierte Liste.
 */
const sortByNameA = (
  synonyms: ProductSynonymDomain[],
): ProductSynonymDomain[] =>
  [...synonyms].sort((pairA, pairB) =>
    pairA.nameA.localeCompare(pairB.nameA, "de"),
  );

/**
 * Text unter dem ersten Feld: Fehler vor Hinweis auf offene Eingabe.
 *
 * @param form Zustand aus `useSynonymForm`.
 * @returns Text oder `null`.
 */
const getHelperText = (form: UseSynonymFormReturn): string | null => {
  if (form.problem) return TEXT_SYNONYM_PROBLEM[form.problem];
  if (form.isPendingInputShown) return TEXT_NAME_RULES_PENDING_INPUT;
  return null;
};

/**
 * Zeigt Erklärung, Synonym-Formular und die alphabetische Liste der Paare.
 *
 * Ein Klick auf eine Zeile lädt das Paar ins Formular, die Zeile bleibt
 * hervorgehoben, solange sie bearbeitet wird.
 *
 * @returns Erklärung, Formular und Liste.
 * @example
 * <SynonymsTab draft={editor.draft} saved={editor.saved}
 *   changes={editor.changes} isDisabled={false} form={synonymForm} />
 */
export const SynonymsTab = ({
  draft,
  saved,
  changes,
  isDisabled,
  form,
}: SynonymsTabProps) => {
  const classes = useCustomStyles();

  const nameAInputRef = useRef<HTMLInputElement>(null);

  // Auch bei offener Eingabe: Der Hinweis steht am ersten Feld und wäre
  // weiter unten in der Liste nicht zu sehen
  const handleEdit = (uid: string) => {
    form.edit(uid);
    scrollToElementAndFocus(nameAInputRef.current);
  };

  return (
    <>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={classes.nameRulesExplanation}
      >
        {TEXT_SYNONYM_EXPLANATION}
      </Typography>
      <SynonymForm
        values={form.values}
        helperText={getHelperText(form)}
        canCancel={form.isEditing || form.hasPendingInput}
        isDisabled={isDisabled}
        nameAInputRef={nameAInputRef}
        onChange={form.updateField}
        onCancel={form.reset}
        onSubmit={form.submit}
      />
      <Box sx={classes.nameRulesList}>
        {draft.synonyms.length === 0 ? (
          <Typography>{TEXT_SYNONYMS_EMPTY}</Typography>
        ) : (
          <>
            <Typography variant="subtitle2" sx={classes.synonymListTitle}>
              {TEXT_SYNONYMS_ALL}
            </Typography>
            <Box sx={classes.synonymListHeader}>
              <Typography variant="caption">{TEXT_SYNONYM_TERM}</Typography>
              <span />
              <Typography variant="caption">
                {TEXT_SYNONYM_EQUIVALENT}
              </Typography>
            </Box>
            <List dense>
              {sortByNameA(draft.synonyms).map((synonym) => (
                <SynonymListItem
                  key={synonym.uid}
                  synonym={synonym}
                  entryStatus={getEntryStatus(synonym.uid, changes, saved)}
                  isSelected={synonym.uid === form.values.editingUid}
                  isDisabled={isDisabled}
                  onEdit={handleEdit}
                  onRemove={form.remove}
                />
              ))}
            </List>
          </>
        )}
      </Box>
    </>
  );
};
