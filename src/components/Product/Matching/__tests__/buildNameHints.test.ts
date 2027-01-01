/**
 * Unit-Tests für die Hinweise zu einem eingegebenen Namen.
 *
 * Die Hinweise sind das, was das Anlegen-Pop-up zeigt und das Protokoll
 * speichert: gleicher Name (blockiert), ähnliche Einträge mit Vorschlägen,
 * und Wörter aus der Wortliste. Die Fälle stammen aus dem Testbestand der
 * Abgleich-Logik; ihre Spalte «Erwartete Hinweise» ist die Definition of Done.
 */
import {buildNameHints, MAX_SUGGESTIONS} from "../buildNameHints";
import {buildVocabulary} from "../nameVocabulary";
import {ProductMatchIndex} from "../productMatchIndex.class";
import {
  ALL_CASES,
  BASE_CANDIDATES,
  BASE_RULES,
  MatchingCase,
} from "../__mocks__/productMatchingCases.mock";
import {NameHint, NameHintKind} from "../nameHint.types";
import {
  ItemDeactivation,
  ItemDeactivationReason,
  MatchCandidate,
  MatchRule,
  MatchSource,
  NameProperty,
} from "../productMatching.types";

const vocabulary = buildVocabulary(BASE_RULES);

/** Aktives Produkt mit einer aus dem Namen abgeleiteten ID. */
const product = (name: string): MatchCandidate => ({
  uid: `product-${name}`,
  name,
  source: "product",
  usable: true,
});

/** Hinweise zu einem Namen gegen einen Bestand. */
const hintsFor = (
  name: string,
  candidates: MatchCandidate[] = BASE_CANDIDATES,
  target: MatchSource = "product",
  excludeUid?: string,
): NameHint[] =>
  buildNameHints(name, {
    index: new ProductMatchIndex(candidates, vocabulary),
    vocabulary,
    target,
    excludeUid,
  });

/** Hinweise eines Falls, gegen seinen eigenen oder den Grundbestand. */
const hintsOfCase = (matchingCase: MatchingCase): NameHint[] =>
  hintsFor(
    matchingCase.input,
    matchingCase.candidates ?? BASE_CANDIDATES,
    matchingCase.dialog,
  );

/** Namen der Vorschläge eines Hinweises in ihrer Reihenfolge. */
const suggestedNames = (hint: NameHint | undefined): string[] =>
  (hint?.suggestions ?? []).map((suggestion) => suggestion.candidate.name);

/** Der erste Hinweis einer Art. */
const hintOfKind = (
  hints: NameHint[],
  kind: NameHintKind,
): NameHint | undefined => hints.find((hint) => hint.kind === kind);

/** Reihenfolge der Arten; Treffer-Hinweise teilen sich einen Rang. */
const KIND_RANK: Record<NameHintKind, number> = {
  [NameHintKind.EXACT_PRODUCT]: 0,
  [NameHintKind.DEACTIVATED_PRODUCT]: 0,
  [NameHintKind.ALIAS]: 1,
  [NameHintKind.OTHER_LIST]: 1,
  [NameHintKind.CONTAINS_PRODUCT]: 2,
  [NameHintKind.SIMILAR_PRODUCT]: 2,
  [NameHintKind.BRAND]: 3,
  [NameHintKind.PROPERTY]: 4,
  [NameHintKind.DETAIL_WORD]: 5,
  [NameHintKind.NOT_A_PRODUCT]: 6,
  [NameHintKind.COMBINATION]: 7,
};

const BLOCKING_KINDS = [
  NameHintKind.EXACT_PRODUCT,
  NameHintKind.DEACTIVATED_PRODUCT,
];

