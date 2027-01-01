/**
 * Die beiden Tabellen der Auswertung: je Hinweis und je Regelversion.
 */
import React from "react";
import Stack from "@mui/material/Stack";

import {CreationSummary} from "../../Product/CreationLog/summarizeCreationStats";
import {StatisticsTable} from "./statisticsTable";
import {toHintKindRows, toRulesVersionRows} from "./statisticsTableRows";
import {
  STATISTICS_COLUMN_CANCELLED as TEXT_STATISTICS_COLUMN_CANCELLED,
  STATISTICS_COLUMN_CREATED as TEXT_STATISTICS_COLUMN_CREATED,
  STATISTICS_COLUMN_DELETED as TEXT_STATISTICS_COLUMN_DELETED,
  STATISTICS_COLUMN_HINT_KIND as TEXT_STATISTICS_COLUMN_HINT_KIND,
  STATISTICS_COLUMN_LOGS as TEXT_STATISTICS_COLUMN_LOGS,
  STATISTICS_COLUMN_MERGED as TEXT_STATISTICS_COLUMN_MERGED,
  STATISTICS_COLUMN_RULES_VERSION as TEXT_STATISTICS_COLUMN_RULES_VERSION,
  STATISTICS_COLUMN_TAKEN as TEXT_STATISTICS_COLUMN_TAKEN,
  STATISTICS_COLUMN_WITH_HINTS as TEXT_STATISTICS_COLUMN_WITH_HINTS,
  STATISTICS_TABLE_HINT_KINDS as TEXT_STATISTICS_TABLE_HINT_KINDS,
  STATISTICS_TABLE_HINT_KINDS_EXPLANATION as TEXT_STATISTICS_TABLE_HINT_KINDS_EXPLANATION,
  STATISTICS_TABLE_RULES_VERSIONS as TEXT_STATISTICS_TABLE_RULES_VERSIONS,
  STATISTICS_TABLE_RULES_VERSIONS_EXPLANATION as TEXT_STATISTICS_TABLE_RULES_VERSIONS_EXPLANATION,
} from "../../../constants/text";

const HINT_KIND_COLUMNS = [
  TEXT_STATISTICS_COLUMN_HINT_KIND,
  TEXT_STATISTICS_COLUMN_LOGS,
  TEXT_STATISTICS_COLUMN_CREATED,
  TEXT_STATISTICS_COLUMN_TAKEN,
  TEXT_STATISTICS_COLUMN_CANCELLED,
  TEXT_STATISTICS_COLUMN_MERGED,
  TEXT_STATISTICS_COLUMN_DELETED,
];

const RULES_VERSION_COLUMNS = [
  TEXT_STATISTICS_COLUMN_RULES_VERSION,
  TEXT_STATISTICS_COLUMN_LOGS,
  TEXT_STATISTICS_COLUMN_WITH_HINTS,
  TEXT_STATISTICS_COLUMN_TAKEN,
  TEXT_STATISTICS_COLUMN_CANCELLED,
  TEXT_STATISTICS_COLUMN_MERGED,
  TEXT_STATISTICS_COLUMN_DELETED,
];

/** Eigenschaften von `CreationStatisticsTables`. */
type CreationStatisticsTablesProps = {
  /** Ergebnis von `summarizeCreationStats` mit dem aktuellen Filter. */
  summary: CreationSummary;
};

/**
 * Zeigt die Tabelle je Hinweis (fehlt ohne Hinweise) und je Regelversion.
 *
 * @param props Siehe `CreationStatisticsTablesProps`.
 * @returns Beide Tabellen untereinander.
 */
export const CreationStatisticsTables = ({
  summary,
}: CreationStatisticsTablesProps) => (
  <Stack spacing={4}>
    <StatisticsTable
      title={TEXT_STATISTICS_TABLE_HINT_KINDS}
      explanation={TEXT_STATISTICS_TABLE_HINT_KINDS_EXPLANATION}
      columns={HINT_KIND_COLUMNS}
      rows={toHintKindRows(summary.byHintKind)}
    />
    <StatisticsTable
      title={TEXT_STATISTICS_TABLE_RULES_VERSIONS}
      explanation={TEXT_STATISTICS_TABLE_RULES_VERSIONS_EXPLANATION}
      columns={RULES_VERSION_COLUMNS}
      rows={toRulesVersionRows(summary.byRulesVersion)}
    />
  </Stack>
);
