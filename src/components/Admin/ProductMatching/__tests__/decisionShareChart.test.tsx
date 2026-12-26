/**
 * Tests für DecisionShareChart: gestapelt, in Prozent, Farbe je Entscheid und
 * Modus, ohne Hinweise kein Diagramm.
 */
import React from "react";
import {render, screen} from "@testing-library/react";
import {createTheme, ThemeProvider} from "@mui/material/styles";
import type {BarChartProps} from "@mui/x-charts/BarChart";

import {NameHintKind} from "../../../Product/Matching/nameHint.types";
import {
  emptyCounts,
  HintKindSummary,
} from "../../../Product/CreationLog/summarizeCreationStats";
import {DECISION_SHARE_COLORS} from "../decisionShareColors";

const mockBarChart = vi.fn();
vi.mock("@mui/x-charts/BarChart", async () => ({
  ...(await vi.importActual<typeof import("@mui/x-charts/BarChart")>(
    "@mui/x-charts/BarChart",
  )),
  BarChart: (props: BarChartProps) => {
    mockBarChart(props);
    return <div data-testid="bar-chart" />;
  },
}));

import {DecisionShareChart} from "../decisionShareChart";

const SUMMARIES: HintKindSummary[] = [
  {
    kind: NameHintKind.BRAND,
    counts: {...emptyCounts(), total: 4, suggestionTaken: 1, cancelled: 3},
  },
];

/** Props des zuletzt gerenderten Diagramms. */
const chartProps = (): BarChartProps =>
  mockBarChart.mock.calls[mockBarChart.mock.calls.length - 1][0];

const renderInMode = (mode: "light" | "dark") =>
  render(
    <ThemeProvider theme={createTheme({palette: {mode}})}>
      <DecisionShareChart summaries={SUMMARIES} />
    </ThemeProvider>,
  );

beforeEach(() => vi.clearAllMocks());

describe("DecisionShareChart", () => {
  test("zeigt Titel und ein liegendes, gestapeltes Diagramm", () => {
    renderInMode("light");

    expect(
      screen.getByRole("heading", {name: "Entscheid je Hinweis"}),
    ).toBeInTheDocument();
    expect(chartProps().layout).toBe("horizontal");
    expect(chartProps().series.map((series) => series.stack)).toEqual([
      "decision",
      "decision",
      "decision",
    ]);
  });

  test("Achse mit den Hinweis-Arten, Werte von 0 bis 100", () => {
    renderInMode("light");

    expect(chartProps().yAxis?.[0]).toEqual(
      expect.objectContaining({scaleType: "band", data: ["Marke"]}),
    );
    expect(chartProps().xAxis?.[0]).toEqual(
      expect.objectContaining({min: 0, max: 100}),
    );
  });

  test("Werte im Tooltip als gerundete Prozent", () => {
    renderInMode("light");

    const [taken] = chartProps().series;
    const formatter = taken.valueFormatter as (value: number | null) => string;
    expect(formatter(24.6)).toBe("25 %");
  });

  test.each(["light", "dark"] as const)(
    "Farbe je Entscheid im Modus %s",
    (mode) => {
      renderInMode(mode);

      expect(
        chartProps().series.map((series) => [series.id, series.color]),
      ).toEqual([
        ["suggestionTaken", DECISION_SHARE_COLORS[mode].suggestionTaken],
        ["cancelled", DECISION_SHARE_COLORS[mode].cancelled],
        ["created", DECISION_SHARE_COLORS[mode].created],
      ]);
    },
  );

  test("die Modi haben eigene Farben", () => {
    expect(DECISION_SHARE_COLORS.dark).not.toEqual(DECISION_SHARE_COLORS.light);
  });

  test("ohne Hinweise kein Diagramm", () => {
    const {container} = render(<DecisionShareChart summaries={[]} />);

    expect(container).toBeEmptyDOMElement();
    expect(mockBarChart).not.toHaveBeenCalled();
  });
});
