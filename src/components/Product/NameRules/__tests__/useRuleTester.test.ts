/**
 * Tests für useRuleTester: rechnet Hinweise und Duplikat-Paare einmal mit den
 * gespeicherten Regeln und einmal mit dem Entwurf und vergleicht sie.
 *
 * Die Abgleich-Logik läuft echt; gezählt wird nur, wie oft ein Index gebaut
 * wird, weil das im Browser spürbar Zeit kostet.
 */
import {act, renderHook, waitFor} from "@testing-library/react";
import {
  CANNELLE_ALIAS,
  RUEEBLI_SYNONYM,
  SAVED_RULES,
  ZIBELE_SYNONYM,
} from "../__mocks__/nameRules.mock";
import {NameRulesDraft, ResultChange} from "../nameRules.types";
import {
  ItemAliasSource,
  NameWordKind,
} from "../../Matching/productMatching.types";
import {NameHintKind} from "../../Matching/nameHint.types";
import {createEmptyProduct, Product} from "../../product.types";
import {createEmptyMaterial, Material} from "../../../Material/material.types";

const mockGetAllMaterials = vi.fn();
// Stabile Instanz wie im echten Context
const mockDatabase = {materials: {getAllMaterials: mockGetAllMaterials}};
vi.mock("../../../Database/DatabaseContext", () => ({
  useDatabase: () => mockDatabase,
}));

const mockCaptureException = vi.fn();
vi.mock("@sentry/react", () => ({
  captureException: (...args: unknown[]) => mockCaptureException(...args),
}));

// Echter Index, aber jeder Aufbau wird gezählt
const mockIndexBuilt = vi.fn();
vi.mock("../../Matching/productMatchIndex.class", async () => {
  const actual = await vi.importActual<
    typeof import("../../Matching/productMatchIndex.class")
  >("../../Matching/productMatchIndex.class");
  class CountingProductMatchIndex extends actual.ProductMatchIndex {
    constructor(
      ...args: ConstructorParameters<typeof actual.ProductMatchIndex>
    ) {
      super(...args);
      mockIndexBuilt();
    }
  }
  return {...actual, ProductMatchIndex: CountingProductMatchIndex};
});

import {useRuleTester} from "../useRuleTester";

/* =====================================================================
// Test-Daten und Hilfen
// ===================================================================== */
const product = (uid: string, name: string): Product => ({
  ...createEmptyProduct(),
  uid,
  name,
  usable: true,
});

const PRODUCTS: Product[] = [
  product("p-karotten", "Karotten"),
  product("p-rueebli", "Rüebli"),
  product("p-zimt", "Zimt"),
  product("p-zimtstangen", "Zimtstangen"),
];

const ALUFOLIE: Material = {
  ...createEmptyMaterial(),
  uid: "m-alufolie",
  name: "Alufolie",
  usable: true,
};

/** Entwurf: «gehackt» als Zubereitung neu, Synonym Rüebli/Karotten gelöscht. */
const DRAFT: NameRulesDraft = {
  nameWords: [
    ...SAVED_RULES.nameWords,
    {
      uid: "word-gehackt",
      word: "gehackt",
      kind: NameWordKind.DETAIL,
      property: null,
      genericTerm: null,
    },
  ],
  synonyms: [ZIBELE_SYNONYM],
  aliases: SAVED_RULES.aliases,
};

/** Neuer Alias im Entwurf: «Rüebli» führt zu «Karotten». */
const RUEEBLI_ALIAS = {
  uid: "neu-rueebli",
  itemType: "product" as const,
  itemUid: "p-karotten",
  name: "Rüebli",
  source: ItemAliasSource.MANUAL,
  createdAt: "",
};

type HookProps = {
  products: Product[];
  saved: NameRulesDraft;
  draft: NameRulesDraft;
};

const renderTester = (props: Partial<HookProps> = {}) =>
  renderHook((hookProps: HookProps) => useRuleTester(hookProps), {
    initialProps: {
      products: PRODUCTS,
      saved: SAVED_RULES,
      draft: DRAFT,
      ...props,
    },
  });

/** Namen eines Paars, alphabetisch, damit die Erwartung lesbar bleibt. */
const pairNames = (pair: {
  productA: {name: string};
  productB: {name: string};
}) => [pair.productA.name, pair.productB.name].sort();

beforeEach(() => {
  vi.clearAllMocks();
  mockGetAllMaterials.mockReset();
  mockGetAllMaterials.mockResolvedValue([ALUFOLIE]);
});

