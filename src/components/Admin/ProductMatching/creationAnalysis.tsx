/**
 * Inhalt des Tabs «Auswertung»: Kennzahlen, Diagramm und Tabellen.
 */
import React, {useMemo} from "react";
import Stack from "@mui/material/Stack";

import {
  CreationStatsFilter,
  summarizeCreationStats,
} from "../../Product/CreationLog/summarizeCreationStats";
import {CreationStatisticsTables} from "./creationStatisticsTables";
import {CreationStatisticsTiles} from "./creationStatisticsTiles";
import {DecisionShareChart} from "./decisionShareChart";
import {StatisticsContent} from "./statisticsContent";
import {UseCreationStatisticsReturn} from "./useCreationStatistics";
import {
  STATISTICS_EMPTY as TEXT_STATISTICS_EMPTY,
  STATISTICS_LOAD_ERROR as TEXT_STATISTICS_LOAD_ERROR,
} from "../../../constants/text";

/** Eigenschaften von `CreationAnalysis`. */
type CreationAnalysisProps = {
  /** Geladene Gruppen und Grössen aus `useCreationStatistics`. */
  statistics: UseCreationStatisticsReturn;
  /** Gewählte Liste und Herkunft. */
  filter: CreationStatsFilter;
};

/**
 * Rechnet die Zusammenfassung mit dem Filter und zeigt sie.
 *
 * @param props Siehe `CreationAnalysisProps`.
 * @returns Kennzahlen, Diagramm und Tabellen oder einen der Zustände.
 */
export const CreationAnalysis = ({
  statistics,
  filter,
}: CreationAnalysisProps) => {
  const summary = useMemo(
    () => summarizeCreationStats(statistics.groups, filter),
    [statistics.groups, filter],
  );

  return (
    <StatisticsContent
      isLoading={statistics.isLoading}
      hasLoadError={statistics.hasLoadError}
      isEmpty={summary.totals.total === 0}
      loadErrorText={TEXT_STATISTICS_LOAD_ERROR}
      emptyText={TEXT_STATISTICS_EMPTY}
    >
      <Stack spacing={4}>
        <CreationStatisticsTiles summary={summary} sizes={statistics.sizes} />
        <DecisionShareChart summaries={summary.byHintKind} />
        <CreationStatisticsTables summary={summary} />
      </Stack>
    </StatisticsContent>
  );
};
