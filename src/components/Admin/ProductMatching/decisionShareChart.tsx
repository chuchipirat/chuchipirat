/**
 * Gestapeltes Balkendiagramm «Entscheid je Hinweis» in Prozent.
 */
import React from "react";
import Card from "@mui/material/Card";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import {useTheme} from "@mui/material/styles";
import {BarChart, barClasses} from "@mui/x-charts/BarChart";

import {HintKindSummary} from "../../Product/CreationLog/summarizeCreationStats";
import {DECISION_SHARE_COLORS} from "./decisionShareColors";
import {toDecisionShareSeries} from "./decisionShareSeries";
import {
  STATISTICS_CHART_EXPLANATION as TEXT_STATISTICS_CHART_EXPLANATION,
  STATISTICS_CHART_TITLE as TEXT_STATISTICS_CHART_TITLE,
} from "../../../constants/text";

/** Höhe je Balken samt Abstand, in Pixeln. */
const BAR_ROW_HEIGHT = 40;
/** Platz für Legende und Prozent-Achse, in Pixeln. */
const CHART_CHROME_HEIGHT = 90;
/**
 * Breite der Achse mit den Namen der Hinweis-Arten, in Pixeln. Reicht für den
 * längsten Namen («Gleicher Name, deaktiviert»), sonst wird er abgeschnitten.
 */
const KIND_AXIS_WIDTH = 180;

/**
 * Formatiert einen Anteil in Prozent für Achse und Tooltip.
 *
 * @param value Anteil 0..100; `null`, wo x-charts keinen Wert hat.
 * @returns Zum Beispiel «25 %».
 */
const formatPercent = (value: number | null): string =>
  value === null ? "" : `${Math.round(value)} %`;

/** Eigenschaften von `DecisionShareChart`. */
type DecisionShareChartProps = {
  /** `byHintKind` aus `summarizeCreationStats`. */
  summaries: HintKindSummary[];
};

/**
 * Zeigt je Hinweis-Art einen Balken aus übernommen, abgebrochen und trotzdem
 * angelegt; ohne Hinweise nichts. Die Zahlen dazu stehen in der Tabelle
 * «Je Hinweis», darum hier nur Anteile.
 *
 * @param props Siehe `DecisionShareChartProps`.
 * @returns Karte mit Diagramm oder `null`.
 */
export const DecisionShareChart = ({summaries}: DecisionShareChartProps) => {
  const theme = useTheme();
  if (summaries.length === 0) return null;

  const {kinds, series} = toDecisionShareSeries(summaries);
  const colors = DECISION_SHARE_COLORS[theme.palette.mode];

  return (
    <Card variant="outlined" sx={{p: 2}}>
      <Stack spacing={1}>
        <Typography variant="h6" component="h2">
          {TEXT_STATISTICS_CHART_TITLE}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {TEXT_STATISTICS_CHART_EXPLANATION}
        </Typography>
        <BarChart
          layout="horizontal"
          height={kinds.length * BAR_ROW_HEIGHT + CHART_CHROME_HEIGHT}
          yAxis={[{scaleType: "band", data: kinds, width: KIND_AXIS_WIDTH}]}
          xAxis={[{min: 0, max: 100, valueFormatter: formatPercent}]}
          series={series.map(({key, label, data}) => ({
            id: key,
            label,
            data,
            stack: "decision",
            color: colors[key],
            valueFormatter: formatPercent,
          }))}
          borderRadius={4}
          // Schmale Fuge zwischen den Segmenten, damit sie auch ohne
          // Farbunterschied getrennt bleiben
          sx={{
            [`& .${barClasses.element}`]: {
              stroke: theme.palette.background.paper,
              strokeWidth: 2,
            },
          }}
        />
      </Stack>
    </Card>
  );
};
