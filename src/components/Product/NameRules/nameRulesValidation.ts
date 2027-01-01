/**
 * Prüfung von Wörtern und Synonymen, bevor der Entwurf gespeichert wird.
 *
 * Dieselben Regeln wie die CHECKs und eindeutigen Indizes der Datenbank,
 * damit ein Fehler im Formular erscheint statt erst beim Speichern. Die
 * Datenbank bleibt die Garantie, etwa wenn ein zweiter Admin gleichzeitig
 * pflegt.
 */
import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import {ProductSynonymDomain} from "../../Database/Repository/ProductSynonymRepository";
import {normalizeName} from "../Matching/normalizeName";
import {NameWordKind} from "../Matching/productMatching.types";
import {
  NameRulesDraft,
  NameWordProblem,
  SynonymProblem,
} from "./nameRules.types";

/** Höchstlänge von Wort, allgemeinem Begriff und Synonym, wie in der Migration. */
const MAX_WORD_LENGTH = 100;

/**
 * Setzt die Art eines Worts und räumt Felder weg, die zur neuen Art nicht passen.
 *
 * Sonst bliebe ein im Formular verstecktes Feld stehen, und die Datenbank
 * lehnte das Speichern ab.
 *
 * @param nameWord Eintrag vor dem Wechsel; wird nicht verändert.
 * @param kind Neue Art.
 * @returns Neuer Eintrag; Eigenschaft nur bei `property`, Begriff nur bei `brand`.
 * @example
 * withKind(philadelphia, NameWordKind.FILLER) // genericTerm: null
 */
export const withKind = (
  nameWord: ProductNameWordDomain,
  kind: NameWordKind,
): ProductNameWordDomain => {
  return {
    ...nameWord,
    kind,
    property: kind === NameWordKind.PROPERTY ? nameWord.property : null,
    genericTerm: kind === NameWordKind.BRAND ? nameWord.genericTerm : null,
  };
};

/**
 * Prüft, ob ein anderes Wort im Entwurf dieselbe Vergleichsform hat.
 *
 * @param normalizedWord Vergleichsform des geprüften Worts.
 * @param nameWord Geprüftes Wort; seine eigene Zeile zählt nicht.
 * @param draft Ganzer Entwurf, auch eben hinzugefügte Wörter.
 * @returns `true`, wenn das Wort schon vorkommt, egal mit welcher Art.
 */
const isDuplicateWord = (
  normalizedWord: string,
  nameWord: ProductNameWordDomain,
  draft: NameRulesDraft,
): boolean => {
  return draft.nameWords.some(
    (draftEntry) =>
      normalizeName(draftEntry.word) === normalizedWord &&
      draftEntry.uid !== nameWord.uid,
  );
};

/**
 * Sucht das erste Problem eines Worts, in fester Reihenfolge: leer, zu lang,
 * Eigenschaft fehlt, Begriff leer, Begriff zu lang, doppelt.
 *
 * @param nameWord Neues oder bearbeitetes Wort.
 * @param draft Entwurf, gegen den Doppelte geprüft werden.
 * @returns Das erste Problem, oder `null`, wenn das Wort gespeichert werden kann.
 * @example
 * findNameWordProblem({...gehackt, word: "Gemahlen!"}, draft) // NameWordProblem.DUPLICATE
 */
export const findNameWordProblem = (
  nameWord: ProductNameWordDomain,
  draft: NameRulesDraft,
): NameWordProblem | null => {
  const normalizedNameWord = normalizeName(nameWord.word);

  if (normalizedNameWord === "") {
    return NameWordProblem.EMPTY;
  }
  if (nameWord.word.trim().length > MAX_WORD_LENGTH) {
    return NameWordProblem.TOO_LONG;
  }
  if (nameWord.kind === NameWordKind.PROPERTY && nameWord.property === null) {
    return NameWordProblem.PROPERTY_MISSING;
  }
  if (nameWord.genericTerm !== null && nameWord.genericTerm.trim() === "") {
    return NameWordProblem.GENERIC_TERM_EMPTY;
  }
  if (
    nameWord.genericTerm !== null &&
    nameWord.genericTerm.trim().length > MAX_WORD_LENGTH
  ) {
    return NameWordProblem.GENERIC_TERM_TOO_LONG;
  }
  if (isDuplicateWord(normalizedNameWord, nameWord, draft)) {
    return NameWordProblem.DUPLICATE;
  }

  return null;
};

/**
 * Bildet den Vergleichsschlüssel eines Synonyms, unabhängig von Reihenfolge
 * und Schreibweise (wie der eindeutige Index in der Datenbank).
 *
 * @param synonym Synonympaar.
 * @returns Beide Namen normalisiert und alphabetisch, getrennt durch «|».
 * @example
 * toPairKey({uid: "s1", nameA: "Rüebli", nameB: "Karotten"}) // "karotten|rueebli"
 */
const toPairKey = (synonym: ProductSynonymDomain): string => {
  const normalizedNameA = normalizeName(synonym.nameA);
  const normalizedNameB = normalizeName(synonym.nameB);

  return normalizedNameA < normalizedNameB
    ? `${normalizedNameA}|${normalizedNameB}`
    : `${normalizedNameB}|${normalizedNameA}`;
};

/**
 * Prüft, ob ein anderes Synonym im Entwurf dasselbe Paar bildet.
 *
 * @param synonymToCheck Geprüftes Synonym; seine eigene Zeile zählt nicht.
 * @param draft Ganzer Entwurf.
 * @returns `true`, wenn das Paar schon vorkommt, auch umgekehrt oder anders geschrieben.
 */
const isDuplicateSynonym = (
  synonymToCheck: ProductSynonymDomain,
  draft: NameRulesDraft,
): boolean => {
  const keyPair = toPairKey(synonymToCheck);
  return draft.synonyms.some(
    (synonym) =>
      synonym.uid !== synonymToCheck.uid && toPairKey(synonym) === keyPair,
  );
};

/**
 * Sucht das erste Problem eines Synonyms: leer, zu lang, zweimal derselbe Name, doppelt.
 *
 * @param synonym Neues oder bearbeitetes Synonym.
 * @param draft Entwurf, gegen den Doppelte geprüft werden.
 * @returns Das erste Problem, oder `null`, wenn das Paar gespeichert werden kann.
 * @example
 * findSynonymProblem({uid: "neu", nameA: "karotten", nameB: "RÜEBLI"}, draft)
 * // SynonymProblem.DUPLICATE
 */
export const findSynonymProblem = (
  synonym: ProductSynonymDomain,
  draft: NameRulesDraft,
): SynonymProblem | null => {
  const normalizedNameA = normalizeName(synonym.nameA);
  const normalizedNameB = normalizeName(synonym.nameB);

  if (normalizedNameA === "" || normalizedNameB === "") {
    return SynonymProblem.EMPTY;
  }
  if (
    synonym.nameA.trim().length > MAX_WORD_LENGTH ||
    synonym.nameB.trim().length > MAX_WORD_LENGTH
  ) {
    return SynonymProblem.TOO_LONG;
  }
  if (normalizedNameA === normalizedNameB) {
    return SynonymProblem.SAME_NAME;
  }
  if (isDuplicateSynonym(synonym, draft)) {
    return SynonymProblem.DUPLICATE;
  }
  return null;
};
