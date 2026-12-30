/**
 * Unit-Tests für das Wettersymbol (weatherIcon.tsx).
 */
import {render, screen} from "@testing-library/react";

import {WeatherIcon} from "../weatherIcon";

describe("WeatherIcon", () => {
  test.each([
    ["sunny", "Sonnig", "WbSunnyOutlinedIcon"],
    ["partlyCloudy", "Teilweise bewölkt", "CloudOutlinedIcon"],
    ["cloudy", "Bewölkt", "CloudIcon"],
    ["fog", "Nebel", "FoggyIcon"],
    ["rain", "Regen", "WaterDropOutlinedIcon"],
    ["snow", "Schnee", "AcUnitIcon"],
    ["thunderstorm", "Gewitter", "ThunderstormOutlinedIcon"],
    ["unknown", "Wetter unbekannt", "ThermostatIcon"],
  ] as const)("zeigt %s als «%s»", (condition, name, iconTestId) => {
    render(<WeatherIcon condition={condition} />);

    expect(screen.getByRole("img", {name})).toBe(
      screen.getByTestId(iconTestId),
    );
  });
});
