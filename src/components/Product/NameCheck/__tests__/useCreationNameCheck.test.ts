/**
 * Tests für useCreationNameCheck: Namensprüfung und Anlegen-Protokoll für
 * den Produkt- und den Material-Dialog.
 *
 * Läuft mit echter Abgleich-Logik, echtem Protokoll-Hook und echtem
 * Lade-Hook; gemockt sind nur die Datenbank-Methoden. Die Reihenfolge
 * «Vorgang starten, dann Öffnen-Hinweise merken» ist der Kern: Sie muss
 * auch beim zweiten Öffnen mit schon gebautem Index stimmen.
 */
import {act, renderHook, waitFor} from "@testing-library/react";

import {SAVED_RULES} from "../../NameRules/__mocks__/nameRules.mock";
import {createEmptyProduct, Product} from "../../product.types";
import {createEmptyMaterial, Material} from "../../../Material/material.types";
import {
  CreationDecision,
  CreationItemType,
  CreationOrigin,
} from "../../CreationLog/creationLog.types";
import {LoggedNameHint, NameHintKind} from "../../Matching/nameHint.types";
import {MATCHING_RULES_VERSION} from "../../Matching/productMatching.types";
import {CreateButtonState} from "../nameHintDisplay";
import {buildTestCheckBase} from "../__mocks__/checkBase.mock";

const mockGetAllNameWords = jest.fn();
const mockGetAllSynonyms = jest.fn();
const mockGetDeactivatedProducts = jest.fn();
const mockGetAllProducts = jest.fn();
const mockGetDeactivatedMaterials = jest.fn();
const mockGetAllMaterials = jest.fn();
const mockLogCreation = jest.fn();
const mockGetAllAliases = jest.fn();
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
  itemCreationLogs: {logCreation: mockLogCreation},
};
jest.mock("../../../Database/DatabaseContext", () => ({
  useDatabase: () => mockDatabase,
}));
jest.mock("@sentry/react", () => ({captureException: jest.fn()}));

import {
  useCreationNameCheck,
  UseCreationNameCheckParams,
} from "../useCreationNameCheck";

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
  product("p-tomaten", "Tomaten"),
  product("p-zimt", "Zimt"),
];
const MATERIALS: Material[] = [material("m-alufolie", "Alufolie")];

/** Ein Produkt-Dialog zum Anlegen, offen, Name wie beim Öffnen. */
const productParams = (
  overrides: Partial<UseCreationNameCheckParams> = {},
): UseCreationNameCheckParams => ({
  itemType: CreationItemType.PRODUCT,
  origin: CreationOrigin.RECIPE,
  target: "product",
  products: PRODUCTS,
  materials: MATERIALS,
  name: "Avocado",
  openingName: "Avocado",
  dialogOpen: true,
  isCreating: true,
  ...overrides,
});

const renderCheck = (initialProps: UseCreationNameCheckParams) =>
  renderHook(
    (props: UseCreationNameCheckParams) => useCreationNameCheck(props),
    {initialProps},
  );

/** Wartet, bis Index und Vokabular gebaut sind. */
const waitForCheck = (result: {current: {isPreparing: boolean}}) =>
  waitFor(() => expect(result.current.isPreparing).toBe(false));

/** Eintrag des n-ten Aufrufs an logCreation. */
const loggedEntry = (callIndex = 0) => mockLogCreation.mock.calls[callIndex][0];

/** Arten der protokollierten Hinweise eines Eintrags. */
const loggedKinds = (callIndex = 0): NameHintKind[] =>
  loggedEntry(callIndex).hints.map((hint: LoggedNameHint) => hint.kind);

const cancel = (result: {
  current: {finishAttempt: (result: {decision: CreationDecision}) => void};
}) =>
  act(() =>
    result.current.finishAttempt({decision: CreationDecision.CANCELLED}),
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockGetAllNameWords.mockResolvedValue(SAVED_RULES.nameWords);
  mockGetAllSynonyms.mockResolvedValue(SAVED_RULES.synonyms);
  mockGetDeactivatedProducts.mockResolvedValue([]);
  mockGetDeactivatedMaterials.mockResolvedValue([]);
  mockGetAllProducts.mockResolvedValue(PRODUCTS);
  mockGetAllMaterials.mockResolvedValue(MATERIALS);
  mockLogCreation.mockResolvedValue(undefined);
  mockGetAllAliases.mockResolvedValue([]);
});

