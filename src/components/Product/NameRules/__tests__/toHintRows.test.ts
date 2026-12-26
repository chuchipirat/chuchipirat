/**
 * Tests für toHintRows: fasst die Hinweise beider Regel-Stände zu einer Zeile
 * pro Hinweis-Art zusammen, wie der Tab «Testen» sie zeigt.
 */
import {toHintRows} from "../toHintRows";
import {ComparedHint, HintComparison} from "../compareRuleResults";
import {ResultChange} from "../nameRules.types";
import {NameHint, NameHintKind} from "../../Matching/nameHint.types";
import {
  MatchCandidate,
  MatchRule,
  ProductMatch,
} from "../../Matching/productMatching.types";
import {RULE_TESTER_HINT_FOUND} from "../../../../constants/text/nameRules";

/* =====================================================================
// Test-Daten
// ===================================================================== */
const match = (uid: string, name: string): ProductMatch => {
  const candidate: MatchCandidate = {
    uid,
    name,
    source: "product",
    usable: true,
  };
  return {
    candidate,
    score: 1,
    rule: MatchRule.EXACT,
    containsAll: true,
    coversQuery: true,
  };
};

const hint = (kind: NameHintKind, extra: Partial<NameHint> = {}): NameHint => ({
  kind,
  suggestions: [],
  blocking: false,
  ...extra,
});

const detail = (word: string) => hint(NameHintKind.DETAIL_WORD, {word});
const brand = (word: string) => hint(NameHintKind.BRAND, {word});
const similar = (...names: string[]) =>
  hint(NameHintKind.SIMILAR_PRODUCT, {
    suggestions: names.map((name) => match(`p-${name}`, name)),
  });

// Die Markierungen aus compareNameHints spielen für die Zeilen keine Rolle
const compared = (hints: NameHint[]): ComparedHint[] =>
  hints.map((comparedHint) => ({hint: comparedHint, change: null}));

const comparison = (saved: NameHint[], draft: NameHint[]): HintComparison => ({
  saved: compared(saved),
  draft: compared(draft),
});

/* =====================================================================
// Tests
// ===================================================================== */
describe("toHintRows", () => {
  test("gleiche Hinweise auf beiden Seiten: eine Zeile ohne Markierung", () => {
    expect(
      toHintRows(comparison([detail("gehackt")], [detail("gehackt")])),
    ).toEqual([
      {
        kind: NameHintKind.DETAIL_WORD,
        savedValue: "gehackt",
        draftValue: "gehackt",
        change: null,
      },
    ]);
  });

  test("nur mit dem Entwurf: neu, gespeichert ohne Wert", () => {
    expect(toHintRows(comparison([], [similar("Zimt")]))).toEqual([
      {
        kind: NameHintKind.SIMILAR_PRODUCT,
        savedValue: null,
        draftValue: "Zimt",
        change: ResultChange.ADDED,
      },
    ]);
  });

  test("nur gespeichert: fällt weg, Entwurf ohne Wert", () => {
    expect(toHintRows(comparison([brand("Coop")], []))).toEqual([
      {
        kind: NameHintKind.BRAND,
        savedValue: "Coop",
        draftValue: null,
        change: ResultChange.REMOVED,
      },
    ]);
  });

  test("dieselbe Art mit anderem Wert: geändert", () => {
    const [row] = toHintRows(
      comparison([similar("Zimt")], [similar("Zimt", "Zimtstangen")]),
    );

    expect(row.savedValue).toBe("Zimt");
    expect(row.draftValue).toBe("Zimt, Zimtstangen");
    expect(row.change).toBe(ResultChange.CHANGED);
  });

  test("mehrere Hinweise derselben Art stehen in einer Zeile", () => {
    const [row] = toHintRows(
      comparison([], [detail("gehackt"), detail("gemahlen")]),
    );

    expect(row.draftValue).toBe("gehackt, gemahlen");
  });

  test("höchstens drei Vorschläge pro Hinweis, der beste zuerst", () => {
    const [row] = toHintRows(
      comparison(
        [],
        [similar("Zimt", "Zimtstangen", "Zimtzucker", "Zimtsterne")],
      ),
    );

    expect(row.draftValue).toBe("Zimt, Zimtstangen, Zimtzucker");
  });

  test("das Wort geht den Vorschlägen vor", () => {
    const brandWithGenericTerm = hint(NameHintKind.BRAND, {
      word: "Philadelphia",
      suggestions: [match("p-frischkaese", "Frischkäse")],
    });

    const [row] = toHintRows(comparison([], [brandWithGenericTerm]));

    expect(row.draftValue).toBe("Philadelphia");
  });

  test("ohne Wort und ohne Vorschläge: «erkannt»", () => {
    const [row] = toHintRows(comparison([], [hint(NameHintKind.COMBINATION)]));

    expect(row.draftValue).toBe(RULE_TESTER_HINT_FOUND);
  });

  test("nur der sichtbare Wert zählt: ein anderer vierter Vorschlag ändert nichts", () => {
    const [row] = toHintRows(
      comparison(
        [similar("Zimt", "Zimtstangen", "Zimtzucker", "Zimtsterne")],
        [similar("Zimt", "Zimtstangen", "Zimtzucker", "Zimtblüten")],
      ),
    );

    expect(row.change).toBeNull();
  });

  test("geänderte Zeilen zuerst, sonst in der Reihenfolge der Arten", () => {
    // Marke steht in der Reihenfolge der Arten hinten, ist aber geändert
    const rows = toHintRows(
      comparison(
        [brand("Coop"), detail("gehackt"), similar("Zimt")],
        [brand("Migros"), detail("gehackt"), similar("Zimt")],
      ),
    );

    expect(rows.map((row) => row.kind)).toEqual([
      NameHintKind.BRAND,
      NameHintKind.SIMILAR_PRODUCT,
      NameHintKind.DETAIL_WORD,
    ]);
  });

  test("ohne Hinweise keine Zeilen", () => {
    expect(toHintRows(comparison([], []))).toEqual([]);
  });
});
