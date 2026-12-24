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
import {UseDecisionLogsReturn} from "../useDecisionLogs";
import {ItemDecisionEvent} from "../../../Product/Matching/productMatching.types";
import {StatisticsPeriod} from "../statisticsPeriod";

const mockUseCreationStatistics = jest.fn();
jest.mock("../useCreationStatistics", () => ({
  useCreationStatistics: (period: StatisticsPeriod) =>
    mockUseCreationStatistics(period),
}));
const mockUseDecisionLogs = jest.fn();
jest.mock("../useDecisionLogs", () => ({
  DECISION_LOG_LIMIT: 200,
  useDecisionLogs: (period: StatisticsPeriod) => mockUseDecisionLogs(period),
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

/**
 * Kachel mit diesem Titel. Titel wie «Vorgänge» stehen auch als Spaltenkopf in
 * den Tabellen, darum nur Treffer in einer Karte.
 */
const tile = (title: string) => {
  const card = screen
    .getAllByText(title)
    .map((element) => element.closest(".MuiCard-root"))
    .find((element) => element !== null);
  if (!card) throw new Error(`Keine Kachel «${title}»`);
  return within(card as HTMLElement);
};

const HISTORY: UseDecisionLogsReturn = {
  logs: [
    {
      uid: "log-1",
      event: ItemDecisionEvent.MERGED,
      itemType: "product",
      itemUid: "p-rahm",
      itemName: "Rahm",
      nameBefore: null,
      nameAfter: null,
      targetItemUid: "p-vollrahm",
      targetName: "Vollrahm",
      deactivationReason: null,
      deactivationNote: null,
      replacementItemUid: null,
      createdAt: "2026-12-15T12:00:00Z",
    },
  ],
  hasMore: false,
  isLoading: false,
  hasLoadError: false,
};

/** Öffnet den Tab «Historie». */
const openHistory = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("tab", {name: "Historie"}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUseCreationStatistics.mockReturnValue(loaded());
  mockUseDecisionLogs.mockReturnValue(HISTORY);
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

  test("zeigt die Tabelle je Hinweis mit Spalten und Zeilen", () => {
    render(<ProductMatchingStatisticsPage />);

    const table = within(screen.getByRole("table", {name: "Je Hinweis"}));
    expect(
      table.getAllByRole("columnheader").map((cell) => cell.textContent),
    ).toEqual([
      "Hinweis",
      "Vorgänge",
      "Angelegt",
      "Übernommen",
      "Abgebrochen",
      "Später zusammengeführt",
      "Später gelöscht",
    ]);
    // Häufigste Art zuerst; Ähnliche Produkte: 2 angelegt + 1 übernommen
    expect(
      table.getAllByRole("rowheader").map((cell) => cell.textContent),
    ).toEqual(["Ähnliche Produkte", "Marke"]);
    expect(
      within(table.getByRole("row", {name: /Ähnliche Produkte/})).getByText(
        "1 (33 %)",
      ),
    ).toBeInTheDocument();
  });

  test("zeigt die Tabelle je Regelversion", () => {
    render(<ProductMatchingStatisticsPage />);

    const table = within(screen.getByRole("table", {name: "Je Regelversion"}));
    expect(
      table.getAllByRole("rowheader").map((cell) => cell.textContent),
    ).toEqual(["1"]);
    // 4 von 10 Vorgängen mit Hinweis
    expect(table.getByText("4 (40 %)")).toBeInTheDocument();
  });

  test("ohne Hinweise fehlt die Tabelle je Hinweis", () => {
    mockUseCreationStatistics.mockReturnValue(
      loaded({groups: [group({logCount: 3})]}),
    );

    render(<ProductMatchingStatisticsPage />);

    expect(
      screen.queryByRole("table", {name: "Je Hinweis"}),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("table", {name: "Je Regelversion"}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {name: "Entscheid je Hinweis"}),
    ).not.toBeInTheDocument();
  });

  test("zeigt das Diagramm, wenn es Hinweise gibt", () => {
    render(<ProductMatchingStatisticsPage />);

    expect(
      screen.getByRole("heading", {name: "Entscheid je Hinweis"}),
    ).toBeInTheDocument();
  });

  test("der Filter wirkt auch auf die Tabellen", async () => {
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);

    await user.click(screen.getByRole("button", {name: "Materialien"}));

    const table = within(screen.getByRole("table", {name: "Je Hinweis"}));
    expect(
      table.getAllByRole("rowheader").map((cell) => cell.textContent),
    ).toEqual(["Marke"]);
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

describe("ProductMatchingStatisticsPage – Historie", () => {
  test("lädt die Historie erst, wenn der Tab offen ist", async () => {
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);
    expect(mockUseDecisionLogs).not.toHaveBeenCalled();

    await openHistory(user);

    expect(mockUseDecisionLogs).toHaveBeenCalledWith(
      StatisticsPeriod.LAST_12_MONTHS,
    );
    const table = within(
      screen.getByRole("table", {name: "Entscheide der Admins"}),
    );
    expect(table.getByText("In «Vollrahm»")).toBeInTheDocument();
    expect(screen.queryByText("Vorgänge")).not.toBeInTheDocument();
    // Alle Entscheide des Zeitraums gezeigt: kein Hinweis
    expect(
      screen.queryByText(/Es gibt mehr Entscheide/),
    ).not.toBeInTheDocument();
  });

  test("in der Historie nur der Zeitraum als Filter", async () => {
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);

    await openHistory(user);

    expect(
      screen.getByRole("combobox", {name: "Zeitraum"}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("switch", {name: "Admin-Seiten mitzählen"}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: "Materialien"}),
    ).not.toBeInTheDocument();
  });

  test("der Zeitraum gilt für beide Tabs", async () => {
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);
    await user.click(screen.getByRole("combobox", {name: "Zeitraum"}));
    await user.click(screen.getByRole("option", {name: "Letzte 30 Tage"}));

    await openHistory(user);

    expect(mockUseDecisionLogs).toHaveBeenLastCalledWith(
      StatisticsPeriod.LAST_30_DAYS,
    );
  });

  test("zurück in der Auswertung ist der Filter noch gesetzt", async () => {
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);
    await user.click(screen.getByRole("button", {name: "Materialien"}));

    await openHistory(user);
    await user.click(screen.getByRole("tab", {name: "Auswertung"}));

    expect(
      screen.getByRole("button", {name: "Materialien", pressed: true}),
    ).toBeInTheDocument();
    expect(tile("Vorgänge").getByText("1")).toBeInTheDocument();
  });

  test("Hinweis, wenn es mehr Entscheide gibt", async () => {
    mockUseDecisionLogs.mockReturnValue({...HISTORY, hasMore: true});
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);

    await openHistory(user);

    expect(
      screen.getByText(
        "Es gibt mehr Entscheide, gezeigt werden die neusten 200.",
      ),
    ).toBeInTheDocument();
  });

  test("ohne Entscheide ein Hinweis statt Tabelle", async () => {
    mockUseDecisionLogs.mockReturnValue({...HISTORY, logs: []});
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);

    await openHistory(user);

    expect(
      screen.getByText("Im gewählten Zeitraum gibt es keine Entscheide."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test("ein Ladefehler zeigt die Meldung der Historie", async () => {
    mockUseDecisionLogs.mockReturnValue({
      ...HISTORY,
      logs: [],
      hasLoadError: true,
    });
    const user = userEvent.setup();
    render(<ProductMatchingStatisticsPage />);

    await openHistory(user);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Die Historie konnte nicht geladen werden.",
    );
  });
});
