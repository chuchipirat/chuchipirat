/**
 * Vergleich für den Regel-Tester: Hinweise und Duplikat-Paare, einmal mit den
 * gespeicherten Regeln und einmal mit dem Entwurf berechnet. Zeigt, was der
 * Entwurf neu bringt und was wegfällt.
 */
import {DuplicatePair} from "../Matching/findDuplicatePairs";
import {NameHint} from "../Matching/nameHint.types";
import {ResultChange} from "./nameRules.types";

/** Ein Hinweis mit Markierung, ob es ihn nur auf dieser Seite gibt. */
export type ComparedHint = {
  /** Der Hinweis, unverändert aus der Abgleich-Logik. */
  hint: NameHint;
  /** `REMOVED` nur gespeichert, `ADDED` nur im Entwurf, `null` auf beiden Seiten. */
  change: ResultChange | null;
};

/** Hinweise zu einem Namen, gespeichert und Entwurf nebeneinander. */
export type HintComparison = {
  /** Hinweise mit den gespeicherten Regeln; markiert sind wegfallende. */
  saved: ComparedHint[];
  /** Hinweise mit dem Entwurf; markiert sind neue. */
  draft: ComparedHint[];
};

/** Unterschied der Duplikat-Suche; Paare auf beiden Seiten fehlen bewusst. */
export type PairComparison = {
  /** Paare, die nur der Entwurf findet. */
  added: DuplicatePair[];
  /** Paare, die nur die gespeicherten Regeln finden. */
  removed: DuplicatePair[];
};

/**
 * Schlüssel, unter dem zwei Hinweise als derselbe gelten: Art, Wort und
 * Vorschläge in ihrer Reihenfolge.
 *
 * Score und Regel zählen nicht: Ein Synonym kann den Score verschieben, ohne
 * dass sich am angezeigten Hinweis etwas ändert. Ein fehlendes Wort wird zu
 * «-», damit es keinem echten Wort gleicht.
 *
 * @param hint Hinweis aus `buildNameHints`.
 * @returns Vergleichbarer Text.
 * @example
 * hintKey(similarZimt) // "similar_product|-|p-zimt,p-zimtstangen"
 */
const hintKey = (hint: NameHint): string => {
  const suggestionIds = hint.suggestions
    .map((suggestion) => suggestion.candidate.uid)
    .join(",");
  return `${hint.kind}|${hint.word ?? "-"}|${suggestionIds}`;
};

/**
 * Markiert die Hinweise einer Seite, die es auf der anderen nicht gibt.
 *
 * @param hints Hinweise der Seite, die markiert wird.
 * @param otherHints Hinweise der Gegenseite.
 * @param change Markierung für Hinweise ohne Gegenstück.
 * @returns Alle Hinweise in ihrer Reihenfolge, je mit Markierung oder `null`.
 */
const markHints = (
  hints: NameHint[],
  otherHints: NameHint[],
  change: ResultChange,
): ComparedHint[] => {
  const otherKeys = new Set(otherHints.map((hint) => hintKey(hint)));

  return hints.map((hint) => ({
    hint,
    change: otherKeys.has(hintKey(hint)) ? null : change,
  }));
};

/**
 * Vergleicht die Hinweise zu einem Namen mit gespeicherten Regeln und mit
 * dem Entwurf.
 *
 * Beide Listen bleiben vollständig und in ihrer Reihenfolge, damit der Tab
 * sie nebeneinander zeigen kann; nur die Markierung kommt dazu.
 *
 * @param saved Hinweise mit den gespeicherten Regeln.
 * @param draft Hinweise mit dem Entwurf.
 * @returns Beide Seiten; links wegfallende, rechts neue Hinweise markiert.
 * @example
 * compareNameHints([similarZimt], [similarZimt, detailGehackt])
 * // {saved: [{hint: similarZimt, change: null}],
 * //  draft: [{hint: similarZimt, change: null}, {hint: detailGehackt, change: "added"}]}
 */
export const compareNameHints = (
  saved: NameHint[],
  draft: NameHint[],
): HintComparison => ({
  saved: markHints(saved, draft, ResultChange.REMOVED),
  draft: markHints(draft, saved, ResultChange.ADDED),
});

/**
 * Schlüssel eines Paars aus beiden Produkt-IDs; Score und Regel zählen nicht.
 *
 * Ohne Sortieren eindeutig, weil `findDuplicatePairs` die kleinere ID immer
 * in `productA` legt.
 *
 * @param pair Paar aus der Duplikat-Suche.
 * @returns Vergleichbarer Text, z.B. «p-karotten|p-rueebli».
 */
const pairKey = (pair: DuplicatePair): string =>
  `${pair.productA.uid}|${pair.productB.uid}`;

/**
 * Paare einer Liste, die in der anderen fehlen.
 *
 * @param pairs Paare, die geprüft werden.
 * @param otherPairs Paare der Gegenseite.
 * @returns Paare ohne Gegenstück, in ihrer Reihenfolge.
 */
const pairsMissingIn = (
  pairs: DuplicatePair[],
  otherPairs: DuplicatePair[],
): DuplicatePair[] => {
  const otherKeys = new Set(otherPairs.map((pair) => pairKey(pair)));

  return pairs.filter((pair) => !otherKeys.has(pairKey(pair)));
};

/**
 * Vergleicht die Duplikat-Suche mit gespeicherten Regeln und mit dem Entwurf.
 *
 * Liefert nur die Unterschiede: Im Bestand gibt es Tausende Paare, wichtig
 * ist, was eine Änderung an Wortliste oder Synonymen bewirkt.
 *
 * @param saved Paare mit den gespeicherten Regeln.
 * @param draft Paare mit dem Entwurf.
 * @returns Neue und wegfallende Paare, je in der Reihenfolge der Suche.
 * @example
 * compareDuplicatePairs([karottenRueebli, zimtStangen], [zimtStangen])
 * // {added: [], removed: [karottenRueebli]}
 */
export const compareDuplicatePairs = (
  saved: DuplicatePair[],
  draft: DuplicatePair[],
): PairComparison => ({
  added: pairsMissingIn(draft, saved),
  removed: pairsMissingIn(saved, draft),
});
