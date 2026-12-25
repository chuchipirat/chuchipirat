/**
 * Gemeinsame Zustände der Tabs: Laden, Fehler, leer oder Inhalt.
 */
import React from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

/** Eigenschaften von `StatisticsContent`. */
type StatisticsContentProps = {
  isLoading: boolean;
  hasLoadError: boolean;
  /** `true`, wenn es im Filter nichts zu zeigen gibt. */
  isEmpty: boolean;
  /** Meldung bei einem Ladefehler. */
  loadErrorText: string;
  /** Hinweis, wenn es nichts zu zeigen gibt. */
  emptyText: string;
  /** Inhalt, wenn es etwas zu zeigen gibt. */
  children: React.ReactNode;
};

/**
 * Wählt zwischen Laden, Fehler, leerem Zeitraum und Inhalt.
 *
 * @param props Siehe `StatisticsContentProps`.
 * @returns Genau einen der vier Zustände.
 */
export const StatisticsContent = ({
  isLoading,
  hasLoadError,
  isEmpty,
  loadErrorText,
  emptyText,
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
    return <Alert severity="error">{loadErrorText}</Alert>;
  }
  if (isEmpty) {
    return <Typography color="text.secondary">{emptyText}</Typography>;
  }
  return <>{children}</>;
};
