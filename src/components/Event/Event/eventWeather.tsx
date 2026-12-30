import Box from "@mui/material/Box";
import {parseLocalDate} from "../../../utils/dateUtils";
import Typography from "@mui/material/Typography";

/** Tage dicht hintereinander, jeder auf einer Zeile. */
const COMPACT = {
  container: {columnGap: 1.5, mt: 0.75},
  day: {whiteSpace: "nowrap"},
  separator: " ",
};

/** Tage über die ganze Breite verteilt, mit einer Linie darüber. */
const SPREAD = {
  container: {
    justifyContent: "space-between",
    gap: 1,
    mt: 1.5,
    pt: 1.5,
    borderTop: 1,
    borderColor: "divider",
  },
  day: {whiteSpace: "pre-line", textAlign: "center"},
  separator: "\n",
};

/**
 * Wettervorhersage für einen einzelnen Tag.
 *
 * @param date - Datum dieses Vorhersagetages ("YYYY-MM-DD", lokal).
 * @param iconLabel - Emoji-Symbol für den Wetterzustand.
 * @param tempMax - Maximaltemperatur in Grad Celsius.
 * @param tempMin - Minimaltemperatur in Grad Celsius.
 */
export type EventWeatherDay = {
  date: string;
  iconLabel: string;
  tempMax: number;
  tempMin: number;
};

/**
 * Formatiert ein "YYYY-MM-DD"-Datum als kurzes Wochentagskürzel (zum Beispiel "Mo").
 *
 * @param dateStr - Datum als "YYYY-MM-DD" String.
 * @returns Kurzes deutsches Wochentagskürzel.
 */
function formatWeekdayShort(dateStr: string): string {
  return new Intl.DateTimeFormat("de-CH", {weekday: "short"}).format(
    parseLocalDate(dateStr),
  );
}

/**
 * Props der Wettervorhersage.
 *
 * @param days - Vorhersage der einzelnen Tage.
 * @param spread - Verteilt die Tage über die ganze Breite, statt sie dicht zu reihen.
 */
type EventWeatherProps = {
  days: EventWeatherDay[];
  spread?: boolean;
};

/**
 * Wettervorhersage eines Anlasses, ein Eintrag pro Tag. Reicht der Platz nicht,
 * rutschen ganze Tage auf die nächste Zeile. Ohne Vorhersage wird nichts angezeigt.
 *
 * @param days - Vorhersage der einzelnen Tage.
 * @param spread - Verteilt die Tage über die ganze Breite.
 * @returns JSX-Element oder `null`.
 * @example
 * <EventWeather days={weatherDays} />
 */
export const EventWeather = ({days, spread = false}: EventWeatherProps) => {
  if (days.length === 0) return null;
  const styles = spread ? SPREAD : COMPACT;

  return (
    <Box
      component="span"
      sx={{display: "flex", flexWrap: "wrap", ...styles.container}}
    >
      {days.map((day) => (
        <Typography
          key={day.date}
          component="span"
          variant="caption"
          color="textSecondary"
          sx={styles.day}
        >
          {[
            formatWeekdayShort(day.date),
            day.iconLabel,
            `${Math.round(day.tempMax)}°/${Math.round(day.tempMin)}°`,
          ].join(styles.separator)}
        </Typography>
      ))}
    </Box>
  );
};
