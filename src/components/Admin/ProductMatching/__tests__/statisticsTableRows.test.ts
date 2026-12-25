/**
 * Tests für die Zeilen der Tabellen «Je Hinweis» und «Je Regelversion»:
 * welche Grundlage jeder Anteil hat.
 */
import {NameHintKind} from "../../../Product/Matching/nameHint.types";
import {
  DecisionCounts,
  emptyCounts,
} from "../../../Product/CreationLog/summarizeCreationStats";
import {
  formatCountWithShare,
  toHintKindRows,
  toRulesVersionRows,
} from "../statisticsTableRows";

const counts = (overrides: Partial<DecisionCounts>): DecisionCounts => ({
  ...emptyCounts(),
  ...overrides,
});

describe("formatCountWithShare", () => {
  test("Anzahl mit gerundetem Anteil", () => {
    expect(formatCountWithShare(7, 28)).toBe("7 (25 %)");
  });

  test("Tausendertrenner in der Anzahl", () => {
    expect(formatCountWithShare(1400, 2800)).toBe("1'400 (50 %)");
  });

  test("ohne Grundlage ein Strich statt 0 %", () => {
    expect(formatCountWithShare(0, 0)).toBe("0 (–)");
  });
});

describe("toHintKindRows", () => {
  test("Name der Art, Vorgänge, Entscheide als Anteil der Vorgänge", () => {
    const [row] = toHintKindRows([
      {
        kind: NameHintKind.SIMILAR_PRODUCT,
        counts: counts({
          total: 20,
          created: 10,
          suggestionTaken: 6,
          cancelled: 4,
          laterMerged: 2,
          laterDeleted: 1,
        }),
      },
    ]);

    expect(row.key).toBe(NameHintKind.SIMILAR_PRODUCT);
    expect(row.cells.slice(0, 5)).toEqual([
      "Ähnliche Produkte",
      "20",
      "10 (50 %)",
      "6 (30 %)",
      "4 (20 %)",
    ]);
  });

  test("zusammengeführt und gelöscht als Anteil der neu angelegten", () => {
    const [row] = toHintKindRows([
      {
        kind: NameHintKind.BRAND,
        counts: counts({
          total: 20,
          created: 10,
          laterMerged: 2,
          laterDeleted: 1,
        }),
      },
    ]);

    expect(row.cells.slice(5)).toEqual(["2 (20 %)", "1 (10 %)"]);
  });

  test("behält die Reihenfolge der Zusammenfassung", () => {
    const rows = toHintKindRows([
      {kind: NameHintKind.BRAND, counts: counts({total: 5})},
      {kind: NameHintKind.ALIAS, counts: counts({total: 2})},
    ]);

    expect(rows.map((row) => row.cells[0])).toEqual([
      "Marke",
      "Anderer Name (Alias)",
    ]);
  });
});

describe("toRulesVersionRows", () => {
  const [row] = toRulesVersionRows([
    {
      rulesVersion: 1,
      counts: counts({
        total: 40,
        created: 30,
        suggestionTaken: 6,
        cancelled: 4,
        laterMerged: 3,
        laterDeleted: 6,
      }),
      withHints: counts({
        total: 10,
        created: 2,
        suggestionTaken: 6,
        cancelled: 2,
      }),
    },
  ]);

  test("Version, Vorgänge und Anteil mit Hinweis", () => {
    expect(row.key).toBe("1");
    expect(row.cells.slice(0, 3)).toEqual(["1", "40", "10 (25 %)"]);
  });

  test("übernommen und abgebrochen als Anteil der Vorgänge mit Hinweis", () => {
    expect(row.cells.slice(3, 5)).toEqual(["6 (60 %)", "2 (20 %)"]);
  });

  test("zusammengeführt und gelöscht als Anteil aller neu angelegten", () => {
    expect(row.cells.slice(5)).toEqual(["3 (10 %)", "6 (20 %)"]);
  });
});
