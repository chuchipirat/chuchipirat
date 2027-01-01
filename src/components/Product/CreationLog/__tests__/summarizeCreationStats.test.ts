/**
 * Tests für summarizeCreationStats: Kennzahlen und Tabellen aus den Gruppen,
 * die die DB gezählt hat.
 */
import {
  emptyCounts,
  shareOf,
  summarizeCreationStats,
} from "../summarizeCreationStats";
import {CreationDecision, CreationItemType} from "../creationLog.types";
import {CreationStatsGroup} from "../creationStats.types";
import {NameHintKind} from "../../Matching/nameHint.types";

/* =====================================================================
// Testdaten
// ===================================================================== */
/** Gruppe mit Vorgaben; jeder Test ändert nur, was er braucht. */
const group = (
  overrides: Partial<CreationStatsGroup> = {},
): CreationStatsGroup => ({
  rulesVersion: 1,
  itemType: CreationItemType.PRODUCT,
  isAdminOrigin: false,
  decision: CreationDecision.CREATED,
  hintKinds: [],
  laterMerged: false,
  laterDeleted: false,
  logCount: 1,
  ...overrides,
});

const ALL = {includeAdminOrigin: true, itemType: null};
const WITHOUT_ADMIN = {includeAdminOrigin: false, itemType: null};

/** Ein typischer Monat, Version 0 (alt) gegen Version 1 (neu). */
const MONTH: CreationStatsGroup[] = [
  group({rulesVersion: 0, logCount: 10}),
  group({
    rulesVersion: 0,
    hintKinds: [NameHintKind.SIMILAR_PRODUCT],
    logCount: 4,
    laterMerged: true,
  }),
  group({
    rulesVersion: 0,
    decision: CreationDecision.SUGGESTION_TAKEN,
    hintKinds: [NameHintKind.SIMILAR_PRODUCT],
    logCount: 2,
  }),
  group({
    decision: CreationDecision.SUGGESTION_TAKEN,
    hintKinds: [NameHintKind.ALIAS],
    logCount: 5,
  }),
  group({
    decision: CreationDecision.CANCELLED,
    hintKinds: [NameHintKind.BRAND, NameHintKind.SIMILAR_PRODUCT],
    logCount: 3,
  }),
  group({
    hintKinds: [NameHintKind.DETAIL_WORD],
    logCount: 1,
    laterDeleted: true,
  }),
  group({isAdminOrigin: true, logCount: 7}),
  group({itemType: CreationItemType.MATERIAL, logCount: 2}),
];

/* =====================================================================
// Summen
// ===================================================================== */
describe("summarizeCreationStats: Summen", () => {
  test("zählt alle Vorgänge nach Ausgang", () => {
    expect(summarizeCreationStats(MONTH, ALL).totals).toEqual({
      total: 34,
      created: 24,
      suggestionTaken: 7,
      cancelled: 3,
      laterMerged: 4,
      laterDeleted: 1,
    });
  });

  test("ohne Gruppen lauter Nullen und leere Tabellen", () => {
    expect(summarizeCreationStats([], ALL)).toEqual({
      totals: emptyCounts(),
      withHints: emptyCounts(),
      byHintKind: [],
      byRulesVersion: [],
    });
  });

  test("«mit Hinweis» zählt nur Vorgänge mit mindestens einem Hinweis", () => {
    expect(summarizeCreationStats(MONTH, ALL).withHints).toEqual({
      total: 15,
      created: 5,
      suggestionTaken: 7,
      cancelled: 3,
      laterMerged: 4,
      laterDeleted: 1,
    });
  });

  test("verändert die Gruppen nicht", () => {
    const before = structuredClone(MONTH);

    summarizeCreationStats(MONTH, WITHOUT_ADMIN);

    expect(MONTH).toEqual(before);
  });
});

