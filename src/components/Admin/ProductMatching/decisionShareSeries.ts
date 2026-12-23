/**
 * Daten für das Diagramm «Entscheid je Hinweis»: je Hinweis-Art die Anteile
 * der drei Entscheide in Prozent.
 */
import {
  HintKindSummary,
  shareOf,
} from "../../Product/CreationLog/summarizeCreationStats";
import {
  RULE_TESTER_HINT_KIND as TEXT_RULE_TESTER_HINT_KIND,
  STATISTICS_CHART_CANCELLED as TEXT_STATISTICS_CHART_CANCELLED,
  STATISTICS_CHART_CREATED as TEXT_STATISTICS_CHART_CREATED,
  STATISTICS_CHART_TAKEN as TEXT_STATISTICS_CHART_TAKEN,
} from "../../../constants/text";

/** Entscheide im Diagramm, in Stapel-Reihenfolge. */
export type DecisionShareKey = "created" | "suggestionTaken" | "cancelled";

/** Ein Stapel-Segment über alle Hinweis-Arten. */
export type DecisionShareSeries = {
  key: DecisionShareKey;
  label: string;
  /** Anteil in Prozent (0..100), je Hinweis-Art in der Reihenfolge von `kinds`. */
  data: number[];
};

/** Achse und Segmente des Diagramms. */
export type DecisionShareChartData = {
  /** Namen der Hinweis-Arten, ein Balken je Art. */
  kinds: string[];
  series: DecisionShareSeries[];
};

// Übernommen zuerst: Der Erfolg der Hinweise steht so links an der Achse und
// lässt sich zwischen den Balken direkt vergleichen
const SEGMENTS: {key: DecisionShareKey; label: string}[] = [
  {key: "suggestionTaken", label: TEXT_STATISTICS_CHART_TAKEN},
  {key: "cancelled", label: TEXT_STATISTICS_CHART_CANCELLED},
  {key: "created", label: TEXT_STATISTICS_CHART_CREATED},
];

/**
 * Rechnet je Hinweis-Art die Anteile der drei Entscheide aus.
 *
 * @param summaries `byHintKind` aus `summarizeCreationStats`; jede Art hat
 *   mindestens einen Vorgang.
 * @returns Achse und drei Segmente; je Balken ergeben sie zusammen 100.
 * @example
 * toDecisionShareSeries(summary.byHintKind).series[0].data // [25, 60]
 */
export const toDecisionShareSeries = (
  summaries: HintKindSummary[],
): DecisionShareChartData => ({
  kinds: summaries.map(({kind}) => TEXT_RULE_TESTER_HINT_KIND[kind]),
  series: SEGMENTS.map(({key, label}) => ({
    key,
    label,
    data: summaries.map(
      ({counts}) => (shareOf(counts[key], counts.total) ?? 0) * 100,
    ),
  })),
});
