/**
 * Tests für useNameCheckContext: lädt, was die Namensprüfung beim Anlegen
 * neben den Listen der Seite braucht, und baut Index und Vokabular erst,
 * wenn ein Dialog offen ist.
 *
 * Die Abgleich-Logik läuft echt; gezählt wird nur, wie oft ein Index gebaut
 * wird, weil das im Browser spürbar Zeit kostet. Fake-Timer, damit sich
 * prüfen lässt, dass vor dem Aufbau gerendert wird.
 */
import {act, renderHook} from "@testing-library/react";
import {SAVED_RULES} from "../../NameRules/__mocks__/nameRules.mock";
import {buildNameHints} from "../../Matching/buildNameHints";
import {NameHintKind} from "../../Matching/nameHint.types";
import {
  ItemAliasSource,
  ItemDeactivationReason,
  MatchRule,
} from "../../Matching/productMatching.types";
import {createEmptyProduct, Product} from "../../product.types";
import {createEmptyMaterial, Material} from "../../../Material/material.types";

const mockGetAllNameWords = vi.fn();
const mockGetAllSynonyms = vi.fn();
const mockGetDeactivatedProducts = vi.fn();
const mockGetAllProducts = vi.fn();
const mockGetDeactivatedMaterials = vi.fn();
const mockGetAllMaterials = vi.fn();
const mockGetAllAliases = vi.fn();
// Stabile Instanz wie im echten Context
const mockDatabase = {
  productNameWords: {getAllNameWords: mockGetAllNameWords},
  productSynonyms: {getAllSynonyms: mockGetAllSynonyms},
  itemAliases: {getAllAliases: mockGetAllAliases},
  products: {
    getDeactivatedProducts: mockGetDeactivatedProducts,
    getAllProducts: mockGetAllProducts,
  },
  materials: {
    getDeactivatedMaterials: mockGetDeactivatedMaterials,
    getAllMaterials: mockGetAllMaterials,
  },
};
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

import {
  useNameCheckContext,
  UseNameCheckContextParams,
} from "../useNameCheckContext";

/* =====================================================================
// Test-Daten und Hilfen
// ===================================================================== */
const product = (uid: string, name: string): Product => ({
  ...createEmptyProduct(),
  uid,
  name,
  usable: true,
});

const material = (uid: string, name: string): Material => ({
  ...createEmptyMaterial(),
  uid,
  name,
  usable: true,
});

const PRODUCTS: Product[] = [
  product("p-karotten", "Karotten"),
  product("p-zimt", "Zimt"),
];
const MATERIALS: Material[] = [material("m-alufolie", "Alufolie")];
const DEACTIVATED_PRODUCTS = [
  {
    uid: "p-zimt-alt",
    name: "Zimt alt",
    deactivation: {
      reason: ItemDeactivationReason.OTHER,
      note: null,
      replacementUid: null,
    },
  },
];
const DEACTIVATED_MATERIALS = [
  {
    uid: "m-folie-alt",
    name: "Folie alt",
    deactivation: {
      reason: ItemDeactivationReason.OTHER,
      note: null,
      replacementUid: null,
    },
  },
];
/** «Möhren» ist ein Alias von Karotten (kein Synonym in den Testregeln). */
const ALIASES = [
  {
    uid: "alias-1",
    itemType: "product" as const,
    itemUid: "p-karotten",
    name: "Möhren",
    source: ItemAliasSource.MERGE,
    createdAt: "2026-12-09T10:00:00Z",
  },
];

/** Fehler, den `captureUnexpectedError` nicht als Netzwerkfehler ausfiltert. */
const LOAD_ERROR = new Error("Laden fehlgeschlagen");

/**
 * Rendert den Hook und merkt sich jedes zurückgegebene `checkBase`, damit
 * sich prüfen lässt, dass nie ein veralteter Stand herauskam.
 */
const renderNameCheck = (initialProps: UseNameCheckContextParams) => {
  const returnedBases: unknown[] = [];
  const rendered = renderHook(
    (props: UseNameCheckContextParams) => {
      const hookResult = useNameCheckContext(props);
      returnedBases.push(hookResult.checkBase);
      return hookResult;
    },
    {initialProps},
  );
  return {...rendered, returnedBases};
};

