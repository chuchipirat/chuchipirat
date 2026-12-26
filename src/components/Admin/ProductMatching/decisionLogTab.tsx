/**
 * Tab «Historie»: Entscheide der Admins im gewählten Zeitraum.
 */
import React from "react";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";

import {StatisticsTable} from "./statisticsTable";
import {StatisticsContent} from "./statisticsContent";
import {toDecisionLogRows} from "./decisionLogRows";
import {DECISION_LOG_LIMIT, useDecisionLogs} from "./useDecisionLogs";
import {StatisticsPeriod} from "./statisticsPeriod";
import {
  DECISION_LOG_COLUMN_DATE as TEXT_DECISION_LOG_COLUMN_DATE,
  DECISION_LOG_COLUMN_DETAILS as TEXT_DECISION_LOG_COLUMN_DETAILS,
  DECISION_LOG_COLUMN_EVENT as TEXT_DECISION_LOG_COLUMN_EVENT,
  DECISION_LOG_COLUMN_ITEM as TEXT_DECISION_LOG_COLUMN_ITEM,
  DECISION_LOG_COLUMN_LIST as TEXT_DECISION_LOG_COLUMN_LIST,
  DECISION_LOG_EMPTY as TEXT_DECISION_LOG_EMPTY,
  DECISION_LOG_EXPLANATION as TEXT_DECISION_LOG_EXPLANATION,
  DECISION_LOG_HAS_MORE as TEXT_DECISION_LOG_HAS_MORE,
  DECISION_LOG_LOAD_ERROR as TEXT_DECISION_LOG_LOAD_ERROR,
  DECISION_LOG_TITLE as TEXT_DECISION_LOG_TITLE,
} from "../../../constants/text";

const DECISION_LOG_COLUMNS = [
  TEXT_DECISION_LOG_COLUMN_DATE,
  TEXT_DECISION_LOG_COLUMN_EVENT,
  TEXT_DECISION_LOG_COLUMN_LIST,
  TEXT_DECISION_LOG_COLUMN_ITEM,
  TEXT_DECISION_LOG_COLUMN_DETAILS,
];

/** Eigenschaften von `DecisionLogTab`. */
type DecisionLogTabProps = {
  /** Gewählter Zeitraum, gleich wie in der Auswertung. */
  period: StatisticsPeriod;
};

/**
 * Lädt und zeigt die Historie. Wird erst eingehängt, wenn der Tab offen ist,
 * darum lädt die Seite die Historie nicht auf Vorrat.
 *
 * @param props Siehe `DecisionLogTabProps`.
 * @returns Tabelle mit Hinweis, falls es mehr Entscheide gibt.
 */
export const DecisionLogTab = ({period}: DecisionLogTabProps) => {
  const history = useDecisionLogs(period);

  return (
    <StatisticsContent
      isLoading={history.isLoading}
      hasLoadError={history.hasLoadError}
      isEmpty={history.logs.length === 0}
      loadErrorText={TEXT_DECISION_LOG_LOAD_ERROR}
      emptyText={TEXT_DECISION_LOG_EMPTY}
    >
      <Stack spacing={2}>
        <StatisticsTable
          title={TEXT_DECISION_LOG_TITLE}
          explanation={TEXT_DECISION_LOG_EXPLANATION}
          columns={DECISION_LOG_COLUMNS}
          rows={toDecisionLogRows(history.logs)}
          hasNumberColumns={false}
        />
        {history.hasMore && (
          <Alert severity="info">
            {TEXT_DECISION_LOG_HAS_MORE(DECISION_LOG_LIMIT)}
          </Alert>
        )}
      </Stack>
    </StatisticsContent>
  );
};
