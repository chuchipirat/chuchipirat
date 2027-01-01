/**
 * Unit-Tests für EventExpenseTrackingPage: Ausgaben bearbeiten und löschen,
 * Beleg-Upload.
 *
 * Testdaten und Helfer: `../__mocks__/expenseTrackingPage.mock.tsx`.
 */
// Polyfill für jsdom (react-router benötigt TextEncoder/TextDecoder) — die
// gesperrte Ansicht bindet DonationForm ein, das über authUserContext
// transitiv react-router importiert (Muster: DonationForm.test.tsx).
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import {fireEvent, screen, waitFor, within} from "@testing-library/react";
import {budget as mockBudget} from "../Budget/__mocks__/budget.mock";
import {expense as mockExpense} from "../Expense/__mocks__/expense.mock";
import {
  EXPENSE_BUDGET_NO_LONGER_EXISTS as TEXT_EXPENSE_BUDGET_NO_LONGER_EXISTS,
  DELETE_EXPENSE_DIALOG as TEXT_DELETE_EXPENSE_DIALOG,
} from "../../../../constants/text/expenseTracking";
import {ExpenseDomain, ExpensePayeeType} from "../Expense/expense.types";
import {formatAmountFromCents} from "../../../Shared/utils/currencyUtils";
import dayjs from "dayjs";
import * as Sentry from "@sentry/react";
import {
  normalizer,
  kitchenBudget,
  mottoBudget,
  mockDatabase,
  mockAuthUser,
  renderEventExpenseTrackingPage,
  makeFile,
  selectAttachmentFile,
  renderUnlockedPage,
  mockCustomDialog,
  resetExpenseTrackingMocks,
} from "../__mocks__/expenseTrackingPage.mock";
import type {DatePickerMockProps} from "../__mocks__/expenseTrackingPage.mock";
/**
 * Mock: customDialog — die Tests steuern, was die Nutzer:in «antwortet».
 * `vi.mock` muss auf oberster Ebene der Datei stehen: Es wird vor den
 * Imports ausgeführt und wirkt nicht, wenn es in einem `describe` steht.
 */
vi.mock("../../../Shared/customDialogContext", async () => ({
  ...(await vi.importActual<
    typeof import("../../../Shared/customDialogContext")
  >("../../../Shared/customDialogContext")),
  useCustomDialog: () => ({customDialog: mockCustomDialog}),
}));
/**
 * Mock: Sentry — `vi.spyOn` scheitert am ESM-Export ("Cannot redefine
 * property"), deshalb `captureException` hier ersetzen, um den gemeldeten
 * Kontext prüfen zu können.
 */
vi.mock("@sentry/react", async () => ({
  ...(await vi.importActual<typeof import("@sentry/react")>("@sentry/react")),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@mui/x-date-pickers", () => ({
  DatePicker: (props: DatePickerMockProps) => (
    <div>
      <input
        data-testid={`datepicker-${props.label}`}
        value={props.value?.isValid?.() ? props.value.format("YYYY-MM-DD") : ""}
        onChange={(event) => props.onChange?.(dayjs(event.target.value))}
      />
      {props.slotProps?.textField?.helperText}
    </div>
  ),
}));

/**
 * Mock: PDF-Modul der Abrechnung. Die Seite lädt es per `import()` nach
 * (Story 7.2, P6); so muss dieser Test react-pdf nicht mocken und prüft nur,
 * was die Seite übergibt.
 */
vi.mock("../Report/downloadExpenseReport", () => ({
  downloadExpenseReport: vi.fn(),
}));
/**
 * Mock: CSV-Download. Geprüft wird nur, was die Seite übergibt und wie sie
 * auf einen Fehler reagiert; den Inhalt prüft `downloadExpenseCsv.test.ts`.
 */
vi.mock("../Export/downloadExpenseCsv", () => ({
  downloadExpenseCsv: vi.fn(),
}));
/**
 * Mock: ZIP-Download, per `import()` nachgeladen. Geprüft wird, was die
 * Seite übergibt und wie sie Fortschritt, Hinweis und Fehler zeigt; den
 * Inhalt prüft `downloadExpenseZip.test.ts`.
 */
vi.mock("../Export/downloadExpenseZip", () => ({
  downloadExpenseZip: vi.fn(),
}));
/**
 * Mock: Analytics — die Abrechnung prüft, dass `trackEvent` keine IBAN
 * bekommt (Story 7.4, F7).
 */