/* =====================================================================
// Bearbeiten und geschlossen
// ===================================================================== */
describe("useCreationNameCheck: ohne Anlegen", () => {
  /** Ein Produkt wird bearbeitet: «Tomaten» heisst noch wie beim Öffnen. */
  const editParams = (overrides: Partial<UseCreationNameCheckParams> = {}) =>
    productParams({
      isCreating: false,
      excludeUid: "p-tomaten",
      name: "Tomaten",
      openingName: "Tomaten",
      ...overrides,
    });

  test("Bearbeiten: der eigene Name blockiert nicht, nichts wird geschrieben", async () => {
    const {result} = renderCheck(editParams());
    await waitForCheck(result);

    expect(result.current.hints).toEqual([]);
    expect(result.current.isBlocked).toBe(false);
    await cancel(result);

    expect(mockGetAllNameWords).toHaveBeenCalled();
    expect(mockLogCreation).not.toHaveBeenCalled();
  });

  test("Bearbeiten: Name eines anderen Produkts sperrt", async () => {
    const {result, rerender} = renderCheck(editParams());
    await waitForCheck(result);

    rerender(editParams({name: "Zimt"}));

    expect(result.current.hints.map((hint) => hint.kind)).toEqual([
      NameHintKind.EXACT_PRODUCT,
    ]);
    expect(result.current.isBlocked).toBe(true);
  });

  test("Bearbeiten: nur blockierende Hinweise, kein Trotzdem", async () => {
    const {result, rerender} = renderCheck(editParams());
    await waitForCheck(result);

    // «Zimt, gemahlen» gäbe beim Anlegen Zubereitung und Zimt als Treffer
    rerender(editParams({name: "Zimt, gemahlen"}));

    expect(result.current.hints).toEqual([]);
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE);
  });

  test("Bearbeiten: kein Protokoll, auch nicht mit Hinweis beim Abschluss", async () => {
    const {result, rerender} = renderCheck(editParams());
    await waitForCheck(result);
    rerender(editParams({name: "Zimt"}));

    await cancel(result);

    expect(mockLogCreation).not.toHaveBeenCalled();
  });

  test("geschlossener Dialog lädt nichts und startet keinen Vorgang", async () => {
    const {result} = renderCheck(productParams({dialogOpen: false}));

    await cancel(result);

    expect(mockGetAllNameWords).not.toHaveBeenCalled();
    expect(mockLogCreation).not.toHaveBeenCalled();
  });
});

/* =====================================================================
// Hinweise und Button
// ===================================================================== */
describe("useCreationNameCheck: Hinweise und Button", () => {
  test("bereitet vor, dann Hinweise zum aktuellen Namen", async () => {
    const {result} = renderCheck(
      productParams({name: "Tomaten", openingName: "Tomaten"}),
    );

    expect(result.current.isPreparing).toBe(true);
    await waitForCheck(result);

    expect(result.current.hints[0].kind).toBe(NameHintKind.EXACT_PRODUCT);
    expect(result.current.buttonState).toBe(CreateButtonState.BLOCKED);
    expect(result.current.isBlocked).toBe(true);
  });

  test("ohne Hinweise: nicht gesperrt", async () => {
    const {result} = renderCheck(productParams());
    await waitForCheck(result);

    expect(result.current.hints).toEqual([]);
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE);
    expect(result.current.isBlocked).toBe(false);
  });

  test("Material-Dialog: gleicher Produktname ist ein Hinweis, keine Sperre", async () => {
    const {result} = renderCheck(
      productParams({
        itemType: CreationItemType.MATERIAL,
        target: "material",
        name: "Zimt",
        openingName: "Zimt",
      }),
    );
    await waitForCheck(result);

    expect(result.current.hints.map((hint) => hint.kind)).toEqual([
      NameHintKind.OTHER_LIST,
    ]);
    expect(result.current.isBlocked).toBe(false);
  });

  test("Material-Dialog: gleicher Materialname sperrt", async () => {
    const {result} = renderCheck(
      productParams({
        itemType: CreationItemType.MATERIAL,
        target: "material",
        name: "alufolie",
        openingName: "alufolie",
      }),
    );
    await waitForCheck(result);

    expect(result.current.isBlocked).toBe(true);
  });

  test("fehlende Liste wird nachgeladen", async () => {
    const {result} = renderCheck(
      productParams({
        itemType: CreationItemType.MATERIAL,
        target: "material",
        products: undefined,
        name: "Zimt",
        openingName: "Zimt",
      }),
    );
    await waitForCheck(result);

    expect(mockGetAllProducts).toHaveBeenCalledTimes(1);
    expect(result.current.hints.map((hint) => hint.kind)).toEqual([
      NameHintKind.OTHER_LIST,
    ]);
  });
});

