/**
 * Unit-Tests für die Zeitangaben auf den Karten der Anlässe (eventCountdown.ts).
 */
import {getCountdownLabel, getDayOfEventLabel} from "../eventCountdown";

describe("getCountdownLabel", () => {
  test("am Tag des Anlasses «Heute»", () => {
    expect(getCountdownLabel(0)).toBe("Heute");
  });

  test("auch bei einem Beginn in der Vergangenheit «Heute»", () => {
    expect(getCountdownLabel(-1)).toBe("Heute");
  });

  test("am Vortag «Morgen»", () => {
    expect(getCountdownLabel(1)).toBe("Morgen");
  });

  test("ab zwei Tagen mit der Anzahl", () => {
    expect(getCountdownLabel(2)).toBe("In 2 Tagen");
  });
});

describe("getDayOfEventLabel", () => {
  const dateSlice = {
    dateFrom: new Date(2026, 6, 6),
    dateTo: new Date(2026, 6, 10),
  };

  test("der erste Tag zählt als Tag 1", () => {
    expect(getDayOfEventLabel(dateSlice, new Date(2026, 6, 6, 8, 0))).toBe(
      "Tag 1 von 5",
    );
  });

  test("der letzte Tag zählt mit, auch spät am Abend", () => {
    expect(getDayOfEventLabel(dateSlice, new Date(2026, 6, 10, 23, 59))).toBe(
      "Tag 5 von 5",
    );
  });

  test("ein Anlass von einem Tag ist «Tag 1 von 1»", () => {
    const singleDay = new Date(2026, 6, 6);
    expect(
      getDayOfEventLabel(
        {dateFrom: singleDay, dateTo: singleDay},
        new Date(2026, 6, 6, 12, 0),
      ),
    ).toBe("Tag 1 von 1");
  });
});
