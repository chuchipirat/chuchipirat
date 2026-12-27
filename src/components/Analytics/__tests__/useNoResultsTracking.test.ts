/**
 * Unit-Tests für useNoResultsTracking: Gemeldet wird nur der Begriff, bei dem
 * die Person stehen bleibt, nicht die Zwischenstände beim Tippen.
 */
import {act, renderHook} from "@testing-library/react";

import {AnalyticsEvent} from "../analyticsEvents";
import {useNoResultsTracking} from "../useNoResultsTracking";

const mockTrackEvent = vi.fn();
vi.mock("../analyticsService", () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}));

const SETTLED_MS = 3000;

const renderTracking = (searchString = "") => {
  const view = renderHook(
    (props: {searchString: string; hasNoResults: boolean}) =>
      useNoResultsTracking({...props, source: "product"}),
    {initialProps: {searchString, hasNoResults: true}},
  );
  return {
    update: (text: string, hasNoResults = true) =>
      view.rerender({searchString: text, hasNoResults}),
    blur: () => act(() => view.result.current.onSearchFieldBlur()),
  };
};

const advance = (milliseconds: number) =>
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });

const reportedTerms = () =>
  mockTrackEvent.mock.calls.map(([, eventData]) => eventData.searchTerm);

beforeEach(() => {
  vi.useFakeTimers();
  mockTrackEvent.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useNoResultsTracking", () => {
  test("meldet nach der Pause nur den letzten Begriff, ohne Zwischenstände", () => {
    const {update} = renderTracking();
    ["Qui", "Quin", "Quinoa "].forEach((text) => {
      update(text);
      advance(SETTLED_MS - 1);
    });
    expect(mockTrackEvent).not.toHaveBeenCalled();

    advance(1);
    expect(mockTrackEvent.mock.calls).toEqual([
      [
        AnalyticsEvent.SEARCH_NO_RESULTS,
        {source: "product", searchTerm: "Quinoa"},
      ],
    ]);
  });

  test("meldet beim Verlassen des Felds sofort und nach der Pause nicht nochmals", () => {
    const {update, blur} = renderTracking();
    update("Quinoa");
    blur();
    expect(reportedTerms()).toEqual(["Quinoa"]);

    advance(SETTLED_MS);
    blur();
    expect(reportedTerms()).toEqual(["Quinoa"]);
  });

  test("meldet nach dem Verlassen erst, wenn «keine Treffer» feststeht", () => {
    const {update, blur} = renderTracking();
    update("Quinoa", false);
    blur();
    expect(mockTrackEvent).not.toHaveBeenCalled();

    update("Quinoa", true);
    expect(reportedTerms()).toEqual(["Quinoa"]);
  });

  test("weitertippen nach dem Verlassen meldet wieder erst den fertigen Begriff", () => {
    const {update, blur} = renderTracking();
    update("Quin");
    blur();
    update("Quino");
    advance(500);
    update("Quinoa");
    blur();

    expect(reportedTerms()).toEqual(["Quin", "Quinoa"]);
  });

  test("meldet nichts bei Treffern oder leerem Feld", () => {
    const {update, blur} = renderTracking();
    update("Reis", false);
    blur();
    advance(SETTLED_MS);
    update("   ");
    blur();
    advance(SETTLED_MS);

    expect(mockTrackEvent).not.toHaveBeenCalled();
  });

  test("ein beim Einhängen vorhandener Begriff wird nicht erneut gemeldet", () => {
    const {blur} = renderTracking("Quinoa");
    blur();
    advance(SETTLED_MS);

    expect(mockTrackEvent).not.toHaveBeenCalled();
  });
});
