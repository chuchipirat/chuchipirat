/**
 * Tests für findProductDuplicates: die Duplikat-Suche auf `/products` mit
 * der Abgleich-Logik, der gespeicherten Wortliste, den Synonymen und den
 * bestätigten Nicht-Duplikaten.
 */
import {
  DuplicateSearchSources,
  findProductDuplicates,
} from "../findProductDuplicates";
import {Diet, Product} from "../product.types";
import {MatchRule} from "../Matching/productMatching.types";
import {SAVED_RULES} from "../NameRules/__mocks__/nameRules.mock";

/* =====================================================================
// Test-Daten
// ===================================================================== */
/** Produkt mit einer aus dem Namen abgeleiteten ID. */
const product = (name: string, usable = true): Product => ({
  uid: `product-${name}`,
  name,
  department: {uid: "department-1", name: "Gemüse"},
  shoppingUnit: "kg",
  dietProperties: {allergens: [], diet: Diet.Vegan},
  usable,
  qaChecked: false,
  qaCheckedAt: null,
});

/** Gespeicherte Regeln (vegan, Philadelphia, Coop, gemahlen; Rüebli, Zibele), ohne Bestätigte. */
const SOURCES: DuplicateSearchSources = {
  nameWords: SAVED_RULES.nameWords,
  synonyms: SAVED_RULES.synonyms,
  dismissals: [],
};

/** Paare als «A ↔ B», damit Fehlermeldungen lesbar bleiben. */
const pairNames = (products: Product[], sources = SOURCES): string[] =>
  findProductDuplicates(products, sources).map(
    (pair) => `${pair.productA.name} ↔ ${pair.productB.name}`,
  );

/* =====================================================================
// Treffer
// ===================================================================== */
describe("findProductDuplicates: Treffer", () => {
  test("findet einen Tippfehler mit Regel und Score", () => {
    const pairs = findProductDuplicates(
      [product("Tomaten"), product("Tomatem")],
      SOURCES,
    );

    expect(pairs).toEqual([
      expect.objectContaining({
        productA: expect.objectContaining({name: "Tomatem"}),
        productB: expect.objectContaining({name: "Tomaten"}),
        rule: MatchRule.TYPO,
        score: 0.8,
      }),
    ]);
  });

  test("Synonyme wirken auf Wortebene", () => {
    const pairs = findProductDuplicates(
      [product("Karotten"), product("Rüebli")],
      SOURCES,
    );

    expect(pairs).toEqual([
      expect.objectContaining({rule: MatchRule.SYNONYM, score: 1}),
    ]);
  });

  test("ohne Synonyme kein Paar «Karotten ↔ Rüebli»", () => {
    expect(
      pairNames([product("Karotten"), product("Rüebli")], {
        ...SOURCES,
        synonyms: [],
      }),
    ).toEqual([]);
  });

  test("ein Zubereitungswort der Wortliste zählt nicht zum Namen", () => {
    expect(pairNames([product("Zimt"), product("Zimt, gemahlen")])).toEqual([
      "Zimt ↔ Zimt, gemahlen",
    ]);
  });

  test("jedes Paar nur einmal, bester Score zuerst", () => {
    expect(
      pairNames([
        product("Zitronenschale"),
        product("Tomaten"),
        product("Zitronen"),
        product("Tomatem"),
      ]),
    ).toEqual(["Tomatem ↔ Tomaten", "Zitronen ↔ Zitronenschale"]);
  });
});

/* =====================================================================
// Was wegfällt
// ===================================================================== */
describe("findProductDuplicates: was wegfällt", () => {
  test("deaktivierte Produkte bilden kein Paar", () => {
    expect(pairNames([product("Tomaten"), product("Tomatem", false)])).toEqual(
      [],
    );
  });

  test("verschiedene Eigenschaften bilden kein Paar", () => {
    expect(pairNames([product("Rahm"), product("Rahm, vegan")])).toEqual([]);
  });

  test.each([
    ["product-Tomatem", "product-Tomaten"],
    ["product-Tomaten", "product-Tomatem"],
  ])("bestätigtes Paar %s ↔ %s fällt weg", (productAId, productBId) => {
    expect(
      pairNames([product("Tomaten"), product("Tomatem")], {
        ...SOURCES,
        dismissals: [{productAId, productBId}],
      }),
    ).toEqual([]);
  });

  test("ein bestätigtes Paar blendet die anderen Paare seiner Produkte nicht aus", () => {
    expect(
      pairNames([product("Tomaten"), product("Tomatem"), product("Tomate")], {
        ...SOURCES,
        dismissals: [
          {productAId: "product-Tomatem", productBId: "product-Tomaten"},
        ],
      }),
    ).toEqual(["Tomate ↔ Tomaten", "Tomate ↔ Tomatem"]);
  });

  test("ohne Produkte keine Paare", () => {
    expect(findProductDuplicates([], SOURCES)).toEqual([]);
  });
});
