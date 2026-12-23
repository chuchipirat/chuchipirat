/**
 * Tests für die Seite «Produkterkennung»: Kennzahlen aus den geladenen
 * Gruppen, Filter ohne neues Laden, Zustände Laden/Fehler/leer.
 */
import React from "react";
import {render, screen, within} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import {
  CreationDecision,
  CreationItemType,
} from "../../../Product/CreationLog/creationLog.types";
import {
  CreationStatsGroup,
  ItemLogTable,
} from "../../../Product/CreationLog/creationStats.types";
import {NameHintKind} from "../../../Product/Matching/nameHint.types";
import {UseCreationStatisticsReturn} from "../useCreationStatistics";
import {StatisticsPeriod} from "../statisticsPeriod";

const mockUseCreationStatistics = jest.fn();
jest.mock("../useCreationStatistics", () => ({
  useCreationStatistics: (period: StatisticsPeriod) =>
    mockUseCreationStatistics(period),
}));
jest.mock("../../../Shared/pageTitle", () => ({
  PageTitle: ({title}: {title: string}) => <h1>{title}</h1>,
}));
// Die System-Seite zieht viel nach sich; hier zählt nur der Breadcrumb
jest.mock("../../system", () => ({
  SYSTEM_BREADCRUMB: {label: "Admin", route: "/system"},
}));

import {ProductMatchingStatisticsPage} from "../productMatchingStatistics";