/* =====================================================================
// Name testen
// ===================================================================== */
describe("useRuleTester: Name testen", () => {
  test("vor dem ersten Test gibt es kein Ergebnis und es wird nichts gebaut", () => {
    const {result} = renderTester();

    expect(result.current.nameResult).toBeNull();
    expect(result.current.duplicateResult).toBeNull();
    expect(result.current.isCalculating).toBe(false);
    expect(mockIndexBuilt).not.toHaveBeenCalled();
    expect(mockGetAllMaterials).not.toHaveBeenCalled();
  });

  test("ein neues Zubereitungs-Wort im Entwurf erscheint rechts als neu", async () => {
    const {result} = renderTester();

    await act(() => result.current.testName("Rüebli, gehackt"));

    const nameResult = result.current.nameResult;
    expect(nameResult?.name).toBe("Rüebli, gehackt");
    const draftDetail = nameResult?.comparison.draft.find(
      (comparedHint) => comparedHint.hint.kind === NameHintKind.DETAIL_WORD,
    );
    expect(draftDetail?.hint.word).toBe("gehackt");
    expect(draftDetail?.change).toBe(ResultChange.ADDED);
    expect(
      nameResult?.comparison.saved.some(
        (comparedHint) => comparedHint.hint.kind === NameHintKind.DETAIL_WORD,
      ),
    ).toBe(false);
  });

  test("Materialien zählen mit: ein Materialname gibt den Hinweis «andere Liste»", async () => {
    const {result} = renderTester();

    await act(() => result.current.testName("Alufolie"));

    expect(
      result.current.nameResult?.comparison.saved.map(
        (comparedHint) => comparedHint.hint.kind,
      ),
    ).toContain(NameHintKind.OTHER_LIST);
    expect(mockGetAllMaterials).toHaveBeenCalledWith(false);
  });

  test("Materialien werden nur einmal geladen", async () => {
    const {result} = renderTester();

    await act(() => result.current.testName("Zimt"));
    await act(() => result.current.testName("Karotten"));

    expect(mockGetAllMaterials).toHaveBeenCalledTimes(1);
  });

  test("während des Ladens rechnet der Tester, danach nicht mehr", async () => {
    let resolveMaterials: (materials: Material[]) => void = () => undefined;
    mockGetAllMaterials.mockReturnValue(
      new Promise<Material[]>((resolve) => {
        resolveMaterials = resolve;
      }),
    );
    const {result} = renderTester();

    let testing: Promise<void> = Promise.resolve();
    act(() => {
      testing = result.current.testName("Zimt");
    });
    await waitFor(() => expect(result.current.isCalculating).toBe(true));

    await act(async () => {
      resolveMaterials([]);
      await testing;
    });
    expect(result.current.isCalculating).toBe(false);
    expect(result.current.nameResult).not.toBeNull();
  });
});

/* =====================================================================
// Aliasse
// ===================================================================== */
describe("useRuleTester: Aliasse", () => {
  /** Art der Hinweise einer Seite mit ihrer Markierung. */
  const kindsWithChange = (
    comparedHints: {hint: {kind: NameHintKind}; change: ResultChange | null}[],
  ) => comparedHints.map(({hint, change}) => [hint.kind, change]);

  test("ein neuer Alias im Entwurf ergibt rechts einen neuen Alias-Hinweis", async () => {
    // Ohne das Produkt «Rüebli»: Ein gleicher Name ginge dem Alias vor
    const {result} = renderTester({
      products: PRODUCTS.filter((item) => item.uid !== "p-rueebli"),
      draft: {...SAVED_RULES, aliases: [...SAVED_RULES.aliases, RUEEBLI_ALIAS]},
    });

    await act(() => result.current.testName("Rüebli"));

    const comparison = result.current.nameResult?.comparison;
    expect(kindsWithChange(comparison?.draft ?? [])).toContainEqual([
      NameHintKind.ALIAS,
      ResultChange.ADDED,
    ]);
    expect(
      comparison?.saved.some(({hint}) => hint.kind === NameHintKind.ALIAS),
    ).toBe(false);
  });

  test("ein im Entwurf gelöschter Alias fällt links als wegfallend auf", async () => {
    const {result} = renderTester({
      draft: {...SAVED_RULES, aliases: []},
    });

    await act(() => result.current.testName(CANNELLE_ALIAS.name));

    const comparison = result.current.nameResult?.comparison;
    expect(kindsWithChange(comparison?.saved ?? [])).toContainEqual([
      NameHintKind.ALIAS,
      ResultChange.REMOVED,
    ]);
    expect(
      comparison?.draft.some(({hint}) => hint.kind === NameHintKind.ALIAS),
    ).toBe(false);
  });

  test("Duplikat-Suche: ein neuer Alias im Entwurf ergibt ein neues Paar", async () => {
    // Ohne Synonym sind «Karotten» und «Rüebli» kein Paar, erst der Alias verbindet sie
    const withoutSynonyms = {...SAVED_RULES, synonyms: []};
    const {result} = renderTester({
      saved: withoutSynonyms,
      draft: {
        ...withoutSynonyms,
        aliases: [...withoutSynonyms.aliases, RUEEBLI_ALIAS],
      },
    });

    await act(() => result.current.searchDuplicates());

    expect(
      result.current.duplicateResult?.comparison.added.map(pairNames),
    ).toEqual([["Karotten", "Rüebli"]]);
    expect(result.current.duplicateResult?.comparison.removed).toEqual([]);
  });
});

