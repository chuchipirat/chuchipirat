/**
 * Admin-Seite «Produkterkennung»: Wirken die Hinweise beim Anlegen? Und was
 * haben die Admins entschieden?
 */
import React, {useState} from "react";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";

import {PageTitle} from "../../Shared/pageTitle";
import {SYSTEM_BREADCRUMB} from "../system";
import {useCustomStyles} from "../../../constants/styles";
import {CreationStatsFilter} from "../../Product/CreationLog/summarizeCreationStats";
import {CreationAnalysis} from "./creationAnalysis";
import {DecisionLogTab} from "./decisionLogTab";
import {StatisticsFilterBar} from "./statisticsFilterBar";
import {DEFAULT_STATISTICS_PERIOD, StatisticsPeriod} from "./statisticsPeriod";
import {useCreationStatistics} from "./useCreationStatistics";
import {
  PRODUCT_MATCHING_STATISTICS as TEXT_PRODUCT_MATCHING_STATISTICS,
  PRODUCT_MATCHING_STATISTICS_DESCRIPTION as TEXT_PRODUCT_MATCHING_STATISTICS_DESCRIPTION,
  STATISTICS_TAB_ANALYSIS as TEXT_STATISTICS_TAB_ANALYSIS,
  STATISTICS_TAB_HISTORY as TEXT_STATISTICS_TAB_HISTORY,
} from "../../../constants/text";

/** Tabs der Seite. */
export enum StatisticsTab {
  ANALYSIS = "analysis",
  HISTORY = "history",
}

/** Filter beim Öffnen: beide Listen, ohne Admin-Seiten (Admins kennen die Regeln). */
const DEFAULT_FILTER: CreationStatsFilter = {
  includeAdminOrigin: false,
  itemType: null,
};

/**
 * Zeigt Tabs, Filter und den Inhalt des offenen Tabs.
 *
 * Der Zeitraum gilt für beide Tabs. Die Auswertung lädt die Seite selbst,
 * damit sie beim Zurückwechseln nicht neu lädt; die Historie lädt erst, wenn
 * ihr Tab offen ist. Liste und Herkunft rechnen nur neu und gibt es nur in
 * der Auswertung (alle Entscheide der Historie stammen von Admins).
 *
 * @returns Seite.
 */
export const ProductMatchingStatisticsPage = () => {
  const classes = useCustomStyles();
  const [tab, setTab] = useState<StatisticsTab>(StatisticsTab.ANALYSIS);
  const [period, setPeriod] = useState<StatisticsPeriod>(
    DEFAULT_STATISTICS_PERIOD,
  );
  const [filter, setFilter] = useState<CreationStatsFilter>(DEFAULT_FILTER);
  const statistics = useCreationStatistics(period);
  const isAnalysis = tab === StatisticsTab.ANALYSIS;

  return (
    <>
      <PageTitle
        title={TEXT_PRODUCT_MATCHING_STATISTICS}
        subTitle={TEXT_PRODUCT_MATCHING_STATISTICS_DESCRIPTION}
        breadcrumbs={[SYSTEM_BREADCRUMB]}
      />
      <Container sx={classes.container} component="main" maxWidth="lg">
        <Stack spacing={3}>
          <Tabs
            value={tab}
            onChange={(_event, value: StatisticsTab) => setTab(value)}
            variant="fullWidth"
          >
            <Tab
              value={StatisticsTab.ANALYSIS}
              label={TEXT_STATISTICS_TAB_ANALYSIS}
            />
            <Tab
              value={StatisticsTab.HISTORY}
              label={TEXT_STATISTICS_TAB_HISTORY}
            />
          </Tabs>
          <StatisticsFilterBar
            period={period}
            filter={filter}
            onPeriodChange={setPeriod}
            onFilterChange={setFilter}
            showCountFilters={isAnalysis}
          />
          {isAnalysis ? (
            <CreationAnalysis statistics={statistics} filter={filter} />
          ) : (
            <DecisionLogTab period={period} />
          )}
        </Stack>
      </Container>
    </>
  );
};