/** Lässt alle offenen Promises (Laden) durchlaufen, ohne Timer auszulösen. */
const flushPromises = async (): Promise<void> => {
  await act(async () => {
    for (let round = 0; round < 10; round++) {
      await Promise.resolve();
    }
  });
};

/** Laden abwarten, dann den aufgeschobenen Aufbau laufen lassen. */
const finishPreparing = async (): Promise<void> => {
  await flushPromises();
  act(() => {
    vi.runAllTimers();
  });
  await flushPromises();
};

/** Hinweise zu einem Namen im Produkt-Dialog. */
const productHints = (
  checkBase: ReturnType<typeof useNameCheckContext>["checkBase"],
  name: string,
) => {
  if (checkBase === null) throw new Error("checkBase fehlt");
  return buildNameHints(name, {...checkBase, target: "product"});
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  [
    mockGetAllNameWords,
    mockGetAllSynonyms,
    mockGetDeactivatedProducts,
    mockGetAllProducts,
    mockGetDeactivatedMaterials,
    mockGetAllMaterials,
    mockGetAllAliases,
  ].forEach((mock) => mock.mockReset());
  mockGetAllAliases.mockResolvedValue(ALIASES);
  mockGetAllNameWords.mockResolvedValue(SAVED_RULES.nameWords);
  mockGetAllSynonyms.mockResolvedValue(SAVED_RULES.synonyms);
  mockGetDeactivatedProducts.mockResolvedValue(DEACTIVATED_PRODUCTS);
  mockGetDeactivatedMaterials.mockResolvedValue(DEACTIVATED_MATERIALS);
  mockGetAllProducts.mockResolvedValue(PRODUCTS);
  mockGetAllMaterials.mockResolvedValue(MATERIALS);
});

afterEach(() => {
  vi.useRealTimers();
});

/* =====================================================================
// Erst beim Öffnen
// ===================================================================== */
describe("useNameCheckContext: erst beim Öffnen", () => {
  test("ohne offenen Dialog wird nichts geladen und nichts gebaut", async () => {
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: false,
    });
    await finishPreparing();

    expect(result.current.checkBase).toBeNull();
    expect(result.current.isPreparing).toBe(false);
    expect(mockGetAllNameWords).not.toHaveBeenCalled();
    expect(mockGetAllSynonyms).not.toHaveBeenCalled();
    expect(mockGetDeactivatedProducts).not.toHaveBeenCalled();
    expect(mockGetDeactivatedMaterials).not.toHaveBeenCalled();
    expect(mockIndexBuilt).not.toHaveBeenCalled();
  });

  test("beim Öffnen lädt er Wortliste, Synonyme und beide Deaktivierten", async () => {
    renderNameCheck({products: PRODUCTS, materials: MATERIALS, isActive: true});
    await finishPreparing();

    expect(mockGetAllNameWords).toHaveBeenCalledTimes(1);
    expect(mockGetAllSynonyms).toHaveBeenCalledTimes(1);
    expect(mockGetDeactivatedProducts).toHaveBeenCalledTimes(1);
    expect(mockGetDeactivatedMaterials).toHaveBeenCalledTimes(1);
  });

  test("beim Öffnen lädt er auch die Aliasse", async () => {
    renderNameCheck({products: PRODUCTS, materials: MATERIALS, isActive: true});
    await finishPreparing();

    expect(mockGetAllAliases).toHaveBeenCalledTimes(1);
  });

  test("zeigt «wird vorbereitet», bevor der Index gebaut wird", async () => {
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    expect(result.current.isPreparing).toBe(true);

    // Geladen, aber der Aufbau wartet noch auf den nächsten Tick
    await flushPromises();
    expect(result.current.isPreparing).toBe(true);
    expect(result.current.checkBase).toBeNull();
    expect(mockIndexBuilt).not.toHaveBeenCalled();

    act(() => {
      vi.runAllTimers();
    });
    await flushPromises();

    expect(mockIndexBuilt).toHaveBeenCalledTimes(1);
    expect(result.current.checkBase).not.toBeNull();
    expect(result.current.isPreparing).toBe(false);
    expect(result.current.hasLoadError).toBe(false);
  });

  test("baut erst, wenn alles geladen ist, auch wenn das Laden länger dauert", async () => {
    // Im Browser ist das Netz langsamer als der aufgeschobene Aufbau
    let resolveNameWords: (
      nameWords: typeof SAVED_RULES.nameWords,
    ) => void = () => undefined;
    mockGetAllNameWords.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveNameWords = resolve;
      }),
    );
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });

    // Übrige Quellen da, Wortliste noch unterwegs, Timer laufen ab
    await finishPreparing();
    expect(mockIndexBuilt).not.toHaveBeenCalled();
    expect(result.current.checkBase).toBeNull();
    expect(result.current.isPreparing).toBe(true);

    resolveNameWords(SAVED_RULES.nameWords);
    await finishPreparing();

    expect(mockIndexBuilt).toHaveBeenCalledTimes(1);
    expect(
      productHints(result.current.checkBase, "Zimt gemahlen").some(
        (hint) => hint.kind === NameHintKind.DETAIL_WORD,
      ),
    ).toBe(true);
  });
});

