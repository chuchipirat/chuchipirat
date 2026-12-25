/**
 * Unit-Tests für useReferenceCounts: Laden, Fehler und Merken je UID.
 */
import {renderHook, waitFor} from "@testing-library/react";
import * as Sentry from "@sentry/react";

const mockWhereUsed = jest.fn();

// Stabile Instanz wie im echten Context, sonst läuft der Effect
// (database ist Abhängigkeit) nach jedem Rendern erneut.
const mockDatabase = {adminOps: {whereUsed: mockWhereUsed}};
jest.mock("../../Database/DatabaseContext", () => ({
  useDatabase: () => mockDatabase,
}));

jest.mock("@sentry/react", () => ({captureException: jest.fn()}));

import {useReferenceCounts} from "../useReferenceCounts";

/** Liefert eine Fundstellenliste mit `count` Einträgen. */
const entries = (count: number) =>
  [...Array(count).keys()].map((index) => ({id: `entry-${index}`}));

describe("useReferenceCounts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("zeigt zuerst «loading», danach die Anzahl je UID", async () => {
    mockWhereUsed.mockImplementation((itemUid: string) =>
      Promise.resolve(entries(itemUid === "uid-a" ? 3 : 0)),
    );

    const {result} = renderHook(() =>
      useReferenceCounts(["uid-a", "uid-b"], "product"),
    );

    expect(result.current("uid-a")).toEqual({status: "loading"});
    await waitFor(() =>
      expect(result.current("uid-a")).toEqual({status: "loaded", count: 3}),
    );
    expect(result.current("uid-b")).toEqual({status: "loaded", count: 0});
    expect(mockWhereUsed).toHaveBeenCalledWith("uid-a", "product");
    expect(mockWhereUsed).toHaveBeenCalledWith("uid-b", "product");
  });

  test("Fehler ergibt «failed» und geht an Sentry", async () => {
    mockWhereUsed.mockRejectedValue({code: "XX000", message: "internal error"});

    const {result} = renderHook(() =>
      useReferenceCounts(["uid-a"], "material"),
    );

    await waitFor(() =>
      expect(result.current("uid-a")).toEqual({status: "failed"}),
    );
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });

  test("vorübergehender Netzfehler ergibt «failed», ohne Sentry", async () => {
    mockWhereUsed.mockRejectedValue(new TypeError("Failed to fetch"));

    const {result} = renderHook(() => useReferenceCounts(["uid-a"], "product"));

    await waitFor(() =>
      expect(result.current("uid-a")).toEqual({status: "failed"}),
    );
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("Tauschen der Reihenfolge fragt nicht erneut ab", async () => {
    mockWhereUsed.mockResolvedValue(entries(2));

    const {result, rerender} = renderHook(
      ({itemUids}) => useReferenceCounts(itemUids, "product"),
      {initialProps: {itemUids: ["uid-a", "uid-b"]}},
    );
    await waitFor(() =>
      expect(result.current("uid-b")).toEqual({status: "loaded", count: 2}),
    );

    rerender({itemUids: ["uid-b", "uid-a"]});

    expect(result.current("uid-a")).toEqual({status: "loaded", count: 2});
    expect(mockWhereUsed).toHaveBeenCalledTimes(2);
  });

  test("leere UID wird nicht abgefragt", async () => {
    mockWhereUsed.mockResolvedValue(entries(1));

    const {result} = renderHook(() =>
      useReferenceCounts(["uid-a", ""], "product"),
    );

    await waitFor(() =>
      expect(result.current("uid-a")).toEqual({status: "loaded", count: 1}),
    );
    expect(mockWhereUsed).toHaveBeenCalledTimes(1);
  });
});
