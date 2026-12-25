/**
 * Tab «Wortliste» im Pflege-Dialog: Erklärung, Formular zum Hinzufügen und
 * Bearbeiten, darunter die Wörter in Gruppen nach Art. Reine Anzeige; den
 * Formular-Zustand hält `useNameWordForm` im Dialog.
 */
import React, {useRef} from "react";
import {NameRulesChanges, NameRulesDraft} from "./nameRules.types";

import {
  NAME_WORD_EXPLANATION as TEXT_NAME_WORD_EXPLANATION,
  NAME_WORD_KIND as TEXT_NAME_WORD_KIND,
  NAME_RULES_LABEL_WITH_COUNT as TEXT_NAME_RULES_LABEL_WITH_COUNT,
  NAME_WORDS_EMPTY as TEXT_NAME_WORDS_EMPTY,
} from "../../../constants/text";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListSubheader from "@mui/material/ListSubheader";
import Typography from "@mui/material/Typography";
import {NAME_WORD_KIND_ORDER, NameWordForm} from "./nameWordForm";
import {NameWordListItem} from "./nameWordListItem";
import {getEntryStatus} from "./entryStatus";
import {UseNameWordFormReturn} from "./useNameWordForm";
import {NameWordKind} from "../Matching/productMatching.types";
import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import {useCustomStyles} from "../../../constants/styles";
import {scrollToElementAndFocus} from "../../../utils/scrollUtils";

/** Eine Gruppe der Liste: alle Wörter einer Art. */
type NameWordGroup = {
  /** Art der Gruppe, bestimmt Titel und Reihenfolge. */
  kind: NameWordKind;
  /** Wörter dieser Art, alphabetisch. */
  nameWords: ProductNameWordDomain[];
};

/**
 * Teilt die Wörter in Gruppen nach Art, in der Reihenfolge der Auswahl.
 *
 * Leere Gruppen fallen weg, damit keine Titel ohne Einträge erscheinen.
 * `filter` liefert neue Arrays, das Sortieren verändert den Entwurf also nicht.
 *
 * @param nameWords Wörter im Entwurf; werden nicht verändert.
 * @returns Nicht leere Gruppen, innerhalb alphabetisch sortiert.
 * @example
 * groupByKind(draft.nameWords) // [{kind: NameWordKind.DETAIL, nameWords: [gehackt, gemahlen]}, …]
 */
const groupByKind = (nameWords: ProductNameWordDomain[]): NameWordGroup[] =>
  NAME_WORD_KIND_ORDER.map((kind) => ({
    kind,
    nameWords: nameWords
      .filter((nameWord) => nameWord.kind === kind)
      .sort((wordA, wordB) => wordA.word.localeCompare(wordB.word, "de")),
  })).filter((group) => group.nameWords.length > 0);

/** Eigenschaften von `NameWordsTab`. */
type NameWordsTabProps = {
  /** Entwurf mit allen ungespeicherten Änderungen. */
  draft: NameRulesDraft;
  /** Gespeicherter Stand, für die Markierung «neu»/«geändert». */
  saved: NameRulesDraft;
  /** Änderungen aus `diffNameRules`. */
  changes: NameRulesChanges;
  /** Sperrt Formular und Liste, z.B. während des Speicherns. */
  isDisabled: boolean;
  /** Zustand und Aktionen des Formulars aus `useNameWordForm`. */
  form: UseNameWordFormReturn;
};

/**
 * Zeigt Erklärung, Wort-Formular und die Wörter in Gruppen nach Art.
 *
 * Ein Klick auf eine Zeile lädt das Wort ins Formular, die Zeile bleibt
 * hervorgehoben, solange sie bearbeitet wird.
 *
 * @returns Erklärung, Formular und Liste.
 * @example
 * <NameWordsTab draft={editor.draft} saved={editor.saved}
 *   changes={editor.changes} isDisabled={false} form={nameWordForm} />
 */
export const NameWordsTab = ({
  draft,
  changes,
  saved,
  isDisabled,
  form,
}: NameWordsTabProps) => {
  const classes = useCustomStyles();

  const wordInputRef = useRef<HTMLInputElement>(null);

  // Auch bei offener Eingabe: Der Hinweis steht am ersten Feld und wäre
  // weiter unten in der Liste nicht zu sehen
  const handleEdit = (uid: string) => {
    form.edit(uid);
    scrollToElementAndFocus(wordInputRef.current);
  };

  return (
    <>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={classes.nameRulesExplanation}
      >
        {TEXT_NAME_WORD_EXPLANATION}
      </Typography>
      <NameWordForm
        values={form.values}
        problem={form.problem}
        isPendingInputShown={form.isPendingInputShown}
        canCancel={form.isEditing || form.hasPendingInput}
        isDisabled={isDisabled}
        wordInputRef={wordInputRef}
        onWordChange={form.updateWord}
        onKindChange={form.updateKind}
        onPropertyChange={form.updateProperty}
        onGenericTermChange={form.updateGenericTerm}
        onCancel={form.reset}
        onSubmit={form.submit}
      />
      <Box sx={classes.nameRulesList}>
        {draft.nameWords.length === 0 ? (
          <Typography>{TEXT_NAME_WORDS_EMPTY}</Typography>
        ) : (
          <List dense>
            {groupByKind(draft.nameWords).map((group) => (
              <React.Fragment key={group.kind}>
                <ListSubheader
                  sx={classes.nameRulesListSubheader}
                  disableSticky
                >
                  {TEXT_NAME_RULES_LABEL_WITH_COUNT(
                    TEXT_NAME_WORD_KIND[group.kind],
                    group.nameWords.length,
                  )}
                </ListSubheader>
                {group.nameWords.map((nameWord) => (
                  <NameWordListItem
                    key={nameWord.uid}
                    nameWord={nameWord}
                    entryStatus={getEntryStatus(nameWord.uid, changes, saved)}
                    isSelected={nameWord.uid === form.values.editingUid}
                    isDisabled={isDisabled}
                    onEdit={handleEdit}
                    onRemove={form.remove}
                  />
                ))}
              </React.Fragment>
            ))}
          </List>
        )}
      </Box>
    </>
  );
};
