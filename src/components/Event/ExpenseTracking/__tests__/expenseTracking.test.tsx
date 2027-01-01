/**
 * Unit-Tests für EventExpenseTrackingPage: Ansicht, Budgets, Realtime und
 * Hervorhebung von Fremdänderungen.
 *
 * Testdaten und Helfer: `../__mocks__/expenseTrackingPage.mock.tsx`.
 */
// Polyfill für jsdom (react-router benötigt TextEncoder/TextDecoder) — die
// gesperrte Ansicht bindet DonationForm ein, das über authUserContext
// transitiv react-router importiert (Muster: DonationForm.test.tsx).
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import {
  act,
  fireEvent,
  getDefaultNormalizer,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {getHelpPageUrl} from "../../../Navigation/helpCenter";
import {BudgetType, BudgetIcon} from "../Budget/budget.types";
import {budget as mockBudget} from "../Budget/__mocks__/budget.mock";
import {buildMenuplan} from "../Evaluation/__mocks__/menuplan.mock";
import {expense as mockExpense} from "../Expense/__mocks__/expense.mock";
import {REALTIME_RECONNECTING as TEXT_REALTIME_RECONNECTING} from "../../../../constants/text";
import {
  NEW_BUDGET as TEXT_NEW_BUDGET,
  NEW_EXPENSE as TEXT_NEW_EXPENSE,
  EXPENSE_TRACKING_EVALUATION as TEXT_EXPENSE_TRACKING_EVALUATION,
  EVALUATION_AVERAGE_PER_MEAL as TEXT_EVALUATION_AVERAGE_PER_MEAL,
  EVALUATION_NO_EXPENSES as TEXT_EVALUATION_NO_EXPENSES,
  BUDGET_HAS_EXPENSES as TEXT_BUDGET_HAS_EXPENSES,
  DELETE_BUDGET_DIALOG as TEXT_DELETE_BUDGET_DIALOG,
  ONLY_WITHOUT_RECEIPT as TEXT_ONLY_WITHOUT_RECEIPT,
  ALL_EXPENSES_HAVE_A_RECEIPT as TEXT_ALL_EXPENSES_HAVE_A_RECEIPT,
  EXPENSE_TRACKING_PREVIEW_DONATE_BUTTON as TEXT_EXPENSE_TRACKING_PREVIEW_DONATE_BUTTON,
} from "../../../../constants/text/expenseTracking";
import {SHOW as TEXT_SHOW} from "../../../../constants/text/shared";
import {ExpenseDomain, ExpensePayeeType} from "../Expense/expense.types";
import {formatAmountFromCents} from "../../../Shared/utils/currencyUtils";
import dayjs from "dayjs";
import * as Sentry from "@sentry/react";
import {ERROR_SESSION_EXPIRED as TEXT_ERROR_SESSION_EXPIRED} from "../../../../constants/text/errors";
import {trackEvent} from "../../../Analytics/analyticsService";
import {AnalyticsEvent} from "../../../Analytics/analyticsEvents";
import {
  normalizer,
  kitchenBudget,
  mottoBudget,
  mockEvent,
  mockUnsubscribeBudgets,
  mockUnsubscribeExpenses,
  mockDatabase,
  mockAuthUser,
  renderEventExpenseTrackingPage,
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

describe("EventExpenseTrackingPage", () => {
  test("Sitzung abgelaufen beim Laden: Hinweis zum Neuladen, keine Meldung an Sentry", async () => {
    // Fehlerform aus Sentry (CHUCHIPIRAT-JS): Uhr von Gerät und Server weichen ab
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.budgets.getBudgetsForEvent.mockRejectedValueOnce({
      code: "PGRST303",
      details: null,
      hint: null,
      message: "JWT issued at future",
    });

    renderEventExpenseTrackingPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      TEXT_ERROR_SESSION_EXPIRED,
    );
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("ohne Spende: gesperrte Ansicht", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([]);

    renderEventExpenseTrackingPage();

    expect(
      await screen.findByTestId("expense-tracking-locked"),
    ).toBeInTheDocument();
  });

  test("ohne Spende: Vorschau unter dem Spendenformular", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([]);

    renderEventExpenseTrackingPage();

    expect(
      await screen.findByTestId("expense-tracking-preview-area"),
    ).toBeInTheDocument();
  });

  test("ohne Spende: Vorschau steht nicht in der Karte mit dem Spendenformular", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([]);

    renderEventExpenseTrackingPage();

    const area = await screen.findByTestId("expense-tracking-preview-area");
    expect(
      screen.getByTestId("expense-tracking-locked").closest(".MuiCard-root"),
    ).not.toContainElement(area);
  });

  test("ohne Spende: «Zur Spende» zählt den Klick, scrollt zum Formular und fokussiert es", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([]);
    // jsdom kennt scrollIntoView nicht; nach dem Test wieder entfernen
    const originalScrollIntoView = Element.prototype.scrollIntoView;
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    try {
      renderEventExpenseTrackingPage();
      fireEvent.click(
        await screen.findByRole("button", {
          name: TEXT_EXPENSE_TRACKING_PREVIEW_DONATE_BUTTON,
        }),
      );

      const donationForm = screen.getByTestId("expense-tracking-locked");
      expect(trackEvent).toHaveBeenCalledWith(
        AnalyticsEvent.DONATION_PREVIEW_CTA_CLICKED,
      );
      expect(scrollIntoView.mock.contexts).toContain(donationForm);
      expect(document.activeElement).toBe(donationForm);
    } finally {
      Element.prototype.scrollIntoView = originalScrollIntoView;
    }
  });

  test("mit Spende: keine Vorschau", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);

    renderEventExpenseTrackingPage();

    await screen.findByTestId("expense-tracking-unlocked");
    expect(
      screen.queryByTestId("expense-tracking-preview-area"),
    ).not.toBeInTheDocument();
  });

  test("während des Ladens: keine Vorschau", () => {
    mockDatabase.donations.getEventDonations.mockReturnValueOnce(
      new Promise(() => {}),
    );

    renderEventExpenseTrackingPage();

    expect(
      screen.queryByTestId("expense-tracking-preview-area"),
    ).not.toBeInTheDocument();
  });

  test("Anlass vor über einem Jahr: keine Warnung zu fehlenden Belegen", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "old-expense",
        budgetId: kitchenBudget.id,
        label: "Alter Einkauf",
        attachmentPath: null,
      },
    ]);
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);

    renderEventExpenseTrackingPage({
      event: {
        ...mockEvent,
        dates: [
          {
            uid: "date-old",
            pos: 1,
            from: new Date(2020, 5, 15),
            to: new Date(2020, 5, 20),
          },
        ],
      },
    });

    await screen.findByTestId("expense-tracking-unlocked");
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    expect(await screen.findByText("Alter Einkauf")).toBeInTheDocument();
    expect(
      screen.queryByTestId("expense-receipt-missing-icon-old-expense"),
    ).not.toBeInTheDocument();
  });

  test("gesperrte Ansicht: Helpcenter-Link zeigt auf die richtige Seite", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([]);

    renderEventExpenseTrackingPage();

    const helpLink = await screen.findByRole("link", {name: "Helpcenter"});
    expect(helpLink).toHaveAttribute(
      "href",
      getHelpPageUrl("event", "expensetracking"),
    );
  });

  test("mit Spende: Abrechnung sichtbar", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    renderEventExpenseTrackingPage();
    expect(
      await screen.findByTestId("expense-tracking-unlocked"),
    ).toBeInTheDocument();
  });

  test("zeigt zuerst den Ladezustand", () => {
    mockDatabase.donations.getEventDonations.mockReturnValueOnce(
      new Promise(() => {}),
    ); // nie resolven
    renderEventExpenseTrackingPage();
    expect(screen.getByTestId("expense-tracking-loading")).toBeInTheDocument();
  });

  test("Budget wird geladen, wenn Spende erfolgt", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    const existingBudget = {
      id: "budget-001",
      eventId: mockEvent.uid,
      name: "Küche",
      budgetType: BudgetType.FIXED_AMOUNT,
      amountInCents: 50000,
      currency: "CHF",
      icon: BudgetIcon.KITCHEN,
    };
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      existingBudget,
    ]);

    renderEventExpenseTrackingPage();

    expect(await screen.findByTestId(existingBudget.id)).toBeInTheDocument();
    expect(mockDatabase.budgets.createBudget).not.toHaveBeenCalled();
  });
  test("Toggle Button wechselt die Ansicht", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    renderEventExpenseTrackingPage();
    expect(
      await screen.findByTestId("expense-tracking-unlocked"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));

    expect(
      await screen.findByTestId("expense-tracking-expenses-list"),
    ).toBeInTheDocument();
  });
});
describe("EventExpenseTrackingPage: Ansicht Auswertung", () => {
  test("Toggle «Auswertung» zeigt die Auswertung mit den Ausgaben des Anlasses", async () => {
    await renderUnlockedPage(
      [kitchenBudget],
      [{...mockExpense, id: "expense-1", budgetId: kitchenBudget.id}],
    );

    fireEvent.click(
      screen.getByRole("button", {name: TEXT_EXPENSE_TRACKING_EVALUATION}),
    );

    expect(
      await screen.findByTestId("expense-tracking-evaluation"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("evaluation-top-expense-expense-1"),
    ).toBeInTheDocument();
  });

  test("Menüplan wird an die Auswertung durchgereicht (Kachel «Ø pro Mahlzeit»)", async () => {
    await renderUnlockedPage(
      [kitchenBudget],
      [{...mockExpense, id: "expense-1", budgetId: kitchenBudget.id}],
      {
        menuplan: buildMenuplan(
          ["zmorge"],
          [{date: "2026-07-05", mealType: "zmorge", menues: ["recipe"]}],
        ),
      },
    );

    fireEvent.click(
      screen.getByRole("button", {name: TEXT_EXPENSE_TRACKING_EVALUATION}),
    );

    expect(
      await screen.findByText(TEXT_EVALUATION_AVERAGE_PER_MEAL),
    ).toBeInTheDocument();
    expect(screen.getByText(/^1 Mahlzeit/)).toBeInTheDocument();
  });

  test("in der Auswertung gibt es weder «Neues Budget» noch «Neue Ausgabe»", async () => {
    await renderUnlockedPage([kitchenBudget]);

    fireEvent.click(
      screen.getByRole("button", {name: TEXT_EXPENSE_TRACKING_EVALUATION}),
    );

    expect(
      await screen.findByText(TEXT_EVALUATION_NO_EXPENSES),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: TEXT_NEW_BUDGET}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: TEXT_NEW_EXPENSE}),
    ).not.toBeInTheDocument();
  });
});
describe("EventExpenseTrackingPage: Filter «Nur ohne Beleg»", () => {
  // Küche: eine Ausgabe ohne, eine mit Beleg. Motto: nur mit Beleg, damit
  // sein Gruppenkopf im gefilterten Zustand verschwinden muss.
  const kitchenMissing: ExpenseDomain = {
    ...mockExpense,
    id: "kitchen-missing",
    budgetId: kitchenBudget.id,
    label: "Migros",
    amountInCents: 500,
    currency: "CHF",
    attachmentPath: null,
  };
  const kitchenWithReceipt: ExpenseDomain = {
    ...mockExpense,
    id: "kitchen-receipt",
    budgetId: kitchenBudget.id,
    label: "Coop",
    amountInCents: 2000,
    currency: "CHF",
    attachmentPath: "evt-1/expenses/kitchen-receipt.pdf",
  };
  const mottoWithReceipt: ExpenseDomain = {
    ...mockExpense,
    id: "motto-receipt",
    budgetId: mottoBudget.id,
    label: "Bastelmaterial",
    amountInCents: 3000,
    currency: "CHF",
    attachmentPath: "evt-1/expenses/motto-receipt.pdf",
  };

  /**
   * Rendert die Seite mit beiden Budgets und allen drei Ausgaben, wechselt in
   * die Auswertung und klickt im Beleg-Hinweis auf «Anzeigen».
   *
   * @returns Rückgabe von `renderUnlockedPage` (u.a. `onChange` für Realtime).
   */
  const openFilteredList = async () => {
    const rendered = await renderUnlockedPage(
      [kitchenBudget, mottoBudget],
      [kitchenMissing, kitchenWithReceipt, mottoWithReceipt],
    );
    fireEvent.click(
      screen.getByRole("button", {name: TEXT_EXPENSE_TRACKING_EVALUATION}),
    );
    fireEvent.click(
      within(await screen.findByRole("alert")).getByRole("button", {
        name: TEXT_SHOW,
      }),
    );
    return rendered;
  };

  test("«Anzeigen» wechselt zu den Ausgaben, zeigt Chip und nur Zeilen ohne Beleg", async () => {
    await openFilteredList();

    expect(
      await screen.findByTestId("expense-tracking-expenses-list"),
    ).toBeInTheDocument();
    expect(screen.getByText(TEXT_ONLY_WITHOUT_RECEIPT)).toBeInTheDocument();
    expect(screen.getByTestId("expense-kitchen-missing")).toBeInTheDocument();
    expect(
      screen.queryByTestId("expense-kitchen-receipt"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("expense-motto-receipt"),
    ).not.toBeInTheDocument();
  });

  test("Gruppenkopf zeigt die Summe nur der sichtbaren Ausgaben", async () => {
    await openFilteredList();

    const kitchenHeader = await screen.findByTestId(
      `budget-subheader-${kitchenBudget.id}`,
    );
    expect(
      within(kitchenHeader).getByText(
        normalizer(formatAmountFromCents(500, "CHF")),
      ),
    ).toBeInTheDocument();
    expect(
      within(kitchenHeader).queryByText(
        normalizer(formatAmountFromCents(2500, "CHF")),
      ),
    ).not.toBeInTheDocument();
  });

  test("Budget, dessen Ausgaben alle einen Beleg haben, hat keinen Gruppenkopf", async () => {
    await openFilteredList();

    await screen.findByTestId("expense-tracking-expenses-list");
    expect(
      screen.queryByTestId(`budget-subheader-${mottoBudget.id}`),
    ).not.toBeInTheDocument();
  });

  test("✕ am Chip zeigt wieder alle Ausgaben", async () => {
    await openFilteredList();

    // MUI rendert das ✕ eines Chips mit `onDelete` als CancelIcon
    fireEvent.click(await screen.findByTestId("CancelIcon"));

    expect(
      screen.queryByText(TEXT_ONLY_WITHOUT_RECEIPT),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("expense-kitchen-receipt")).toBeInTheDocument();
    expect(screen.getByTestId("expense-motto-receipt")).toBeInTheDocument();
  });

  test("Tippen auf den Chip selbst entfernt den Filter (grössere Fläche als ✕)", async () => {
    await openFilteredList();

    fireEvent.click(
      await screen.findByRole("button", {name: TEXT_ONLY_WITHOUT_RECEIPT}),
    );

    expect(
      screen.queryByText(TEXT_ONLY_WITHOUT_RECEIPT),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("expense-kitchen-receipt")).toBeInTheDocument();
  });

  test("Wechsel auf «Übersicht» und zurück setzt den Filter zurück", async () => {
    await openFilteredList();
    await screen.findByText(TEXT_ONLY_WITHOUT_RECEIPT);

    fireEvent.click(screen.getByRole("button", {name: "Übersicht"}));
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));

    expect(
      await screen.findByTestId("expense-kitchen-receipt"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(TEXT_ONLY_WITHOUT_RECEIPT),
    ).not.toBeInTheDocument();
  });

  test("erneuter Klick auf die aktive Ansicht «Ausgaben» lässt den Filter stehen", async () => {
    await openFilteredList();
    await screen.findByText(TEXT_ONLY_WITHOUT_RECEIPT);

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));

    expect(screen.getByText(TEXT_ONLY_WITHOUT_RECEIPT)).toBeInTheDocument();
    expect(
      screen.queryByTestId("expense-kitchen-receipt"),
    ).not.toBeInTheDocument();
  });

  test("letzter Beleg nachgereicht (Realtime): «Alle Ausgaben haben einen Beleg.»", async () => {
    const {onChange} = await openFilteredList();
    await screen.findByTestId("expense-kitchen-missing");

    // Eine andere Sitzung lädt den fehlenden Beleg hoch; der Reload liefert
    // beide Tabellen neu (siehe Realtime-Tests der Ausgaben).
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
      mottoBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {...kitchenMissing, attachmentPath: "evt-1/expenses/kitchen-missing.pdf"},
      kitchenWithReceipt,
      mottoWithReceipt,
    ]);
    await act(async () => {
      await onChange();
    });

    expect(
      await screen.findByText(TEXT_ALL_EXPENSES_HAVE_A_RECEIPT),
    ).toBeInTheDocument();
    // Filter bleibt aktiv, damit sichtbar ist, dass die Arbeit erledigt ist (F4)
    expect(screen.getByText(TEXT_ONLY_WITHOUT_RECEIPT)).toBeInTheDocument();
  });
});
describe("Budget-Cards werden richtig dargestellt", () => {
  test("Ausgaben in mehreren Währungen werden angezeigt", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
    const existingBudget = {
      id: "budget-001",
      eventId: mockEvent.uid,
      name: "Küche",
      budgetType: BudgetType.FIXED_AMOUNT,
      amountInCents: 60000,
      currency: "CHF",
      icon: BudgetIcon.KITCHEN,
    };

    const expenses: ExpenseDomain[] = [
      {
        id: "expense-id-001",
        eventId: mockEvent.uid,
        budgetId: "budget-001",
        date: new Date(2026, 9, 21),
        amountInCents: 4200,
        currency: "CHF",
        label: "Migros Brunaupark",
        comment: "Vorweekend",
        payeeType: ExpensePayeeType.EXISTING_USER,
        payeeUserId: "payee-id-001",
        payeeName: null,
        attachmentPath: null,
        attachmentOriginalFilename: null,
      },
      {
        id: "expense-id-002",
        eventId: mockEvent.uid,
        budgetId: "budget-001",
        date: new Date(2026, 9, 21),
        amountInCents: 1100,
        currency: "EUR",
        label: "EDEKA",
        comment: "Vorweekend",
        payeeType: ExpensePayeeType.EXISTING_USER,
        payeeUserId: "payee-id-001",
        payeeName: null,
        attachmentPath: null,
        attachmentOriginalFilename: null,
      },
    ];
    const normalizer = getDefaultNormalizer();

    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      existingBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce(expenses);

    renderEventExpenseTrackingPage();

    expect(await screen.findByTestId(existingBudget.id)).toBeInTheDocument();

    const card = screen.getByTestId(kitchenBudget.id);
    expect(
      within(card).getByText(normalizer(formatAmountFromCents(1100, "EUR"))),
    ).toBeInTheDocument();
  });
  test("Fremdwährung erscheint als Zusatzzeile und zählt nicht zum Fortschritt", async () => {
    // kitchenBudget: CHF, Sollbetrag 1000 Rappen (10.00 CHF)
    await renderUnlockedPage(
      [kitchenBudget],
      [
        {
          ...mockExpense,
          budgetId: kitchenBudget.id,
          currency: "CHF",
          amountInCents: 400,
          id: "expense-1",
        },
        {
          ...mockExpense,
          budgetId: kitchenBudget.id,
          currency: "EUR",
          amountInCents: 500,
          id: "expense-2",
        },
      ],
    );
    const normalizer = getDefaultNormalizer();
    const card = await screen.findByTestId(kitchenBudget.id);

    // Balken/Prozent zählen nur die 400 CHF, nicht die zusätzlichen 500 EUR
    expect(within(card).getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "40",
    );

    // Beide Beträge sind sichtbar
    expect(
      within(card).getByText(normalizer(formatAmountFromCents(400, "CHF"))),
    ).toBeInTheDocument();
    expect(
      within(card).getByText(normalizer(formatAmountFromCents(500, "EUR"))),
    ).toBeInTheDocument();
  });
  test("Fortschrittsbalken wird richtig berechnet", async () => {
    // kitchenBudget: CHF, Sollbetrag 7500 Rappen (75.00 CHF)
    await renderUnlockedPage(
      [{...kitchenBudget, amountInCents: 7500}],
      [
        {
          ...mockExpense,
          budgetId: kitchenBudget.id,
          currency: "CHF",
          amountInCents: 4200,
          id: "expense-1",
        },
        {
          ...mockExpense,
          budgetId: kitchenBudget.id,
          currency: "EUR",
          amountInCents: 500,
          id: "expense-2",
        },
      ],
    );

    const card = await screen.findByTestId(kitchenBudget.id);
    // Balken/Prozent zählen nur die 42 CHF, nicht die zusätzlichen 5.00 EUR
    expect(within(card).getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "56",
    );
  });
});
/* =====================================================================
// Realtime-Subscription der Budgets
// ===================================================================== */
describe("EventExpenseTrackingPage: Realtime der Budgets", () => {
  const transportBudget = {
    ...mockBudget,
    id: "budget-002",
    name: "Transport",
    icon: BudgetIcon.TRANSPORT,
  };

  test("abonniert erst, wenn eine Spende bestätigt ist", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([]);

    renderEventExpenseTrackingPage();

    await screen.findByTestId("expense-tracking-locked");
    expect(mockDatabase.budgets.subscribeToBudgets).not.toHaveBeenCalled();
  });

  test("abonniert die Budgets des Events", async () => {
    await renderUnlockedPage();

    expect(mockDatabase.budgets.subscribeToBudgets).toHaveBeenCalledWith(
      mockEvent.uid,
      expect.any(Function),
      expect.any(Function),
      expect.any(Function),
    );
  });

  test("zeigt ein neues Budget, wenn eine andere Sitzung es anlegt", async () => {
    const {onChange} = await renderUnlockedPage([kitchenBudget]);
    expect(await screen.findByTestId("budget-001")).toBeInTheDocument();
    expect(screen.queryByTestId("budget-002")).not.toBeInTheDocument();

    // Supabase meldet eine Änderung, der Reload liefert jetzt zwei Budgets
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
      transportBudget,
    ]);
    await act(async () => {
      await onChange();
    });

    expect(await screen.findByTestId("budget-002")).toBeInTheDocument();
  });

  test("entfernt eine Karte, wenn eine andere Sitzung das Budget löscht", async () => {
    const {onChange} = await renderUnlockedPage([
      kitchenBudget,
      transportBudget,
    ]);
    expect(await screen.findByTestId("budget-002")).toBeInTheDocument();

    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    await act(async () => {
      await onChange();
    });

    await waitFor(() =>
      expect(screen.queryByTestId("budget-002")).not.toBeInTheDocument(),
    );
    expect(screen.getByTestId("budget-001")).toBeInTheDocument();
  });

  test("legt bei leerer Liste nie automatisch ein Budget an", async () => {
    const {onChange} = await renderUnlockedPage([]);
    await screen.findByTestId("expense-tracking-unlocked");
    // Leerzustand: nur die «Neues Budget»-Elemente, keine Budget-Karte
    expect(screen.getAllByText(TEXT_NEW_BUDGET).length).toBeGreaterThan(0);

    await act(async () => {
      await onChange();
    });

    expect(mockDatabase.budgets.createBudget).not.toHaveBeenCalled();
  });

  test("lädt nach einem Verbindungsabbruch neu, aber nicht schon beim Abbruch", async () => {
    const {onStatusChange} = await renderUnlockedPage([kitchenBudget]);
    await screen.findByTestId("budget-001");
    expect(mockDatabase.budgets.getBudgetsForEvent).toHaveBeenCalledTimes(1);

    // Verbindung bricht ab: Hinweis erscheint, aber noch kein Reload
    await act(async () => {
      onStatusChange("reconnecting");
    });
    expect(screen.getByText(TEXT_REALTIME_RECONNECTING)).toBeInTheDocument();
    expect(mockDatabase.budgets.getBudgetsForEvent).toHaveBeenCalledTimes(1);

    // Verbindung steht wieder: in der Zwischenzeit verpasste Änderungen nachladen
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
      transportBudget,
    ]);
    await act(async () => {
      onStatusChange("connected");
    });

    expect(await screen.findByTestId("budget-002")).toBeInTheDocument();
    expect(mockDatabase.budgets.getBudgetsForEvent).toHaveBeenCalledTimes(2);
  });

  test("abonniert nur einmal, auch wenn sich der Verbindungsstatus ändert", async () => {
    const {onStatusChange} = await renderUnlockedPage([kitchenBudget]);
    await screen.findByTestId("budget-001");

    // Statuswechsel löst ein Re-Render aus. Wären die Dependencies des
    // Effects instabil, würde die Seite dabei neu abonnieren.
    await act(async () => {
      onStatusChange("reconnecting");
    });

    expect(mockDatabase.budgets.subscribeToBudgets).toHaveBeenCalledTimes(1);
    expect(mockUnsubscribeBudgets).not.toHaveBeenCalled();
  });

  test("beendet die Subscription, wenn die Seite verlassen wird", async () => {
    const {view} = await renderUnlockedPage([kitchenBudget]);
    await screen.findByTestId("budget-001");

    view.unmount();

    expect(mockUnsubscribeBudgets).toHaveBeenCalledTimes(1);
  });

  test("zeigt einen Fehler beim Neuladen und blendet ihn nach Erfolg wieder aus", async () => {
    const {onChange} = await renderUnlockedPage([kitchenBudget]);
    await screen.findByTestId("budget-001");

    // Reload schlägt fehl → Fehlerhinweis
    mockDatabase.budgets.getBudgetsForEvent.mockRejectedValueOnce(
      new Error("Verbindung verloren"),
    );
    await act(async () => {
      await onChange();
    });
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    // Nächster Reload klappt → der Fehlerhinweis verschwindet wieder
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    await act(async () => {
      await onChange();
    });
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
  });
});
/* =====================================================================
// Budget bearbeiten und löschen
// ===================================================================== */
describe("EventExpenseTrackingPage: Budget bearbeiten und löschen", () => {
  /** Öffnet den Bearbeiten-Dialog über das Stift-Icon der Karte. */
  const openEditDialog = async (expenses: ExpenseDomain[] = []) => {
    await renderUnlockedPage([kitchenBudget], expenses);
    const card = await screen.findByTestId("budget-001");
    fireEvent.click(
      within(card).getByRole("button", {name: "Budget bearbeiten"}),
    );
    return screen.findByRole("dialog");
  };

  /** Öffnet den Bearbeiten-Dialog und klickt auf «Löschen». */
  const openEditDialogAndClickDelete = async (
    expenses: ExpenseDomain[] = [],
  ) => {
    const dialog = await openEditDialog(expenses);
    fireEvent.click(within(dialog).getByRole("button", {name: "Löschen"}));
  };

  /* ------------------------------------------
  // Bearbeiten
  // ------------------------------------------ */
  test("Klick auf das Stift-Icon öffnet den Dialog mit den Werten des Budgets", async () => {
    const dialog = await openEditDialog();

    expect(within(dialog).getByLabelText("Name")).toHaveValue("Küche");
    expect(
      within(dialog).getByRole("button", {name: "Löschen"}),
    ).toBeInTheDocument();
  });

  test("Speichern ruft updateBudget auf und aktualisiert die Karte", async () => {
    mockDatabase.budgets.updateBudget.mockResolvedValueOnce({
      ...kitchenBudget,
      name: "Motto",
    });
    const dialog = await openEditDialog();

    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: {value: "Motto"},
    });
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    await waitFor(() =>
      expect(mockDatabase.budgets.updateBudget).toHaveBeenCalledWith(
        expect.objectContaining({id: "budget-001", name: "Motto"}),
        mockAuthUser,
      ),
    );
    expect(
      await within(screen.getByTestId("budget-001")).findByText("Motto"),
    ).toBeInTheDocument();
  });

  test("schlägt das Speichern fehl, erscheint ein Fehler und die Karte bleibt unverändert", async () => {
    mockDatabase.budgets.updateBudget.mockRejectedValueOnce(
      new Error("Speichern fehlgeschlagen"),
    );
    const dialog = await openEditDialog();

    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: {value: "Motto"},
    });
    fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(
      within(screen.getByTestId("budget-001")).getByText("Küche"),
    ).toBeInTheDocument();
  });

  /* ------------------------------------------
  // Löschen
  // ------------------------------------------ */
  test("nach Bestätigung wird das Budget gelöscht und die Karte entfernt", async () => {
    mockCustomDialog.mockResolvedValue(true); // Nutzer:in bestätigt
    mockDatabase.budgets.deleteBudget.mockResolvedValueOnce(undefined);

    await openEditDialogAndClickDelete();

    await waitFor(() =>
      expect(mockDatabase.budgets.deleteBudget).toHaveBeenCalledWith(
        "budget-001",
      ),
    );
    expect(mockCustomDialog).toHaveBeenCalledWith(
      expect.objectContaining({title: TEXT_DELETE_BUDGET_DIALOG("Küche")}),
    );
    await waitFor(() =>
      expect(screen.queryByTestId("budget-001")).not.toBeInTheDocument(),
    );
  });

  test("bei Abbruch bleibt das Budget bestehen", async () => {
    mockCustomDialog.mockResolvedValue(false); // Nutzer:in bricht ab

    await openEditDialogAndClickDelete();

    await waitFor(() => expect(mockCustomDialog).toHaveBeenCalledTimes(1));
    expect(mockDatabase.budgets.deleteBudget).not.toHaveBeenCalled();
    expect(screen.getByTestId("budget-001")).toBeInTheDocument();
  });

  test("ein Budget mit Ausgaben kann nicht gelöscht werden", async () => {
    // Selbst wenn die Nutzer:in im Dialog «OK» klickt (true), darf nichts passieren
    mockCustomDialog.mockResolvedValue(true);

    await openEditDialogAndClickDelete([
      {...mockExpense, budgetId: kitchenBudget.id},
    ]); // 42.00 CHF ausgegeben
    await waitFor(() =>
      expect(mockCustomDialog).toHaveBeenCalledWith(
        expect.objectContaining({text: TEXT_BUDGET_HAS_EXPENSES}),
      ),
    );
    expect(mockCustomDialog).toHaveBeenCalledTimes(1); // nur der Hinweis, keine Rückfrage
    expect(mockDatabase.budgets.deleteBudget).not.toHaveBeenCalled();
    expect(screen.getByTestId("budget-001")).toBeInTheDocument();
  });

  test("Löschsperre gilt auch bei einer reinen Fremdwährungs-Ausgabe", async () => {
    mockCustomDialog.mockResolvedValue(true);
    await openEditDialogAndClickDelete([
      {...mockExpense, budgetId: kitchenBudget.id, currency: "EUR"},
    ]);
    await waitFor(() =>
      expect(mockCustomDialog).toHaveBeenCalledWith(
        expect.objectContaining({text: TEXT_BUDGET_HAS_EXPENSES}),
      ),
    );
  });

  test("meldet die Datenbank einen Fremdschlüssel-Fehler, erscheint der Hinweis", async () => {
    // Lokal sieht es nach «keine Ausgaben» aus, in der DB gibt es aber inzwischen welche
    mockCustomDialog.mockResolvedValue(true);
    mockDatabase.budgets.deleteBudget.mockRejectedValueOnce({
      code: "23503",
      message: "violates foreign key constraint",
    });

    await openEditDialogAndClickDelete();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      TEXT_BUDGET_HAS_EXPENSES,
    );
    expect(screen.getByTestId("budget-001")).toBeInTheDocument();
  });

  test("schlägt das Löschen aus anderem Grund fehl, erscheint ein Fehler und das Budget bleibt", async () => {
    mockCustomDialog.mockResolvedValue(true);
    mockDatabase.budgets.deleteBudget.mockRejectedValueOnce(
      new Error("Löschen fehlgeschlagen"),
    );

    await openEditDialogAndClickDelete();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByTestId("budget-001")).toBeInTheDocument();
  });
});
/* =====================================================================
// Ausgaben bearbeiten und löschen
// ===================================================================== */

