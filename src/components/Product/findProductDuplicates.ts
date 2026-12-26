/**
 * Duplikat-Suche auf `/products` mit der Abgleich-Logik.
 */
import {ProductNameWordDomain} from "../Database/Repository/ProductNameWordRepository";
import {ProductSynonymDomain} from "../Database/Repository/ProductSynonymRepository";
import {
  DismissedPair,
  DuplicatePair,
  findDuplicatePairs,
} from "./Matching/findDuplicatePairs";
import {buildVocabulary} from "./Matching/nameVocabulary";
import {ProductMatchIndex} from "./Matching/productMatchIndex.class";
import {toMatchCandidates} from "./NameRules/toMatchCandidates";
import {toMatchingRules} from "./NameRules/toMatchingRules";
import {Product} from "./product.types";

/** Was die Duplikat-Suche neben den Produkten aus der Datenbank braucht. */
export type DuplicateSearchSources = {
  /** Gespeicherte Wortliste. */
  nameWords: ProductNameWordDomain[];
  /** Gespeicherte Synonyme. */
  synonyms: ProductSynonymDomain[];
  /** Als «kein Duplikat» bestätigte Paare. */
  dismissals: DismissedPair[];
};

/**
 * Sucht mögliche Duplikate unter den Produkten der Seite.
 *
 * Baut Vokabular und Index aus den gespeicherten Regeln und fragt jedes
 * aktive Produkt wie beim Anlegen an. Materialien braucht es nicht: Ein Paar
 * besteht immer aus zwei Produkten.
 *
 * @param products Alle Produkte der Seite, auch deaktivierte.
 * @param sources Wortliste, Synonyme und bestätigte Paare.
 * @returns Jedes Paar einmal, bester Score zuerst.
 * @example
 * findProductDuplicates(products, {nameWords, synonyms, dismissals})
 * // [{productA: Tomatem, productB: Tomaten, score: 0.8, rule: "typo"}]
 */
export const findProductDuplicates = (
  products: Product[],
  sources: DuplicateSearchSources,
): DuplicatePair[] => {
  const vocabulary = buildVocabulary(
    toMatchingRules({nameWords: sources.nameWords, synonyms: sources.synonyms}),
  );
  const candidates = toMatchCandidates(products, []);
  const index = new ProductMatchIndex(candidates, vocabulary);

  return findDuplicatePairs(candidates, index, vocabulary, sources.dismissals);
};
