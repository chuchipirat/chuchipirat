import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import {MatchingRules, NameWord} from "../Matching/productMatching.types";
import {NameRulesDraft} from "./nameRules.types";

/**
 * Wandelt einen Eintrag der Wortliste in die Form der Abgleich-Logik um.
 *
 * @param nameWord Eintrag aus Datenbank oder Entwurf.
 * @returns Eintrag ohne `uid`; leere Eigenschaft und leerer Begriff fehlen ganz.
 * @example
 * toNameWord(coop) // {word: "Coop", kind: NameWordKind.BRAND}
 */
const toNameWord = (nameWord: ProductNameWordDomain): NameWord => ({
  word: nameWord.word,
  kind: nameWord.kind,
  // In NameWord heisst «kein Wert»: Feld fehlt, nicht null
  ...(nameWord.property !== null ? {property: nameWord.property} : {}),
  ...(nameWord.genericTerm !== null ? {genericTerm: nameWord.genericTerm} : {}),
});

/**
 * Macht aus Wortliste und Synonymen die Regeln für die Abgleich-Logik.
 *
 * Gleich für den gespeicherten Stand und für einen Entwurf, damit der
 * Regel-Tester beide mit derselben Logik vergleichen kann. Aliasse gehören
 * nicht dazu: Sie hängen am Eintrag (`toMatchCandidates`), nicht an den Regeln.
 *
 * @param draft Wortliste und Synonyme; weitere Felder werden nicht gelesen.
 * @returns Regeln ohne uids und ohne `null`-Felder.
 * @example
 * const rules = toMatchingRules(draft);
 * const vocabulary = buildVocabulary(rules);
 */
export const toMatchingRules = (
  draft: Pick<NameRulesDraft, "nameWords" | "synonyms">,
): MatchingRules => {
  return {
    nameWords: draft.nameWords.map(toNameWord),
    synonyms: draft.synonyms.map((synonym) => ({
      nameA: synonym.nameA,
      nameB: synonym.nameB,
    })),
  };
};
