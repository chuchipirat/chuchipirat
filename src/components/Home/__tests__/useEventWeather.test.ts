/**
 * Unit-Tests für das Laden der Wettervorhersage (useEventWeather.ts).
 */
import {act, renderHook, waitFor} from "@testing-library/react";

import {useEventWeather} from "../useEventWeather";
import {WeatherForecastDay} from "../openMeteo";

const mockGetEventWeatherRange = vi.fn();
vi.mock("../openMeteo", () => ({
  getEventWeatherRange: (...args: unknown[]) =>
    mockGetEventWeatherRange(...args),
}));

const firstSlice = {
  uid: "slice-1",
  sortOrder: 0,
  dateFrom: new Date(2026, 7, 3),
  dateTo: new Date(2026, 7, 5),
};
const secondSlice = {...firstSlice, uid: "slice-2"};

const sunnyDay: WeatherForecastDay = {
  date: "2026-08-03",
  condition: "sunny",
  tempMax: 22,
  tempMin: 12,
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetEventWeatherRange.mockResolvedValue([sunnyDay]);
});

describe("useEventWeather", () => {
  test("lädt die Vorhersage für Ort und Zeitscheibe", async () => {
    const {result} = renderHook(() => useEventWeather("Bern", firstSlice));

    await waitFor(() => expect(result.current).toEqual([sunnyDay]));
    expect(mockGetEventWeatherRange).toHaveBeenCalledTimes(1);
    expect(mockGetEventWeatherRange).toHaveBeenCalledWith(
      "Bern",
      firstSlice.dateFrom,
      firstSlice.dateTo,
    );
  });

  test.each([
    {fall: "Ort", location: "", dateSlice: firstSlice},
    {fall: "Zeitscheibe", location: "Bern", dateSlice: null},
  ])("ohne $fall wird nichts geladen", ({location, dateSlice}) => {
    const {result} = renderHook(() => useEventWeather(location, dateSlice));

    expect(result.current).toEqual([]);
    expect(mockGetEventWeatherRange).not.toHaveBeenCalled();
  });

  test("eine verspätete Antwort der alten Zeitscheibe wird verworfen", async () => {
    let resolveFirst: (days: WeatherForecastDay[]) => void = () => undefined;
    mockGetEventWeatherRange.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirst = resolve;
      }),
    );
    const {result, rerender} = renderHook(
      ({dateSlice}) => useEventWeather("Bern", dateSlice),
      {initialProps: {dateSlice: firstSlice}},
    );

    rerender({dateSlice: secondSlice});
    await waitFor(() => expect(result.current).toEqual([sunnyDay]));
    await act(async () => resolveFirst([{...sunnyDay, condition: "rain"}]));

    expect(result.current).toEqual([sunnyDay]);
  });
});