/* =====================================================================
// Inhalt des Index
// ===================================================================== */
describe("useNameCheckContext: Inhalt", () => {
  test("findet deaktivierte Produkte und Materialien mit gleichem Namen", async () => {
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();
    const index = result.current.checkBase?.index;

    expect(index?.findExact("Zimt alt")).toEqual([
      {
        uid: "p-zimt-alt",
        name: "Zimt alt",
        source: "product",
        usable: false,
        deactivation: DEACTIVATED_PRODUCTS[0].deactivation,
      },
    ]);
    expect(index?.findExact("folie ALT")).toEqual([
      {
        uid: "m-folie-alt",
        name: "Folie alt",
        source: "material",
        usable: false,
        deactivation: DEACTIVATED_MATERIALS[0].deactivation,
      },
    ]);
  });

  test("findet die Einträge der Seitenlisten", async () => {
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();
    const index = result.current.checkBase?.index;

    expect(index?.findExact("Zimt").map((candidate) => candidate.uid)).toEqual([
      "p-zimt",
    ]);
    expect(
      index?.findExact("Alufolie").map((candidate) => candidate.uid),
    ).toEqual(["m-alufolie"]);
  });

  test("ein Wort der Wortliste wirkt (Zubereitung «gemahlen»)", async () => {
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    const detailHint = productHints(
      result.current.checkBase,
      "Zimt gemahlen",
    ).find((hint) => hint.kind === NameHintKind.DETAIL_WORD);

    expect(detailHint?.word).toBe("gemahlen");
  });

  test("ein Synonym wirkt (Rüebli schlägt Karotten vor)", async () => {
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    const suggestions = productHints(
      result.current.checkBase,
      "Rüebli",
    ).flatMap((hint) => hint.suggestions);
    const karotten = suggestions.find(
      (suggestion) => suggestion.candidate.uid === "p-karotten",
    );

    expect(karotten?.rule).toBe(MatchRule.SYNONYM);
  });
});

/* =====================================================================
// Einmal laden, bei Änderung neu bauen
// ===================================================================== */
describe("useNameCheckContext: Aliasse und Ersatz", () => {
  test("ein Alias gibt die Alias-Karte mit dem Ziel", async () => {
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    const [aliasHint] = productHints(result.current.checkBase, "Möhren");
    expect(aliasHint.kind).toBe(NameHintKind.ALIAS);
    expect(aliasHint.suggestions[0].candidate.name).toBe("Karotten");
  });

  test("ein deaktivierter gleicher Name schlägt seinen Ersatz vor", async () => {
    mockGetDeactivatedProducts.mockResolvedValue([
      {
        ...DEACTIVATED_PRODUCTS[0],
        deactivation: {
          ...DEACTIVATED_PRODUCTS[0].deactivation,
          replacementUid: "p-zimt",
        },
      },
    ]);
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    const [deactivatedHint] = productHints(
      result.current.checkBase,
      "Zimt alt",
    );
    expect(deactivatedHint.kind).toBe(NameHintKind.DEACTIVATED_PRODUCT);
    expect(deactivatedHint.suggestions[0].candidate.name).toBe("Zimt");
  });
});

describe("useNameCheckContext: deaktivierte Produkte für die Seite", () => {
  test("liefert die geladenen deaktivierten Produkte mit Grund und Ersatz", async () => {
    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    expect(result.current.deactivatedProducts).toEqual([]);

    await finishPreparing();

    expect(result.current.deactivatedProducts).toEqual(DEACTIVATED_PRODUCTS);
  });
});