/* =====================================================================
// Duplikate suchen
// ===================================================================== */
describe("useRuleTester: Duplikate suchen", () => {
  test("ein gelöschtes Synonym lässt sein Paar wegfallen, gleiche Paare erscheinen nicht", async () => {
    const {result} = renderTester();

    await act(() => result.current.searchDuplicates());

    const comparison = result.current.duplicateResult?.comparison;
    expect(comparison?.removed.map(pairNames)).toEqual([
      ["Karotten", "Rüebli"],
    ]);
    expect(comparison?.added).toEqual([]);
  });

  test("ein neues Synonym im Entwurf ergibt ein neues Paar", async () => {
    const {result} = renderTester({
      saved: {...SAVED_RULES, synonyms: [ZIBELE_SYNONYM]},
      draft: SAVED_RULES,
    });

    await act(() => result.current.searchDuplicates());

    expect(
      result.current.duplicateResult?.comparison.added.map(pairNames),
    ).toEqual([["Karotten", "Rüebli"]]);
    expect(result.current.duplicateResult?.comparison.removed).toEqual([]);
  });

  test("gleiche Regeln ergeben keinen Unterschied", async () => {
    const {result} = renderTester({draft: SAVED_RULES});

    await act(() => result.current.searchDuplicates());

    expect(result.current.duplicateResult?.comparison).toEqual({
      added: [],
      removed: [],
    });
  });
});

/* =====================================================================
// Indizes nur wenn nötig bauen
// ===================================================================== */
describe("useRuleTester: Indizes", () => {
  test("der gespeicherte Index entsteht einmal, der Entwurfs-Index bei jedem Klick", async () => {
    const {result} = renderTester();

    await act(() => result.current.testName("Zimt"));
    expect(mockIndexBuilt).toHaveBeenCalledTimes(2);

    await act(() => result.current.searchDuplicates());
    await act(() => result.current.testName("Karotten"));
    expect(mockIndexBuilt).toHaveBeenCalledTimes(4);
  });

  test("neue Produkte (neue Liste) bauen auch den gespeicherten Index neu", async () => {
    const {result, rerender} = renderTester();
    await act(() => result.current.testName("Peterli"));

    const withPeterli = [...PRODUCTS, product("p-peterli", "Peterli")];
    rerender({products: withPeterli, saved: SAVED_RULES, draft: DRAFT});
    await act(() => result.current.testName("Peterli"));

    expect(mockIndexBuilt).toHaveBeenCalledTimes(4);
    const savedSuggestionUids = result.current.nameResult?.comparison.saved
      .flatMap((comparedHint) => comparedHint.hint.suggestions)
      .map((suggestion) => suggestion.candidate.uid);
    expect(savedSuggestionUids).toContain("p-peterli");
  });

  test("nach dem Speichern (neuer gespeicherter Stand) wird auch der gespeicherte Index neu gebaut", async () => {
    const {result, rerender} = renderTester();
    await act(() => result.current.testName("Zimt"));

    rerender({products: PRODUCTS, saved: DRAFT, draft: DRAFT});
    await act(() => result.current.testName("Zimt"));

    expect(mockIndexBuilt).toHaveBeenCalledTimes(4);
  });

  test("ein geänderter Entwurf fliesst in den nächsten Test ein", async () => {
    const {result, rerender} = renderTester({draft: SAVED_RULES});
    await act(() => result.current.testName("Rüebli, gehackt"));
    expect(
      result.current.nameResult?.comparison.draft.some(
        (comparedHint) => comparedHint.hint.kind === NameHintKind.DETAIL_WORD,
      ),
    ).toBe(false);

    rerender({products: PRODUCTS, saved: SAVED_RULES, draft: DRAFT});
    await act(() => result.current.testName("Rüebli, gehackt"));

    expect(
      result.current.nameResult?.comparison.draft.some(
        (comparedHint) => comparedHint.hint.kind === NameHintKind.DETAIL_WORD,
      ),
    ).toBe(true);
  });
});