/* =====================================================================
// Protokoll
// ===================================================================== */
describe("useCreationNameCheck: Protokoll", () => {
  test("startet beim Öffnen einen Vorgang mit Art, Herkunft und Version 1", async () => {
    const {result} = renderCheck(
      productParams({
        itemType: CreationItemType.MATERIAL,
        origin: CreationOrigin.MATERIAL_LIST,
        target: "material",
      }),
    );
    await waitForCheck(result);

    await cancel(result);

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry()).toMatchObject({
      itemType: CreationItemType.MATERIAL,
      origin: CreationOrigin.MATERIAL_LIST,
      enteredName: "Avocado",
      decision: CreationDecision.CANCELLED,
      rulesVersion: MATCHING_RULES_VERSION,
    });
  });

  test("Abschluss merkt die dann sichtbaren Hinweise", async () => {
    const {result, rerender} = renderCheck(productParams());
    await waitForCheck(result);

    rerender(productParams({name: "Zimt, gemahlen"}));
    await cancel(result);

    expect(loggedKinds()).toContain(NameHintKind.DETAIL_WORD);
  });

  test("Öffnen-Hinweise bleiben, auch wenn der Name danach ändert", async () => {
    const {result, rerender} = renderCheck(
      productParams({name: "Tomaten", openingName: "Tomaten"}),
    );
    await waitForCheck(result);

    rerender(productParams({name: "Avocado", openingName: "Tomaten"}));
    await cancel(result);

    expect(loggedEntry().enteredName).toBe("Tomaten");
    expect(loggedKinds()).toContain(NameHintKind.EXACT_PRODUCT);
  });

  test("Zwischenstände beim Tippen landen nicht im Protokoll", async () => {
    const {result, rerender} = renderCheck(productParams());
    await waitForCheck(result);

    // Auf dem Weg zu «Zimt, gemahlen» steht kurz «Zimt» im Feld
    rerender(productParams({name: "Zimt"}));
    rerender(productParams({name: "Zimt, gemahlen"}));
    await cancel(result);

    expect(loggedKinds()).not.toContain(NameHintKind.EXACT_PRODUCT);
  });

  test("zweites Öffnen mit fertigem Index: Öffnen-Hinweise im neuen Vorgang", async () => {
    const {result, rerender} = renderCheck(productParams());
    await waitForCheck(result);
    await cancel(result);

    rerender(productParams({dialogOpen: false}));
    rerender(
      productParams({dialogOpen: true, name: "", openingName: "Tomaten"}),
    );
    // Das Formular setzt den Namen erst nach dem Öffnen
    rerender(
      productParams({
        dialogOpen: true,
        name: "Avocado",
        openingName: "Tomaten",
      }),
    );
    await cancel(result);

    expect(mockLogCreation).toHaveBeenCalledTimes(2);
    expect(loggedEntry(1).enteredName).toBe("Tomaten");
    expect(loggedKinds(1)).toEqual([NameHintKind.EXACT_PRODUCT]);
  });

  test("recordHint wird für den Rückfall durchgereicht", async () => {
    const fallbackHint: LoggedNameHint = {
      kind: NameHintKind.EXACT_PRODUCT,
      rule: null,
      score: null,
      word: null,
      suggestions: [{id: "p-tomaten", name: "Tomaten", source: "product"}],
    };
    const {result} = renderCheck(productParams());

    act(() => result.current.recordHint(fallbackHint));
    await cancel(result);

    expect(loggedEntry().hints).toContainEqual(fallbackHint);
  });

  test("Ergebnis des Abschlusses wird übernommen", async () => {
    const {result} = renderCheck(productParams());
    await waitForCheck(result);

    act(() =>
      result.current.finishAttempt({
        decision: CreationDecision.CREATED,
        finalName: "Avocado",
        resultProductId: "p-avocado",
        resultName: "Avocado",
      }),
    );

    expect(loggedEntry()).toMatchObject({
      decision: CreationDecision.CREATED,
      finalName: "Avocado",
      resultProductId: "p-avocado",
      resultName: "Avocado",
    });
  });
});

