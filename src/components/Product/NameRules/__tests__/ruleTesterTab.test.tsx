/**
 * Tests für RuleTesterTab: Name testen und Produkte auf Duplikate prüfen.
 *
 * Der Tab ist reine Anzeige; der Zustand kommt als `tester` aus
 * useRuleTester (eigene Tests). Jeder Test baut sich den Zustand, den er
 * braucht.
 */
import React from "react";
import {render, screen, within} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {RuleTesterTab} from "../ruleTesterTab";
import {UseRuleTesterReturn} from "../useRuleTester";
import {ComparedHint} from "../compareRuleResults";
import {ResultChange} from "../nameRules.types";
import {NameHint, NameHintKind} from "../../Matching/nameHint.types";
import {DuplicatePair} from "../../Matching/findDuplicatePairs";
import {MatchCandidate, MatchRule} from "../../Matching/productMatching.types";
import {
  RULE_TESTER_BUTTON_SEARCH_DUPLICATES,
  RULE_TESTER_BUTTON_TEST,
  RULE_TESTER_CALCULATION_ERROR,
  RULE_TESTER_CHANGE,
  RULE_TESTER_COLUMN_DRAFT,
  RULE_TESTER_COLUMN_RESULT,
  RULE_TESTER_COLUMN_SAVED,
  RULE_TESTER_HINT_KIND,
  RULE_TESTER_DUPLICATES_NEEDS_CHANGES,
  RULE_TESTER_DUPLICATES_OUTDATED,
  RULE_TESTER_MATERIAL_ERROR,
  RULE_TESTER_NAME_FIELD,
  RULE_TESTER_NAME_OUTDATED,
  RULE_TESTER_NO_CHANGES,
  RULE_TESTER_NO_HINTS,
  RULE_TESTER_PAIR_SECOND,
  RULE_TESTER_PAIRS,
  RULE_TESTER_PENDING_INPUT,
  RULE_TESTER_ROWS_CHANGED,
  RULE_TESTER_ROWS_UNCHANGED,
  RULE_TESTER_VALUE_NONE,
  RULE_TESTER_VALUE_SAME,
} from "../../../../constants/text/nameRules";

/* =====================================================================
// Test-Daten und Hilfen
// ===================================================================== */
const product = (uid: string, name: string): MatchCandidate => ({
  uid,
  name,
  source: "product",
  usable: true,
});

const pair = (nameA: string, nameB: string): DuplicatePair => ({
  productA: product(`p-${nameA}`, nameA),
  productB: product(`p-${nameB}`, nameB),
  score: 1,
  rule: MatchRule.SYNONYM,
});

const pairs = (count: number, prefix: string) =>
  Array.from({length: count}, (_unused, position) =>
    pair(`${prefix} ${position}`, `${prefix} ${position} B`),
  );

const DETAIL_GEHACKT: NameHint = {
  kind: NameHintKind.DETAIL_WORD,
  word: "gehackt",
  suggestions: [],
  blocking: false,
};

const BRAND_COOP: NameHint = {
  kind: NameHintKind.BRAND,
  word: "Coop",
  suggestions: [],
  blocking: false,
};

const DETAIL_GEMAHLEN: NameHint = {...DETAIL_GEHACKT, word: "gemahlen"};

const compared = (hints: NameHint[]): ComparedHint[] =>
  hints.map((hint) => ({hint, change: null}));