/* =====================================================================
// Fälle
// ===================================================================== */
describe("buildNameHints: Fälle", () => {
  test.each(ALL_CASES)("$name: erwartete Hinweise", (matchingCase) => {
    const hints = hintsOfCase(matchingCase);

    matchingCase.expectedHints.forEach((expectedHint) =>
      expect(hints).toContainEqual(expect.objectContaining(expectedHint)),
    );
    if (matchingCase.exhaustive) {
      expect(hints).toHaveLength(matchingCase.expectedHints.length);
    }
  });

  test.each(ALL_CASES)("$name: bester Vorschlag", (matchingCase) => {
    const hints = hintsOfCase(matchingCase);
    const firstSuggestion = hints.flatMap(suggestedNames)[0] ?? null;

    expect(firstSuggestion).toBe(matchingCase.bestSuggestion);
  });

  test.each(ALL_CASES.filter((matchingCase) => matchingCase.alsoSuggested))(
    "$name: weitere Vorschläge im selben Hinweis",
    (matchingCase) => {
      const hintWithBest = hintsOfCase(matchingCase).find(
        (hint) => suggestedNames(hint)[0] === matchingCase.bestSuggestion,
      );
      const alsoSuggested = matchingCase.alsoSuggested ?? [];

      expect(
        suggestedNames(hintWithBest).slice(1, 1 + alsoSuggested.length),
      ).toEqual(alsoSuggested);
    },
  );

  test.each(ALL_CASES)(
    "$name: nur gleiche Namen blockieren, und sie stehen vorne",
    (matchingCase) => {
      const hints = hintsOfCase(matchingCase);

      hints.forEach((hint) =>
        expect([hint.kind, hint.blocking]).toEqual([
          hint.kind,
          BLOCKING_KINDS.includes(hint.kind),
        ]),
      );
      const ranks = hints.map((hint) => KIND_RANK[hint.kind]);
      expect(ranks).toEqual([...ranks].sort((rankA, rankB) => rankA - rankB));
    },
  );
});

/* =====================================================================
// Gleicher Name
// ===================================================================== */
describe("buildNameHints: gleicher Name", () => {
  test("ein aktiver und ein deaktivierter gleicher Name: nur der aktive blockiert", () => {
    const active: MatchCandidate = {...product("Zimt"), uid: "aktiv"};
    const deactivated: MatchCandidate = {
      ...product("Zimt"),
      uid: "alt",
      usable: false,
    };
    const hints = hintsFor("Zimt", [deactivated, active]);

    expect(
      suggestedNames(hintOfKind(hints, NameHintKind.EXACT_PRODUCT)),
    ).toEqual(["Zimt"]);
    expect(hintOfKind(hints, NameHintKind.EXACT_PRODUCT)?.suggestions).toEqual([
      expect.objectContaining({
        candidate: active,
        score: 1,
        rule: MatchRule.EXACT,
      }),
    ]);
    expect(hintOfKind(hints, NameHintKind.DEACTIVATED_PRODUCT)).toBeUndefined();
  });

  test("ein deaktivierter gleicher Name blockiert ohne Vorschlag", () => {
    const deactivated: MatchCandidate = {...product("Zimt"), usable: false};

    expect(hintsFor("Zimt", [deactivated])).toEqual([
      {
        kind: NameHintKind.DEACTIVATED_PRODUCT,
        suggestions: [],
        blocking: true,
      },
    ]);
  });

  test("ein deaktivierter gleicher Name steht vor ähnlichen Einträgen", () => {
    const deactivated: MatchCandidate = {...product("Zimt"), usable: false};
    const hints = hintsFor("Zimt", [deactivated, product("Zimtstangen")]);

    expect(hints.map((hint) => hint.kind)).toEqual([
      NameHintKind.DEACTIVATED_PRODUCT,
      NameHintKind.SIMILAR_PRODUCT,
    ]);
  });

  test("beim Umbenennen blockiert der eigene Name nicht", () => {
    const hints = hintsFor("Zimt", BASE_CANDIDATES, "product", "product-Zimt");

    expect(hintOfKind(hints, NameHintKind.EXACT_PRODUCT)).toBeUndefined();
    expect(
      suggestedNames(hintOfKind(hints, NameHintKind.SIMILAR_PRODUCT)),
    ).toEqual(["Zimtstangen"]);
  });

  test("der gleiche Name erscheint nicht nochmals als ähnlich", () => {
    const hints = hintsFor("Zimt");

    expect(
      suggestedNames(hintOfKind(hints, NameHintKind.SIMILAR_PRODUCT)),
    ).not.toContain("Zimt");
  });

  test("gleicher Name in der anderen Liste blockiert nicht", () => {
    const hints = hintsFor("Alufolie");

    expect(hintOfKind(hints, NameHintKind.EXACT_PRODUCT)).toBeUndefined();
    expect(hintOfKind(hints, NameHintKind.OTHER_LIST)).toEqual(
      expect.objectContaining({
        rule: MatchRule.EXACT,
        score: 1,
        blocking: false,
      }),
    );
    expect(suggestedNames(hintOfKind(hints, NameHintKind.OTHER_LIST))).toEqual([
      "Alufolie",
    ]);
  });
});

