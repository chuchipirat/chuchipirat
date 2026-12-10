/**
 * Tests für useItemAliases: laden, von Hand hinzufügen, löschen.
 */
import {act, renderHook, waitFor} from "@testing-library/react";

import {useItemAliases} from "../useItemAliases";
import {AliasProblem} from "../aliasValidation";
import {ItemAliasSource} from "../../Matching/productMatching.types";
import {createEmptyProduct, Product} from "../../product.types";
import {AuthUser} from "../../../Session/authUser.class";

const mockGetAllAliases = jest.fn();
const mockInsertAlias = jest.fn();
const mockDeleteAlias = jest.fn();
const mockGetAllMaterials = jest.fn();
const mockDatabase = {
  itemAliases: {
    getAllAliases: mockGetAllAliases,
    insertAlias: mockInsertAlias,
    deleteAlias: mockDeleteAlias,
  },
  materials: {getAllMaterials: mockGetAllMaterials},
};
jest.mock("../../../Database/DatabaseContext", () => ({
  useDatabase: () => mockDatabase,
}));
const mockCapture = jest.fn();
jest.mock("../../../../utils/errorUtils", () => ({
  captureUnexpectedError: (...args: unknown[]) => mockCapture(...args),
}));

const authUser = {uid: "admin-1"} as AuthUser;
const PRODUCTS: Product[] = [
  {
    ...createEmptyProduct(),
    uid: "p-frischkaese",
    name: "Frischkäse",
    usable: true,
  },
];
const PHILADELPHIA = {
  uid: "alias-1",
  itemType: "product" as const,
  itemUid: "p-frischkaese",
  name: "Philadelphia",
  source: ItemAliasSource.MERGE,
  createdAt: "2026-12-09T10:00:00Z",
};

const renderAliases = async () => {
  const view = renderHook(() => useItemAliases(PRODUCTS, authUser));
  await waitFor(() => expect(view.result.current.isLoading).toBe(false));
  return view;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGetAllAliases.mockResolvedValue([PHILADELPHIA]);
  mockGetAllMaterials.mockResolvedValue([]);
  mockDeleteAlias.mockResolvedValue(undefined);
});

describe("useItemAliases", () => {
  test("lädt Aliasse und Materialien", async () => {
    const {result} = await renderAliases();

    expect(result.current.aliases).toEqual([PHILADELPHIA]);
    expect(mockGetAllMaterials).toHaveBeenCalledWith(false);
    expect(result.current.hasLoadError).toBe(false);
  });

  test("Ladefehler: gemeldet, Flag gesetzt", async () => {
    mockGetAllAliases.mockRejectedValue(new Error("weg"));

    const {result} = await renderAliases();

    expect(result.current.hasLoadError).toBe(true);
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  test("hinzufügen: speichert getrimmt als «von Hand» und nimmt ihn in die Liste", async () => {
    const saved = {
      ...PHILADELPHIA,
      uid: "alias-2",
      name: "Gervais",
      source: ItemAliasSource.MANUAL,
    };
    mockInsertAlias.mockResolvedValue(saved);
    const {result} = await renderAliases();

    let problem: AliasProblem | null = AliasProblem.EMPTY;
    await act(async () => {
      problem = await result.current.addAlias("  Gervais ", "p-frischkaese");
    });

    expect(problem).toBeNull();
    expect(mockInsertAlias).toHaveBeenCalledWith(
      {
        itemType: "product",
        itemUid: "p-frischkaese",
        name: "Gervais",
        source: ItemAliasSource.MANUAL,
      },
      authUser,
    );
    expect(result.current.aliases).toEqual([PHILADELPHIA, saved]);
  });

  test("Problem vor dem Speichern: nichts gespeichert", async () => {
    const {result} = await renderAliases();

    let problem: AliasProblem | null = null;
    await act(async () => {
      problem = await result.current.addAlias("philadelphia", "p-frischkaese");
    });

    expect(problem).toBe(AliasProblem.ALREADY_ALIAS);
    expect(mockInsertAlias).not.toHaveBeenCalled();
  });

  test("DB lehnt ab (23505): «gibt es schon», nicht an Sentry", async () => {
    mockInsertAlias.mockRejectedValue({code: "23505", message: "vergeben"});
    const {result} = await renderAliases();

    let problem: AliasProblem | null = null;
    await act(async () => {
      problem = await result.current.addAlias("Gervais", "p-frischkaese");
    });

    expect(problem).toBe(AliasProblem.ALREADY_ALIAS);
    expect(mockCapture).not.toHaveBeenCalled();
    expect(result.current.hasSaveError).toBe(false);
  });

  test("anderer Fehler beim Speichern: Flag und Sentry", async () => {
    mockInsertAlias.mockRejectedValue(new Error("Netz"));
    const {result} = await renderAliases();

    await act(async () => {
      await result.current.addAlias("Gervais", "p-frischkaese");
    });

    expect(result.current.hasSaveError).toBe(true);
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  test("löschen entfernt ihn aus der Liste", async () => {
    const {result} = await renderAliases();

    await act(() => result.current.deleteAlias("alias-1"));

    expect(mockDeleteAlias).toHaveBeenCalledWith("alias-1");
    expect(result.current.aliases).toEqual([]);
  });

  test("Löschen scheitert: Alias bleibt, Flag gesetzt", async () => {
    mockDeleteAlias.mockRejectedValue(new Error("Netz"));
    const {result} = await renderAliases();

    await act(() => result.current.deleteAlias("alias-1"));

    expect(result.current.aliases).toEqual([PHILADELPHIA]);
    expect(result.current.hasSaveError).toBe(true);
  });
});
