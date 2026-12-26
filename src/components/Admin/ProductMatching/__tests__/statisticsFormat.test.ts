/**
 * Tests für die Formatierung von Anteilen und Grössen.
 */
import {formatMegabytes, formatShare, NO_SHARE} from "../statisticsFormat";

describe("formatShare", () => {
  test("rundet auf ganze Prozent", () => {
    expect(formatShare(0.254)).toBe("25 %");
    expect(formatShare(0.255)).toBe("26 %");
  });

  test("zeigt 0 und 1 als 0 % und 100 %", () => {
    expect(formatShare(0)).toBe("0 %");
    expect(formatShare(1)).toBe("100 %");
  });

  test("ohne Grundlage einen Strich statt 0 %", () => {
    expect(formatShare(null)).toBe(NO_SHARE);
  });
});

describe("formatMegabytes", () => {
  test("zeigt Megabytes mit einer Nachkommastelle", () => {
    expect(formatMegabytes(2_540_000)).toBe("2.5 MB");
    expect(formatMegabytes(0)).toBe("0.0 MB");
  });
});
