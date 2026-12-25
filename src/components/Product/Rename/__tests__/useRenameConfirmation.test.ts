/**
 * Tests für useRenameConfirmation: Speichern mit Rückfrage und Aliassen für
 * die behaltenen alten Namen.
 */
import {act, renderHook} from "@testing-library/react";

import {
  useRenameConfirmation,
  UseRenameConfirmationParams,
} from "../useRenameConfirmation";
import {AuthUser} from "../../../Session/authUser.class";
import {ItemAliasSource} from "../../Matching/productMatching.types";

const mockInsertAlias = jest.fn();
const mockDatabase = {itemAliases: {insertAlias: mockInsertAlias}};
jest.mock("../../../Database/DatabaseContext", () => ({
  useDatabase: () => mockDatabase,
}));
const mockCapture = jest.fn();
jest.mock("../../../../utils/errorUtils", () => ({
  captureUnexpectedError: (...args: unknown[]) => mockCapture(...args),
}));

const authUser = {uid: "admin-1"} as AuthUser;
const SNAPSHOT = [
  {uid: "p-1", name: "Zimt, gemahlen"},
  {uid: "p-2", name: "Tomatem"},
];

const renderConfirmation = (
  overrides: Partial<UseRenameConfirmationParams> = {},
) => {
  const saveChanges = jest.fn().mockResolvedValue(true);
  const onAliasesSkipped = jest.fn();
  const params: UseRenameConfirmationParams = {
    itemType: "product",
    authUser,
    getSnapshot: () => SNAPSHOT,
    getChangedItems: () => [
      {uid: "p-1", name: "Zimt"},
      {uid: "p-2", name: "Tomaten"},
    ],
    saveChanges,
    onAliasesSkipped,
    ...overrides,
  };
  const view = renderHook(() => useRenameConfirmation(params));
  return {...view, saveChanges, onAliasesSkipped};
};

beforeEach(() => {
  jest.clearAllMocks();
  mockInsertAlias.mockResolvedValue({});
});

describe("useRenameConfirmation", () => {
  test("ohne Umbenennung wird direkt gespeichert, ohne Rückfrage", async () => {
    const {result, saveChanges} = renderConfirmation({
      getChangedItems: () => [{uid: "p-1", name: "Zimt, gemahlen"}],
    });

    await act(() => result.current.requestSave());

    expect(saveChanges).toHaveBeenCalledTimes(1);
    expect(result.current.pendingRenames).toEqual([]);
  });

  test("mit Umbenennung erst fragen, noch nicht speichern", async () => {
    const {result, saveChanges} = renderConfirmation();

    await act(() => result.current.requestSave());

    expect(saveChanges).not.toHaveBeenCalled();
    expect(result.current.pendingRenames).toHaveLength(2);
  });

  test("Bestätigen speichert, dann Aliasse nur für die behaltenen", async () => {
    const {result, saveChanges} = renderConfirmation();
    await act(() => result.current.requestSave());

    await act(() => result.current.confirm(["p-1"]));

    expect(saveChanges).toHaveBeenCalledTimes(1);
    expect(mockInsertAlias).toHaveBeenCalledTimes(1);
    expect(mockInsertAlias).toHaveBeenCalledWith(
      {
        itemType: "product",
        itemUid: "p-1",
        name: "Zimt, gemahlen",
        source: ItemAliasSource.RENAME,
      },
      authUser,
    );
    expect(result.current.pendingRenames).toEqual([]);
  });

  test("schlägt das Speichern fehl, entsteht kein Alias", async () => {
    const {result} = renderConfirmation({
      saveChanges: jest.fn().mockResolvedValue(false),
    });
    await act(() => result.current.requestSave());

    await act(() => result.current.confirm(["p-1", "p-2"]));

    expect(mockInsertAlias).not.toHaveBeenCalled();
  });

  test("vergebener Name: gemeldet, nicht an Sentry, die anderen gehen weiter", async () => {
    mockInsertAlias
      .mockRejectedValueOnce({code: "23505", message: "Name vergeben"})
      .mockResolvedValueOnce({});
    const {result, onAliasesSkipped} = renderConfirmation();
    await act(() => result.current.requestSave());

    await act(() => result.current.confirm(["p-1", "p-2"]));

    expect(mockInsertAlias).toHaveBeenCalledTimes(2);
    expect(onAliasesSkipped).toHaveBeenCalledWith(["Zimt, gemahlen"]);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  test("anderer Fehler: gemeldet und an Sentry", async () => {
    mockInsertAlias.mockRejectedValue(new Error("Netzwerk"));
    const {result, onAliasesSkipped} = renderConfirmation();
    await act(() => result.current.requestSave());

    await act(() => result.current.confirm(["p-1"]));

    expect(onAliasesSkipped).toHaveBeenCalledWith(["Zimt, gemahlen"]);
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  test("Abbrechen: nichts gespeichert, keine Rückfrage mehr", async () => {
    const {result, saveChanges} = renderConfirmation();
    await act(() => result.current.requestSave());

    act(() => result.current.cancel());

    expect(saveChanges).not.toHaveBeenCalled();
    expect(result.current.pendingRenames).toEqual([]);
  });
});