/* =====================================================================
// Veraltetes Ergebnis
// ===================================================================== */
describe("useRuleTester: Ergebnis veraltet", () => {
  test("nach einer Änderung am Entwurf sind beide Ergebnisse veraltet, bis neu gerechnet wird", async () => {
    const {result, rerender} = renderTester();
    await act(() => result.current.testName("Zimt"));
    await act(() => result.current.searchDuplicates());
    expect(result.current.nameResult?.isOutdated).toBe(false);
    expect(result.current.duplicateResult?.isOutdated).toBe(false);

    rerender({
      products: PRODUCTS,
      saved: SAVED_RULES,
      draft: {...DRAFT, synonyms: [ZIBELE_SYNONYM, RUEEBLI_SYNONYM]},
    });
    expect(result.current.nameResult?.isOutdated).toBe(true);
    expect(result.current.duplicateResult?.isOutdated).toBe(true);

    await act(() => result.current.testName("Zimt"));
    expect(result.current.nameResult?.isOutdated).toBe(false);
    expect(result.current.duplicateResult?.isOutdated).toBe(true);
  });

  test("ohne Änderung am Entwurf bleibt das Ergebnis aktuell, auch nach einem neuen Render", async () => {
    const {result, rerender} = renderTester();
    await act(() => result.current.testName("Zimt"));

    rerender({products: PRODUCTS, saved: SAVED_RULES, draft: DRAFT});

    expect(result.current.nameResult?.isOutdated).toBe(false);
  });
});

/* =====================================================================
// Ladefehler Materialien
// ===================================================================== */
describe("useRuleTester: Materialien laden scheitert", () => {
  test("der Test läuft ohne Materialien weiter und meldet den Fehler", async () => {
    mockGetAllMaterials.mockRejectedValue(new Error("Netz weg"));
    const {result} = renderTester();

    await act(() => result.current.testName("Zimt"));

    expect(result.current.nameResult).not.toBeNull();
    expect(result.current.hasMaterialLoadError).toBe(true);
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
    expect(result.current.isCalculating).toBe(false);
  });

  test("nach einem Fehler wird nicht bei jedem Test erneut geladen", async () => {
    mockGetAllMaterials.mockRejectedValue(new Error("Netz weg"));
    const {result} = renderTester();

    await act(() => result.current.testName("Zimt"));
    await act(() => result.current.testName("Karotten"));

    expect(mockGetAllMaterials).toHaveBeenCalledTimes(1);
  });

  test("ohne Fehler kein Hinweis", async () => {
    const {result} = renderTester();

    await act(() => result.current.testName("Zimt"));

    expect(result.current.hasMaterialLoadError).toBe(false);
  });
});

/* =====================================================================
// Fehler beim Rechnen
// ===================================================================== */
describe("useRuleTester: Rechnen scheitert", () => {
  /** Lässt den nächsten Aufbau eines Index scheitern. */
  const failNextIndexBuild = () =>
    mockIndexBuilt.mockImplementationOnce(() => {
      throw new Error("Index kaputt");
    });

  test("ein Fehler beim Namenstest wird gemeldet, die Ladeanzeige endet", async () => {
    failNextIndexBuild();
    const {result} = renderTester();

    // Der Fehler darf nicht beim Aufrufer (Klick) landen
    await act(() => result.current.testName("Zimt"));

    expect(result.current.hasCalculationError).toBe(true);
    expect(result.current.isCalculating).toBe(false);
    expect(result.current.nameResult).toBeNull();
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });

  test("ein Fehler bei der Duplikat-Suche wird ebenso gemeldet", async () => {
    failNextIndexBuild();
    const {result} = renderTester();

    await act(() => result.current.searchDuplicates());

    expect(result.current.hasCalculationError).toBe(true);
    expect(result.current.isCalculating).toBe(false);
    expect(result.current.duplicateResult).toBeNull();
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });

  test("der nächste erfolgreiche Klick nimmt den Fehler zurück", async () => {
    failNextIndexBuild();
    const {result} = renderTester();
    await act(() => result.current.testName("Zimt"));

    await act(() => result.current.testName("Zimt"));

    expect(result.current.hasCalculationError).toBe(false);
    expect(result.current.nameResult).not.toBeNull();
  });

  test("ohne Fehler kein Hinweis", async () => {
    const {result} = renderTester();

    await act(() => result.current.searchDuplicates());

    expect(result.current.hasCalculationError).toBe(false);
  });
});
