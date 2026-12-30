/**
 * Unit-Tests für die Wettervorhersage eines Anlasses (eventWeather.tsx).
 */
import {render, screen} from "@testing-library/react";

import {WeatherForecastDay} from "../../../Home/openMeteo";
import {EventWeather} from "../eventWeather";

const weatherDays: WeatherForecastDay[] = [
  {date: "2026-08-03", condition: "sunny", tempMax: 22.4, tempMin: 12.1},
  {date: "2026-08-04", condition: "rain", tempMax: 15.2, tempMin: 8.3},
];

/** Liefert das Element eines Tages, das Wochentag, Symbol und Temperaturen enthält. */
const getDay = (weekday: string) =>
  screen.getByText(weekday).parentElement as HTMLElement;

describe("EventWeather", () => {
  test("zeigt pro Tag Wochentag, Symbol und gerundete Temperaturen", () => {
    render(<EventWeather days={weatherDays} />);

    expect(getDay("Mo")).toContainElement(
      screen.getByRole("img", {name: "Sonnig"}),
    );
    expect(getDay("Mo")).toContainElement(screen.getByText("22°/12°"));
    expect(getDay("Di")).toContainElement(
      screen.getByRole("img", {name: "Regen"}),
    );
    expect(getDay("Di")).toContainElement(screen.getByText("15°/8°"));
  });

  test("bricht nie mitten in einem Tag um", () => {
    render(<EventWeather days={weatherDays} />);

    expect(getDay("Mo")).toHaveStyle({display: "flex", whiteSpace: "nowrap"});
    expect(getDay("Mo")).not.toHaveStyle({flexDirection: "column"});
  });

  test("verteilt die Tage mit spread über die ganze Breite", () => {
    const {container} = render(<EventWeather days={weatherDays} spread />);

    expect(container.firstChild).toHaveStyle({justifyContent: "space-between"});
  });

  test("setzt mit spread Wochentag, Symbol und Temperaturen untereinander", () => {
    render(<EventWeather days={weatherDays} spread />);

    expect(getDay("Mo")).toHaveStyle({
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
    });
  });

  test("ohne Vorhersage bleibt nichts stehen", () => {
    const {container} = render(<EventWeather days={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
