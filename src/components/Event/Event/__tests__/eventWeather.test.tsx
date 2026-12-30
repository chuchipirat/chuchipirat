/**
 * Unit-Tests für die Wettervorhersage eines Anlasses (eventWeather.tsx).
 */
import {render, screen} from "@testing-library/react";

import {EventWeather} from "../eventWeather";

const weatherDays = [
  {date: "2026-08-03", iconLabel: "☀️", tempMax: 22.4, tempMin: 12.1},
  {date: "2026-08-04", iconLabel: "🌧️", tempMax: 15.2, tempMin: 8.3},
];

describe("EventWeather", () => {
  test("zeigt pro Tag Wochentag, Symbol und gerundete Temperaturen", () => {
    render(<EventWeather days={weatherDays} />);

    expect(screen.getByText("Mo ☀️ 22°/12°")).toBeInTheDocument();
    expect(screen.getByText("Di 🌧️ 15°/8°")).toBeInTheDocument();
  });

  test("bricht nie mitten in einem Tag um", () => {
    render(<EventWeather days={weatherDays} />);

    expect(screen.getByText("Mo ☀️ 22°/12°")).toHaveStyle({
      whiteSpace: "nowrap",
    });
  });

  test("verteilt die Tage mit spread über die ganze Breite", () => {
    const {container} = render(<EventWeather days={weatherDays} spread />);

    expect(container.firstChild).toHaveStyle({justifyContent: "space-between"});
    expect(screen.getByText("Mo ☀️ 22°/12°")).toHaveStyle({
      textAlign: "center",
    });
  });

  test("setzt mit spread Wochentag, Symbol und Temperaturen immer untereinander", () => {
    render(<EventWeather days={weatherDays} spread />);

    const day = screen.getByText("Mo ☀️ 22°/12°");
    expect(day.textContent).toBe("Mo\n☀️\n22°/12°");
    expect(day).toHaveStyle({whiteSpace: "pre-line"});
  });

  test("ohne Vorhersage bleibt nichts stehen", () => {
    const {container} = render(<EventWeather days={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
