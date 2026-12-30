/**
 * Wetterstreifen eines Anlasses, verwendet in der Karte des laufenden Anlasses und
 * auf den Karten der bevorstehenden Anlässe.
 *
 * Reine Anzeige: Die Vorhersage kommt fertig geladen aus `useEventWeather`.
 */
import Box from "@mui/material/Box";
import {parseLocalDate} from "../../../utils/dateUtils";
import Typography from "@mui/material/Typography";
import {WeatherForecastDay} from "../../Home/openMeteo";
import {WeatherIcon} from "./weatherIcon";

/** Tage dicht hintereinander, jeder auf einer Zeile. */
const COMPACT = {
  container: {columnGap: 1.5, mt: 0.75},
  day: {display: "flex", alignItems: "center", gap: 0.5, whiteSpace: "nowrap"},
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
  day: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 0.5,
  },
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
  days: WeatherForecastDay[];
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
          <span>{formatWeekdayShort(day.date)}</span>
          <WeatherIcon condition={day.condition} />
          <span>{`${Math.round(day.tempMax)}°/${Math.round(day.tempMin)}°`}</span>
        </Typography>
      ))}
    </Box>
  );
};
