/**
 * Farben der drei Entscheide im Diagramm «Entscheid je Hinweis».
 */
import {indigo, orange, teal} from "@mui/material/colors";

import {DecisionShareKey} from "./decisionShareSeries";

/**
 * Feste Farbe je Entscheid und Modus; die Farbe hängt am Entscheid, nicht an
 * der Position, damit ein Filter nichts umfärbt.
 *
 * Eigene Stufen statt `getChartCategoryColors`: Die drei Segmente liegen
 * direkt nebeneinander, und die Kategorienfarben im dunklen Modus sind dafür
 * zu hell und zu ähnlich (Türkis neben Indigo). Diese Stufen bestehen den
 * Paletten-Check des dataviz-Skills für alle Paare, hell auf #ffffff und
 * dunkel auf #121212 und #1e1e1e (geprüft 2026-12-15).
 */
export const DECISION_SHARE_COLORS: Record<
  "light" | "dark",
  Record<DecisionShareKey, string>
> = {
  light: {
    created: teal[500],
    suggestionTaken: orange[900],
    cancelled: indigo[400],
  },
  dark: {
    created: teal[400],
    suggestionTaken: orange[800],
    cancelled: indigo[300],
  },
};
