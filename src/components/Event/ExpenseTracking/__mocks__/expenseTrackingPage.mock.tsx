/**
 * Gemeinsame Testdaten und Helfer für die Tests von EventExpenseTrackingPage
 * (`__tests__/expenseTracking*.test.tsx`).
 *
 * Liegt in `__mocks__`, weil Vitest jede Datei in `__tests__` als Testsuite
 * ausführt. Die `vi.mock`-Aufrufe stehen in den Testdateien selbst, weil
 * Vitest sie nur dort vor die Importe hebt.
 */
import {
  fireEvent,
  getDefaultNormalizer,
  render,
  waitFor,
} from "@testing-library/react";
import {EventExpenseTrackingPage} from "../expenseTracking";
import {AuthUserContext} from "../../../Session/authUserContext";
import AuthUser from "../../../Session/authUser.class";
import {EventGroupConfiguration} from "../../GroupConfiguration/groupConfiguration.class";
import {budget2, budget as mockBudget} from "../Budget/__mocks__/budget.mock";
import {LOADING_MENUPLAN} from "../Evaluation/__mocks__/menuplan.mock";
import {expense as mockExpense} from "../Expense/__mocks__/expense.mock";
import {ExpenseDomain} from "../Expense/expense.types";
import type {Dayjs} from "dayjs";
import type {ReactNode} from "react";

/**
 * Props, die der `DatePicker`-Mock in den Testdateien liest.
 *
 * @property label Beschriftung, bildet die `data-testid` des Eingabefelds.
 * @property value Gewähltes Datum oder `null`.
 * @property onChange Wird mit dem eingegebenen Datum aufgerufen.
 * @property slotProps Enthält den Hilfetext des Textfelds.
 */
export type DatePickerMockProps = {
  label: string;
  value?: Dayjs | null;
  onChange?: (value: Dayjs) => void;
  slotProps?: {textField?: {helperText?: ReactNode}};
};

/**
 * Mock für `customDialog`: Die Tests steuern damit, was die Nutzer:in
 * «antwortet». Die Testdateien hängen ihn per `vi.mock` ein.
 */
export const mockCustomDialog = vi.fn();

/** Normalisiert Text wie Testing Library, für Vergleiche mit gerenderten Beträgen. */
export const normalizer = getDefaultNormalizer();

/** Ein bestehendes Budget, wie es die Datenbank liefert. */
export const kitchenBudget = {...mockBudget, id: "budget-001", name: "Küche"};
/** Ein zweites bestehendes Budget. */
export const mottoBudget = {...budget2, id: "budget-002", name: "Motto"};

/** Testdaten: Ein Event mit einem Koch und einer Datumsperiode. */
export const mockEvent = {
  uid: "evt-1",
  name: "Sommerlager",
  motto: "Abenteuer",
  location: "Pfadiheim",
  dates: [
    {
      uid: "date-1",
      pos: 1,
      from: new Date("2027-06-15"),
      to: new Date("2027-06-20"),
    },
  ],
  cooks: [
    {
      uid: "user-123",
      displayName: "Max Muster",
      motto: "Kochen ist toll",
      pictureSrc: "",
    },
  ],
  pictureSrc: "",
};
/** Gruppenkonfiguration mit 10 Portionen. */
export const mockGroupConfiguration = {
  totalPortions: 10,
};

// Handle, den `subscribeToBudgets` zurückgibt — als Konstanten, damit die Tests
// prüfen können, ob unsubscribe/reconnect aufgerufen wurden.
export const mockUnsubscribeBudgets = vi.fn();
export const mockReconnectBudgets = vi.fn();
export const mockUnsubscribeExpenses = vi.fn();
export const mockReconnectExpenses = vi.fn();
/** Datenbank-Mock mit den Repositories, die die Seite nutzt. */
export const mockDatabase = {
  donations: {getEventDonations: vi.fn().mockResolvedValue([])},
  userPaymentDetails: {
    getPaymentDetails: vi.fn().mockResolvedValue(null),
    savePaymentDetails: vi.fn(),
  },
  budgets: {
    getBudgetsForEvent: vi.fn().mockResolvedValue([]),
    createBudget: vi.fn(),
    updateBudget: vi.fn(),
    deleteBudget: vi.fn(),
    subscribeToBudgets: vi.fn().mockReturnValue({
      unsubscribe: mockUnsubscribeBudgets,
      reconnect: mockReconnectBudgets,
    }),
  },
  expenses: {
    getExpensesForEvent: vi.fn().mockResolvedValue([
      {
        ...mockExpense,
        id: "expense-existing-1",
        budgetId: kitchenBudget.id,
        label: "Migros",
        amountInCents: 500,
        currency: "CHF",
      },
    ]),
    createExpense: vi.fn(),
    updateExpense: vi.fn(),
    deleteExpense: vi.fn(),
    subscribeToExpenses: vi.fn().mockReturnValue({
      unsubscribe: mockUnsubscribeExpenses,
      reconnect: mockReconnectExpenses,
    }),
  },
  storage: {
    expenses: {
      upload: vi.fn(),
      remove: vi.fn(),
      getSignedUrl: vi.fn(
        async (attachmentPath: string) =>
          `https://mock.supabase.co/storage/v1/object/sign/receipts/events/${attachmentPath}?token=test`,
      ),
    },
  },
} as any;
/** Angemeldete Person für den `AuthUserContext`. */
export const mockAuthUser = new AuthUser();
mockAuthUser.uid = "auth-uid-1";

