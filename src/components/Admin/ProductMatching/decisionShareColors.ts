/**
 * Farben der drei Entscheide im Diagramm «Entscheid je Hinweis».
 */
import {cyan, grey, orange} from "@mui/material/colors";

import {DecisionShareKey} from "./decisionShareSeries";

/** Mittelgrau für «Abgebrochen» im hellen Modus; keine MUI-Stufe passt. */
const CANCELLED_GREY_LIGHT = "#8c8c8c";

/**
 * Feste Farbe je Entscheid und Modus; die Farbe hängt am Entscheid, nicht an
 * der Position, damit ein Filter nichts umfärbt.
 *
 * Die Farbe folgt der Bedeutung:
 * - «Vorschlag übernommen» ist das gewünschte Ergebnis: Teal wie die
 *   Primary-Farbe der App (fest, auch auf TEST, wo Primary violett ist).
 * - «Trotzdem angelegt» ist der Fall, den man beobachten will: Orange wie
 *   bei den Workflow-Chips. Bewusst kein Rot, das gehört zu Fehlern.
 * - «Abgebrochen» ist weder gut noch schlecht: Grau.
 */
export const DECISION_SHARE_COLORS: Record<
  "light" | "dark",
  Record<DecisionShareKey, string>
> = {
  light: {
    suggestionTaken: cyan[900],
    created: orange[900],
    cancelled: CANCELLED_GREY_LIGHT,
  },
  dark: {
    suggestionTaken: cyan[500],
    created: orange[400],
    cancelled: grey[600],
  },
};
