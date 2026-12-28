/**
 * Unit-Tests für die gemeinsame UID-Spalte der Stammdaten-Tabellen.
 */
import {act, renderHook} from "@testing-library/react";

import {matchesUid, useUidColumnVisibility} from "../uidColumn";

const PRODUCT_UID = "3F2A9C41-7d5e-4b7a-9c1d-0e8f6a2b4c5d";

/**
 * Lässt jede Media-Query zutreffen oder nicht.
 *
 * @param isMobile Ob die Breite eines Smartphones simuliert wird.
 */
const mockViewport = (isMobile: boolean) => {
  window.matchMedia = ((query: string) => ({
    matches: isMobile,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
};

afterEach(() => {
  delete (window as Partial<Window>).matchMedia;
});

describe("useUidColumnVisibility", () => {
  test("zeigt die UID auf dem Desktop", () => {
    mockViewport(false);
    const {result} = renderHook(() => useUidColumnVisibility());

    expect(result.current.columnVisibilityModel).toEqual({uid: true});
  });

  test("blendet die UID auf dem Smartphone zuerst aus", () => {
    mockViewport(true);
    const {result} = renderHook(() => useUidColumnVisibility());

    expect(result.current.columnVisibilityModel).toEqual({uid: false});
  });

  test("übernimmt die Wahl der Person", () => {
    mockViewport(true);
    const {result} = renderHook(() => useUidColumnVisibility());

    act(() => {
      result.current.onColumnVisibilityModelChange({uid: true, usable: false});
    });

    expect(result.current.columnVisibilityModel).toEqual({
      uid: true,
      usable: false,
    });
  });
});

describe("matchesUid", () => {
  test("findet die ganze UID", () => {
    expect(matchesUid(PRODUCT_UID, PRODUCT_UID)).toBe(true);
  });

  test("findet einen Teil ab 8 Zeichen, nicht aber mit 7", () => {
    expect(matchesUid(PRODUCT_UID, "3F2A9C41")).toBe(true);
    expect(matchesUid(PRODUCT_UID, "3F2A9C4")).toBe(false);
  });

  test("ignoriert Gross-/Kleinschreibung und Leerzeichen am Rand", () => {
    expect(matchesUid(PRODUCT_UID, "  3f2a9c41-7D5E ")).toBe(true);
  });

  test("zählt Leerzeichen am Rand nicht zur Mindestlänge", () => {
    expect(matchesUid(PRODUCT_UID, " 3F2A9C4 ")).toBe(false);
  });

  test("findet keine fremde UID", () => {
    expect(matchesUid(PRODUCT_UID, "ffffffff-0000")).toBe(false);
  });
});
