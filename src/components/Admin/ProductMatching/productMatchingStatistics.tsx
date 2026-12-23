/**
 * Admin-Seite «Produkterkennung»: Wirken die Hinweise beim Anlegen?
 */
import React, {useMemo, useState} from "react";
import {
  Alert,
  Box,
  CircularProgress,
  Container,
  Stack,
  Typography,
} from "@mui/material";

import {PageTitle} from "../../Shared/pageTitle";
import {SYSTEM_BREADCRUMB} from "../system";
import {useCustomStyles} from "../../../constants/styles";
import {
  CreationStatsFilter,
  summarizeCreationStats,
} from "../../Product/CreationLog/summarizeCreationStats";
import {CreationStatisticsTables} from "./creationStatisticsTables";
import {DecisionShareChart} from "./decisionShareChart";
import {CreationStatisticsTiles} from "./creationStatisticsTiles";
import {StatisticsFilterBar} from "./statisticsFilterBar";
import {DEFAULT_STATISTICS_PERIOD, StatisticsPeriod} from "./statisticsPeriod";
import {useCreationStatistics} from "./useCreationStatistics";
import {
  PRODUCT_MATCHING_STATISTICS as TEXT_PRODUCT_MATCHING_STATISTICS,
  PRODUCT_MATCHING_STATISTICS_DESCRIPTION as TEXT_PRODUCT_MATCHING_STATISTICS_DESCRIPTION,
  STATISTICS_EMPTY as TEXT_STATISTICS_EMPTY,
  STATISTICS_LOAD_ERROR as TEXT_STATISTICS_LOAD_ERROR,
} from "../../../constants/text";

/** Filter beim Öffnen: beide Listen, ohne Admin-Seiten (Admins kennen die Regeln). */
const DEFAULT_FILTER: CreationStatsFilter = {
  includeAdminOrigin: false,
  itemType: null,
};

/**
 * Zeigt Filter und Kennzahlen der Auswertung.
 *
 * Nur der Zeitraum lädt neu; Liste und Herkunft rechnen aus den geladenen
 * Gruppen.
 *
 * @returns Seite.
 */
export const ProductMatchingStatisticsPage = () => {
  const classes = useCustomStyles();
  const [period, setPeriod] = useState<StatisticsPeriod>(
    DEFAULT_STATISTICS_PERIOD,
  );
  const [filter, setFilter] = useState<CreationStatsFilter>(DEFAULT_FILTER);
  const statistics = useCreationStatistics(period);
  const summary = useMemo(
    () => summarizeCreationStats(statistics.groups, filter),
    [statistics.groups, filter],
  );

  return (
    <>
      <PageTitle
        title={TEXT_PRODUCT_MATCHING_STATISTICS}
        subTitle={TEXT_PRODUCT_MATCHING_STATISTICS_DESCRIPTION}
        breadcrumbs={[SYSTEM_BREADCRUMB]}
      />
      <Container sx={classes.container} component="main" maxWidth="lg">
        <Stack spacing={3}>
          <StatisticsFilterBar
            period={period}
            filter={filter}
            onPeriodChange={setPeriod}
            onFilterChange={setFilter}
          />
          <StatisticsContent
            isLoading={statistics.isLoading}
            hasLoadError={statistics.hasLoadError}
            isEmpty={summary.totals.total === 0}
          >
            <Stack spacing={4}>
              <CreationStatisticsTiles
                summary={summary}
                sizes={statistics.sizes}
              />
              <DecisionShareChart summaries={summary.byHintKind} />
              <CreationStatisticsTables summary={summary} />
            </Stack>
          </StatisticsContent>
        </Stack>
      </Container>
    </>
  );
};

/** Eigenschaften von `StatisticsContent`. */
type StatisticsContentProps = {
  isLoading: boolean;
  hasLoadError: boolean;
  isEmpty: boolean;
  /** Inhalt, wenn es etwas zu zeigen gibt. */
  children: React.ReactNode;
};

/**
 * Wählt zwischen Laden, Fehler, leerem Zeitraum und Inhalt.
 *
 * @param props Siehe `StatisticsContentProps`.
 * @returns Genau einen der vier Zustände.
 */
const StatisticsContent = ({
  isLoading,
  hasLoadError,
  isEmpty,
  children,
}: StatisticsContentProps) => {
  if (isLoading) {
    return (
      <Box sx={{display: "flex", justifyContent: "center", p: 4}}>
        <CircularProgress />
      </Box>
    );
  }
  if (hasLoadError) {
    return <Alert severity="error">{TEXT_STATISTICS_LOAD_ERROR}</Alert>;
  }
  if (isEmpty) {
    return (
      <Typography color="text.secondary">{TEXT_STATISTICS_EMPTY}</Typography>
    );
  }
  return <>{children}</>;
};