describe("useNameCheckContext: Zwischenspeicher", () => {
  test("erneutes Öffnen mit gleichen Listen lädt und baut nicht neu", async () => {
    const props = {products: PRODUCTS, materials: MATERIALS};
    const {result, rerender} = renderNameCheck({...props, isActive: true});
    await finishPreparing();
    const firstBase = result.current.checkBase;

    rerender({...props, isActive: false});
    rerender({...props, isActive: true});
    await finishPreparing();

    expect(result.current.checkBase).toBe(firstBase);
    expect(result.current.isPreparing).toBe(false);
    expect(mockIndexBuilt).toHaveBeenCalledTimes(1);
    expect(mockGetAllNameWords).toHaveBeenCalledTimes(1);
    expect(mockGetAllSynonyms).toHaveBeenCalledTimes(1);
    expect(mockGetDeactivatedProducts).toHaveBeenCalledTimes(1);
    expect(mockGetDeactivatedMaterials).toHaveBeenCalledTimes(1);
  });

  test("eine neue Produktliste baut neu, ohne die Regeln neu zu laden", async () => {
    const {result, rerender} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();
    const firstBase = result.current.checkBase;

    // Gerade angelegt: muss beim nächsten Mal sofort blockieren
    const withNewProduct = [...PRODUCTS, product("p-muskat", "Muskat")];
    rerender({products: withNewProduct, materials: MATERIALS, isActive: true});
    await finishPreparing();

    expect(result.current.checkBase).not.toBe(firstBase);
    expect(
      result.current.checkBase?.index
        .findExact("Muskat")
        .map((candidate) => candidate.uid),
    ).toEqual(["p-muskat"]);
    expect(mockIndexBuilt).toHaveBeenCalledTimes(2);
    expect(mockGetAllNameWords).toHaveBeenCalledTimes(1);
    expect(mockGetDeactivatedProducts).toHaveBeenCalledTimes(1);
  });

  test("eine neue Materialliste baut neu, ohne die Regeln neu zu laden", async () => {
    const {result, rerender} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();
    const firstBase = result.current.checkBase;

    const withNewMaterial = [...MATERIALS, material("m-schwamm", "Schwamm")];
    rerender({products: PRODUCTS, materials: withNewMaterial, isActive: true});
    await finishPreparing();

    expect(result.current.checkBase).not.toBe(firstBase);
    expect(
      result.current.checkBase?.index
        .findExact("Schwamm")
        .map((candidate) => candidate.uid),
    ).toEqual(["m-schwamm"]);
    expect(mockIndexBuilt).toHaveBeenCalledTimes(2);
    expect(mockGetAllSynonyms).toHaveBeenCalledTimes(1);
    expect(mockGetDeactivatedMaterials).toHaveBeenCalledTimes(1);
  });

  test("ändern sich die Listen bei geschlossenem Dialog, wird erst beim Öffnen gebaut", async () => {
    const {result, rerender} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    const withNewProduct = [...PRODUCTS, product("p-muskat", "Muskat")];
    rerender({products: withNewProduct, materials: MATERIALS, isActive: false});
    await finishPreparing();

    // Veralteter Stand wird nie herausgegeben
    expect(result.current.checkBase).toBeNull();
    expect(mockIndexBuilt).toHaveBeenCalledTimes(1);

    rerender({products: withNewProduct, materials: MATERIALS, isActive: true});
    await finishPreparing();

    expect(mockIndexBuilt).toHaveBeenCalledTimes(2);
    expect(
      result.current.checkBase?.index
        .findExact("Muskat")
        .map((candidate) => candidate.uid),
    ).toEqual(["p-muskat"]);
  });

  test("steht ein Deaktivierter schon in der Seitenliste, wird er nur einmal gefunden", async () => {
    // Wie auf `/products`: dort sind Deaktivierte schon in der Liste
    const zimtAlt: Product = {
      ...product("p-zimt-alt", "Zimt alt"),
      usable: false,
    };
    const {result} = renderNameCheck({
      products: [...PRODUCTS, zimtAlt],
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    expect(result.current.checkBase?.index.findExact("Zimt alt")).toHaveLength(
      1,
    );
  });
});

/* =====================================================================
// Fehlende Seitenliste
// ===================================================================== */
describe("useNameCheckContext: fehlende Liste", () => {
  test("ohne Produkte lädt er die nutzbaren Produkte einmal selbst", async () => {
    const {result, rerender} = renderNameCheck({
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    expect(mockGetAllProducts).toHaveBeenCalledTimes(1);
    expect(mockGetAllProducts).toHaveBeenCalledWith(
      expect.objectContaining({onlyUsable: true}),
    );
    expect(mockGetAllMaterials).not.toHaveBeenCalled();
    expect(
      result.current.checkBase?.index
        .findExact("Zimt")
        .map((candidate) => candidate.uid),
    ).toEqual(["p-zimt"]);

    rerender({materials: MATERIALS, isActive: false});
    rerender({materials: MATERIALS, isActive: true});
    await finishPreparing();

    expect(mockGetAllProducts).toHaveBeenCalledTimes(1);
  });

  test("ohne Materialien lädt er die nutzbaren Materialien einmal selbst", async () => {
    const {result, rerender} = renderNameCheck({
      products: PRODUCTS,
      isActive: true,
    });
    await finishPreparing();

    expect(mockGetAllMaterials).toHaveBeenCalledTimes(1);
    expect(mockGetAllMaterials).toHaveBeenCalledWith(true);
    expect(mockGetAllProducts).not.toHaveBeenCalled();
    expect(
      result.current.checkBase?.index
        .findExact("Alufolie")
        .map((candidate) => candidate.uid),
    ).toEqual(["m-alufolie"]);

    rerender({products: PRODUCTS, isActive: false});
    rerender({products: PRODUCTS, isActive: true});
    await finishPreparing();

    expect(mockGetAllMaterials).toHaveBeenCalledTimes(1);
  });

  test("mit beiden Listen lädt er keine Liste selbst", async () => {
    renderNameCheck({products: PRODUCTS, materials: MATERIALS, isActive: true});
    await finishPreparing();

    expect(mockGetAllProducts).not.toHaveBeenCalled();
    expect(mockGetAllMaterials).not.toHaveBeenCalled();
  });
});

/* =====================================================================
// Fehler beim Laden
// ===================================================================== */
describe("useNameCheckContext: Fehler beim Laden", () => {
  test("eine fehlgeschlagene Quelle meldet Sentry, gebaut wird trotzdem", async () => {
    mockGetAllNameWords.mockRejectedValueOnce(LOAD_ERROR);

    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    expect(mockCaptureException).toHaveBeenCalledTimes(1);
    expect(mockCaptureException).toHaveBeenCalledWith(LOAD_ERROR, {
      extra: {context: expect.any(String)},
    });
    expect(result.current.hasLoadError).toBe(true);
    expect(result.current.isPreparing).toBe(false);
    // Gleicher Name blockiert weiter, auch ohne Wortliste
    expect(
      result.current.checkBase?.index
        .findExact("Zimt")
        .map((candidate) => candidate.uid),
    ).toEqual(["p-zimt"]);
    // Ohne Wortliste kein Zubereitungs-Hinweis, aber die übrigen Quellen wirken
    expect(
      productHints(result.current.checkBase, "Zimt gemahlen").some(
        (hint) => hint.kind === NameHintKind.DETAIL_WORD,
      ),
    ).toBe(false);
    expect(result.current.checkBase?.index.findExact("Zimt alt")).toHaveLength(
      1,
    );
  });

  test("jede fehlgeschlagene Quelle wird einzeln gemeldet", async () => {
    mockGetAllSynonyms.mockRejectedValueOnce(LOAD_ERROR);
    mockGetDeactivatedMaterials.mockRejectedValueOnce(LOAD_ERROR);

    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    expect(mockCaptureException).toHaveBeenCalledTimes(2);
    expect(result.current.hasLoadError).toBe(true);
    expect(result.current.checkBase).not.toBeNull();
  });

  test("schlagen alle Quellen fehl, wird trotzdem gebaut", async () => {
    // Z.B. Verbindung weg: dann scheitern alle Anfragen gleichzeitig
    mockGetAllNameWords.mockRejectedValueOnce(LOAD_ERROR);
    mockGetAllSynonyms.mockRejectedValueOnce(LOAD_ERROR);
    mockGetDeactivatedProducts.mockRejectedValueOnce(LOAD_ERROR);
    mockGetDeactivatedMaterials.mockRejectedValueOnce(LOAD_ERROR);

    const {result} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    expect(mockCaptureException).toHaveBeenCalledTimes(4);
    expect(result.current.hasLoadError).toBe(true);
    // Gleicher Name aus der Seitenliste blockiert weiter
    expect(
      result.current.checkBase?.index
        .findExact("Zimt")
        .map((candidate) => candidate.uid),
    ).toEqual(["p-zimt"]);
  });

  test("beim nächsten Öffnen lädt er nur die fehlgeschlagene Quelle neu", async () => {
    mockGetAllNameWords.mockRejectedValueOnce(LOAD_ERROR);
    const props = {products: PRODUCTS, materials: MATERIALS};

    const {result, rerender} = renderNameCheck({...props, isActive: true});
    await finishPreparing();
    rerender({...props, isActive: false});
    rerender({...props, isActive: true});
    await finishPreparing();

    expect(mockGetAllNameWords).toHaveBeenCalledTimes(2);
    expect(mockGetAllSynonyms).toHaveBeenCalledTimes(1);
    expect(mockGetDeactivatedProducts).toHaveBeenCalledTimes(1);
    expect(mockGetDeactivatedMaterials).toHaveBeenCalledTimes(1);
    expect(result.current.hasLoadError).toBe(false);
    // Neu gebaut, jetzt mit Wortliste
    expect(mockIndexBuilt).toHaveBeenCalledTimes(2);
    expect(
      productHints(result.current.checkBase, "Zimt gemahlen").some(
        (hint) => hint.kind === NameHintKind.DETAIL_WORD,
      ),
    ).toBe(true);
  });

  test("eine selbst geladene Liste wird bei einem Fehler ebenfalls neu versucht", async () => {
    mockGetAllProducts.mockRejectedValueOnce(LOAD_ERROR);
    const {result, rerender} = renderNameCheck({
      materials: MATERIALS,
      isActive: true,
    });
    await finishPreparing();

    expect(result.current.hasLoadError).toBe(true);
    expect(result.current.checkBase?.index.findExact("Zimt")).toEqual([]);

    rerender({materials: MATERIALS, isActive: false});
    rerender({materials: MATERIALS, isActive: true});
    await finishPreparing();

    expect(mockGetAllProducts).toHaveBeenCalledTimes(2);
    expect(result.current.hasLoadError).toBe(false);
    expect(
      result.current.checkBase?.index
        .findExact("Zimt")
        .map((candidate) => candidate.uid),
    ).toEqual(["p-zimt"]);
  });
});

/* =====================================================================
// Abbruch
// ===================================================================== */
describe("useNameCheckContext: Abbruch", () => {
  test("ändern sich die Listen während des Aufbaus, kommt nie der alte Stand heraus", async () => {
    const {result, rerender, returnedBases} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    // Geladen, Aufbau noch ausstehend
    await flushPromises();

    const withNewProduct = [...PRODUCTS, product("p-muskat", "Muskat")];
    rerender({products: withNewProduct, materials: MATERIALS, isActive: true});
    await finishPreparing();

    // Der aufgeschobene Aufbau mit der alten Liste wurde abgebrochen
    expect(mockIndexBuilt).toHaveBeenCalledTimes(1);
    const builtBases = returnedBases.filter((base) => base !== null);
    expect(builtBases.length).toBeGreaterThan(0);
    builtBases.forEach((base) => {
      expect(base).toBe(result.current.checkBase);
    });
    expect(
      result.current.checkBase?.index
        .findExact("Muskat")
        .map((candidate) => candidate.uid),
    ).toEqual(["p-muskat"]);
  });

  test("wird der Hook vor dem Aufbau entfernt, wird nichts mehr gebaut", async () => {
    const {unmount} = renderNameCheck({
      products: PRODUCTS,
      materials: MATERIALS,
      isActive: true,
    });
    await flushPromises();

    unmount();
    act(() => {
      vi.runAllTimers();
    });
    await flushPromises();

    expect(mockIndexBuilt).not.toHaveBeenCalled();
  });
});
