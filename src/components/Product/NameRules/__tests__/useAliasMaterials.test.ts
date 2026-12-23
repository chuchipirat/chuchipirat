/**
 * Tests für useAliasMaterials: lädt die Materialien einmal, ein Fehler geht an
 * Sentry und sperrt nichts.
 */
import {renderHook, waitFor} from "@testing-library/react";

import {createEmptyMaterial, Material} from "../../../Material/material.types";

const mockGetAllMaterials = jest.fn();
// Stabile Instanz wie im echten Context
const mockDatabase = {materials: {getAllMaterials: mockGetAllMaterials}};
jest.mock("../../../Database/DatabaseContext", () => ({
  useDatabase: () => mockDatabase,
}));

const mockCaptureException = jest.fn();
jest.mock("@sentry/react", () => ({
  captureException: (...args: unknown[]) => mockCaptureException(...args),
}));

import {useAliasMaterials} from "../useAliasMaterials";

const ALUFOLIE: Material = {
  ...createEmptyMaterial(),
  uid: "m-alufolie",
  name: "Alufolie",
  usable: true,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGetAllMaterials.mockResolvedValue([ALUFOLIE]);
});

describe("useAliasMaterials", () => {
  test("lädt beim Einhängen alle Materialien, auch deaktivierte", async () => {
    const {result} = renderHook(() => useAliasMaterials());

    await waitFor(() => expect(result.current.materials).toEqual([ALUFOLIE]));
    // `false` = deaktivierte nicht ausfiltern; auch ihre Aliasse brauchen ein Ziel
    expect(mockGetAllMaterials).toHaveBeenCalledWith(false);
    expect(result.current.hasLoadError).toBe(false);
  });

  test("lädt bei einem neuen Render nicht nochmals", async () => {
    const {result, rerender} = renderHook(() => useAliasMaterials());
    await waitFor(() => expect(result.current.materials).toHaveLength(1));

    rerender();

    expect(mockGetAllMaterials).toHaveBeenCalledTimes(1);
  });

  test("ein Ladefehler setzt hasLoadError und geht an Sentry", async () => {
    mockGetAllMaterials.mockRejectedValueOnce(new Error("kaputt"));

    const {result} = renderHook(() => useAliasMaterials());

    await waitFor(() => expect(result.current.hasLoadError).toBe(true));
    expect(result.current.materials).toEqual([]);
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });
});