/* =====================================================================
// Geteilte Prüfung der Seite
// ===================================================================== */
describe("useCreationNameCheck: Prüfung der Seite", () => {
  const SHARED = {checkBase: buildTestCheckBase(PRODUCTS, MATERIALS)};

  /** Erwartet, dass der Dialog selbst nichts geladen hat. */
  const expectNothingLoaded = () => {
    expect(mockGetAllNameWords).not.toHaveBeenCalled();
    expect(mockGetAllSynonyms).not.toHaveBeenCalled();
    expect(mockGetDeactivatedProducts).not.toHaveBeenCalled();
    expect(mockGetDeactivatedMaterials).not.toHaveBeenCalled();
    expect(mockGetAllProducts).not.toHaveBeenCalled();
    expect(mockGetAllMaterials).not.toHaveBeenCalled();
  };

  test("nutzt die Prüfung der Seite sofort und lädt nichts selbst", async () => {
    const {result} = renderCheck(
      productParams({
        name: "Tomaten",
        products: undefined,
        materials: undefined,
        sharedNameCheck: SHARED,
      }),
    );

    expect(result.current.isPreparing).toBe(false);
    expect(result.current.isBlocked).toBe(true);
    // Lade-Effekte hätten jetzt gestartet
    await act(async () => undefined);
    expectNothingLoaded();
  });

  test("solange die Seite vorbereitet: offen heisst «wird vorbereitet»", () => {
    const {result} = renderCheck(
      productParams({name: "Tomaten", sharedNameCheck: {checkBase: null}}),
    );

    expect(result.current.isPreparing).toBe(true);
    expect(result.current.hints).toEqual([]);
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE);
    expectNothingLoaded();
  });

  test("geschlossen ist nichts in Vorbereitung, auch wenn die Seite noch lädt", () => {
    const {result} = renderCheck(
      productParams({dialogOpen: false, sharedNameCheck: {checkBase: null}}),
    );

    expect(result.current.isPreparing).toBe(false);
  });

  test("sobald die Seite fertig ist, erscheinen die Hinweise", () => {
    const {result, rerender} = renderCheck(
      productParams({name: "Tomaten", sharedNameCheck: {checkBase: null}}),
    );

    rerender(productParams({name: "Tomaten", sharedNameCheck: SHARED}));

    expect(result.current.isPreparing).toBe(false);
    expect(result.current.isBlocked).toBe(true);
  });

  test("Öffnen-Hinweise kommen auch mit der Prüfung der Seite ins Protokoll", async () => {
    const {result} = renderCheck(
      productParams({
        name: "Tomaten",
        openingName: "Tomaten",
        sharedNameCheck: SHARED,
      }),
    );

    await cancel(result);

    await waitFor(() => expect(mockLogCreation).toHaveBeenCalledTimes(1));
    expect(loggedKinds()).toEqual([NameHintKind.EXACT_PRODUCT]);
  });
});
