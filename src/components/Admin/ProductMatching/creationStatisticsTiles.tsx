/**
 * Kennzahlen der Auswertung als Kacheln.
 */
import React from "react";
import Grid from "@mui/material/Grid";

import {StatisticTile} from "../../Event/ExpenseTracking/Evaluation/statisticTile";
import {ItemLogSize} from "../../Product/CreationLog/creationStats.types";
import {
  CreationSummary,
  shareOf,
} from "../../Product/CreationLog/summarizeCreationStats";
import {formatCount} from "../../../utils/numberUtils";
import {formatMegabytes, formatShare} from "./statisticsFormat";
import {
  STATISTICS_LOG_SIZE_ROW as TEXT_STATISTICS_LOG_SIZE_ROW,
  STATISTICS_LOG_TABLE as TEXT_STATISTICS_LOG_TABLE,
  STATISTICS_OF_CREATED as TEXT_STATISTICS_OF_CREATED,
  STATISTICS_OF_WITH_HINTS as TEXT_STATISTICS_OF_WITH_HINTS,
  STATISTICS_TILE_CANCELLED as TEXT_STATISTICS_TILE_CANCELLED,
  STATISTICS_TILE_DELETED as TEXT_STATISTICS_TILE_DELETED,
  STATISTICS_TILE_LOG_SIZE as TEXT_STATISTICS_TILE_LOG_SIZE,
  STATISTICS_TILE_LOGS as TEXT_STATISTICS_TILE_LOGS,
  STATISTICS_TILE_MERGED as TEXT_STATISTICS_TILE_MERGED,
  STATISTICS_TILE_TAKEN as TEXT_STATISTICS_TILE_TAKEN,
  STATISTICS_WITH_HINTS as TEXT_STATISTICS_WITH_HINTS,
} from "../../../constants/text";

/** Eigenschaften von `CreationStatisticsTiles`. */
type CreationStatisticsTilesProps = {
  /** Ergebnis von `summarizeCreationStats` mit dem aktuellen Filter. */
  summary: CreationSummary;
  /** Grösse beider Protokolle. */
  sizes: ItemLogSize[];
};

/** Daten einer Kachel. */
type TileContent = {title: string; value: string; details: string[]};

/**
 * Baut die Kacheln aus der Zusammenfassung.
 *
 * Übernommen und abgebrochen beziehen sich auf die Vorgänge **mit** Hinweis:
 * Ohne Hinweis gab es nichts zu übernehmen. Zusammengeführt und gelöscht
 * beziehen sich auf die neu angelegten Einträge.
 *
 * @param summary Zusammenfassung.
 * @param sizes Grösse der Protokolle.
 * @returns Kacheln in Anzeige-Reihenfolge.
 */
const toTiles = (
  {totals, withHints}: CreationSummary,
  sizes: ItemLogSize[],
): TileContent[] => [
  {
    title: TEXT_STATISTICS_TILE_LOGS,
    value: formatCount(totals.total),
    details: [TEXT_STATISTICS_WITH_HINTS(withHints.total)],
  },
  {
    title: TEXT_STATISTICS_TILE_TAKEN,
    value: formatShare(shareOf(withHints.suggestionTaken, withHints.total)),
    details: [
      TEXT_STATISTICS_OF_WITH_HINTS(withHints.suggestionTaken, withHints.total),
    ],
  },
  {
    title: TEXT_STATISTICS_TILE_CANCELLED,
    value: formatShare(shareOf(withHints.cancelled, withHints.total)),
    details: [
      TEXT_STATISTICS_OF_WITH_HINTS(withHints.cancelled, withHints.total),
    ],
  },
  {
    title: TEXT_STATISTICS_TILE_MERGED,
    value: formatCount(totals.laterMerged),
    details: [TEXT_STATISTICS_OF_CREATED(totals.created)],
  },
  {
    title: TEXT_STATISTICS_TILE_DELETED,
    value: formatCount(totals.laterDeleted),
    details: [TEXT_STATISTICS_OF_CREATED(totals.created)],
  },
  {
    title: TEXT_STATISTICS_TILE_LOG_SIZE,
    value: formatMegabytes(
      sizes.reduce((sum, size) => sum + size.totalBytes, 0),
    ),
    details: sizes.map((size) =>
      TEXT_STATISTICS_LOG_SIZE_ROW(
        TEXT_STATISTICS_LOG_TABLE[size.table],
        size.rowCount,
        formatMegabytes(size.totalBytes),
      ),
    ),
  },
];

/**
 * Zeigt die Kennzahlen in einem Raster: drei pro Zeile auf dem Desktop,
 * eine auf dem Handy.
 *
 * @param props Siehe `CreationStatisticsTilesProps`.
 * @returns Raster mit sechs Kacheln.
 */
export const CreationStatisticsTiles = ({
  summary,
  sizes,
}: CreationStatisticsTilesProps) => (
  <Grid container spacing={2}>
    {toTiles(summary, sizes).map((tile) => (
      <Grid key={tile.title} size={{xs: 12, sm: 6, md: 4}}>
        <StatisticTile
          title={tile.title}
          value={tile.value}
          details={tile.details}
        />
      </Grid>
    ))}
  </Grid>
);
