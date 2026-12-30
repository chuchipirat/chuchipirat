/**
 * Wetter zu einem Anlass, gemeinsam verwendet vom laufenden und von den
 * bevorstehenden Anlässen. Die Abfrage selbst steht in `openMeteo.ts`.
 */
import {useEffect, useState} from "react";
import {EventDateDomain} from "../Database/Repository/EventRepository";
import {getEventWeatherRange, WeatherForecastDay} from "./openMeteo";

/**
 * Lädt die Wettervorhersage für eine Zeitscheibe eines Anlasses. Schlägt das
 * Laden fehl, bleibt die Liste leer, weil das Wetter nur eine Beigabe ist.
 *
 * @param location Ort des Anlasses. Ohne Ort wird nichts geladen.
 * @param dateSlice Zeitscheibe oder `null`, wenn es keine passende gibt.
 * @returns Vorhersage pro Tag, leer solange sie lädt oder keine vorliegt.
 * @example
 * const weatherDays = useEventWeather(event.location, getActiveDateSlice(event));
 */
export const useEventWeather = (
  location: string,
  dateSlice: EventDateDomain | null,
): WeatherForecastDay[] => {
  const [weatherDays, setWeatherDays] = useState<WeatherForecastDay[]>([]);

  useEffect(() => {
    let cancelled = false;
    setWeatherDays([]);

    if (location && dateSlice) {
      getEventWeatherRange(location, dateSlice.dateFrom, dateSlice.dateTo).then(
        (result) => {
          if (!cancelled) setWeatherDays(result);
        },
      );
    }

    return () => {
      cancelled = true;
    };
    // Nur bei Wechsel der relevanten Zeitscheibe neu laden
  }, [location, dateSlice?.uid]);

  return weatherDays;
};
