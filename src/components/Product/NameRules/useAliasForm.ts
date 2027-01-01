/**
 * Zustand des Alias-Formulars im Pflege-Dialog.
 *
 * Liegt ausserhalb des Tabs, weil auch der Dialog wissen muss, ob im Formular
 * noch eine offene Eingabe steht: Speichern und Schliessen würden sie sonst
 * still verwerfen.
 */
import {useState} from "react";

import {NewItemAlias} from "../../Database/Repository/ItemAliasRepository";
import {Material} from "../../Material/material.types";
import {ItemAliasSource, MatchSource} from "../Matching/productMatching.types";
import {Product} from "../product.types";
import {AliasProblem, findAliasProblem} from "./aliasValidation";
import {NameRulesDraft} from "./nameRules.types";

/** Eingaben im Formular. Aliasse werden nie bearbeitet, nur neu angelegt. */
export type AliasFormValues = {
  /** Alias, ungetrimmt wie eingegeben. */
  name: string;
  /** Gewählte Liste. */
  itemType: MatchSource;
  /** Gewähltes Ziel der Liste; `null` ohne Wahl. */
  targetUid: string | null;
};

/** Ein wählbares Ziel. */
export type AliasTargetOption = {uid: string; name: string};

/** Eingaben für `useAliasForm`. */
type UseAliasFormParams = {
  /** Entwurf, für die Prüfung auf doppelte Aliasse. */
  draft: NameRulesDraft;
  /** Alle Produkte (Ziele und aktive Namen). */
  products: Product[];
  /** Alle Materialien (Ziele und aktive Namen). */
  materials: Material[];
  /** Neuer Alias mit getrimmtem Namen. */
  onAdd: (alias: NewItemAlias) => void;
  /** Entfernt den Alias mit dieser uid. */
  onRemove: (uid: string) => void;
};

/** Rückgabe von `useAliasForm`. */
export type UseAliasFormReturn = {
  /** Aktuelle Eingaben. */
  values: AliasFormValues;
  /** Problem nach dem letzten Absenden; `null` nach jeder Eingabe. */
  problem: AliasProblem | null;
  /** Aktive Einträge der gewählten Liste, alphabetisch. */
  targetOptions: AliasTargetOption[];
  /** `true`, wenn im Formular etwas steht, das noch nicht im Entwurf ist. */
  hasPendingInput: boolean;
  /** Ändert den Alias und blendet Hinweise aus. */
  updateName: (name: string) => void;
  /** Wechselt die Liste; das Ziel der anderen Liste passt nicht mehr und fällt weg. */
  changeItemType: (itemType: MatchSource) => void;
  /** Wählt ein Ziel oder hebt die Wahl auf. */
  changeTarget: (targetUid: string | null) => void;
  /** Entfernt einen Alias aus dem Entwurf. */
  remove: (uid: string) => void;
  /** Prüft und übernimmt die Eingabe in den Entwurf. */
  submit: () => void;
  /** Leert das Formular und stellt die Liste auf «Produkt». */
  reset: () => void;
};

const EMPTY_FORM: AliasFormValues = {
  name: "",
  itemType: "product",
  targetUid: null,
};

/**
 * Aktive Einträge einer Liste als Ziele, alphabetisch.
 *
 * @param items Produkte oder Materialien.
 * @returns Wählbare Ziele.
 */
const toTargetOptions = (items: (Product | Material)[]): AliasTargetOption[] =>
  items
    .filter((item) => item.usable)
    .map(({uid, name}) => ({uid, name}))
    .sort((itemA, itemB) => itemA.name.localeCompare(itemB.name, "de"));

/**
 * Verwaltet Eingaben und Fehler des Alias-Formulars.
 *
 * Fehler erscheinen erst beim Absenden und verschwinden bei jeder Eingabe.
 * Nach dem Hinzufügen bleibt die Liste gewählt, weil oft mehrere Aliasse für
 * dieselbe Liste folgen.
 *
 * @param params Entwurf, Einträge beider Listen und die Aktionen des Editors.
 * @returns Zustand und Aktionen für Formular, Liste und Dialog.
 * @example
 * const aliasForm = useAliasForm({draft: editor.draft, products, materials,
 *   onAdd: editor.addAlias, onRemove: editor.removeAlias});
 */
export const useAliasForm = ({
  draft,
  products,
  materials,
  onAdd,
  onRemove,
}: UseAliasFormParams): UseAliasFormReturn => {
  const [values, setValues] = useState<AliasFormValues>(EMPTY_FORM);
  const [problem, setProblem] = useState<AliasProblem | null>(null);

  const items = values.itemType === "product" ? products : materials;
  const hasPendingInput = values.name !== "" || values.targetUid !== null;

  const updateValues = (changed: Partial<AliasFormValues>) => {
    setValues((previous) => ({...previous, ...changed}));
    setProblem(null);
  };

  const reset = () => {
    setValues(EMPTY_FORM);
    setProblem(null);
  };

  const submit = () => {
    const foundProblem = findAliasProblem({
      name: values.name,
      targetUid: values.targetUid,
      aliasNames: draft.aliases
        .filter((alias) => alias.itemType === values.itemType)
        .map((alias) => alias.name),
      items,
    });
    if (foundProblem !== null || values.targetUid === null) {
      setProblem(foundProblem);
      return;
    }
    onAdd({
      itemType: values.itemType,
      itemUid: values.targetUid,
      name: values.name.trim(),
      source: ItemAliasSource.MANUAL,
    });
    setValues({...EMPTY_FORM, itemType: values.itemType});
  };

  return {
    values,
    problem,
    targetOptions: toTargetOptions(items),
    hasPendingInput,
    updateName: (name) => updateValues({name}),
    changeItemType: (itemType) => updateValues({itemType, targetUid: null}),
    changeTarget: (targetUid) => updateValues({targetUid}),
    remove: onRemove,
    submit,
    reset,
  };
};
