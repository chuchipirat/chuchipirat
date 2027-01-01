/**
 * Tests für compareRuleResults: vergleicht Hinweise und Duplikat-Paare, die
 * einmal mit den gespeicherten Regeln und einmal mit dem Entwurf entstanden
 * sind, und markiert, was neu ist und was wegfällt.
 */
import {compareDuplicatePairs, compareNameHints} from "../compareRuleResults";
import {ResultChange} from "../nameRules.types";
import {NameHint, NameHintKind} from "../../Matching/nameHint.types";
import {DuplicatePair} from "../../Matching/findDuplicatePairs";
import {
  MatchCandidate,
  MatchRule,
  ProductMatch,
} from "../../Matching/productMatching.types";

/* =====================================================================
// Test-Daten
// ===================================================================== */
const product = (uid: string, name: string): MatchCandidate => ({
  uid,
  name,
  source: "product",
  usable: true,
});

const ZIMT = product("p-zimt", "Zimt");
const ZIMTSTANGEN = product("p-zimtstangen", "Zimtstangen");
const KAROTTEN = product("p-karotten", "Karotten");
const RUEEBLI = product("p-rueebli", "Rüebli");

const match = (
  candidate: MatchCandidate,
  score = 1,
  rule = MatchRule.EXACT,
): ProductMatch => ({
  candidate,
  score,
  rule,
  containsAll: true,
  coversQuery: true,
});

const SIMILAR_ZIMT: NameHint = {
  kind: NameHintKind.SIMILAR_PRODUCT,
  rule: MatchRule.EXACT,
  score: 1,
  suggestions: [match(ZIMT)],
  blocking: false,
};

const DETAIL_GEMAHLEN: NameHint = {
  kind: NameHintKind.DETAIL_WORD,
  word: "gemahlen",
  suggestions: [],
  blocking: false,
};

const BRAND_COOP: NameHint = {
  kind: NameHintKind.BRAND,
  word: "Coop",
  suggestions: [],
  blocking: false,
};

const pair = (
  productA: MatchCandidate,
  productB: MatchCandidate,
  score = 1,
): DuplicatePair => ({productA, productB, score, rule: MatchRule.SYNONYM});

/** Nur die Markierungen einer Seite, in der angezeigten Reihenfolge. */
const changesOf = (comparedHints: {change: ResultChange | null}[]) =>
  comparedHints.map((comparedHint) => comparedHint.change);

