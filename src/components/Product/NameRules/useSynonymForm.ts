/**
 * Zustand des Synonym-Formulars im Pflege-Dialog.
 *
 * Liegt ausserhalb des Tabs, weil auch der Dialog wissen muss, ob im Formular
 * noch eine offene Eingabe steht: Speichern und Schliessen würden sie sonst
 * still verwerfen.
 */
import {useState} from "react";

import {ProductSynonymDomain} from "../../Database/Repository/ProductSynonymRepository";
import {NameRulesDraft, SynonymProblem} from "./nameRules.types";
import {findSynonymProblem} from "./nameRulesValidation";

/** Eingaben im Formular; `editingUid` gesetzt = ein bestehendes Paar wird bearbeitet. */
export type SynonymFormValues = {
  /** Erster Begriff, ungetrimmt wie eingegeben. */
  nameA: string;
  /** Zweiter Begriff, ungetrimmt wie eingegeben. */
  nameB: string;
  /** uid des bearbeiteten Paars; `null` beim Hinzufügen. */
  editingUid: string | null;
};

/** Eingaben für `useSynonymForm`. */
type UseSynonymFormParams = {
  /** Entwurf, für die Prüfung auf Doppelte und den Ausgangswert beim Bearbeiten. */
  draft: NameRulesDraft;
  /** Neues Paar mit getrimmten Namen. */
  onAdd: (synonym: Omit<ProductSynonymDomain, "uid">) => void;
  /** Bearbeitetes Paar mit derselben uid. */
  onReplace: (synonym: ProductSynonymDomain) => void;
  /** Entfernt das Paar mit dieser uid. */
  onRemove: (uid: string) => void;
};

/** Rückgabe von `useSynonymForm`. */
export type UseSynonymFormReturn = {
  /** Aktuelle Eingaben. */
  values: SynonymFormValues;
  /** Problem nach dem letzten Absenden; `null` nach jedem Tippen. */
  problem: SynonymProblem | null;
  /** `true`, nachdem eine Zeile trotz offener Eingabe angeklickt wurde. */
  isPendingInputShown: boolean;
  /** `true`, wenn ein bestehendes Paar bearbeitet wird. */
  isEditing: boolean;
  /** `true`, wenn im Formular etwas steht, das noch nicht im Entwurf ist. */
  hasPendingInput: boolean;
  /** Ändert ein Feld und blendet Hinweise aus. */
  updateField: (field: "nameA" | "nameB", value: string) => void;
  /** Lädt ein Paar ins Formular, ausser es steht noch eine offene Eingabe. */
  edit: (uid: string) => void;
  /** Entfernt ein Paar; ist es das bearbeitete, wird das Formular geleert. */
  remove: (uid: string) => void;
  /** Prüft und übernimmt die Eingabe in den Entwurf. */
  submit: () => void;
  /** Leert das Formular. */
  reset: () => void;
};

const EMPTY_FORM: SynonymFormValues = {nameA: "", nameB: "", editingUid: null};

/**
 * Prüft, ob im Formular etwas steht, das noch nicht im Entwurf ist.
 *
 * @param values Aktuelle Eingaben.
 * @param synonyms Paare im Entwurf, um den Ausgangswert beim Bearbeiten zu finden.
 * @returns `true`, wenn ein Wechsel die Eingabe verwerfen würde.
 */
const isInputPending = (
  values: SynonymFormValues,
  synonyms: ProductSynonymDomain[],
): boolean => {
  const origin =
    synonyms.find((synonym) => synonym.uid === values.editingUid) ?? EMPTY_FORM;
  return values.nameA !== origin.nameA || values.nameB !== origin.nameB;
};

/**
 * Verwaltet Eingaben, Fehler und den Hinweis auf offene Eingaben des
 * Synonym-Formulars.
 *
 * Fehler erscheinen erst beim Absenden und verschwinden beim Tippen. Ein Klick
 * auf eine Zeile überschreibt keine offene Eingabe, sondern zeigt einen Hinweis.
 *
 * @param params Entwurf und die Aktionen des Editors.
 * @returns Zustand und Aktionen für Formular, Liste und Dialog.
 * @example
 * const synonymForm = useSynonymForm({draft: editor.draft,
 *   onAdd: editor.addSynonym, onReplace: editor.replaceSynonym,
 *   onRemove: editor.removeSynonym});
 */
export const useSynonymForm = ({
  draft,
  onAdd,
  onReplace,
  onRemove,
}: UseSynonymFormParams): UseSynonymFormReturn => {
  const [values, setValues] = useState<SynonymFormValues>(EMPTY_FORM);
  const [problem, setProblem] = useState<SynonymProblem | null>(null);
  const [isPendingInputShown, setIsPendingInputShown] = useState(false);

  const isEditing = values.editingUid !== null;
  const hasPendingInput = isInputPending(values, draft.synonyms);

  const reset = () => {
    setValues(EMPTY_FORM);
    setProblem(null);
    setIsPendingInputShown(false);
  };

  const updateField = (field: "nameA" | "nameB", value: string) => {
    setValues((previous) => ({...previous, [field]: value}));
    setProblem(null);
    setIsPendingInputShown(false);
  };

  const edit = (uid: string) => {
    const synonym = draft.synonyms.find((pair) => pair.uid === uid);
    if (!synonym) return;
    if (hasPendingInput) {
      setIsPendingInputShown(true);
      return;
    }
    setValues({nameA: synonym.nameA, nameB: synonym.nameB, editingUid: uid});
    setProblem(null);
  };

  const remove = (uid: string) => {
    if (uid === values.editingUid) reset();
    onRemove(uid);
  };

  const submit = () => {
    const candidate: ProductSynonymDomain = {
      uid: values.editingUid ?? "",
      nameA: values.nameA.trim(),
      nameB: values.nameB.trim(),
    };
    const foundProblem = findSynonymProblem(candidate, draft);
    if (foundProblem) {
      setProblem(foundProblem);
      return;
    }
    if (isEditing) {
      onReplace(candidate);
    } else {
      onAdd({nameA: candidate.nameA, nameB: candidate.nameB});
    }
    reset();
  };

  return {
    values,
    problem,
    isPendingInputShown,
    isEditing,
    hasPendingInput,
    updateField,
    edit,
    remove,
    submit,
    reset,
  };
};