const createTester = (
  overrides: Partial<UseRuleTesterReturn> = {},
): UseRuleTesterReturn => ({
  nameResult: null,
  duplicateResult: null,
  isCalculating: false,
  hasMaterialLoadError: false,
  hasCalculationError: false,
  testName: jest.fn().mockResolvedValue(undefined),
  searchDuplicates: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

/** Tester nach einem Namenstest mit den angegebenen Hinweisen. */
const testerWithHints = (
  saved: NameHint[],
  draft: NameHint[],
  isOutdated = false,
) =>
  createTester({
    nameResult: {
      name: "Zimt, gehackt (Coop)",
      comparison: {saved: compared(saved), draft: compared(draft)},
      isOutdated,
    },
  });

/** Gehackt bleibt, Coop fällt weg: eine unveränderte, eine geänderte Zeile. */
const testerWithChangedRow = () =>
  testerWithHints([DETAIL_GEHACKT, BRAND_COOP], [DETAIL_GEHACKT]);

/** Tester nach einer Duplikat-Suche mit den angegebenen Paaren. */
const testerWithDuplicates = (
  added: DuplicatePair[],
  removed: DuplicatePair[] = [],
  isOutdated = false,
) =>
  createTester({duplicateResult: {comparison: {added, removed}, isOutdated}});

const renderTab = (
  tester: UseRuleTesterReturn = createTester(),
  {hasPendingInput = false, isDisabled = false, hasChanges = true} = {},
) =>
  render(
    <RuleTesterTab
      tester={tester}
      hasPendingInput={hasPendingInput}
      isDisabled={isDisabled}
      hasChanges={hasChanges}
    />,
  );

const nameField = () => screen.getByLabelText(RULE_TESTER_NAME_FIELD);
const button = (name: string) => screen.getByRole("button", {name});
const list = (name: string) => screen.getByRole("list", {name});
const rowsOf = (name: string) => within(list(name)).getAllByRole("listitem");

/* =====================================================================
// Name testen: Eingabe
// ===================================================================== */
describe("RuleTesterTab: Name testen", () => {
  test("«Testen» ist gesperrt, solange kein Name eingegeben ist", async () => {
    renderTab();

    expect(button(RULE_TESTER_BUTTON_TEST)).toBeDisabled();
    await userEvent.type(nameField(), "   ");
    expect(button(RULE_TESTER_BUTTON_TEST)).toBeDisabled();
  });

  test("Enter testet den Namen, ohne Leerzeichen am Rand", async () => {
    const tester = createTester();
    renderTab(tester);

    await userEvent.type(nameField(), "  Zimt, gemahlen  {enter}");

    expect(tester.testName).toHaveBeenCalledWith("Zimt, gemahlen");
  });

  test("Klick auf «Testen» testet den Namen", async () => {
    const tester = createTester();
    renderTab(tester);

    await userEvent.type(nameField(), "Zimt");
    await userEvent.click(button(RULE_TESTER_BUTTON_TEST));

    expect(tester.testName).toHaveBeenCalledWith("Zimt");
  });

  test("vor dem ersten Test kein Ergebnis", () => {
    renderTab();

    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByText(RULE_TESTER_NO_HINTS)).not.toBeInTheDocument();
  });

  test("das Feld zeigt den zuletzt getesteten Namen, zum Beispiel nach einem Tab-Wechsel", () => {
    renderTab(testerWithChangedRow());

    expect(nameField()).toHaveValue("Zimt, gehackt (Coop)");
  });
});

/* =====================================================================
// Name testen: Ergebnis mit Änderungen
// ===================================================================== */
describe("RuleTesterTab: Ergebnis mit Änderungen", () => {
  test("eine geänderte Zeile zeigt Art, beide Werte und den Chip", () => {
    renderTab(testerWithChangedRow());

    const [changedRow] = rowsOf(RULE_TESTER_ROWS_CHANGED);
    expect(changedRow).toHaveTextContent(
      RULE_TESTER_HINT_KIND[NameHintKind.BRAND],
    );
    expect(changedRow).toHaveTextContent("Coop");
    expect(changedRow).toHaveTextContent(RULE_TESTER_VALUE_NONE);
    expect(changedRow).toHaveTextContent(
      RULE_TESTER_CHANGE[ResultChange.REMOVED],
    );
  });

  test("eine geänderte Zeile nennt für Screenreader, welcher Wert welcher ist", () => {
    renderTab(testerWithChangedRow());

    const [changedRow] = rowsOf(RULE_TESTER_ROWS_CHANGED);
    expect(changedRow).toHaveTextContent(RULE_TESTER_COLUMN_SAVED);
    expect(changedRow).toHaveTextContent(RULE_TESTER_COLUMN_DRAFT);
  });

  test("eine unveränderte Zeile zeigt den Wert und «gleich», ohne Chip", () => {
    renderTab(testerWithChangedRow());

    const [unchangedRow] = rowsOf(RULE_TESTER_ROWS_UNCHANGED);
    expect(unchangedRow).toHaveTextContent(
      RULE_TESTER_HINT_KIND[NameHintKind.DETAIL_WORD],
    );
    expect(unchangedRow).toHaveTextContent("gehackt");
    expect(unchangedRow).toHaveTextContent(RULE_TESTER_VALUE_SAME);
    expect(unchangedRow).not.toHaveTextContent(
      RULE_TESTER_CHANGE[ResultChange.REMOVED],
    );
  });

  test("neu und geändert haben je ihren Chip", () => {
    renderTab(testerWithHints([DETAIL_GEHACKT], [DETAIL_GEMAHLEN, BRAND_COOP]));

    expect(rowsOf(RULE_TESTER_ROWS_CHANGED)).toHaveLength(2);
    expect(list(RULE_TESTER_ROWS_CHANGED)).toHaveTextContent(
      RULE_TESTER_CHANGE[ResultChange.ADDED],
    );
    expect(list(RULE_TESTER_ROWS_CHANGED)).toHaveTextContent(
      RULE_TESTER_CHANGE[ResultChange.CHANGED],
    );
  });

  test("ohne unveränderte Zeilen keine Gruppe «Unverändert»", () => {
    renderTab(testerWithHints([BRAND_COOP], []));

    expect(
      screen.queryByRole("list", {name: RULE_TESTER_ROWS_UNCHANGED}),
    ).not.toBeInTheDocument();
  });

  test("ohne Hinweise auf beiden Seiten: «Keine Hinweise.»", () => {
    renderTab(testerWithHints([], []));

    expect(screen.getByText(RULE_TESTER_NO_HINTS)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  test("veraltetes Ergebnis bleibt stehen, mit Hinweis", () => {
    renderTab(
      testerWithHints([DETAIL_GEHACKT, BRAND_COOP], [DETAIL_GEHACKT], true),
    );

    expect(screen.getByText(RULE_TESTER_NAME_OUTDATED)).toBeInTheDocument();
    expect(list(RULE_TESTER_ROWS_CHANGED)).toBeInTheDocument();
  });

  test("aktuelles Ergebnis ohne Veraltet-Hinweis", () => {
    renderTab(testerWithChangedRow());

    expect(
      screen.queryByText(RULE_TESTER_NAME_OUTDATED),
    ).not.toBeInTheDocument();
  });

  test("das Ergebnis wird Screenreadern angesagt", () => {
    renderTab(testerWithChangedRow());

    expect(
      list(RULE_TESTER_ROWS_CHANGED).closest("[aria-live]"),
    ).toHaveAttribute("aria-live", "polite");
  });
});

/* =====================================================================
// Name testen: Ergebnis ohne Änderungen
// ===================================================================== */
describe("RuleTesterTab: Ergebnis ohne Änderungen", () => {
  test("eine Liste «Ergebnis» mit Hinweis, kein Vergleich", () => {
    renderTab(testerWithHints([DETAIL_GEHACKT], [DETAIL_GEHACKT]), {
      hasChanges: false,
    });

    expect(screen.getByText(RULE_TESTER_NO_CHANGES)).toBeInTheDocument();
    const [row] = rowsOf(RULE_TESTER_COLUMN_RESULT);
    expect(row).toHaveTextContent("gehackt");
    expect(row).not.toHaveTextContent(RULE_TESTER_VALUE_SAME);
    expect(
      screen.queryByRole("list", {name: RULE_TESTER_ROWS_CHANGED}),
    ).not.toBeInTheDocument();
  });

  test("mit Änderungen kein solcher Hinweis", () => {
    renderTab(testerWithChangedRow());

    expect(screen.queryByText(RULE_TESTER_NO_CHANGES)).not.toBeInTheDocument();
  });
});

/* =====================================================================
// Produkte auf Duplikate prüfen
// ===================================================================== */
describe("RuleTesterTab: Duplikate", () => {
  test("«Duplikate suchen» startet die Suche", async () => {
    const tester = createTester();
    renderTab(tester);

    await userEvent.click(button(RULE_TESTER_BUTTON_SEARCH_DUPLICATES));

    expect(tester.searchDuplicates).toHaveBeenCalledTimes(1);
  });

  test("ohne Änderungen gesperrt, mit Hinweis", () => {
    renderTab(createTester(), {hasChanges: false});

    expect(button(RULE_TESTER_BUTTON_SEARCH_DUPLICATES)).toBeDisabled();
    expect(
      screen.getByText(RULE_TESTER_DUPLICATES_NEEDS_CHANGES),
    ).toBeInTheDocument();
  });

  test("mit Änderungen kein Hinweis", () => {
    renderTab();

    expect(
      screen.queryByText(RULE_TESTER_DUPLICATES_NEEDS_CHANGES),
    ).not.toBeInTheDocument();
  });

  test("neue Paare zuerst, dann wegfallende, je mit Chip", () => {
    renderTab(
      testerWithDuplicates(
        [pair("Bergkäse", "Bergkäse, gerieben")],
        [pair("Karotten", "Rüebli")],
      ),
    );

    const [addedRow, removedRow] = rowsOf(RULE_TESTER_PAIRS);
    expect(addedRow).toHaveTextContent("Bergkäse");
    expect(addedRow).toHaveTextContent(
      RULE_TESTER_PAIR_SECOND("Bergkäse, gerieben"),
    );
    expect(addedRow).toHaveTextContent(RULE_TESTER_CHANGE[ResultChange.ADDED]);
    expect(removedRow).toHaveTextContent("Karotten");
    expect(removedRow).toHaveTextContent(RULE_TESTER_PAIR_SECOND("Rüebli"));
    expect(removedRow).toHaveTextContent(
      RULE_TESTER_CHANGE[ResultChange.REMOVED],
    );
  });

  test("ohne geänderte Paare keine Liste", () => {
    renderTab(testerWithDuplicates([], []));

    expect(
      screen.queryByRole("list", {name: RULE_TESTER_PAIRS}),
    ).not.toBeInTheDocument();
  });

  test.each([
    [[3, 1], "Mit deinen Änderungen: 3 neue mögliche Duplikate, 1 fällt weg."],
    [
      [1, 2],
      "Mit deinen Änderungen: 1 neues mögliches Duplikat, 2 fallen weg.",
    ],
    [[2, 0], "Mit deinen Änderungen: 2 neue mögliche Duplikate."],
    [[0, 1], "Mit deinen Änderungen fällt 1 mögliches Duplikat weg."],
    [[0, 2], "Mit deinen Änderungen fallen 2 mögliche Duplikate weg."],
    [[0, 0], "Deine Änderungen verändern die möglichen Duplikate nicht."],
  ])("Zusammenfassung %j: %s", ([addedCount, removedCount], summary) => {
    renderTab(
      testerWithDuplicates(
        pairs(addedCount, "Neu"),
        pairs(removedCount, "Alt"),
      ),
    );

    expect(screen.getByText(summary)).toBeInTheDocument();
  });

  test("grosse Anzahlen mit Tausendertrenner", () => {
    renderTab(testerWithDuplicates(pairs(1200, "Neu")));

    expect(
      screen.getByText("Mit deinen Änderungen: 1'200 neue mögliche Duplikate."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1'150 weitere Paare werden nicht angezeigt."),
    ).toBeInTheDocument();
  });

  test("höchstens 50 Paare, auch über neue und wegfallende zusammen", () => {
    renderTab(testerWithDuplicates(pairs(40, "Neu"), pairs(11, "Alt")));

    expect(rowsOf(RULE_TESTER_PAIRS)).toHaveLength(50);
    expect(
      screen.getByText("1 weiteres Paar wird nicht angezeigt."),
    ).toBeInTheDocument();
  });

  test("mehrere weitere Paare in der Mehrzahl", () => {
    renderTab(testerWithDuplicates(pairs(53, "Neu")));

    expect(
      screen.getByText("3 weitere Paare werden nicht angezeigt."),
    ).toBeInTheDocument();
  });

  test("genau 50 Paare ohne Satz", () => {
    renderTab(testerWithDuplicates(pairs(50, "Neu")));

    expect(screen.queryByText(/nicht angezeigt/)).not.toBeInTheDocument();
  });

  test("veraltete Suche mit eigenem Hinweis", () => {
    renderTab(testerWithDuplicates([pair("Karotten", "Rüebli")], [], true));

    expect(
      screen.getByText(RULE_TESTER_DUPLICATES_OUTDATED),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(RULE_TESTER_NAME_OUTDATED),
    ).not.toBeInTheDocument();
  });

  test("das Ergebnis wird Screenreadern angesagt", () => {
    renderTab(testerWithDuplicates([pair("Karotten", "Rüebli")]));

    expect(list(RULE_TESTER_PAIRS).closest("[aria-live]")).toHaveAttribute(
      "aria-live",
      "polite",
    );
  });
});

/* =====================================================================
// Zustand und Hinweise
// ===================================================================== */
describe("RuleTesterTab: Zustand und Hinweise", () => {
  test("während des Rechnens sind beide Buttons gesperrt, die Ladeanzeige steht im Button", () => {
    renderTab({...testerWithChangedRow(), isCalculating: true});

    const testButton = button(RULE_TESTER_BUTTON_TEST);
    expect(testButton).toBeDisabled();
    expect(button(RULE_TESTER_BUTTON_SEARCH_DUPLICATES)).toBeDisabled();
    expect(within(testButton).getByRole("progressbar")).toBeInTheDocument();
    expect(testButton).toHaveAttribute("aria-busy", "true");
  });

  test("die Ladeanzeige steht im geklickten Button", async () => {
    const tester = createTester();
    const {rerender} = renderTab(tester);

    await userEvent.click(button(RULE_TESTER_BUTTON_SEARCH_DUPLICATES));
    rerender(
      <RuleTesterTab
        tester={{...tester, isCalculating: true}}
        hasPendingInput={false}
        isDisabled={false}
        hasChanges={true}
      />,
    );

    const searchButton = button(RULE_TESTER_BUTTON_SEARCH_DUPLICATES);
    expect(within(searchButton).getByRole("progressbar")).toBeInTheDocument();
    expect(searchButton).toHaveAttribute("aria-busy", "true");
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
  });

  test("ohne Rechnung keine Ladeanzeige", () => {
    renderTab();

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  test("ein gesperrter Dialog sperrt beide Buttons", () => {
    renderTab(testerWithChangedRow(), {isDisabled: true});

    expect(button(RULE_TESTER_BUTTON_TEST)).toBeDisabled();
    expect(button(RULE_TESTER_BUTTON_SEARCH_DUPLICATES)).toBeDisabled();
  });

  test("offene Eingabe in einem Formular: Hinweis, Testen bleibt möglich", () => {
    renderTab(testerWithChangedRow(), {hasPendingInput: true});

    expect(screen.getByText(RULE_TESTER_PENDING_INPUT)).toBeInTheDocument();
    expect(button(RULE_TESTER_BUTTON_TEST)).toBeEnabled();
  });

  test("Materialien nicht geladen: Hinweis", () => {
    renderTab(createTester({hasMaterialLoadError: true}));

    expect(screen.getByText(RULE_TESTER_MATERIAL_ERROR)).toBeInTheDocument();
  });

  test("Rechenfehler: Hinweis", () => {
    renderTab(createTester({hasCalculationError: true}));

    expect(screen.getByText(RULE_TESTER_CALCULATION_ERROR)).toBeInTheDocument();
  });

  test("ohne Fehler und offene Eingabe keine Hinweise", () => {
    renderTab();

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
