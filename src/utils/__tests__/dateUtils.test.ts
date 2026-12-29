/**
 * Unit-Tests für die Datumsfunktionen (dateUtils.ts).
 */
import {daysBetween, formatDisplayDate} from "../dateUtils";

describe("formatDisplayDate", () => {
  test("Schweizer Format mit führenden Nullen", () => {
    expect(formatDisplayDate(new Date(2026, 6, 9))).toBe("09.07.2026");
  });

  test("ohne Uhrzeit, auch kurz vor Mitternacht", () => {
    expect(formatDisplayDate(new Date(2026, 11, 31, 23, 59))).toBe(
      "31.12.2026",
    );
  });
});

describe("daysBetween", () => {
  const originalTimeZone = process.env.TZ;

  beforeAll(() => {
    // Ohne feste Zeitzone gäbe es auf dem CI-Server (UTC) keine Zeitumstellung
    process.env.TZ = "Europe/Zurich";
  });

  afterAll(() => {
    if (originalTimeZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTimeZone;
    }
  });

  test("am gleichen Tag 0, unabhängig von der Uhrzeit", () => {
    expect(
      daysBetween(new Date(2026, 6, 6, 0, 1), new Date(2026, 6, 6, 23, 59)),
    ).toBe(0);
  });

  test("zählt Kalendertage, nicht 24 Stunden", () => {
    expect(
      daysBetween(new Date(2026, 6, 6, 23, 59), new Date(2026, 6, 7, 0, 1)),
    ).toBe(1);
  });

  test("negativ, wenn das Ziel vor dem Start liegt", () => {
    expect(daysBetween(new Date(2026, 6, 8), new Date(2026, 6, 6))).toBe(-2);
  });

  test("stimmt über die Umstellung auf Sommerzeit (Tag mit 23 Stunden)", () => {
    expect(daysBetween(new Date(2026, 2, 28), new Date(2026, 2, 30))).toBe(2);
  });

  test("stimmt über die Umstellung auf Winterzeit (Tag mit 25 Stunden)", () => {
    expect(daysBetween(new Date(2026, 9, 24), new Date(2026, 9, 26))).toBe(2);
  });

  test("verändert die übergebenen Daten nicht", () => {
    const from = new Date(2026, 6, 6, 15, 30);
    daysBetween(from, new Date(2026, 6, 8));
    expect(from).toEqual(new Date(2026, 6, 6, 15, 30));
  });
});