/**
 * Rendert die EventExpenseTracking mit Standard-Props.
 * Optionale Overrides können übergeben werden.
 *
 * @param overrides Partielle Props, die die Standardwerte überschreiben.
 * @returns Das Render-Ergebnis von @testing-library/react.
 */
export const renderEventExpenseTrackingPage = (
  overrides: Record<string, any> = {},
) => {
  const defaultProps = {
    event: mockEvent as any,
    groupConfiguration: mockGroupConfiguration as EventGroupConfiguration,
    menuplan: LOADING_MENUPLAN,
    database: mockDatabase,
  };

  return render(
    <AuthUserContext.Provider value={mockAuthUser}>
      <EventExpenseTrackingPage {...defaultProps} {...overrides} />
    </AuthUserContext.Provider>,
  );
};

/**
 * Setzt alle Mocks vor jedem Test zurück. Jede Testdatei ruft das in ihrem
 * `beforeEach` auf.
 */
export const resetExpenseTrackingMocks = () => {
  vi.clearAllMocks();
  // `clearAllMocks` leert nur die Aufrufe, nicht die Warteschlange der
  // `...Once`-Rückgabewerte. Ein nicht verbrauchter Wert würde sonst an den
  // nächsten Test «vererbt» und dort einen Folgefehler auslösen.
  mockDatabase.donations.getEventDonations.mockReset().mockResolvedValue([]);
  mockDatabase.budgets.getBudgetsForEvent.mockReset().mockResolvedValue([]);
  mockDatabase.expenses.getExpensesForEvent.mockReset().mockResolvedValue([]);
  // Auch die Schreib-Mocks zurücksetzen: sonst überlebt ein in einem Test
  // gesetzter, aber nie konsumierter `...Once`-Wert (z.B. weil der Löschen-
  // Dialog abgebrochen wurde) bis in den nächsten Test hinein.
  mockDatabase.expenses.createExpense.mockReset();
  mockDatabase.expenses.updateExpense.mockReset();
  mockDatabase.expenses.deleteExpense.mockReset();
  mockDatabase.storage.expenses.upload.mockReset().mockResolvedValue(undefined);
  mockDatabase.storage.expenses.remove.mockReset().mockResolvedValue(undefined);
  mockDatabase.userPaymentDetails.getPaymentDetails
    .mockReset()
    .mockResolvedValue(null);
  mockDatabase.userPaymentDetails.savePaymentDetails.mockReset();
  mockCustomDialog.mockReset();
};

/**
 * Baut eine PDF-Testdatei. `size` ist auf dem jsdom-`File` normalerweise aus
 * dem Inhalt abgeleitet; für den "zu gross"-Test wird er direkt überschrieben,
 * da ein echtes 10-MB-Array den Test unnötig verlangsamen würde.
 *
 * @param name - Dateiname.
 * @param type - MIME-Typ.
 * @param size - Optionale Grösse in Bytes (überschreibt die tatsächliche Länge).
 * @returns Die Testdatei.
 */
export const makeFile = (name: string, type: string, size?: number): File => {
  const file = new File(["Testinhalt"], name, {type});
  if (size != null) {
    Object.defineProperty(file, "size", {value: size});
  }
  return file;
};

/**
 * Wählt eine Datei über das versteckte `<input type="file">` der Dropzone
 * aus — jsdom erlaubt das Setzen von `files` über `fireEvent.change`. Der
 * MUI-`Dialog` rendert per Portal direkt in `document.body`, nicht in den
 * `container` von `render()` — deshalb wird hier über `document` gesucht.
 *
 * @param file - Die auszuwählende Datei.
 */
export const selectAttachmentFile = (file: File) => {
  const input = document.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;
  fireEvent.change(input, {target: {files: [file]}});
};

/**
 * Rendert die freigeschaltete Seite, wartet bis die Subscription steht und
 * liefert die Callbacks, die die Seite an `subscribeToBudgets` und `subscribeToExpenses`
 * übergeben hat. Die Tests rufen sie selbst auf und simulieren damit
 * Ereignisse von Supabase.
 *
 * @param initialBudgets Budgets, die der Erstlade-Aufruf liefert.
 * @param expenses Bisher ausgegebene Beträge je Budget-ID  und Währung (in Rappen).
 * @param pageOverrides Props der Seite, die vom Standard abweichen (z.B. `menuplan`).
 * @returns Render-Ergebnis sowie `onChange` und `onStatusChange` der Seite.
 */
export const renderUnlockedPage = async (
  initialBudgets: unknown[] = [],
  expenses: ExpenseDomain[] = [],
  pageOverrides: Record<string, unknown> = {},
) => {
  mockDatabase.donations.getEventDonations.mockResolvedValueOnce([{}]);
  mockDatabase.budgets.getBudgetsForEvent.mockResolvedValueOnce(initialBudgets);
  mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce(expenses);

  const view = renderEventExpenseTrackingPage(pageOverrides);
  await waitFor(() =>
    expect(mockDatabase.budgets.subscribeToBudgets).toHaveBeenCalled(),
  );
  await waitFor(() =>
    expect(mockDatabase.expenses.subscribeToExpenses).toHaveBeenCalled(),
  );

  const [, onChange, , onStatusChange] =
    mockDatabase.budgets.subscribeToBudgets.mock.calls[0];
  const [, expensesOnChange, , expensesOnStatusChange] =
    mockDatabase.expenses.subscribeToExpenses.mock.calls[0];
  return {
    view,
    onChange,
    onStatusChange,
    expensesOnChange,
    expensesOnStatusChange,
  };
};
