import React from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";

import {useCustomStyles} from "../../../../constants/styles";

/**
 * Props für {@link StatisticTile}.
 *
 * @param title - Überschrift der Kachel (z.B. «Gesamtausgaben»).
 * @param value - Grosse Hauptzahl, bereits formatiert. Wird ignoriert, wenn `hint` gesetzt ist.
 * @param details - Kleine Zeilen unter der Zahl (Anzahl, Rechengrundlage…), bereits formatiert.
 * @param hint - Erklärender Satz statt der Zahl, wenn es (noch) nichts zu zeigen gibt.
 * @param children - Bedienelemente unter den Zeilen (z.B. Auswahl-Chips); auch
 *   mit `hint` sichtbar, damit sich die Auswahl ändern lässt.
 */
type StatisticTileProps = {
  title: string;
  value?: string;
  details?: string[];
  hint?: string;
  children?: React.ReactNode;
};

/**
 * Rahmen einer Kennzahl-Kachel der Auswertung: Titel, grosse Zahl (oder ein
 * erklärender Hinweis) und kleine Detailzeilen. Rechnet selbst nichts, alle
 * Texte kommen fertig formatiert.
 *
 * @param props - Siehe {@link StatisticTileProps}.
 */
export const StatisticTile = ({
  title,
  value,
  details = [],
  hint,
  children,
}: StatisticTileProps) => {
  const classes = useCustomStyles();

  return (
    <Card variant="outlined" sx={classes.evaluationTile}>
      <Typography
        variant="subtitle2"
        sx={{
          color: "text.secondary",
        }}
      >
        {title}
      </Typography>
      {hint ? (
        <Typography
          variant="body2"
          sx={[
            {
              color: "text.secondary",
            },
            classes.evaluationTileHint,
          ]}
        >
          {hint}
        </Typography>
      ) : (
        <React.Fragment>
          <Box sx={classes.evaluationTileValueRow}>
            {/* h5-Optik, aber <p>: Kacheln sind keine Abschnitte der Seitengliederung */}
            <Typography variant="h5" component="p">
              {value}
            </Typography>
          </Box>
          {details.map((detail) => (
            <Typography
              key={detail}
              variant="body2"
              sx={{
                color: "text.secondary",
              }}
            >
              {detail}
            </Typography>
          ))}
        </React.Fragment>
      )}
      {children}
    </Card>
  );
};