describe("EventExpenseTrackingPage: Realtime der Ausgaben", () => {
  test("abonniert erst, wenn eine Spende bestätigt ist", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([]);

    renderEventExpenseTrackingPage();

    await screen.findByTestId("expense-tracking-locked");
    expect(mockDatabase.expenses.subscribeToExpenses).not.toHaveBeenCalled();
  });

  test("abonniert die Ausgaben des Events", async () => {
    await renderUnlockedPage();

    expect(mockDatabase.expenses.subscribeToExpenses).toHaveBeenCalledWith(
      mockEvent.uid,
      expect.any(Function),
      expect.any(Function),
      expect.any(Function),
    );
  });

  test("zeigt eine neue Ausgabe, wenn eine andere Sitzung es anlegt", async () => {
    // Bestehende Ausgabe direkt über renderUnlockedPage vorbelegen: die
    // Subscription liefert keine Daten, nur ein Reload-Signal — der
    // Ausgangszustand muss deshalb schon im Erstladen stehen, nicht in einem
    // Mock-Wert, der erst nach dem Rendern gequeued wird (der würde nie
    // konsumiert, weil der Tab-Wechsel selbst keinen Reload auslöst).
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      label: "Migros",
      amountInCents: 500,
      currency: "CHF",
    };
    const {onChange} = await renderUnlockedPage(
      [kitchenBudget],
      [existingExpense],
    );

    // Budgetkarte vor dem Update
    expect(await screen.findByTestId("budget-001")).toBeInTheDocument();

    expect(
      within(screen.getByTestId(kitchenBudget.id)).getByText(
        normalizer(formatAmountFromCents(500, "CHF")),
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    expect(
      await screen.findByTestId("expense-expense-existing-1"),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("expense-expense-existing-2"),
    ).not.toBeInTheDocument();

    // Supabase meldet eine Änderung. `loadData` lädt bei jedem Reload beide
    // Tabellen neu (Entscheidung 8) — ohne einen frischen Budgets-Mock würde
    // getBudgetsForEvent auf den beforeEach-Default ([]) zurückfallen und
    // groupByBudget hätte kein Budget mehr, über das es die Ausgaben gruppieren
    // könnte.
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      existingExpense,
      {
        ...mockExpense,
        id: "expense-existing-2",
        budgetId: kitchenBudget.id,
        label: "Coop",
        amountInCents: 2300,
        currency: "CHF",
      },
    ]);

    await act(async () => {
      await onChange();
    });

    expect(
      await screen.findByTestId("expense-expense-existing-2"),
    ).toBeInTheDocument();
    // Prüfen, dass sich die Karten auch angepasst haben
    fireEvent.click(screen.getByRole("button", {name: "Übersicht"}));

    expect(
      within(screen.getByTestId(kitchenBudget.id)).getByText(
        normalizer(formatAmountFromCents(2800, "CHF")),
      ),
    ).toBeInTheDocument();
  });

  test("entfernt eine Ausgabe, wenn eine andere Sitzung die Ausgabe löscht", async () => {
    const existingExpenses = [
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
        amountInCents: 2100,
        currency: "CHF",
      },
    ];

    const {onChange} = await renderUnlockedPage(
      [kitchenBudget],
      existingExpenses,
    );

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));

    expect(
      await screen.findByTestId("expense-expense-existing-1"),
    ).toBeInTheDocument();

    // Ohne frischen Budgets-Mock würde getBudgetsForEvent auf den
    // beforeEach-Default ([]) zurückfallen — groupByBudget hätte dann kein
    // Budget mehr, über das es die verbleibende Ausgabe gruppieren könnte,
    // und die ganze Liste würde leer erscheinen (nicht nur die gelöschte Zeile).
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      {
        ...mockExpense,
        id: "expense-existing-2",
        budgetId: kitchenBudget.id,
        label: "Coop",
        amountInCents: 2100,
        currency: "CHF",
      },
    ]);
    await act(async () => {
      await onChange();
    });

    await waitFor(() =>
      expect(
        screen.queryByTestId("expense-expense-existing-1"),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.getByTestId("expense-expense-existing-2"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {name: "Übersicht"}));
    expect(
      within(screen.getByTestId(kitchenBudget.id)).getByText(
        normalizer(formatAmountFromCents(2100, "CHF")),
      ),
    ).toBeInTheDocument();
  });

  test("lädt nach einem Verbindungsabbruch neu, aber nicht schon beim Abbruch", async () => {
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      label: "Migros",
      amountInCents: 500,
      currency: "CHF",
    };

    // Nutzt die Ausgaben-Subscription — nicht `onStatusChange` (Budgets):
    // sonst wird nie die Statuswechsel-Behandlung der Ausgaben-Subscription
    // selbst geprüft, nur die der Budgets-Subscription (die zufällig
    // dieselbe `loadData` aufruft und den Test trotzdem grün macht).
    const {expensesOnStatusChange} = await renderUnlockedPage(
      [kitchenBudget],
      [existingExpense],
    );
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));

    await screen.findByTestId("expense-expense-existing-1");
    expect(mockDatabase.expenses.getExpensesForEvent).toHaveBeenCalledTimes(1);

    // Verbindung bricht ab: Hinweis erscheint, aber noch kein Reload
    await act(async () => {
      expensesOnStatusChange("reconnecting");
    });
    expect(screen.getByText(TEXT_REALTIME_RECONNECTING)).toBeInTheDocument();
    expect(mockDatabase.expenses.getExpensesForEvent).toHaveBeenCalledTimes(1);

    // Verbindung steht wieder: in der Zwischenzeit verpasste Änderungen nachladen
    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      existingExpense,
      {
        ...mockExpense,
        id: "expense-existing-2",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 2200,
        currency: "CHF",
      },
    ]);
    await act(async () => {
      expensesOnStatusChange("connected");
    });

    await screen.findByTestId("expense-expense-existing-2");
    expect(mockDatabase.expenses.getExpensesForEvent).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", {name: "Übersicht"}));

    expect(
      within(screen.getByTestId(kitchenBudget.id)).getByText(
        normalizer(formatAmountFromCents(2700, "CHF")),
      ),
    ).toBeInTheDocument();
  });

  test("abonniert nur einmal, auch wenn sich der Verbindungsstatus ändert", async () => {
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      label: "Migros",
      amountInCents: 500,
      currency: "CHF",
    };

    const {expensesOnStatusChange} = await renderUnlockedPage(
      [kitchenBudget],
      [existingExpense],
    );

    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-expense-existing-1");

    // Statuswechsel löst ein Re-Render aus. Wären die Dependencies des
    // Effects instabil, würde die Seite dabei neu abonnieren.
    await act(async () => {
      expensesOnStatusChange("reconnecting");
    });

    expect(mockDatabase.expenses.subscribeToExpenses).toHaveBeenCalledTimes(1);
    expect(mockUnsubscribeExpenses).not.toHaveBeenCalled();
  });

  test("beendet die Subscription, wenn die Seite verlassen wird", async () => {
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      label: "Migros",
      amountInCents: 500,
      currency: "CHF",
    };

    const {view} = await renderUnlockedPage([kitchenBudget], [existingExpense]);
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-expense-existing-1");
    view.unmount();

    expect(mockUnsubscribeExpenses).toHaveBeenCalledTimes(1);
    expect(mockUnsubscribeBudgets).toHaveBeenCalledTimes(1);
  });
});

