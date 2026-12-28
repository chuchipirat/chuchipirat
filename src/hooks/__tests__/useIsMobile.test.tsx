/**
 * Unit-Tests für den useIsMobile-Hook.
 *
 * Testet die Grenze zwischen Handy und Tablet, den Wechsel der Breite und
 * dass die Grenze aus dem Theme kommt.
 */
import React from "react";
import {act, renderHook} from "@testing-library/react";
import {createTheme, ThemeProvider} from "@mui/material/styles";

import {
  mockViewportWidth,
  resetViewportWidth,
} from "../../test/__mocks__/viewport.mock";
import {useIsMobile} from "../useIsMobile";

describe("useIsMobile", () => {
  afterEach(() => {
    resetViewportWidth();
  });

  test.each([
    {width: 360, expected: true},
    {width: 599, expected: true},
    {width: 600, expected: false},
    {width: 768, expected: false},
    {width: 1440, expected: false},
  ])("liefert bei $width px $expected", ({width, expected}) => {
    mockViewportWidth(width);

    const {result} = renderHook(() => useIsMobile());

    expect(result.current).toBe(expected);
  });

  test("ist false, wenn der Browser matchMedia nicht kennt", () => {
    const {result} = renderHook(() => useIsMobile());

    expect(result.current).toBe(false);
  });

  test("reagiert, wenn das Handy gedreht wird", () => {
    mockViewportWidth(390);
    const {result} = renderHook(() => useIsMobile());
    expect(result.current).toBe(true);

    act(() => mockViewportWidth(844));
    expect(result.current).toBe(false);

    act(() => mockViewportWidth(390));
    expect(result.current).toBe(true);
  });

  test("übernimmt die Grenze aus dem Theme", () => {
    const theme = createTheme({
      breakpoints: {values: {xs: 0, sm: 400, md: 900, lg: 1200, xl: 1536}},
    });
    mockViewportWidth(500);

    const {result} = renderHook(() => useIsMobile(), {
      wrapper: ({children}: {children: React.ReactNode}) => (
        <ThemeProvider theme={theme}>{children}</ThemeProvider>
      ),
    });

    expect(result.current).toBe(false);
  });
});