const group = (overrides: Partial<CreationStatsGroup>): CreationStatsGroup => ({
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

// Ausserhalb der Admin-Seiten: 10 Vorgänge, davon 4 mit Hinweis
// (1 übernommen, 1 abgebrochen, 2 trotzdem angelegt)
const GROUPS: CreationStatsGroup[] = [
  group({logCount: 5}),
  group({logCount: 1, laterDeleted: true}),
  group({
    hintKinds: [NameHintKind.SIMILAR_PRODUCT],
    logCount: 2,
    laterMerged: true,
  }),
  group({
    hintKinds: [NameHintKind.SIMILAR_PRODUCT],
    decision: CreationDecision.SUGGESTION_TAKEN,
  }),
  group({
    hintKinds: [NameHintKind.BRAND],
    itemType: CreationItemType.MATERIAL,
    decision: CreationDecision.CANCELLED,
  }),
  // Admin-Seite: nur mit Schalter
  group({isAdminOrigin: true, logCount: 20}),
];

const loaded = (
  overrides: Partial<UseCreationStatisticsReturn> = {},
): UseCreationStatisticsReturn => ({
  groups: GROUPS,
  sizes: [
    {table: ItemLogTable.CREATION, rowCount: 1400, totalBytes: 2_000_000},
    {table: ItemLogTable.DECISION, rowCount: 12, totalBytes: 500_000},
  ],
  isLoading: false,
  hasLoadError: false,
  ...overrides,
});

/** Kachel mit diesem Titel (Titel und Werte stehen in derselben Karte). */
const tile = (title: string) =>
  within(screen.getByText(title).closest(".MuiCard-root") as HTMLElement);

beforeEach(() => {
  jest.clearAllMocks();
  mockUseCreationStatistics.mockReturnValue(loaded());
});

describe("ProductMatchingStatisticsPage", () => {
  test("zeigt Titel und lädt die letzten 12 Monate", () => {
    render(<ProductMatchingStatisticsPage />);

    expect(
      screen.getByRole("heading", {name: "Produkterkennung"}),
    ).toBeInTheDocument();
    expect(mockUseCreationStatistics).toHaveBeenCalledWith(
      StatisticsPeriod.LAST_12_MONTHS,
    );
  });

  test("zählt ohne Admin-Seiten: Vorgänge und mit Hinweis", () => {
    render(<ProductMatchingStatisticsPage />);

    expect(tile("Vorgänge").getByText("10")).toBeInTheDocument();
    expect(tile("Vorgänge").getByText("4 mit Hinweis")).toBeInTheDocument();
  });

  test("Anteile beziehen sich auf die Vorgänge mit Hinweis", () => {
    render(<ProductMatchingStatisticsPage />);

    expect(tile("Vorschlag übernommen").getByText("25 %")).toBeInTheDocument();
    expect(
      tile("Vorschlag übernommen").getByText("1 von 4 mit Hinweis"),
    ).toBeInTheDocument();
    expect(tile("Abgebrochen").getByText("25 %")).toBeInTheDocument();
  });

  test("zusammengeführt und gelöscht beziehen sich auf neu Angelegtes", () => {
    render(<ProductMatchingStatisticsPage />);

    expect(tile("Später zusammengeführt").getByText("2")).toBeInTheDocument();
    expect(
      tile("Später zusammengeführt").getByText("von 8 neu angelegten"),
    ).toBeInTheDocument();
    expect(tile("Später gelöscht").getByText("1")).toBeInTheDocument();
  });

  test("zeigt Grösse beider Protokolle mit Tausendertrenner", () => {
    render(<ProductMatchingStatisticsPage />);

    expect(tile("Protokolle").getByText("2.5 MB")).toBeInTheDocument();
    expect(
      tile("Protokolle").getByText("Anlegen: 1'400 Zeilen, 2.0 MB"),
    ).toBeInTheDocument();
    expect(
      tile("Protokolle").getByText("Historie: 12 Zeilen, 0.5 MB"),
    ).toBeInTheDocument();
  });

  test("der Schalter zählt Admin-Seiten mit, ohne neu zu laden", async () => {
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);
    const callsBefore = mockUseCreationStatistics.mock.calls.length;

    await user.click(
      screen.getByRole("switch", {name: "Admin-Seiten mitzählen"}),
    );

    expect(tile("Vorgänge").getByText("30")).toBeInTheDocument();
    // Neu gerendert, aber immer mit demselben Zeitraum
    expect(
      mockUseCreationStatistics.mock.calls
        .slice(callsBefore)
        .every(([period]) => period === StatisticsPeriod.LAST_12_MONTHS),
    ).toBe(true);
  });

  test("die Liste filtert, ein zweiter Klick lässt die Wahl stehen", async () => {
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);

    await user.click(screen.getByRole("button", {name: "Materialien"}));
    expect(tile("Vorgänge").getByText("1")).toBeInTheDocument();

    await user.click(screen.getByRole("button", {name: "Materialien"}));
    expect(
      screen.getByRole("button", {name: "Materialien", pressed: true}),
    ).toBeInTheDocument();
    expect(tile("Vorgänge").getByText("1")).toBeInTheDocument();

    await user.click(screen.getByRole("button", {name: "Alle"}));
    expect(tile("Vorgänge").getByText("10")).toBeInTheDocument();
  });

  test("ein anderer Zeitraum geht an den Hook", async () => {
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);

    await user.click(screen.getByRole("combobox", {name: "Zeitraum"}));
    await user.click(screen.getByRole("option", {name: "Letzte 30 Tage"}));

    expect(mockUseCreationStatistics).toHaveBeenLastCalledWith(
      StatisticsPeriod.LAST_30_DAYS,
    );
  });

  test("während des Ladens keine Kacheln", () => {
    mockUseCreationStatistics.mockReturnValue(
      loaded({groups: [], sizes: [], isLoading: true}),
    );

    render(<ProductMatchingStatisticsPage />);

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.queryByText("Vorgänge")).not.toBeInTheDocument();
  });

  test("ein Ladefehler zeigt eine Meldung statt Kacheln", () => {
    mockUseCreationStatistics.mockReturnValue(
      loaded({groups: [], sizes: [], hasLoadError: true}),
    );

    render(<ProductMatchingStatisticsPage />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Die Auswertung konnte nicht geladen werden.",
    );
    expect(screen.queryByText("Vorgänge")).not.toBeInTheDocument();
  });

  test("ohne Vorgänge im Filter ein Hinweis statt Kacheln", () => {
    mockUseCreationStatistics.mockReturnValue(
      loaded({groups: [group({isAdminOrigin: true})]}),
    );

    render(<ProductMatchingStatisticsPage />);

    expect(
      screen.getByText("Im gewählten Zeitraum wurde nichts angelegt."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Vorgänge")).not.toBeInTheDocument();
  });
});
