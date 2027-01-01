/**
 * Tabelle der Auswertung mit Überschrift. Auf dem Handy horizontal
 * scrollbar, die erste Spalte bleibt dabei stehen.
 */
import React, {useId} from "react";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";

import {StatisticsTableRow} from "./statisticsTableRows";

/** Eigenschaften von `StatisticsTable`. */
type StatisticsTableProps = {
  /** Überschrift über der Tabelle, auch Name der Tabelle für Screenreader. */
  title: string;
  /** Erklärender Satz unter der Überschrift. */
  explanation: string;
  /** Spaltenköpfe; der erste gehört zur stehenbleibenden Spalte. */
  columns: string[];
  /** Zeilen mit gleich vielen Zellen wie Spalten. */
  rows: StatisticsTableRow[];
  /** `true` (Standard): ausser der ersten Spalte rechtsbündige Zahlen. */
  hasNumberColumns?: boolean;
};

// Die erste Spalte bleibt beim Scrollen stehen und braucht darum einen
// Hintergrund, sonst scheinen die übrigen Zellen durch
const STICKY_CELL = {
  position: "sticky",
  left: 0,
  backgroundColor: "background.paper",
  zIndex: 1,
} as const;

/**
 * Zeigt Überschrift, Erklärung und Tabelle; ohne Zeilen nichts.
 *
 * @param props Siehe `StatisticsTableProps`.
 * @returns Abschnitt mit Tabelle oder `null`.
 */
export const StatisticsTable = ({
  title,
  explanation,
  columns,
  rows,
  hasNumberColumns = true,
}: StatisticsTableProps) => {
  const valueAlign = hasNumberColumns ? "right" : "left";
  const titleId = useId();
  if (rows.length === 0) return null;

  return (
    <Stack spacing={1}>
      <Typography variant="h6" component="h2" id={titleId}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {explanation}
      </Typography>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-labelledby={titleId}>
          <TableHead>
            <TableRow>
              {columns.map((column, index) => (
                <TableCell
                  key={column}
                  align={index === 0 ? "left" : valueAlign}
                  sx={index === 0 ? STICKY_CELL : undefined}
                >
                  {column}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                {row.cells.map((cell, index) =>
                  index === 0 ? (
                    <TableCell
                      key={columns[index]}
                      component="th"
                      scope="row"
                      sx={STICKY_CELL}
                    >
                      {cell}
                    </TableCell>
                  ) : (
                    <TableCell
                      key={columns[index]}
                      align={valueAlign}
                      // Zahlen nicht umbrechen; Text darf (Details der Historie)
                      sx={hasNumberColumns ? {whiteSpace: "nowrap"} : undefined}
                    >
                      {cell}
                    </TableCell>
                  ),
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
};