describe("buildNameHints: andere Liste", () => {
  test("der gleiche Name steht vor der Einzahl", () => {
    const hints = hintsFor(
      "Tomaten",
      [product("Tomate"), product("Tomaten")],
      "material",
    );

    expect(suggestedNames(hintOfKind(hints, NameHintKind.OTHER_LIST))).toEqual([
      "Tomaten",
      "Tomate",
    ]);
    expect(hintOfKind(hints, NameHintKind.OTHER_LIST)).toEqual(
      expect.objectContaining({rule: MatchRule.EXACT, score: 1}),
    );
  });
});

/* =====================================================================
// Treffer
// ===================================================================== */
describe("buildNameHints: Treffer", () => {
  test("höchstens fünf Vorschläge pro Hinweis, die besten", () => {
    const cinnamonVariants = [
      "Zimt Bio",
      "Zimt Ceylon",
      "Zimt Cassia",
      "Zimt Fein",
      "Zimt Grob",
      "Zimt Pulver",
      "Zimt Stange",
    ].map(product);
    const similar = hintOfKind(
      hintsFor("Zimt", cinnamonVariants),
      NameHintKind.SIMILAR_PRODUCT,
    );

    expect(MAX_SUGGESTIONS).toBe(5);
    expect(similar?.suggestions).toHaveLength(MAX_SUGGESTIONS);
    // Bei gleichem Score alphabetisch
    expect(suggestedNames(similar)[0]).toBe("Zimt Bio");
  });

  test("Regel und Score kommen vom besten Vorschlag", () => {
    const similar = hintOfKind(
      hintsFor("Zimt, gemahlen"),
      NameHintKind.SIMILAR_PRODUCT,
    );

    expect(similar).toEqual(
      expect.objectContaining({rule: MatchRule.EXACT, score: 1}),
    );
    expect(suggestedNames(similar)).toEqual(["Zimt", "Zimtstangen"]);
  });

  test("enthält, wenn der Name zusätzliche Wörter hat, sonst ähnlich", () => {
    expect(
      hintOfKind(
        hintsFor("Früchte fur Fruchtsalat"),
        NameHintKind.CONTAINS_PRODUCT,
      ),
    ).toBeDefined();
    expect(
      hintOfKind(hintsFor("Haferrahm"), NameHintKind.CONTAINS_PRODUCT),
    ).toBeUndefined();
  });

  test("die andere Liste kommt vor ähnlichen Einträgen, auch mit tieferem Score", () => {
    const hints = hintsFor("Grillzangen", [
      product("Grillzange"),
      {
        ...product("Grillzange gross"),
        uid: "material-gross",
        source: "material",
      },
    ]);

    expect(hints.map((hint) => hint.kind)).toEqual([
      NameHintKind.OTHER_LIST,
      NameHintKind.SIMILAR_PRODUCT,
    ]);
  });

  test("enthält und ähnlich stehen in der Reihenfolge ihres besten Treffers", () => {
    // «Zimt» steckt ganz im Namen (enthält, 0.67); die anderen decken den
    // ganzen Namen ab (ähnlich, 0.8 bzw. 0.57)
    const kindsFor = (otherName: string) =>
      hintsFor("Zimt Zucker", [product("Zimt"), product(otherName)]).map(
        (hint) => hint.kind,
      );

    expect(kindsFor("Zimt Zucker Bio")).toEqual([
      NameHintKind.SIMILAR_PRODUCT,
      NameHintKind.CONTAINS_PRODUCT,
    ]);
    expect(kindsFor("Zimt Zucker Bio Fein Grob")).toEqual([
      NameHintKind.CONTAINS_PRODUCT,
      NameHintKind.SIMILAR_PRODUCT,
    ]);
  });

  test("leerer Name ergibt keine Hinweise", () => {
    expect(hintsFor("")).toEqual([]);
  });
});

