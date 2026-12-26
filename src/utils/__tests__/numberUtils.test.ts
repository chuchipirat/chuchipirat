/**
 * Tests für formatCount: Anzahlen mit Schweizer Tausendertrenner, wie der
 * UX-Leitfaden ihn vorgibt («1'400»).
 */
import {formatCount} from "../numberUtils";

describe("formatCount", () => {
  test.each([
    [0, "0"],
    [7, "7"],
    [999, "999"],
    [1000, "1'000"],
    [1400, "1'400"],
    [10099, "10'099"],
    [1234567, "1'234'567"],
  ])("%i wird zu «%s»", (count, expected) => {
    expect(formatCount(count)).toBe(expected);
  });

  test("ein gerades Apostroph, kein typografisches", () => {
    expect(formatCount(1400)).not.toContain("’");
  });
});
