/**
 * Zustand des Wort-Formulars im Pflege-Dialog.
 *
 * Liegt ausserhalb des Tabs, weil auch der Dialog wissen muss, ob im Formular
 * noch eine offene Eingabe steht: Speichern und Schliessen würden sie sonst
 * still verwerfen.
 */
import {useState} from "react";
import {NameProperty, NameWordKind} from "../Matching/productMatching.types";
import {NameRulesDraft, NameWordProblem} from "./nameRules.types";
import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import {findNameWordProblem, withKind} from "./nameRulesValidation";

/** Eingaben im Formular; `editingUid` gesetzt = ein bestehendes Wort wird bearbeitet. */
export type NameWordFormValues = {
  /** Wort, ungetrimmt wie eingegeben. */
  word: string;
  /** Gewählte Art; beim Hinzufügen vorgewählt «Zubereitung». */
  kind: NameWordKind;
  /** Nur bei Art «Eigenschaft»; `null` = noch nicht gewählt. */
  property: NameProperty | null;
  /** Nur bei Art «Marke»; `null` = leer, nie `""`. */
  genericTerm: string | null;
  /** uid des bearbeiteten Worts; `null` beim Hinzufügen. */
  editingUid: string | null;
};

/** Eingaben für `useNameWordForm`. */
type UseNameWordFormParams = {
  /** Entwurf, für die Prüfung auf Doppelte und den Ausgangswert beim Bearbeiten. */
  draft: NameRulesDraft;
  /** Neues Wort mit getrimmten Texten. */
  onAdd: (nameWord: Omit<ProductNameWordDomain, "uid">) => void;
  /** Bearbeitetes Wort mit derselben uid. */
  onReplace: (nameWord: ProductNameWordDomain) => void;
  /** Entfernt das Wort mit dieser uid. */
  onRemove: (uid: string) => void;
};

/** Rückgabe von `useNameWordForm`. */
export type UseNameWordFormReturn = {
  /** Aktuelle Eingaben. */
  values: NameWordFormValues;
  /** Problem nach dem letzten Absenden; `null` nach jeder Änderung. */
  problem: NameWordProblem | null;
  /** `true`, nachdem eine Zeile trotz offener Eingabe angeklickt wurde. */
  isPendingInputShown: boolean;
  /** `true`, wenn ein bestehendes Wort bearbeitet wird. */
  isEditing: boolean;
  /** `true`, wenn im Formular etwas steht, das noch nicht im Entwurf ist. */
  hasPendingInput: boolean;
  /** Ändert das Wort und blendet Hinweise aus. */
  updateWord: (word: string) => void;
  /** Wechselt die Art und räumt Felder weg, die nicht dazu passen. */
  updateKind: (kind: NameWordKind) => void;
  /** Wählt die Eigenschaft. */
  updateProperty: (property: NameProperty) => void;
  /** Ändert den allgemeinen Begriff; ein leeres Feld wird `null`. */
  updateGenericTerm: (genericTerm: string) => void;
  /** Lädt ein Wort ins Formular, ausser es steht noch eine offene Eingabe. */
  edit: (uid: string) => void;
  /** Entfernt ein Wort; ist es das bearbeitete, wird das Formular geleert. */
  remove: (uid: string) => void;
  /** Prüft und übernimmt die Eingabe in den Entwurf. */
  submit: () => void;
  /** Leert das Formular. */
  reset: () => void;
};

const EMPTY_FORM: NameWordFormValues = {
  word: "",
  kind: NameWordKind.DETAIL,
  property: null,
  genericTerm: null,
  editingUid: null,
};

/**
 * Prüft, ob im Formular etwas steht, das noch nicht im Entwurf ist.
 *
 * Vergleicht alle vier Felder, damit auch eine geänderte Art allein zählt.
 *
 * @param values Aktuelle Eingaben.
 * @param nameWords Wörter im Entwurf, um den Ausgangswert beim Bearbeiten zu finden.
 * @returns `true`, wenn ein Wechsel die Eingabe verwerfen würde.
 */
const isInputPending = (
  values: NameWordFormValues,
  nameWords: ProductNameWordDomain[],
): boolean => {
  const origin =
    nameWords.find((nameWord) => nameWord.uid === values.editingUid) ??
    EMPTY_FORM;

  return (
    values.word !== origin.word ||
    values.kind !== origin.kind ||
    values.property !== origin.property ||
    values.genericTerm !== origin.genericTerm
  );
};