/* =====================================================================
// Wörter aus der Wortliste
// ===================================================================== */
describe("buildNameHints: Wörter", () => {
  test("jedes Wort bekommt einen eigenen Hinweis", () => {
    const details = hintsFor("Zimt, gemahlen, gerieben").filter(
      (hint) => hint.kind === NameHintKind.DETAIL_WORD,
    );

    expect(details.map((hint) => hint.word)).toEqual(["gemahlen", "gerieben"]);
  });

  test("Füllwörter ergeben keinen Hinweis", () => {
    expect(hintsFor("Fertig Zimt").some((hint) => hint.word === "Fertig")).toBe(
      false,
    );
  });

  test("Kein-Produkt-Wort als Teilwort nennt das Wort aus der Liste", () => {
    expect(hintsFor("Restengemüse")).toContainEqual(
      expect.objectContaining({
        kind: NameHintKind.NOT_A_PRODUCT,
        word: "Reste",
      }),
    );
  });

  test("Wort-Hinweise haben keine Vorschläge, ausser der Marke", () => {
    hintsFor("vegane Wienerli, gemahlen")
      .filter(
        (hint) => KIND_RANK[hint.kind] >= KIND_RANK[NameHintKind.PROPERTY],
      )
      .forEach((hint) => expect(hint.suggestions).toEqual([]));
  });

  test("Zubereitung nennt den Namen ohne Zubereitung, für «Name ändern»", () => {
    const detail = hintOfKind(
      hintsFor("Zimt, gemahlen"),
      NameHintKind.DETAIL_WORD,
    );

    expect(detail?.replacementName).toBe("Zimt");
  });

  test("bei mehreren Zubereitungen fallen im Ersatznamen alle weg", () => {
    const details = hintsFor("Zimt, gemahlen, gerieben").filter(
      (hint) => hint.kind === NameHintKind.DETAIL_WORD,
    );

    expect(details.map((hint) => hint.replacementName)).toEqual([
      "Zimt",
      "Zimt",
    ]);
  });

  test("nur die Zubereitung hat einen Ersatznamen", () => {
    const hints = hintsFor("vegane Wienerli, gemahlen (Salz und Pfeffer)");
    const others = hints.filter(
      (hint) => hint.kind !== NameHintKind.DETAIL_WORD,
    );

    // Sonst prüfte der Test nichts: der Name muss mehrere Arten auslösen
    expect(others.length).toBeGreaterThan(1);
    others.forEach((hint) => expect(hint.replacementName).toBeUndefined());
  });

  test("Eigenschaft nennt ihre Art aus der Wortliste", () => {
    const property = hintOfKind(
      hintsFor("Rahm, laktosefrei"),
      NameHintKind.PROPERTY,
    );

    expect(property?.word).toBe("laktosefrei");
    expect(property?.property).toBe(NameProperty.LACTOSE_FREE);
  });

  test("mehrwortige Eigenschaft nennt ihre Art", () => {
    const property = hintOfKind(
      hintsFor("Plant Based Burger"),
      NameHintKind.PROPERTY,
    );

    expect(property?.property).toBe(NameProperty.VEGAN);
  });

  test("nur die Eigenschaft hat eine Art", () => {
    const hints = hintsFor("vegane Wienerli, gemahlen (Salz und Pfeffer)");
    const others = hints.filter((hint) => hint.kind !== NameHintKind.PROPERTY);

    // Sonst prüfte der Test nichts: der Name muss mehrere Arten auslösen
    expect(others.length).toBeGreaterThan(1);
    others.forEach((hint) => expect(hint.property).toBeUndefined());
  });

  test("Kombination ergibt einen Hinweis ohne Wort", () => {
    const combinations = hintsFor("Salz und Pfeffer").filter(
      (hint) => hint.kind === NameHintKind.COMBINATION,
    );

    expect(combinations).toEqual([
      {kind: NameHintKind.COMBINATION, suggestions: [], blocking: false},
    ]);
  });
});