/* =====================================================================
// Filter
// ===================================================================== */
describe("summarizeCreationStats: Filter", () => {
  test("ohne Admin-Seiten fallen deren Vorgänge weg", () => {
    expect(summarizeCreationStats(MONTH, WITHOUT_ADMIN).totals.total).toBe(27);
  });

  test("nur Materialien", () => {
    const summary = summarizeCreationStats(MONTH, {
      includeAdminOrigin: true,
      itemType: CreationItemType.MATERIAL,
    });

    expect(summary.totals.total).toBe(2);
  });

  test("beide Filter zusammen", () => {
    const summary = summarizeCreationStats(
      [
        ...MONTH,
        group({itemType: CreationItemType.MATERIAL, isAdminOrigin: true}),
      ],
      {includeAdminOrigin: false, itemType: CreationItemType.MATERIAL},
    );

    expect(summary.totals.total).toBe(2);
  });

  test("der Filter gilt auch für die Tabellen", () => {
    const summary = summarizeCreationStats(
      [group({isAdminOrigin: true, hintKinds: [NameHintKind.BRAND]})],
      WITHOUT_ADMIN,
    );

    expect(summary.byHintKind).toEqual([]);
    expect(summary.byRulesVersion).toEqual([]);
  });
});

/* =====================================================================
// Nach Hinweis-Art
// ===================================================================== */
describe("summarizeCreationStats: nach Hinweis-Art", () => {
  test("ein Vorgang zählt bei jeder seiner Arten", () => {
    const byKind = summarizeCreationStats(MONTH, ALL).byHintKind;

    const brand = byKind.find((row) => row.kind === NameHintKind.BRAND);
    const similar = byKind.find(
      (row) => row.kind === NameHintKind.SIMILAR_PRODUCT,
    );
    expect(brand?.counts).toEqual({...emptyCounts(), total: 3, cancelled: 3});
    expect(similar?.counts).toEqual({
      total: 9,
      created: 4,
      suggestionTaken: 2,
      cancelled: 3,
      laterMerged: 4,
      laterDeleted: 0,
    });
  });

  test("häufigste Art zuerst, bei Gleichstand alphabetisch", () => {
    const byKind = summarizeCreationStats(
      [
        group({hintKinds: [NameHintKind.PROPERTY]}),
        group({hintKinds: [NameHintKind.BRAND]}),
        group({hintKinds: [NameHintKind.ALIAS], logCount: 2}),
      ],
      ALL,
    ).byHintKind;

    expect(byKind.map((row) => row.kind)).toEqual([
      NameHintKind.ALIAS,
      NameHintKind.BRAND,
      NameHintKind.PROPERTY,
    ]);
  });

  test("Vorgänge ohne Hinweis erscheinen in keiner Zeile", () => {
    const byKind = summarizeCreationStats(
      [group({logCount: 9})],
      ALL,
    ).byHintKind;

    expect(byKind).toEqual([]);
  });
});

/* =====================================================================
// Nach Regelversion
// ===================================================================== */
describe("summarizeCreationStats: nach Regelversion", () => {
  test("älteste Version zuerst, mit allen und mit Hinweis", () => {
    const byVersion = summarizeCreationStats(
      MONTH,
      WITHOUT_ADMIN,
    ).byRulesVersion;

    expect(byVersion.map((row) => row.rulesVersion)).toEqual([0, 1]);
    expect(byVersion[0].counts).toEqual({
      total: 16,
      created: 14,
      suggestionTaken: 2,
      cancelled: 0,
      laterMerged: 4,
      laterDeleted: 0,
    });
    expect(byVersion[0].withHints.total).toBe(6);
    expect(byVersion[1].counts.total).toBe(11);
    expect(byVersion[1].withHints).toEqual({
      total: 9,
      created: 1,
      suggestionTaken: 5,
      cancelled: 3,
      laterMerged: 0,
      laterDeleted: 1,
    });
  });

  test("Versionen werden als Zahl sortiert, nicht als Text", () => {
    const byVersion = summarizeCreationStats(
      [group({rulesVersion: 10}), group({rulesVersion: 2})],
      ALL,
    ).byRulesVersion;

    expect(byVersion.map((row) => row.rulesVersion)).toEqual([2, 10]);
  });
});

/* =====================================================================
// Anteil
// ===================================================================== */
describe("shareOf", () => {
  test.each([
    [1, 4, 0.25],
    [0, 5, 0],
    [3, 3, 1],
  ])("%i von %i ist %d", (part, total, share) => {
    expect(shareOf(part, total)).toBe(share);
  });

  test("ohne Ganzes kein Anteil (statt 0 oder NaN)", () => {
    expect(shareOf(0, 0)).toBeNull();
  });
});
