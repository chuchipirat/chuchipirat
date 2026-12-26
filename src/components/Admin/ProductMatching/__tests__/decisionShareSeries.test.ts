/**
 * Tests für toDecisionShareSeries: Anteile je Hinweis-Art in Prozent, feste
 * Reihenfolge der Segmente.
 */
import {NameHintKind} from "../../../Product/Matching/nameHint.types";
import {
  DecisionCounts,
  emptyCounts,
} from "../../../Product/CreationLog/summarizeCreationStats";
import {toDecisionShareSeries} from "../decisionShareSeries";

const counts = (overrides: Partial<DecisionCounts>): DecisionCounts => ({
  ...emptyCounts(),
  ...overrides,
});

const DATA = toDecisionShareSeries([
  {
    kind: NameHintKind.SIMILAR_PRODUCT,
    counts: counts({total: 20, created: 10, suggestionTaken: 6, cancelled: 4}),
  },
  {
    kind: NameHintKind.BRAND,
    counts: counts({total: 4, created: 0, suggestionTaken: 1, cancelled: 3}),
  },
]);

describe("toDecisionShareSeries", () => {
  test("ein Balken je Hinweis-Art, mit Namen und in gleicher Reihenfolge", () => {
    expect(DATA.kinds).toEqual(["Ähnliche Produkte", "Marke"]);
  });

  test("Segmente: übernommen, abgebrochen, trotzdem angelegt", () => {
    expect(DATA.series.map((series) => series.key)).toEqual([
      "suggestionTaken",
      "cancelled",
      "created",
    ]);
    expect(DATA.series.map((series) => series.label)).toEqual([
      "Vorschlag übernommen",
      "Abgebrochen",
      "Trotzdem angelegt",
    ]);
  });

  test("Anteile in Prozent je Hinweis-Art", () => {
    expect(DATA.series.map((series) => series.data)).toEqual([
      [30, 25],
      [20, 75],
      [50, 0],
    ]);
  });

  test("je Balken ergeben die Segmente zusammen 100", () => {
    DATA.kinds.forEach((_kind, kindIndex) => {
      const sum = DATA.series.reduce(
        (total, series) => total + series.data[kindIndex],
        0,
      );
      expect(sum).toBeCloseTo(100);
    });
  });

  test("ohne Hinweise keine Balken", () => {
    expect(toDecisionShareSeries([])).toEqual({
      kinds: [],
      series: [
        expect.objectContaining({data: []}),
        expect.objectContaining({data: []}),
        expect.objectContaining({data: []}),
      ],
    });
  });
});