vi.mock("../../../Analytics/analyticsService", async () => ({
  ...(await vi.importActual<
    typeof import("../../../Analytics/analyticsService")
  >("../../../Analytics/analyticsService")),
  trackEvent: vi.fn(),
}));

beforeEach(() => {
  resetExpenseTrackingMocks();
});

describe("EventExpenseTrackingPage: Ausgaben bearbeiten und löschen", () => {
  test("Neue Ausgabe deaktiviert, wenn kein Budget vorhanden", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([]);
    renderEventExpenseTrackingPage();
    expect(
      await screen.findByTestId("expense-tracking-unlocked"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));

    expect(
      await screen.findByTestId("expense-tracking-expenses-list"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", {name: "Neue Ausgabe"})).toBeDisabled();
  });
  test("Neue Ausgabe aktiviert, sobald ein Budget vorhanden ist", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    expect(screen.getByRole("button", {name: "Neue Ausgabe"})).toBeEnabled();
  });
  test("Neue Ausgabe aktualisiert Liste und Fortschrittsbalken der Karte", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);

    const newExpense = {
      ...mockExpense,
      id: "expense-new-1",
      budgetId: kitchenBudget.id,
      label: "Coop",
      amountInCents: 1780,
      currency: "CHF",
    };
    mockDatabase.expenses.createExpense.mockResolvedValueOnce({
      id: newExpense.id,
      value: newExpense,
    });
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
    ]);

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByRole("button", {name: "Neue Ausgabe"}));

    fireEvent.change(screen.getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.change(screen.getByLabelText("Betrag"), {
      target: {value: "17.80"},
    });

    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Währung"}));
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));

    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Küche"}));

    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    // Neue Zeile: eigener Betrag, gescoped auf ihre eigene Zeile
    const newRow = await screen.findByTestId(`expense-${newExpense.id}`);
    expect(
      within(newRow).getByText(normalizer(formatAmountFromCents(1780, "CHF"))),
    ).toBeInTheDocument();

    // Gruppenkopf: Summe aus bestehender + neuer Ausgabe, gescoped auf den Kopf
    const groupHeader = screen.getByTestId(
      `budget-subheader-${kitchenBudget.id}`,
    );
    expect(
      within(groupHeader).getByText(
        normalizer(formatAmountFromCents(2280, "CHF")),
      ),
    ).toBeInTheDocument();

    // Dialog schliesst mit Fade-Transition — erst warten, bis er wirklich
    // weg ist, sonst ist der Rest der Seite noch aria-hidden.
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    // 2) Zurück zur Übersicht: Fortschrittsbalken/Betrag der Karte ist aktualisiert
    fireEvent.click(screen.getByRole("button", {name: "Übersicht"}));
    const card = await screen.findByTestId(kitchenBudget.id);
    expect(
      within(card).getByText(normalizer(formatAmountFromCents(2280, "CHF"))),
    ).toBeInTheDocument();
  });
  test("Fehlerfall beim Speichern zeigt eine Fehlermeldung, State bleibt unverändert", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
    ]);
    mockDatabase.expenses.createExpense.mockRejectedValueOnce(
      new Error("Speichern fehlgeschlagen"),
    );

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByRole("button", {name: "Neue Ausgabe"}));
    fireEvent.change(screen.getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.change(screen.getByLabelText("Betrag"), {
      target: {value: "17.80"},
    });
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Währung"}));
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Küche"}));
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(await screen.findByRole("alert")).toBeInTheDocument();

    // Kein neuer Eintrag: Liste zeigt weiterhin nur die bestehende Ausgabe
    expect(screen.queryByText("Coop")).not.toBeInTheDocument();
    const groupHeader = screen.getByTestId(
      `budget-subheader-${kitchenBudget.id}`,
    );
    expect(
      within(groupHeader).getByText(
        normalizer(formatAmountFromCents(500, "CHF")),
      ),
    ).toBeInTheDocument();
  });
  test("Platzhalter für die zahlende Instanz werden beim Anlegen mitgeschickt", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.createExpense.mockResolvedValueOnce({
      id: "expense-new-2",
      value: {
        ...mockExpense,
        id: "expense-new-2",
        budgetId: kitchenBudget.id,
        label: "Coop",
        amountInCents: 1780,
        currency: "CHF",
      },
    });

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByRole("button", {name: "Neue Ausgabe"}));
    fireEvent.change(screen.getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.change(screen.getByLabelText("Betrag"), {
      target: {value: "17.80"},
    });
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Währung"}));
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Küche"}));
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.expenses.createExpense).toHaveBeenCalledWith(
        expect.objectContaining({
          budgetId: kitchenBudget.id,
          label: "Coop",
          amountInCents: 1780,
          currency: "CHF",
          payeeType: ExpensePayeeType.NO_REFUND_NEEDED,
          payeeUserId: null,
          payeeName: null,
        }),
        mockAuthUser,
      ),
    );
  });
  test("Budget-Auswahl merkt sich beim nächsten Anlegen das zuletzt verwendete Budget", async () => {
    const mottoBudget = {...mockBudget, id: "budget-002", name: "Motto"};
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
      mottoBudget,
    ]);
    mockDatabase.expenses.createExpense.mockResolvedValueOnce({
      id: "expense-new-3",
      value: {
        ...mockExpense,
        id: "expense-new-3",
        budgetId: mottoBudget.id,
        label: "Deko",
        amountInCents: 2500,
        currency: "CHF",
      },
    });

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    // Erste Ausgabe: bewusst NICHT das erste Budget der Liste wählen
    fireEvent.click(screen.getByRole("button", {name: "Neue Ausgabe"}));
    fireEvent.change(screen.getByLabelText("Bezeichnung"), {
      target: {value: "Deko"},
    });
    fireEvent.change(screen.getByLabelText("Betrag"), {
      target: {value: "25.00"},
    });
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Währung"}));
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Motto"}));
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.expenses.createExpense).toHaveBeenCalled(),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    // Zweite Ausgabe: Budget-Auswahl soll bereits "Motto" zeigen, nicht
    // "Küche" (das erste Budget in der Liste)
    fireEvent.click(screen.getByRole("button", {name: "Neue Ausgabe"}));
    expect(screen.getByRole("combobox", {name: "Budget"})).toHaveTextContent(
      "Motto",
    );
  });
  test("Klick auf eine Zeile öffnet den Dialog mit den Werten der Ausgabe", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
    ]);

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Bezeichnung")).toHaveValue("Migros");
    expect(within(dialog).getByLabelText("Betrag")).toHaveValue("5.00");
    expect(
      within(dialog).getByRole("button", {name: "Löschen"}),
    ).toBeInTheDocument();
  });
  test("Änderung einer Ausgabe", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
      mottoBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
      {
        ...mockExpense,
        id: "expense-existing-2",
        budgetId: kitchenBudget.id,
        label: "Coop",
        amountInCents: 2500,
        currency: "CHF",
      },
      {
        ...mockExpense,
        id: "expense-existing-3",
        budgetId: mottoBudget.id,
        label: "Bau und Hobby",
        amountInCents: 3300,
        currency: "CHF",
      },
    ]);
    mockDatabase.expenses.updateExpense.mockResolvedValueOnce({
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: mottoBudget.id,
      label: "Coop",
      amountInCents: 770,
      currency: "CHF",
    });

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));

    const dialog = await screen.findByRole("dialog");

    // Wert, Budget und Bezeichnung ändern
    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });

    fireEvent.change(within(dialog).getByLabelText("Betrag"), {
      target: {value: "7.70"},
    });

    fireEvent.mouseDown(within(dialog).getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Motto"}));

    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.expenses.updateExpense).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "expense-existing-1",
          eventId: "evt-1",
          budgetId: "budget-002",
          amountInCents: 770,
          currency: "CHF",
          label: "Coop",
          comment: "Vorweekend",
        }),
        mockAuthUser,
      ),
    );

    expect(
      await within(screen.getByTestId("expense-expense-existing-1")).findByText(
        "Coop",
      ),
    ).toBeInTheDocument();

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    // 2) Zurück zur Übersicht: Fortschrittsbalken/Betrag der Karte ist aktualisiert
    fireEvent.click(screen.getByRole("button", {name: "Übersicht"}));

    await waitFor(() =>
      expect(
        within(screen.getByTestId(kitchenBudget.id)).getByText(
          normalizer(formatAmountFromCents(2500, "CHF")),
        ),
      ).toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        within(screen.getByTestId(mottoBudget.id)).getByText(
          normalizer(formatAmountFromCents(4070, "CHF")),
        ),
      ).toBeInTheDocument(),
    );
  });
  test("Neue Ausgabe mit bestehender Person sendet payeeUserId", async () => {
    mockDatabase.expenses.createExpense.mockResolvedValueOnce({
      id: "expense-new-1",
      value: {...mockExpense, id: "expense-new-1"},
    });

    await renderUnlockedPage([kitchenBudget]);
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByRole("button", {name: "Neue Ausgabe"}));
    const dialog = await screen.findByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Sackmesser"},
    });
    fireEvent.change(within(dialog).getByLabelText("Betrag"), {
      target: {value: "12.00"},
    });

    fireEvent.mouseDown(
      within(dialog).getByRole("combobox", {name: "Währung"}),
    );
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));

    fireEvent.mouseDown(within(dialog).getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Küche"}));

    fireEvent.click(
      within(dialog).getByRole("radio", {name: "Bestehende Person"}),
    );

    fireEvent.mouseDown(within(dialog).getByRole("combobox", {name: "Name"}));
    fireEvent.click(screen.getByRole("option", {name: "Max Muster"}));

    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.expenses.createExpense).toHaveBeenCalledWith(
        expect.objectContaining({
          payeeType: "existing_user",
          payeeUserId: "user-123",
          payeeName: null,
        }),
        mockAuthUser,
      ),
    );
  });
  test("Neue Ausgabe mit Neuer Person sendet payerName", async () => {
    mockDatabase.expenses.createExpense.mockResolvedValueOnce({
      id: "expense-new-1",
      value: {...mockExpense, id: "expense-new-1"},
    });

    await renderUnlockedPage([kitchenBudget]);
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByRole("button", {name: "Neue Ausgabe"}));
    const dialog = await screen.findByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Sackmesser"},
    });
    fireEvent.change(within(dialog).getByLabelText("Betrag"), {
      target: {value: "12.00"},
    });

    fireEvent.mouseDown(
      within(dialog).getByRole("combobox", {name: "Währung"}),
    );
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));

    fireEvent.mouseDown(within(dialog).getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Küche"}));

    fireEvent.click(
      within(dialog).getByRole("radio", {name: "Neue Person erfassen"}),
    );

    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: {value: "Externe Person"},
    });

    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.expenses.createExpense).toHaveBeenCalledWith(
        expect.objectContaining({
          payeeType: "new_person",
          payeeUserId: null,
          payeeName: "Externe Person",
        }),
        mockAuthUser,
      ),
    );
  });

  test("Änderung der Ausgabe, wird auf Budgetkarte wiederspiegelt", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.updateExpense.mockResolvedValueOnce({
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      label: "Migros",
      amountInCents: 1595,
      currency: "CHF",
    });

    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
      {
        ...mockExpense,
        id: "expense-existing-2",
        budgetId: kitchenBudget.id,
        label: "Coop",
        amountInCents: 2500,
        currency: "CHF",
      },
    ]);

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText("Betrag"), {
      target: {value: "15.95"},
    });

    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(
        within(screen.getByTestId("expense-expense-existing-1")).getByText(
          normalizer(formatAmountFromCents(1595, "CHF")),
        ),
      ).toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    // 2) Zurück zur Übersicht: Fortschrittsbalken/Betrag der Karte ist aktualisiert
    fireEvent.click(screen.getByRole("button", {name: "Übersicht"}));

    await waitFor(() =>
      expect(
        within(screen.getByTestId(kitchenBudget.id)).getByText(
          normalizer(formatAmountFromCents(4095, "CHF")),
        ),
      ).toBeInTheDocument(),
    );
  });
  /* ------------------------------------------
  // Löschen
  // ------------------------------------------ */

  test("nach Bestätigung wird die Ausgabe gelöscht, der Listeneintrag entfernt und die Budgetkarte aktualisiert", async () => {
    mockCustomDialog.mockResolvedValue(true); // Nutzer:in bestätigt
    mockDatabase.expenses.deleteExpense.mockResolvedValueOnce(undefined);
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
      {
        ...mockExpense,
        id: "expense-existing-2",
        budgetId: kitchenBudget.id,
        label: "Coop",
        amountInCents: 1600,
        currency: "CHF",
      },
    ]);

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", {name: "Löschen"}));

    await waitFor(() =>
      expect(mockDatabase.expenses.deleteExpense).toHaveBeenCalledWith(
        "expense-existing-1",
      ),
    );
    expect(mockCustomDialog).toHaveBeenCalledWith(
      expect.objectContaining({
        title: TEXT_DELETE_EXPENSE_DIALOG("Migros", 500, "CHF"),
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByTestId("expense-expense-existing-1"),
      ).not.toBeInTheDocument(),
    );

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    // 2) Zurück zur Übersicht: Fortschrittsbalken/Betrag der Karte ist aktualisiert
    fireEvent.click(screen.getByRole("button", {name: "Übersicht"}));

    await waitFor(() =>
      expect(
        within(screen.getByTestId(kitchenBudget.id)).getByText(
          normalizer(formatAmountFromCents(1600, "CHF")),
        ),
      ).toBeInTheDocument(),
    );
  });

  test("bei Abbruch bleibt die Ausgabe bestehen", async () => {
    mockCustomDialog.mockResolvedValue(false); // Nutzer:in bricht ab

    mockDatabase.expenses.deleteExpense.mockResolvedValueOnce(undefined);
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
      {
        ...mockExpense,
        id: "expense-existing-2",
        budgetId: kitchenBudget.id,
        label: "Coop",
        amountInCents: 1600,
        currency: "CHF",
      },
    ]);

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", {name: "Löschen"}));

    await waitFor(() => expect(mockCustomDialog).toHaveBeenCalledTimes(1));
    expect(mockDatabase.expenses.deleteExpense).not.toHaveBeenCalled();
    expect(
      screen.getByTestId("expense-expense-existing-1"),
    ).toBeInTheDocument();
  });
  test("Fehlerfall beim Bearbeiten zeigt eine Fehlermeldung, State bleibt unverändert", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
    ]);
    mockDatabase.expenses.updateExpense.mockRejectedValueOnce(
      new Error("Speichern fehlgeschlagen"),
    );

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    expect(await screen.findByRole("alert")).toBeInTheDocument();

    // State blieb unverändert: Zeile zeigt weiterhin die alte Bezeichnung
    expect(
      within(screen.getByTestId("expense-expense-existing-1")).getByText(
        "Migros",
      ),
    ).toBeInTheDocument();
  });
  test("Fehlerfall beim Löschen zeigt eine Fehlermeldung, die Ausgabe bleibt bestehen", async () => {
    mockCustomDialog.mockResolvedValue(true); // Nutzer:in bestätigt
    mockDatabase.expenses.deleteExpense.mockRejectedValueOnce(
      new Error("Löschen fehlgeschlagen"),
    );
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
    ]);

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", {name: "Löschen"}));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByTestId("expense-expense-existing-1"),
    ).toBeInTheDocument();
  });
  test("Randfall: Ausgabe wurde von anderer Sitzung bereits gelöscht", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
    ]);
    mockDatabase.expenses.updateExpense.mockRejectedValueOnce({
      code: "PGRST116",
      message: "JSON object requested, multiple (or no) rows returned",
    });

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  /** Fehlerform aus Sentry (CHUCHIPIRAT-JT): Budget wurde inzwischen gelöscht. */
  const deletedBudgetError = {
    code: "23503",
    details: 'Key is not present in table "event_budgets".',
    hint: null,
    message:
      'insert or update on table "event_expenses" violates foreign key constraint "event_expenses_budget_id_fkey"',
  };

  /** Lädt die Abrechnung mit einer bestehenden Ausgabe und öffnet die Liste. */
  const renderWithExistingExpense = async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
      },
    ]);
    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");
  };

  test("Budget inzwischen gelöscht: Anlegen zeigt einen Hinweis und meldet nichts an Sentry", async () => {
    mockDatabase.expenses.createExpense.mockRejectedValueOnce(
      deletedBudgetError,
    );
    await renderWithExistingExpense();

    fireEvent.click(screen.getByRole("button", {name: "Neue Ausgabe"}));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.change(within(dialog).getByLabelText("Betrag"), {
      target: {value: "17.80"},
    });
    fireEvent.mouseDown(
      within(dialog).getByRole("combobox", {name: "Währung"}),
    );
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));
    fireEvent.mouseDown(within(dialog).getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Küche"}));
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      TEXT_EXPENSE_BUDGET_NO_LONGER_EXISTS,
    );
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("Budget inzwischen gelöscht: Bearbeiten zeigt einen Hinweis und meldet nichts an Sentry", async () => {
    mockDatabase.expenses.updateExpense.mockRejectedValueOnce(
      deletedBudgetError,
    );
    await renderWithExistingExpense();

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      TEXT_EXPENSE_BUDGET_NO_LONGER_EXISTS,
    );
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("anderer Fremdschlüssel-Fehler bleibt ein gemeldeter Fehler (Gegenprobe)", async () => {
    mockDatabase.expenses.updateExpense.mockRejectedValueOnce({
      ...deletedBudgetError,
      message:
        'insert or update on table "event_expenses" violates foreign key constraint "event_expenses_event_id_fkey"',
    });
    await renderWithExistingExpense();

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    expect(await screen.findByRole("alert")).not.toHaveTextContent(
      TEXT_EXPENSE_BUDGET_NO_LONGER_EXISTS,
    );
    expect(Sentry.captureException).toHaveBeenCalled();
  });
});
/* =====================================================================
// Beleg-Upload (Story 4.2)
// ===================================================================== */
describe("EventExpenseTrackingPage: Beleg-Upload", () => {
  /** Öffnet den Anlegen-Dialog und füllt die Pflichtfelder einer Ausgabe aus. */
  const openNewExpenseDialogAndFillRequiredFields = async () => {
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");
    fireEvent.click(screen.getByRole("button", {name: "Neue Ausgabe"}));
    const dialog = await screen.findByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.change(within(dialog).getByLabelText("Betrag"), {
      target: {value: "17.80"},
    });
    fireEvent.mouseDown(
      within(dialog).getByRole("combobox", {name: "Währung"}),
    );
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));
    fireEvent.mouseDown(within(dialog).getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Küche"}));

    return dialog;
  };

  /** Öffnet den Bearbeiten-Dialog der übergebenen Ausgabe. */
  const openExistingExpenseDialog = async (expense: ExpenseDomain) => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([expense]);

    const result = renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");
    fireEvent.click(screen.getByTestId(`expense-${expense.id}`));
    const dialog = await screen.findByRole("dialog");

    return {...result, dialog};
  };

  test("Neue Ausgabe mit Beleg: lädt die Datei erst nach dem Anlegen hoch und verknüpft sie", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    const createdExpense = {
      ...mockExpense,
      id: "expense-new-1",
      budgetId: kitchenBudget.id,
      label: "Coop",
      amountInCents: 1780,
      currency: "CHF",
    };
    mockDatabase.expenses.createExpense.mockResolvedValueOnce({
      id: createdExpense.id,
      value: createdExpense,
    });
    mockDatabase.expenses.updateExpense.mockResolvedValueOnce({
      ...createdExpense,
      attachmentPath: "evt-1/expenses/expense-new-1.pdf",
      attachmentOriginalFilename: "beleg.pdf",
    });

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");
    const dialog = await openNewExpenseDialogAndFillRequiredFields();

    selectAttachmentFile(makeFile("beleg.pdf", "application/pdf"));
    // Dropzone ist weg, Dateiname wird stattdessen angezeigt
    expect(within(dialog).getByText("beleg.pdf")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.expenses.createExpense).toHaveBeenCalled(),
    );
    // Upload erst NACH dem Anlegen, mit dem von der DB vergebenen Pfad
    await waitFor(() =>
      expect(mockDatabase.storage.expenses.upload).toHaveBeenCalledWith(
        "evt-1/expenses/expense-new-1.pdf",
        expect.any(File),
        "application/pdf",
        "0", // cacheControl: kein Stale-Cache beim Wiederverwenden des Pfads
      ),
    );
    await waitFor(() =>
      expect(mockDatabase.expenses.updateExpense).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "expense-new-1",
          attachmentPath: "evt-1/expenses/expense-new-1.pdf",
          attachmentOriginalFilename: "beleg.pdf",
        }),
        mockAuthUser,
      ),
    );
  });

  test("Schlägt der Beleg-Upload fehl, bleibt die neu angelegte Ausgabe trotzdem bestehen", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    const createdExpense = {
      ...mockExpense,
      id: "expense-new-1",
      budgetId: kitchenBudget.id,
      label: "Coop",
      amountInCents: 1780,
      currency: "CHF",
    };
    mockDatabase.expenses.createExpense.mockResolvedValueOnce({
      id: createdExpense.id,
      value: createdExpense,
    });
    mockDatabase.storage.expenses.upload.mockRejectedValueOnce(
      new Error("Upload fehlgeschlagen"),
    );

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");
    await openNewExpenseDialogAndFillRequiredFields();
    selectAttachmentFile(makeFile("beleg.pdf", "application/pdf"));
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    // Die Ausgabe selbst wurde angelegt (nur der Beleg scheiterte) — daneben
    // erscheint auch die normale Erfolgs-Snackbar fürs Anlegen, deshalb hier
    // gezielt auf den Fehlertext statt auf role="alert" prüfen.
    expect(
      await screen.findByTestId(`expense-${createdExpense.id}`),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Upload fehlgeschlagen"),
    ).toBeInTheDocument();
    expect(mockDatabase.expenses.updateExpense).not.toHaveBeenCalled();
  });

  test("Ersetzen mit anderer Dateiendung löscht den alten Pfad vor dem Hochladen", async () => {
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      attachmentPath: "evt-1/expenses/expense-existing-1.jpg",
      attachmentOriginalFilename: "foto.jpg",
    };
    const {dialog} = await openExistingExpenseDialog(existingExpense);
    mockDatabase.expenses.updateExpense.mockResolvedValueOnce({
      ...existingExpense,
      attachmentPath: "evt-1/expenses/expense-existing-1.pdf",
      attachmentOriginalFilename: "beleg.pdf",
    });

    // Bestehenden Beleg erst zum Entfernen markieren, dann eine neue Datei
    // auswählen — das hebt die Markierung wieder auf (siehe Dialog-Logik)
    fireEvent.click(
      within(dialog).getByRole("button", {name: "Beleg löschen"}),
    );
    selectAttachmentFile(makeFile("beleg.pdf", "application/pdf"));
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.storage.expenses.remove).toHaveBeenCalledWith(
        "evt-1/expenses/expense-existing-1.jpg",
      ),
    );
    expect(mockDatabase.storage.expenses.upload).toHaveBeenCalledWith(
      "evt-1/expenses/expense-existing-1.pdf",
      expect.any(File),
      "application/pdf",
      "0", // cacheControl: kein Stale-Cache beim Wiederverwenden des Pfads
    );
    expect(mockDatabase.expenses.updateExpense).toHaveBeenCalledWith(
      expect.objectContaining({
        attachmentPath: "evt-1/expenses/expense-existing-1.pdf",
        attachmentOriginalFilename: "beleg.pdf",
      }),
      mockAuthUser,
    );
  });

  test("Ersetzen mit derselben Dateiendung überschreibt, ohne vorher zu löschen", async () => {
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      attachmentPath: "evt-1/expenses/expense-existing-1.jpg",
      attachmentOriginalFilename: "altes-foto.jpg",
    };
    const {dialog} = await openExistingExpenseDialog(existingExpense);
    mockDatabase.expenses.updateExpense.mockResolvedValueOnce({
      ...existingExpense,
      attachmentOriginalFilename: "neues-foto.jpg",
    });

    fireEvent.click(
      within(dialog).getByRole("button", {name: "Beleg löschen"}),
    );
    selectAttachmentFile(makeFile("neues-foto.jpg", "image/jpeg"));
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.storage.expenses.upload).toHaveBeenCalledWith(
        "evt-1/expenses/expense-existing-1.jpg",
        expect.any(File),
        "image/jpeg",
        "0", // cacheControl: kein Stale-Cache beim Wiederverwenden des Pfads
      ),
    );
    // Gleicher Pfad wie vorher → kein explizites Löschen nötig (upsert überschreibt)
    expect(mockDatabase.storage.expenses.remove).not.toHaveBeenCalled();
  });

  test("Beleg entfernen löscht ihn aus dem Storage und setzt den Pfad auf null", async () => {
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      attachmentPath: "evt-1/expenses/expense-existing-1.jpg",
      attachmentOriginalFilename: "foto.jpg",
    };
    const {dialog} = await openExistingExpenseDialog(existingExpense);
    mockDatabase.expenses.updateExpense.mockResolvedValueOnce({
      ...existingExpense,
      attachmentPath: null,
      attachmentOriginalFilename: null,
    });

    fireEvent.click(
      within(dialog).getByRole("button", {name: "Beleg löschen"}),
    );
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.storage.expenses.remove).toHaveBeenCalledWith(
        "evt-1/expenses/expense-existing-1.jpg",
      ),
    );
    expect(mockDatabase.expenses.updateExpense).toHaveBeenCalledWith(
      expect.objectContaining({
        attachmentPath: null,
        attachmentOriginalFilename: null,
      }),
      mockAuthUser,
    );
    expect(mockDatabase.storage.expenses.upload).not.toHaveBeenCalled();
  });

  test("Bearbeiten ohne den Beleg anzufassen behält den bestehenden Pfad (Regressionstest)", async () => {
    // Ohne den Fix würde transformInputToExpenseDomain()'s hartkodiertes
    // null hier den bestehenden Beleg aus der DB löschen, obwohl nur die
    // Bezeichnung geändert wurde.
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      attachmentPath: "evt-1/expenses/expense-existing-1.pdf",
      attachmentOriginalFilename: "beleg.pdf",
    };
    const {dialog} = await openExistingExpenseDialog(existingExpense);
    mockDatabase.expenses.updateExpense.mockResolvedValueOnce({
      ...existingExpense,
      label: "Coop",
    });

    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.expenses.updateExpense).toHaveBeenCalledWith(
        expect.objectContaining({
          label: "Coop",
          attachmentPath: "evt-1/expenses/expense-existing-1.pdf",
          attachmentOriginalFilename: "beleg.pdf",
        }),
        mockAuthUser,
      ),
    );
    expect(mockDatabase.storage.expenses.upload).not.toHaveBeenCalled();
    expect(mockDatabase.storage.expenses.remove).not.toHaveBeenCalled();
  });
});
/* =====================================================================
// Ausgabe mit Beleg löschen (Story 4.3)
// ===================================================================== */
describe("EventExpenseTrackingPage: Ausgabe mit Beleg löschen", () => {
  const ATTACHMENT_PATH = "evt-1/expenses/expense-existing-1.pdf";

  /**
   * Rendert die freigeschaltete Seite mit genau einer Ausgabe, öffnet deren
   * Dialog und bestätigt das Löschen.
   *
   * @param attachmentPath - Beleg-Pfad der Ausgabe oder `null` (ohne Beleg).
   */
  const deleteExpenseViaDialog = async (attachmentPath: string | null) => {
    mockCustomDialog.mockResolvedValue(true); // Nutzer:in bestätigt
    mockDatabase.expenses.deleteExpense.mockResolvedValueOnce(undefined);
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
        attachmentPath,
        attachmentOriginalFilename: attachmentPath ? "beleg.pdf" : null,
      },
    ]);

    renderEventExpenseTrackingPage();
    await screen.findByTestId("expense-tracking-unlocked");
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-tracking-expenses-list");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", {name: "Löschen"}));

    await waitFor(() =>
      expect(mockDatabase.expenses.deleteExpense).toHaveBeenCalledWith(
        "expense-existing-1",
      ),
    );
  };

  test("mit Beleg: entfernt zusätzlich das Storage-Objekt, nach deleteExpense", async () => {
    await deleteExpenseViaDialog(ATTACHMENT_PATH);

    await waitFor(() =>
      expect(mockDatabase.storage.expenses.remove).toHaveBeenCalledWith(
        ATTACHMENT_PATH,
      ),
    );
    // Erst die DB-Zeile, dann die Datei: scheitert das DB-Löschen, darf der
    // Beleg nicht schon weg sein (sonst zeigt die Ausgabe auf eine leere Datei).
    expect(
      mockDatabase.expenses.deleteExpense.mock.invocationCallOrder[0],
    ).toBeLessThan(
      mockDatabase.storage.expenses.remove.mock.invocationCallOrder[0],
    );
    expect(mockDatabase.storage.expenses.remove).toHaveBeenCalledTimes(1);
  });

  test("ohne Beleg: ruft remove() nicht auf (Regressionstest)", async () => {
    await deleteExpenseViaDialog(null);

    await waitFor(() =>
      expect(
        screen.queryByTestId("expense-expense-existing-1"),
      ).not.toBeInTheDocument(),
    );
    expect(mockDatabase.storage.expenses.remove).not.toHaveBeenCalled();
  });

  test("scheitert das Entfernen des Belegs, bleibt die Ausgabe gelöscht und ein Fehler erscheint", async () => {
    const sentrySpy = vi.mocked(Sentry.captureException);
    const storageError = new Error("Beleg konnte nicht gelöscht werden");
    mockDatabase.storage.expenses.remove.mockRejectedValueOnce(storageError);

    await deleteExpenseViaDialog(ATTACHMENT_PATH);

    // Zwei Alerts: die Erfolgs-Snackbar fürs Löschen und die Fehlermeldung.
    const alerts = await screen.findAllByRole("alert");
    expect(
      alerts.some((alert) => alert.textContent?.includes(storageError.message)),
    ).toBe(true);
    expect(
      screen.queryByTestId("expense-expense-existing-1"),
    ).not.toBeInTheDocument();
    // Der Kontext landet nur in Sentry, nicht im UI — daran ist erkennbar,
    // dass der Fehler vom Beleg stammt und nicht vom Löschen der Ausgabe.
    expect(sentrySpy).toHaveBeenCalledWith(storageError, {
      extra: {context: "Beleg löschen"},
    });
    expect(sentrySpy).not.toHaveBeenCalledWith(expect.anything(), {
      extra: {context: "Ausgabe löschen"},
    });
  });
});
/* =====================================================================
// Realtime-Subscription der Ausgaben
// ===================================================================== */
