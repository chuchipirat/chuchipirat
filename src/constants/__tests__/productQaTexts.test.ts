/**
 * Tests für die Texte der Duplikat-Suche auf `/products`.
 */
import {DUPLICATE_PAIR_DETAIL} from "../text/productQa";
import {MatchRule} from "../../components/Product/Matching/productMatching.types";

describe("DUPLICATE_PAIR_DETAIL", () => {
  test.each([
    [MatchRule.EXACT, 1, "Gleiche Wörter · 100 %"],
    [MatchRule.STEM, 1, "Ein-/Mehrzahl · 100 %"],
    [MatchRule.SYNONYM, 1, "Synonym · 100 %"],
    [MatchRule.TYPO, 0.8, "Tippfehler · 80 %"],
    [MatchRule.COMPOUND, 0.7, "Teilwort · 70 %"],
  ])("%s mit Score %s → «%s»", (rule, score, expected) => {
    expect(DUPLICATE_PAIR_DETAIL(rule, score)).toBe(expected);
  });

  test("rundet den Score auf ganze Prozent", () => {
    expect(DUPLICATE_PAIR_DETAIL(MatchRule.COMPOUND, 0.4667)).toBe(
      "Teilwort · 47 %",
    );
  });
});