/* =====================================================================
// Marke
// ===================================================================== */
describe("buildNameHints: Marke", () => {
  test("schlägt den allgemeinen Begriff mit derselben Eigenschaft zuerst vor", () => {
    const brand = hintOfKind(
      hintsFor("Philadelphia, vegan", [
        product("Frischkäse"),
        product("Frischkäse, vegan"),
      ]),
      NameHintKind.BRAND,
    );

    expect(brand?.word).toBe("Philadelphia");
    expect(suggestedNames(brand)).toEqual(["Frischkäse, vegan", "Frischkäse"]);
  });

  test("höchstens fünf Vorschläge zur Marke", () => {
    const creamCheeseVariants = [
      "Frischkäse Alpen",
      "Frischkäse Berg",
      "Frischkäse Doppelrahm",
      "Frischkäse Kräuter",
      "Frischkäse Knoblauch",
      "Frischkäse Pfeffer",
      "Frischkäse Tomate",
    ].map(product);
    const brand = hintOfKind(
      hintsFor("Philadelphia", creamCheeseVariants),
      NameHintKind.BRAND,
    );

    expect(brand?.suggestions).toHaveLength(MAX_SUGGESTIONS);
  });

  test("ohne allgemeinen Begriff kein Vorschlag", () => {
    expect(
      hintOfKind(hintsFor("Vaya Bean Salt"), NameHintKind.BRAND)?.suggestions,
    ).toEqual([]);
  });
});

/* =====================================================================
// Alias
// ===================================================================== */
describe("buildNameHints: Alias", () => {
  const frischkaese: MatchCandidate = {
    ...product("Frischkäse"),
    aliases: ["Philadelphia"],
  };
  const withAlias = [frischkaese, product("Zimt")];

  test("eigene Karte mit dem Ziel als Vorschlag, nicht blockierend", () => {
    const hints = hintsFor("Philadelphia", withAlias);

    expect(hintOfKind(hints, NameHintKind.ALIAS)).toEqual(
      expect.objectContaining({
        rule: MatchRule.EXACT,
        score: 1,
        blocking: false,
      }),
    );
    expect(suggestedNames(hintOfKind(hints, NameHintKind.ALIAS))).toEqual([
      "Frischkäse",
    ]);
  });

  test("das Ziel erscheint nicht nochmals als ähnlich", () => {
    // «Gervais» ist ein Kernwort; über die Ähnlichkeit fände es das Ziel auch
    const hints = hintsFor("Gervais", [
      {...product("Frischkäse"), aliases: ["Gervais"]},
    ]);

    expect(hintOfKind(hints, NameHintKind.ALIAS)).toBeDefined();

    expect(hintOfKind(hints, NameHintKind.SIMILAR_PRODUCT)).toBeUndefined();
  });

  test("Alias einer anderen Liste gibt keine Alias-Karte", () => {
    const hints = hintsFor("Philadelphia", withAlias, "material");

    expect(hintOfKind(hints, NameHintKind.ALIAS)).toBeUndefined();
  });

  test("beim Umbenennen des Ziels selbst keine Alias-Karte", () => {
    const hints = hintsFor(
      "Philadelphia",
      withAlias,
      "product",
      frischkaese.uid,
    );

    expect(hintOfKind(hints, NameHintKind.ALIAS)).toBeUndefined();
  });

  test("ein deaktiviertes Ziel gibt keine Alias-Karte", () => {
    const hints = hintsFor("Philadelphia", [{...frischkaese, usable: false}]);

    expect(hintOfKind(hints, NameHintKind.ALIAS)).toBeUndefined();
  });

  test("der gleiche Name geht vor", () => {
    const hints = hintsFor("Philadelphia", [
      ...withAlias,
      product("Philadelphia"),
    ]);

    expect(hintOfKind(hints, NameHintKind.EXACT_PRODUCT)).toBeDefined();
    expect(hintOfKind(hints, NameHintKind.ALIAS)).toBeUndefined();
  });
  // «Philadelphia» ist im Testbestand auch eine Marke mit allgemeinem Begriff «Frischkäse»
  describe("zusammen mit einer Marke", () => {
    test("die Marken-Karte fällt weg, wenn sie nur das Alias-Ziel vorschlagen würde", () => {
      const hints = hintsFor("Philadelphia", withAlias);

      expect(hintOfKind(hints, NameHintKind.ALIAS)).toBeDefined();
      expect(hintOfKind(hints, NameHintKind.BRAND)).toBeUndefined();
    });

    test("schlägt die Marke weitere Einträge vor, bleibt sie, ohne das Alias-Ziel", () => {
      const hints = hintsFor("Philadelphia", [
        ...withAlias,
        product("Frischkäse Kräuter"),
      ]);

      expect(suggestedNames(hintOfKind(hints, NameHintKind.BRAND))).toEqual([
        "Frischkäse Kräuter",
      ]);
      expect(suggestedNames(hintOfKind(hints, NameHintKind.ALIAS))).toEqual([
        "Frischkäse",
      ]);
    });

    test("das Alias-Ziel kostet keinen der fünf Plätze der Marke", () => {
      const variants = [
        "Frischkäse Alpen",
        "Frischkäse Berg",
        "Frischkäse Doppelrahm",
        "Frischkäse Kräuter",
        "Frischkäse Knoblauch",
        "Frischkäse Pfeffer",
      ].map(product);

      const brand = hintOfKind(
        hintsFor("Philadelphia", [frischkaese, ...variants]),
        NameHintKind.BRAND,
      );

      expect(brand?.suggestions).toHaveLength(MAX_SUGGESTIONS);
      expect(suggestedNames(brand)).not.toContain("Frischkäse");
    });

    test("eine Marke ohne allgemeinen Begriff fällt neben der Alias-Karte weg", () => {
      // «Vaya» ist eine Marke ohne allgemeinen Begriff: nichts Eigenes zu sagen
      const hints = hintsFor("Vaya", [
        {...product("Bohnensalz"), aliases: ["Vaya"]},
      ]);

      expect(hintOfKind(hints, NameHintKind.ALIAS)).toBeDefined();
      expect(hintOfKind(hints, NameHintKind.BRAND)).toBeUndefined();
    });

    test("ohne Alias-Karte bleibt die Marken-Karte mit ihrem Vorschlag", () => {
      const hints = hintsFor("Philadelphia", [
        product("Frischkäse"),
        product("Zimt"),
      ]);

      expect(suggestedNames(hintOfKind(hints, NameHintKind.BRAND))).toEqual([
        "Frischkäse",
      ]);
    });

    test("ein Alias der anderen Liste blendet die Marken-Karte nicht aus", () => {
      const hints = hintsFor("Philadelphia", withAlias, "material");

      expect(hintOfKind(hints, NameHintKind.BRAND)).toBeDefined();
    });
  });
});