/* =====================================================================
// Hinweise
// ===================================================================== */
describe("compareNameHints", () => {
  test("gleiche Hinweise auf beiden Seiten bleiben unmarkiert", () => {
    const comparison = compareNameHints(
      [SIMILAR_ZIMT, DETAIL_GEMAHLEN],
      [SIMILAR_ZIMT, DETAIL_GEMAHLEN],
    );

    expect(changesOf(comparison.saved)).toEqual([null, null]);
    expect(changesOf(comparison.draft)).toEqual([null, null]);
  });

  test("ein Hinweis nur mit den gespeicherten Regeln fällt weg (links markiert)", () => {
    const comparison = compareNameHints(
      [SIMILAR_ZIMT, BRAND_COOP],
      [SIMILAR_ZIMT],
    );

    expect(changesOf(comparison.saved)).toEqual([null, ResultChange.REMOVED]);
    expect(changesOf(comparison.draft)).toEqual([null]);
  });

  test("ein Hinweis nur mit dem Entwurf ist neu (rechts markiert)", () => {
    const comparison = compareNameHints(
      [SIMILAR_ZIMT],
      [SIMILAR_ZIMT, DETAIL_GEMAHLEN],
    );

    expect(changesOf(comparison.saved)).toEqual([null]);
    expect(changesOf(comparison.draft)).toEqual([null, ResultChange.ADDED]);
  });

  test("dieselbe Art mit anderem Wort zählt als weggefallen und neu", () => {
    const comparison = compareNameHints(
      [DETAIL_GEMAHLEN],
      [{...DETAIL_GEMAHLEN, word: "gehackt"}],
    );

    expect(changesOf(comparison.saved)).toEqual([ResultChange.REMOVED]);
    expect(changesOf(comparison.draft)).toEqual([ResultChange.ADDED]);
  });

  test("dieselbe Art mit anderen Vorschlägen zählt als weggefallen und neu", () => {
    const comparison = compareNameHints(
      [SIMILAR_ZIMT],
      [{...SIMILAR_ZIMT, suggestions: [match(ZIMT), match(ZIMTSTANGEN, 0.7)]}],
    );

    expect(changesOf(comparison.saved)).toEqual([ResultChange.REMOVED]);
    expect(changesOf(comparison.draft)).toEqual([ResultChange.ADDED]);
  });

  test("nur Score oder Regel anders: kein Unterschied", () => {
    const comparison = compareNameHints(
      [SIMILAR_ZIMT],
      [
        {
          ...SIMILAR_ZIMT,
          score: 0.8,
          rule: MatchRule.TYPO,
          suggestions: [match(ZIMT, 0.8, MatchRule.TYPO)],
        },
      ],
    );

    expect(changesOf(comparison.saved)).toEqual([null]);
    expect(changesOf(comparison.draft)).toEqual([null]);
  });

  test("ein Hinweis ohne Wort ist nicht gleich einem mit Wort", () => {
    const withoutWord: NameHint = {
      kind: NameHintKind.COMBINATION,
      suggestions: [],
      blocking: false,
    };

    const comparison = compareNameHints(
      [withoutWord],
      [{...withoutWord, word: "und"}],
    );

    expect(changesOf(comparison.saved)).toEqual([ResultChange.REMOVED]);
    expect(changesOf(comparison.draft)).toEqual([ResultChange.ADDED]);
  });

  test("Reihenfolge und Hinweise selbst bleiben, wie die Logik sie liefert", () => {
    const comparison = compareNameHints(
      [BRAND_COOP, SIMILAR_ZIMT],
      [DETAIL_GEMAHLEN, SIMILAR_ZIMT],
    );

    expect(comparison.saved.map((comparedHint) => comparedHint.hint)).toEqual([
      BRAND_COOP,
      SIMILAR_ZIMT,
    ]);
    expect(comparison.draft.map((comparedHint) => comparedHint.hint)).toEqual([
      DETAIL_GEMAHLEN,
      SIMILAR_ZIMT,
    ]);
  });

  test("keine Hinweise auf beiden Seiten", () => {
    expect(compareNameHints([], [])).toEqual({saved: [], draft: []});
  });
});

/* =====================================================================
// Duplikat-Paare
// ===================================================================== */
describe("compareDuplicatePairs", () => {
  test("liefert neue und wegfallende Paare, gleiche nicht", () => {
    const zimtPair = pair(ZIMT, ZIMTSTANGEN, 0.7);
    const karottenPair = pair(KAROTTEN, RUEEBLI);
    const newPair = pair(RUEEBLI, ZIMT, 0.5);

    const comparison = compareDuplicatePairs(
      [zimtPair, karottenPair],
      [zimtPair, newPair],
    );

    expect(comparison.added).toEqual([newPair]);
    expect(comparison.removed).toEqual([karottenPair]);
  });

  test("dasselbe Paar mit anderem Score zählt nicht als Unterschied", () => {
    const comparison = compareDuplicatePairs(
      [pair(ZIMT, ZIMTSTANGEN, 0.7)],
      [pair(ZIMT, ZIMTSTANGEN, 0.9)],
    );

    expect(comparison).toEqual({added: [], removed: []});
  });

  test("Paare mit einem gemeinsamen Produkt sind verschiedene Paare", () => {
    const comparison = compareDuplicatePairs(
      [pair(ZIMT, ZIMTSTANGEN)],
      [pair(ZIMT, KAROTTEN)],
    );

    expect(comparison.added).toEqual([pair(ZIMT, KAROTTEN)]);
    expect(comparison.removed).toEqual([pair(ZIMT, ZIMTSTANGEN)]);
  });

  test("die Reihenfolge der Eingabe bleibt erhalten", () => {
    const first = pair(KAROTTEN, RUEEBLI, 1);
    const second = pair(ZIMT, ZIMTSTANGEN, 0.7);
    const third = pair(RUEEBLI, ZIMT, 0.5);

    const comparison = compareDuplicatePairs([], [first, second, third]);

    expect(comparison.added).toEqual([first, second, third]);
  });

  test("leere Listen", () => {
    expect(compareDuplicatePairs([], [])).toEqual({added: [], removed: []});
  });
});
