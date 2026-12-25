/**
 * Unit-Tests für toLoggedHint.
 *
 * Baut aus angezeigten Produkten bzw. Materialien einen Hinweis in der Form,
 * wie er im Anlegen-Protokoll gespeichert wird.
 */
import {toLoggedHint, toLoggedNameHint} from "../toLoggedHint";
import {NameHint, NameHintKind} from "../../Matching/nameHint.types";
import {
  MatchRule,
  MatchSource,
  ProductMatch,
} from "../../Matching/productMatching.types";

describe("toLoggedHint", () => {
  test("übernimmt Art und Vorschläge in der angezeigten Reihenfolge", () => {
    const hint = toLoggedHint(
      NameHintKind.SIMILAR_PRODUCT,
      [
        {uid: "product-1", name: "Tomaten"},
        {uid: "product-2", name: "Tomatensauce"},
      ],
      "product",
    );

    expect(hint).toEqual({
      kind: NameHintKind.SIMILAR_PRODUCT,
      rule: null,
      score: null,
      word: null,
      suggestions: [
        {id: "product-1", name: "Tomaten", source: "product"},
        {id: "product-2", name: "Tomatensauce", source: "product"},
      ],
    });
  });

  test("setzt die Quelle für Materialien", () => {
    const hint = toLoggedHint(
      NameHintKind.EXACT_PRODUCT,
      [{uid: "material-1", name: "Alufolie"}],
      "material",
    );

    expect(hint.suggestions).toEqual([
      {id: "material-1", name: "Alufolie", source: "material"},
    ]);
  });

  test("nimmt nur ID und Name, keine weiteren Felder des Eintrags", () => {
    const product = {
      uid: "product-1",
      name: "Tomaten",
      usable: true,
      department: {uid: "dept-1", name: "Gemüse"},
    };

    const hint = toLoggedHint(
      NameHintKind.SIMILAR_PRODUCT,
      [product],
      "product",
    );

    expect(Object.keys(hint.suggestions[0]).sort()).toEqual([
      "id",
      "name",
      "source",
    ]);
  });

  test("ohne Einträge entsteht ein Hinweis ohne Vorschläge", () => {
    const hint = toLoggedHint(NameHintKind.SIMILAR_PRODUCT, [], "product");

    expect(hint.suggestions).toEqual([]);
  });
});

/* =====================================================================
// toLoggedNameHint
// ===================================================================== */
/** Vorschlag der neuen Logik mit Regel und Score. */
const match = (
  uid: string,
  name: string,
  rule: MatchRule,
  score: number,
  source: MatchSource = "product",
): ProductMatch => ({
  candidate: {uid, name, source, usable: true},
  score,
  rule,
  containsAll: true,
  coversQuery: true,
});

describe("toLoggedNameHint", () => {
  test("übernimmt Art, Vorschläge und Regel/Score des besten Vorschlags", () => {
    const hint: NameHint = {
      kind: NameHintKind.SIMILAR_PRODUCT,
      suggestions: [
        match("product-1", "Tomaten", MatchRule.TYPO, 0.9),
        match("product-2", "Tomatensauce", MatchRule.STEM, 0.6),
      ],
      blocking: false,
    };

    expect(toLoggedNameHint(hint)).toEqual({
      kind: NameHintKind.SIMILAR_PRODUCT,
      rule: MatchRule.TYPO,
      score: 0.9,
      word: null,
      suggestions: [
        {id: "product-1", name: "Tomaten", source: "product"},
        {id: "product-2", name: "Tomatensauce", source: "product"},
      ],
    });
  });

  test("Wort-Hinweis ohne Vorschläge: Wort, aber weder Regel noch Score", () => {
    const hint: NameHint = {
      kind: NameHintKind.DETAIL_WORD,
      word: "gemahlen",
      replacementName: "Zimt",
      suggestions: [],
      blocking: false,
    };

    expect(toLoggedNameHint(hint)).toEqual({
      kind: NameHintKind.DETAIL_WORD,
      rule: null,
      score: null,
      word: "gemahlen",
      suggestions: [],
    });
  });

  test("Marke mit Vorschlag: Wort und Regel zugleich", () => {
    const hint: NameHint = {
      kind: NameHintKind.BRAND,
      word: "Philadelphia",
      suggestions: [match("product-7", "Frischkäse", MatchRule.SYNONYM, 1)],
      blocking: false,
    };

    const logged = toLoggedNameHint(hint);

    expect(logged.word).toBe("Philadelphia");
    expect(logged.rule).toBe(MatchRule.SYNONYM);
    expect(logged.score).toBe(1);
  });

  test("Quelle kommt vom Vorschlag, nicht vom Dialog", () => {
    const hint: NameHint = {
      kind: NameHintKind.OTHER_LIST,
      suggestions: [
        match("material-1", "Alufolie", MatchRule.EXACT, 1, "material"),
      ],
      blocking: false,
    };

    expect(toLoggedNameHint(hint).suggestions).toEqual([
      {id: "material-1", name: "Alufolie", source: "material"},
    ]);
  });

  test("nimmt nur ID, Name und Quelle, keine weiteren Felder", () => {
    const hint: NameHint = {
      kind: NameHintKind.EXACT_PRODUCT,
      suggestions: [match("product-1", "Zimt", MatchRule.EXACT, 1)],
      blocking: true,
    };

    const logged = toLoggedNameHint(hint);

    expect(Object.keys(logged).sort()).toEqual([
      "kind",
      "rule",
      "score",
      "suggestions",
      "word",
    ]);
    expect(Object.keys(logged.suggestions[0]).sort()).toEqual([
      "id",
      "name",
      "source",
    ]);
  });
});