/* =====================================================================
// Hervorhebung von Fremdänderungen 
// ===================================================================== */
/**
 * Prüft, ob ein Element aktuell die `remoteChangeGlow`-Animation aus seiner
 * generierten CSS-Klasse anwendet. Ein reiner Klassennamen-Vergleich reicht
 * nicht: MUI/Emotion erzeugt für jede `sx`-Kombination einen neuen Hash,
 * unabhängig davon, ob die Animation tatsächlich enthalten ist — deshalb
 * wird die generierte Regel selbst aus dem CSSOM gelesen und auf
 * `remoteChangeGlow` geprüft.
 */
const hasRemoteChangeGlow = (element: HTMLElement): boolean => {
  const hashClass = element.className
    .split(" ")
    .find((cls) => cls.startsWith("css-"));
  if (!hashClass) return false;

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) {
        if (
          rule.cssText.includes(hashClass) &&
          rule.cssText.includes("remoteChangeGlow")
        ) {
          return true;
        }
      }
    } catch {
      // Cross-Origin-Stylesheets o.ä. — hier irrelevant.
    }
  }
  return false;
};

describe("EventExpenseTrackingPage: Hervorhebung von Fremdänderungen", () => {
  // vi.useFakeTimers() wird erst NACH renderUnlockedPage()/den Dialog-
  // Interaktionen aktiviert: deren interne waitFor/findBy*-Aufrufe pollen
  // über echte Timer und würden mit gefälschten Timern nie auflösen.
  // Sicherheitsnetz, falls ein Test vor dem eigenen `useRealTimers()` wirft.
  afterEach(() => {
    vi.useRealTimers();
  });

  test("Fremd-Änderung einer Ausgabe hebt die Zeile 2 Sekunden lang hervor", async () => {
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      label: "Migros",
      amountInCents: 500,
      currency: "CHF",
    };

    const {onChange} = await renderUnlockedPage(
      [kitchenBudget],
      [existingExpense],
    );
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-expense-existing-1");

    expect(
      hasRemoteChangeGlow(screen.getByTestId("expense-expense-existing-1")),
    ).toBe(false);

    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      existingExpense,
      {
        ...mockExpense,
        id: "expense-existing-2",
        budgetId: kitchenBudget.id,
        label: "Coop",
        amountInCents: 2300,
        currency: "CHF",
      },
    ]);

    vi.useFakeTimers();
    // Promise-Auflösung (Microtasks) ist von gefälschten Timern unabhängig —
    // fetchData() läuft hier trotzdem synchron innerhalb von act() durch.
    await act(async () => {
      await onChange();
    });

    const newRow = screen.getByTestId("expense-expense-existing-2");
    expect(hasRemoteChangeGlow(newRow)).toBe(true);

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(hasRemoteChangeGlow(newRow)).toBe(false);
  });

  test("Fremd-Änderung eines Budgets hebt die Karte hervor", async () => {
    const {onChange} = await renderUnlockedPage([kitchenBudget]);
    await screen.findByTestId(kitchenBudget.id);

    expect(hasRemoteChangeGlow(screen.getByTestId(kitchenBudget.id))).toBe(
      false,
    );

    mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce([
      kitchenBudget,
      mottoBudget,
    ]);
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([]);

    vi.useFakeTimers();
    await act(async () => {
      await onChange();
    });

    const newCard = screen.getByTestId(mottoBudget.id);
    expect(hasRemoteChangeGlow(newCard)).toBe(true);

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(hasRemoteChangeGlow(newCard)).toBe(false);
  });

  test("Eigener Save einer Ausgabe löst keine Hervorhebung aus, obwohl ein Realtime-Echo folgt", async () => {
    const existingExpense = {
      ...mockExpense,
      id: "expense-existing-1",
      budgetId: kitchenBudget.id,
      label: "Migros",
      amountInCents: 500,
      currency: "CHF",
    };
    mockDatabase.expenses.updateExpense.mockResolvedValueOnce({
      ...existingExpense,
      label: "Coop",
    });

    const {expensesOnChange} = await renderUnlockedPage(
      [kitchenBudget],
      [existingExpense],
    );
    fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
    await screen.findByTestId("expense-expense-existing-1");

    fireEvent.click(screen.getByTestId("expense-expense-existing-1"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });

    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));
    });
    // Save dispatcht den zurückgelieferten Wert direkt — kein Reload.
    expect(mockDatabase.expenses.getExpensesForEvent).toHaveBeenCalledTimes(1);

    // Echo der eigenen Änderung trifft ein, bevor die 400ms-Nachlaufzeit von
    // saveInProgressRef abgelaufen sind.
    await act(async () => {
      await expensesOnChange();
    });

    // Guard hat den Reload verhindert: kein zusätzlicher Ladeaufruf, keine
    // Hervorhebung der eigenen Zeile.
    expect(mockDatabase.expenses.getExpensesForEvent).toHaveBeenCalledTimes(1);
    expect(
      hasRemoteChangeGlow(screen.getByTestId("expense-expense-existing-1")),
    ).toBe(false);
  });

  test("Eigener Save eines Budgets löst keine Hervorhebung aus, obwohl ein Realtime-Echo folgt", async () => {
    mockDatabase.budgets.updateBudget.mockResolvedValueOnce({
      ...kitchenBudget,
      name: "Motto",
    });

    const {onChange} = await renderUnlockedPage([kitchenBudget]);
    const card = await screen.findByTestId(kitchenBudget.id);
    fireEvent.click(
      within(card).getByRole("button", {name: "Budget bearbeiten"}),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: {value: "Motto"},
    });

    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Speichern"}));
    });
    expect(mockDatabase.budgets.getBudgetsForEvent).toHaveBeenCalledTimes(1);

    // Echo der eigenen Änderung trifft ein, bevor die 400ms-Nachlaufzeit von
    // saveInProgressRef abgelaufen sind.
    await act(async () => {
      await onChange();
    });

    expect(mockDatabase.budgets.getBudgetsForEvent).toHaveBeenCalledTimes(1);
    expect(hasRemoteChangeGlow(screen.getByTestId(kitchenBudget.id))).toBe(
      false,
    );
  });
});

/* =====================================================================
// Abrechnung als PDF (Story 7.2)
// ===================================================================== */