/* =====================================================================
// Deaktiviert mit Grund und Ersatz
// ===================================================================== */
describe("buildNameHints: deaktiviert mit Grund und Ersatz", () => {
  const brand: ItemDeactivation = {
    reason: ItemDeactivationReason.BRAND,
    note: "Bitte den allgemeinen Begriff verwenden.",
    replacementUid: "product-Frischkäse",
  };
  const philadelphia: MatchCandidate = {
    ...product("Philadelphia"),
    usable: false,
    deactivation: brand,
  };

  test("der Hinweis trägt die Deaktivierung und schlägt den Ersatz vor", () => {
    const [hint] = hintsFor("Philadelphia", [
      philadelphia,
      product("Frischkäse"),
    ]);

    expect(hint.kind).toBe(NameHintKind.DEACTIVATED_PRODUCT);
    expect(hint.blocking).toBe(true);
    expect(hint.deactivation).toEqual(brand);
    expect(suggestedNames(hint)).toEqual(["Frischkäse"]);
  });

  test("ohne Ersatz kein Vorschlag", () => {
    const [hint] = hintsFor("Philadelphia", [
      {...philadelphia, deactivation: {...brand, replacementUid: null}},
      product("Frischkäse"),
    ]);

    expect(hint.suggestions).toEqual([]);
  });

  test("ein deaktivierter oder unbekannter Ersatz wird nicht vorgeschlagen", () => {
    const deactivatedReplacement = hintsFor("Philadelphia", [
      philadelphia,
      {...product("Frischkäse"), usable: false},
    ]);
    const unknownReplacement = hintsFor("Philadelphia", [philadelphia]);

    expect(deactivatedReplacement[0].suggestions).toEqual([]);
    expect(unknownReplacement[0].suggestions).toEqual([]);
  });

  test("ein Ersatz aus der anderen Liste wird nicht vorgeschlagen", () => {
    const [hint] = hintsFor("Philadelphia", [
      {
        ...philadelphia,
        deactivation: {...brand, replacementUid: "material-Frischkäse"},
      },
      {
        uid: "material-Frischkäse",
        name: "Frischkäse",
        source: "material",
        usable: true,
      },
    ]);

    expect(hint.suggestions).toEqual([]);
  });
});
