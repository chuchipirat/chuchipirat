/**
 * Testhilfe: eine echte Prüfgrundlage (Index und Vokabular), wie sie eine
 * Seite mit `useNameCheckContext` vorbereitet.
 */
import {buildVocabulary} from "../../Matching/nameVocabulary";
import {ProductMatchIndex} from "../../Matching/productMatchIndex.class";
import {SAVED_RULES} from "../../NameRules/__mocks__/nameRules.mock";
import {NameRulesDraft} from "../../NameRules/nameRules.types";
import {toMatchCandidates} from "../../NameRules/toMatchCandidates";
import {toMatchingRules} from "../../NameRules/toMatchingRules";
import {NameCheckBase} from "../nameCheck.types";

/** Eintrag einer Seitenliste, nur mit den Feldern, die der Index liest. */
type ListItem = {uid: string; name: string; usable: boolean};

/**
 * Baut Index und Vokabular aus Produkten, Materialien und Regeln.
 *
 * @param products Produkte der Seite.
 * @param materials Materialien der Seite.
 * @param rules Wortliste und Synonyme; Standard die gespeicherten Testregeln.
 * @returns Prüfgrundlage ohne deaktivierte Einträge.
 * @example
 * const checkBase = buildTestCheckBase(products, materials);
 */
export const buildTestCheckBase = (
  products: ListItem[],
  materials: ListItem[],
  rules: NameRulesDraft = SAVED_RULES,
): NameCheckBase => {
  const vocabulary = buildVocabulary(toMatchingRules(rules));
  return {
    index: new ProductMatchIndex(
      toMatchCandidates(products, materials),
      vocabulary,
    ),
    vocabulary,
  };
};