const toNameWord = (values: NameWordFormValues): ProductNameWordDomain => {
  return {
    uid: values.editingUid ?? "",
    word: values.word,
    kind: values.kind,
    property: values.property,
    genericTerm: values.genericTerm,
  };
};

/**
 * Verwaltet Eingaben, Fehler und den Hinweis auf offene Eingaben des
 * Wort-Formulars.
 *
 * Fehler erscheinen erst beim Absenden und verschwinden bei jeder Änderung.
 * Ein Wechsel der Art räumt Eigenschaft bzw. Begriff weg, sonst lehnte die
 * Datenbank das Speichern ab. Ein Klick auf eine Zeile überschreibt keine
 * offene Eingabe, sondern zeigt einen Hinweis.
 *
 * @param params Entwurf und die Aktionen des Editors.
 * @returns Zustand und Aktionen für Formular, Liste und Dialog.
 * @example
 * const nameWordForm = useNameWordForm({draft: editor.draft,
 *   onAdd: editor.addNameWord, onReplace: editor.replaceNameWord,
 *   onRemove: editor.removeNameWord});
 */
export const useNameWordForm = ({
  draft,
  onAdd,
  onReplace,
  onRemove,
}: UseNameWordFormParams): UseNameWordFormReturn => {
  const [values, setValues] = useState<NameWordFormValues>(EMPTY_FORM);
  const [problem, setProblem] = useState<NameWordProblem | null>(null);
  const [isPendingInputShown, setIsPendingInputShown] = useState(false);

  const isEditing = values.editingUid !== null;
  const hasPendingInput = isInputPending(values, draft.nameWords);

  const updateWord = (word: string) => {
    setValues((previous) => ({...previous, word}));
    setProblem(null);
    setIsPendingInputShown(false);
  };

  const updateKind = (kind: NameWordKind) => {
    const result = withKind(
      {
        uid: values.editingUid ?? "",
        word: values.word,
        kind: values.kind,
        property: values.property,
        genericTerm: values.genericTerm,
      },
      kind,
    );
    setValues((previous) => ({
      ...previous,
      kind: result.kind,
      property: result.property,
      genericTerm: result.genericTerm,
    }));
    setProblem(null);
    setIsPendingInputShown(false);
  };

  const updateProperty = (property: NameProperty) => {
    setValues((previous) => ({...previous, property}));
    setProblem(null);
    setIsPendingInputShown(false);
  };
  const updateGenericTerm = (genericTerm: string) => {
    setValues((previous) => ({
      ...previous,
      genericTerm: genericTerm === "" ? null : genericTerm,
    }));
    setProblem(null);
    setIsPendingInputShown(false);
  };
  const reset = () => {
    setValues(EMPTY_FORM);
    setProblem(null);
    setIsPendingInputShown(false);
  };
  const submit = () => {
    const candidate = {
      ...toNameWord(values),
      word: values.word.trim(),
      genericTerm: values.genericTerm ? values.genericTerm.trim() : null,
    };

    const foundProblem = findNameWordProblem(candidate, draft);
    if (foundProblem) {
      setProblem(foundProblem);
      return;
    }
    if (isEditing) {
      onReplace(candidate);
    } else {
      onAdd({
        word: candidate.word,
        kind: candidate.kind,
        property: candidate.property,
        genericTerm: candidate.genericTerm,
      });
    }
    reset();
  };

  const edit = (uid: string) => {
    const nameWord = draft.nameWords.find((entry) => entry.uid === uid);
    if (!nameWord) return;
    if (hasPendingInput) {
      setIsPendingInputShown(true);
      return;
    }
    setValues({
      word: nameWord.word,
      kind: nameWord.kind,
      property: nameWord.property,
      genericTerm: nameWord.genericTerm,
      editingUid: uid,
    });
    setProblem(null);
  };

  const remove = (uid: string) => {
    if (uid === values.editingUid) reset();
    onRemove(uid);
  };

  return {
    values,
    problem,
    isPendingInputShown,
    isEditing,
    hasPendingInput,
    updateWord,
    updateKind,
    updateProperty,
    updateGenericTerm,
    edit,
    remove,
    submit,
    reset,
  };
};
