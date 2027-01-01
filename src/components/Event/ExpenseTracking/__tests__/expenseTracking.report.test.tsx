/**
 * Unit-Tests für EventExpenseTrackingPage: Abrechnung, Zahlungsangaben und
 * Export (CSV, ZIP).
 *
 * Testdaten und Helfer: `../__mocks__/expenseTrackingPage.mock.tsx`.
 */
// Polyfill für jsdom (react-router benötigt TextEncoder/TextDecoder) — die
// gesperrte Ansicht bindet DonationForm ein, das über authUserContext
// transitiv react-router importiert (Muster: DonationForm.test.tsx).
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import {act, fireEvent, screen, waitFor, within} from "@testing-library/react";
import {transformInputToExpenseDomain} from "../useExpenseActions";
import {expense as mockExpense} from "../Expense/__mocks__/expense.mock";
import {ERROR_MODULE_LOAD_FAILED as TEXT_ERROR_MODULE_LOAD_FAILED} from "../../../../constants/text";
import {
  CREATE_EXPENSE_REPORT as TEXT_CREATE_EXPENSE_REPORT,
  EXPORT as TEXT_EXPORT,
  EXPORT_CSV as TEXT_EXPORT_CSV,
  EXPORT_ZIP as TEXT_EXPORT_ZIP,
  EXPORT_ZIP_PROGRESS_TITLE as TEXT_EXPORT_ZIP_PROGRESS_TITLE,
  NO_RECEIPTS_AVAILABLE as TEXT_NO_RECEIPTS_AVAILABLE,
} from "../../../../constants/text/expenseTrackingReport";
import {ExpenseDomain, ExpensePayeeType} from "../Expense/expense.types";
import {ExpenseDetailDialogState} from "../Expense/expenseDetailDialog";
import dayjs from "dayjs";
import * as Sentry from "@sentry/react";
import {trackEvent} from "../../../Analytics/analyticsService";
import {AnalyticsEvent} from "../../../Analytics/analyticsEvents";
import {downloadExpenseReport} from "../Report/downloadExpenseReport";
import {downloadExpenseCsv} from "../Export/downloadExpenseCsv";
import {downloadExpenseZip} from "../Export/downloadExpenseZip";
import {ExpenseReportResult, ReportMode} from "../Report/expenseReport.types";
import {
  kitchenBudget,
  mockEvent,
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

describe("EventExpenseTrackingPage: Abrechnung erstellen", () => {
  /** Ausgabe des einzigen Kochs im `mockEvent` (Max Muster). */
  const cookExpense: ExpenseDomain = {
    ...mockExpense,
    id: "expense-report-1",
    budgetId: kitchenBudget.id,
    payeeType: ExpensePayeeType.EXISTING_USER,
    payeeUserId: "user-123",
  };
  const mockedDownloadExpenseReport = vi.mocked(downloadExpenseReport);
  /** Ergebnis ohne fehlende Belege (Standard des Mocks). */
  const NO_FAILED_RECEIPTS: ExpenseReportResult = {failedReceiptNumbers: []};

  beforeEach(() => {
    mockedDownloadExpenseReport
      .mockReset()
      .mockResolvedValue(NO_FAILED_RECEIPTS);
  });

  /**
   * Öffnet den Dialog, klickt «Erstellen» und wartet, bis er zu ist.
   * Seite mit einer Ausgabe muss bereits gerendert sein.
   */
  const createReport = async () => {
    await waitFor(() => expect(getExportButton()).toBeEnabled());
    const dialog = await openReportDialog();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Erstellen"}));
    });
    await waitForReportDialogClosed();
  };

  describe("Beleg öffnen", () => {
    const receiptExpense: ExpenseDomain = {
      ...cookExpense,
      attachmentPath: "evt-1/expenses/cook-receipt.pdf",
    };

    const openReceiptIcon = async () => {
      await renderUnlockedPage([kitchenBudget], [receiptExpense]);
      fireEvent.click(screen.getByRole("button", {name: "Ausgaben"}));
      fireEvent.click(
        await screen.findByTestId(`expense-receipt-icon-${receiptExpense.id}`),
      );
    };

    afterEach(() => vi.restoreAllMocks());

    test("öffnet den Tab sofort und setzt danach den signierten Link", async () => {
      const tab = {location: {href: ""}, opener: {}, close: vi.fn()};
      const openSpy = vi
        .spyOn(window, "open")
        .mockReturnValue(tab as unknown as Window);

      await openReceiptIcon();

      // Vor dem Warten auf den Server, sonst blockiert Safari den Tab
      expect(openSpy).toHaveBeenCalledTimes(1);
      await waitFor(() =>
        expect(tab.location.href).toBe(
          `https://mock.supabase.co/storage/v1/object/sign/receipts/events/${receiptExpense.attachmentPath}?token=test`,
        ),
      );
      expect(tab.opener).toBeNull();
      expect(tab.close).not.toHaveBeenCalled();
    });

    test("Link nicht erhältlich: schliesst den Tab und zeigt einen Fehler", async () => {
      const tab = {location: {href: ""}, opener: {}, close: vi.fn()};
      vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
      mockDatabase.storage.expenses.getSignedUrl.mockRejectedValueOnce(
        new Error("denied"),
      );

      await openReceiptIcon();

      await waitFor(() => expect(tab.close).toHaveBeenCalled());
      expect(await screen.findByRole("alert")).toBeInTheDocument();
    });

    test("Tab blockiert: bietet den Beleg als echten Link an", async () => {
      vi.spyOn(window, "open").mockReturnValue(null);

      await openReceiptIcon();

      const link = await screen.findByRole("link", {name: "Beleg öffnen"});
      expect(link).toHaveAttribute(
        "href",
        `https://mock.supabase.co/storage/v1/object/sign/receipts/events/${receiptExpense.attachmentPath}?token=test`,
      );
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();

      fireEvent.click(link);
      // Der Browser folgt dem Link erst nach dem Klick-Handler, das Ziel muss
      // also noch da sein, sonst passiert nichts
      expect(link).toHaveAttribute(
        "href",
        expect.stringContaining("token=test"),
      );
      await waitFor(() =>
        expect(
          screen.queryByRole("link", {name: "Beleg öffnen"}),
        ).not.toBeInTheDocument(),
      );
    });

    test("Tab blockiert und kein Link erhältlich: zeigt einen Fehler", async () => {
      vi.spyOn(window, "open").mockReturnValue(null);
      mockDatabase.storage.expenses.getSignedUrl.mockRejectedValueOnce(
        new Error("denied"),
      );

      await openReceiptIcon();

      expect(await screen.findByRole("alert")).toBeInTheDocument();
    });
  });

  /** Knopf «Exportieren» in der Titelkarte. */
  const getExportButton = () => screen.getByRole("button", {name: TEXT_EXPORT});

  /**
   * Öffnet über «Exportieren» den Dialog «Abrechnung erstellen».
   *
   * @returns Der Dialog.
   */
  const openReportDialog = async () => {
    fireEvent.click(getExportButton());
    fireEvent.click(
      await screen.findByRole("menuitem", {name: TEXT_CREATE_EXPENSE_REPORT}),
    );
    return screen.findByRole("dialog", {name: TEXT_CREATE_EXPENSE_REPORT});
  };

  /** Wartet, bis der Dialog geschlossen ist. */
  const waitForReportDialogClosed = () =>
    waitFor(() =>
      expect(
        screen.queryByRole("dialog", {name: TEXT_CREATE_EXPENSE_REPORT}),
      ).not.toBeInTheDocument(),
    );

  test("gesperrte Ansicht: kein Knopf «Exportieren»", async () => {
    mockDatabase.donations.getEventDonations.mockResolvedValueOnce([]);

    renderEventExpenseTrackingPage();

    await screen.findByTestId("expense-tracking-locked");
    expect(
      screen.queryByRole("button", {name: TEXT_EXPORT}),
    ).not.toBeInTheDocument();
  });

  test("ohne Ausgaben deaktiviert, mit Ausgaben aktiv", async () => {
    const {expensesOnChange} = await renderUnlockedPage([kitchenBudget], []);

    await waitFor(() => expect(getExportButton()).toBeDisabled());

    // eine Ausgabe trifft per Realtime ein
    mockDatabase.expenses.getExpensesForEvent.mockResolvedValueOnce([
      cookExpense,
    ]);
    await act(async () => {
      await expensesOnChange();
    });

    await waitFor(() => expect(getExportButton()).toBeEnabled());
  });

  test("«Erstellen» übergibt Ausgaben, Budgets, Anlass und Optionen und schliesst den Dialog", async () => {
    await renderUnlockedPage([kitchenBudget], [cookExpense]);
    await waitFor(() => expect(getExportButton()).toBeEnabled());

    const dialog = await openReportDialog();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Erstellen"}));
    });

    expect(mockedDownloadExpenseReport).toHaveBeenCalledTimes(1);
    expect(mockedDownloadExpenseReport).toHaveBeenCalledWith(
      expect.objectContaining({
        expenses: [cookExpense],
        budgets: [kitchenBudget],
        event: mockEvent,
        authUser: mockAuthUser,
        options: {
          mode: ReportMode.PER_PERSON,
          payeeSelection: {kind: "single", payeeKey: "user-123"},
          includeComments: false,
          // die Ausgabe hat keinen Beleg: Schalter sichtbar, Standard an
          includeMissingReceiptPages: true,
        },
        getAttachmentUrl: expect.any(Function),
        onProgress: expect.any(Function),
      }),
    );
    await waitForReportDialogClosed();
  });

  test("getAttachmentUrl liefert den signierten Link des Belegs", async () => {
    await renderUnlockedPage([kitchenBudget], [cookExpense]);

    await createReport();

    const {getAttachmentUrl} = mockedDownloadExpenseReport.mock.calls[0][0];
    await expect(getAttachmentUrl("evt-1/expenses/receipt.jpg")).resolves.toBe(
      "https://mock.supabase.co/storage/v1/object/sign/receipts/events/evt-1/expenses/receipt.jpg?token=test",
    );
  });

  test("Belege nicht geladen: Hinweis mit den Nummern", async () => {
    mockedDownloadExpenseReport.mockResolvedValueOnce({
      failedReceiptNumbers: [3],
    });
    await renderUnlockedPage([kitchenBudget], [cookExpense]);

    await createReport();

    expect(
      await screen.findByText(
        "Beleg 3 konnte nicht geladen werden. Im PDF steht an seiner Stelle eine Leerseite.",
      ),
    ).toBeInTheDocument();
  });

  test("alle Belege geladen: kein Hinweis", async () => {
    await renderUnlockedPage([kitchenBudget], [cookExpense]);

    await createReport();

    expect(
      screen.queryByText(/konnten? nicht geladen werden/),
    ).not.toBeInTheDocument();
  });

  test("Fehler beim Erstellen erscheint oben auf der Seite", async () => {
    mockedDownloadExpenseReport.mockImplementationOnce(async ({onError}) => {
      onError(new Error("PDF konnte nicht erstellt werden"));
      return NO_FAILED_RECEIPTS;
    });
    await renderUnlockedPage([kitchenBudget], [cookExpense]);
    await waitFor(() => expect(getExportButton()).toBeEnabled());

    const dialog = await openReportDialog();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Erstellen"}));
    });

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await waitForReportDialogClosed();
  });

  test("Knopf bleibt nach dem Erstellen nutzbar", async () => {
    await renderUnlockedPage([kitchenBudget], [cookExpense]);
    await waitFor(() => expect(getExportButton()).toBeEnabled());

    const dialog = await openReportDialog();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Erstellen"}));
    });
    await waitForReportDialogClosed();

    expect(getExportButton()).toBeEnabled();
  });

  test("während des Exports: Knopf gesperrt mit Fortschritt, danach wieder frei", async () => {
    let finishDownload: () => void = () => {};
    mockedDownloadExpenseReport.mockImplementationOnce(
      () =>
        new Promise<ExpenseReportResult>((resolve) => {
          finishDownload = () => resolve(NO_FAILED_RECEIPTS);
        }),
    );
    await renderUnlockedPage([kitchenBudget], [cookExpense]);
    await waitFor(() => expect(getExportButton()).toBeEnabled());

    const dialog = await openReportDialog();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Erstellen"}));
    });

    // Der offene Dialog setzt die Seite auf aria-hidden, darum `hidden: true`
    const exportButton = screen.getByRole("button", {
      name: TEXT_EXPORT,
      hidden: true,
    });
    expect(exportButton).toBeDisabled();
    expect(
      within(exportButton).getByRole("progressbar", {hidden: true}),
    ).toBeInTheDocument();

    await act(async () => {
      finishDownload();
    });
    await waitForReportDialogClosed();

    expect(getExportButton()).toBeEnabled();
    expect(
      within(getExportButton()).queryByRole("progressbar"),
    ).not.toBeInTheDocument();
  });

  test("Fehler beim Nachladen: Knopf wieder frei", async () => {
    mockedDownloadExpenseReport.mockRejectedValueOnce(
      new Error("Chunk nicht gefunden"),
    );
    await renderUnlockedPage([kitchenBudget], [cookExpense]);
    await waitFor(() => expect(getExportButton()).toBeEnabled());

    const dialog = await openReportDialog();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Erstellen"}));
    });
    await waitForReportDialogClosed();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(getExportButton()).toBeEnabled();
  });

  test("erneutes Öffnen startet mit der Vorauswahl (P8)", async () => {
    await renderUnlockedPage([kitchenBudget], [cookExpense]);
    await waitFor(() => expect(getExportButton()).toBeEnabled());

    // «Alle Personen» wählen und abbrechen
    let dialog = await openReportDialog();
    fireEvent.mouseDown(
      within(dialog).getByRole("combobox", {name: "Für wen?"}),
    );
    fireEvent.click(
      within(screen.getByRole("listbox")).getByRole("option", {
        name: "Alle Personen",
      }),
    );
    expect(
      within(dialog).getByRole("combobox", {name: "Für wen?"}),
    ).toHaveTextContent("Alle Personen");
    fireEvent.click(within(dialog).getByRole("button", {name: "Abbrechen"}));
    await waitForReportDialogClosed();

    dialog = await openReportDialog();

    expect(
      within(dialog).getByRole("combobox", {name: "Für wen?"}),
    ).toHaveTextContent("Max Muster (1 Ausgabe)");
  });
});

/* =====================================================================
// Rückerstattung an (Story 7.4)
// ===================================================================== */
describe("EventExpenseTrackingPage: Abrechnung mit Zahlungsangaben", () => {
  const mockedDownloadExpenseReport = vi.mocked(downloadExpenseReport);
  /** Test-IBAN: darf weder in Analytics noch in Sentry auftauchen. */
  const TEST_IBAN = "CH9300762011623852957";
  /** Anlass, in dem die angemeldete Person selbst kocht. */
  const ownEvent = {
    ...mockEvent,
    cooks: [
      {
        uid: mockAuthUser.uid,
        displayName: "Max Muster",
        motto: "",
        pictureSrc: "",
      },
    ],
  };
  /** Ausgabe der angemeldeten Person: der Dialog wählt sie vor. */
  const ownExpense: ExpenseDomain = {
    ...mockExpense,
    id: "expense-own-1",
    budgetId: kitchenBudget.id,
    payeeType: ExpensePayeeType.EXISTING_USER,
    payeeUserId: mockAuthUser.uid,
  };
  const SAVED_DETAILS = {
    userId: mockAuthUser.uid,
    street: "Bahnhofstrasse 1",
    postalCode: "8001",
    city: "Zürich",
    iban: TEST_IBAN,
  };

  beforeEach(() => {
    mockedDownloadExpenseReport
      .mockReset()
      .mockResolvedValue({failedReceiptNumbers: []});
  });

  /** Rendert die Seite mit der eigenen Ausgabe. */
  const renderOwnPage = async () => {
    await renderUnlockedPage([kitchenBudget], [ownExpense], {event: ownEvent});
    await waitFor(() =>
      expect(screen.getByRole("button", {name: TEXT_EXPORT})).toBeEnabled(),
    );
  };

  /**
   * Öffnet den Dialog und wartet, bis das Formular da ist.
   *
   * @returns Der Dialog.
   */
  const openDialogWithForm = async () => {
    fireEvent.click(screen.getByRole("button", {name: TEXT_EXPORT}));
    fireEvent.click(
      await screen.findByRole("menuitem", {name: TEXT_CREATE_EXPENSE_REPORT}),
    );
    const dialog = await screen.findByRole("dialog", {
      name: TEXT_CREATE_EXPENSE_REPORT,
    });
    await within(dialog).findByLabelText("Strasse");
    return dialog;
  };

  /**
   * Füllt das Formular vollständig, hakt «speichern» an und erstellt.
   *
   * @param dialog - Der offene Dialog.
   */
  const fillSaveAndCreate = async (dialog: HTMLElement) => {
    const typeInto = (label: string, value: string) =>
      fireEvent.change(within(dialog).getByLabelText(label), {
        target: {value},
      });
    typeInto("Strasse", " Bahnhofstrasse 1 ");
    typeInto("Postleitzahl", "8001");
    typeInto("Ort", "Zürich");
    typeInto("IBAN", "ch93 0076 2011 6238 5295 7");
    fireEvent.click(
      within(dialog).getByRole("checkbox", {
        name: "Angaben in meinem Profil speichern",
      }),
    );
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Erstellen"}));
    });
  };

  test("Zahlungsangaben erst beim Öffnen des Dialogs laden (F2)", async () => {
    await renderOwnPage();

    expect(
      mockDatabase.userPaymentDetails.getPaymentDetails,
    ).not.toHaveBeenCalled();

    await openDialogWithForm();

    expect(
      mockDatabase.userPaymentDetails.getPaymentDetails,
    ).toHaveBeenCalledWith(mockAuthUser.uid);
  });

  test("hinterlegte Angaben füllen das Formular und gehen ans PDF", async () => {
    mockDatabase.userPaymentDetails.getPaymentDetails.mockResolvedValue(
      SAVED_DETAILS,
    );
    await renderOwnPage();

    const dialog = await openDialogWithForm();
    await waitFor(() =>
      expect(within(dialog).getByLabelText("Strasse")).toHaveValue(
        "Bahnhofstrasse 1",
      ),
    );
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Erstellen"}));
    });

    const {userId: _userId, ...expectedDetails} = SAVED_DETAILS;
    expect(mockedDownloadExpenseReport).toHaveBeenCalledWith(
      expect.objectContaining({refundDetails: expectedDetails}),
    );
    // unverändert aus dem Profil: nichts zu speichern
    expect(
      mockDatabase.userPaymentDetails.savePaymentDetails,
    ).not.toHaveBeenCalled();
  });

  test("Ladefehler: leeres Formular, kein Alarm, Sentry", async () => {
    mockDatabase.userPaymentDetails.getPaymentDetails.mockRejectedValue(
      new Error("RLS kaputt"),
    );
    await renderOwnPage();

    const dialog = await openDialogWithForm();

    expect(within(dialog).getByLabelText("Strasse")).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(Sentry.captureException).toHaveBeenCalledWith(expect.any(Error), {
      extra: {context: "Abrechnung: Zahlungsangaben laden"},
    });
  });

  test("speichern: normalisiert mit eigener userId, danach das PDF", async () => {
    mockDatabase.userPaymentDetails.savePaymentDetails.mockResolvedValue(
      SAVED_DETAILS,
    );
    await renderOwnPage();

    await fillSaveAndCreate(await openDialogWithForm());

    expect(
      mockDatabase.userPaymentDetails.savePaymentDetails,
    ).toHaveBeenCalledWith(SAVED_DETAILS, mockAuthUser);
    expect(
      mockDatabase.userPaymentDetails.savePaymentDetails.mock
        .invocationCallOrder[0],
    ).toBeLessThan(mockedDownloadExpenseReport.mock.invocationCallOrder[0]);
    expect(trackEvent).toHaveBeenCalledWith(
      AnalyticsEvent.PAYMENT_DETAILS_CREATED,
    );
  });

  test("Speichern scheitert: Warnung, PDF trotzdem erstellt (F6)", async () => {
    mockDatabase.userPaymentDetails.savePaymentDetails.mockRejectedValue(
      new Error("Speichern abgelehnt"),
    );
    await renderOwnPage();

    await fillSaveAndCreate(await openDialogWithForm());

    expect(mockedDownloadExpenseReport).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(
        "Angaben konnten nicht gespeichert werden. Die Abrechnung wurde trotzdem erstellt.",
      ),
    ).toBeInTheDocument();
  });

  test("ohne Häkchen: kein Speichern", async () => {
    await renderOwnPage();

    const dialog = await openDialogWithForm();
    fireEvent.change(within(dialog).getByLabelText("Strasse"), {
      target: {value: "Dorfweg 3"},
    });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", {name: "Erstellen"}));
    });

    expect(mockedDownloadExpenseReport).toHaveBeenCalledTimes(1);
    expect(
      mockDatabase.userPaymentDetails.savePaymentDetails,
    ).not.toHaveBeenCalled();
  });

  test("IBAN nie in Analytics oder Sentry (F7)", async () => {
    // so sieht ein abgelehntes Speichern bei Supabase aus: die Zeile steckt
    // in `details`
    mockDatabase.userPaymentDetails.savePaymentDetails.mockRejectedValue({
      code: "23514",
      message: "new row violates check constraint",
      details: `Failing row contains (Bahnhofstrasse 1, 8001, ${TEST_IBAN}).`,
    });
    await renderOwnPage();

    await fillSaveAndCreate(await openDialogWithForm());

    expect(Sentry.captureException).toHaveBeenCalled();
    // JSON.stringify zeigt bei einem Error sonst nur «{}»
    const reported = JSON.stringify(
      [
        vi.mocked(trackEvent).mock.calls,
        vi.mocked(Sentry.captureException).mock.calls,
      ],
      (_key, value: unknown) =>
        value instanceof Error
          ? {message: value.message, cause: value.cause}
          : value,
    );
    expect(reported).not.toContain(TEST_IBAN);
    expect(reported).not.toContain("Bahnhofstrasse");
  });
});

/* =====================================================================
// transformInputToExpenseDomain (reine Funktion, direkt getestet)
// ===================================================================== */
describe("transformInputToExpenseDomain", () => {
  const validFormState: ExpenseDetailDialogState = {
    label: "Sackmesser",
    amount: "12.00",
    currency: "CHF",
    budgetId: kitchenBudget.id,
    date: dayjs("2026-10-01"),
    comment: "",
    payeeType: ExpensePayeeType.NO_REFUND_NEEDED,
    payeeUserId: null,
    payeeName: "",
    attachmentFile: null,
    attachmentPath: null,
    removeAttachment: false,
  };

  test("ignoriert eine stehengebliebene payeeUserId, wenn payeeType NEW_PERSON ist", () => {
    // Zustand, den der Dialog über sein eigenes RadioGroup-Reset nie
    // produzieren würde: payeeType NEW_PERSON, aber payeeUserId noch von
    // einer früheren "Bestehende Person"-Auswahl gesetzt. Prüft die zweite,
    // von der Dialog-Logik unabhängige Absicherung in dieser Funktion.
    const result = transformInputToExpenseDomain(
      {
        ...validFormState,
        payeeType: ExpensePayeeType.NEW_PERSON,
        payeeUserId: "stale-user-id",
        payeeName: "Jemand",
      },
      "event-1",
    );

    expect(result.payeeUserId).toBeNull();
    expect(result.payeeName).toBe("Jemand");
  });

  test("ignoriert einen stehengebliebenen payeeName, wenn payeeType EXISTING_USER ist", () => {
    const result = transformInputToExpenseDomain(
      {
        ...validFormState,
        payeeType: ExpensePayeeType.EXISTING_USER,
        payeeUserId: "user-123",
        payeeName: "Stehengebliebener Name",
      },
      "event-1",
    );

    expect(result.payeeName).toBeNull();
    expect(result.payeeUserId).toBe("user-123");
  });

  test("setzt beide Payee-Felder auf null bei NO_REFUND_NEEDED, auch wenn beide gesetzt wären", () => {
    const result = transformInputToExpenseDomain(
      {
        ...validFormState,
        payeeType: ExpensePayeeType.NO_REFUND_NEEDED,
        payeeUserId: "stale-user-id",
        payeeName: "Stehengebliebener Name",
      },
      "event-1",
    );

    expect(result.payeeUserId).toBeNull();
    expect(result.payeeName).toBeNull();
  });
});

/* =====================================================================
// Ausgaben als CSV
// ===================================================================== */
describe("EventExpenseTrackingPage: Ausgaben als CSV", () => {
  /** Ausgabe des einzigen Kochs im `mockEvent`. */
  const cookExpense: ExpenseDomain = {
    ...mockExpense,
    id: "expense-csv-1",
    budgetId: kitchenBudget.id,
    payeeType: ExpensePayeeType.EXISTING_USER,
    payeeUserId: "user-123",
  };
  const mockedDownloadExpenseCsv = vi.mocked(downloadExpenseCsv);

  beforeEach(() => {
    mockedDownloadExpenseCsv.mockReset();
    vi.mocked(trackEvent).mockClear();
    vi.mocked(Sentry.captureException).mockClear();
  });

  /** Knopf «Exportieren» in der Titelkarte. */
  const getExportButton = () => screen.getByRole("button", {name: TEXT_EXPORT});

  /**
   * Rendert die freigeschaltete Seite mit einer Ausgabe und öffnet das Menü
   * «Exportieren».
   *
   * @returns Der Menüeintrag «Ausgaben als CSV».
   */
  const openCsvMenuItem = async () => {
    await renderUnlockedPage([kitchenBudget], [cookExpense]);
    await waitFor(() => expect(getExportButton()).toBeEnabled());
    fireEvent.click(getExportButton());
    return screen.findByRole("menuitem", {name: TEXT_EXPORT_CSV});
  };

  test("Menü «Exportieren» zeigt «Ausgaben als CSV»", async () => {
    expect(await openCsvMenuItem()).toBeInTheDocument();
  });

  test("Klick übergibt Ausgaben, Budgets und Anlass und schliesst das Menü", async () => {
    const menuItem = await openCsvMenuItem();

    fireEvent.click(menuItem);

    expect(mockedDownloadExpenseCsv).toHaveBeenCalledTimes(1);
    expect(mockedDownloadExpenseCsv).toHaveBeenCalledWith({
      expenses: [cookExpense],
      budgets: [kitchenBudget],
      event: mockEvent,
    });
    await waitFor(() =>
      expect(
        screen.queryByRole("menuitem", {name: TEXT_EXPORT_CSV}),
      ).not.toBeInTheDocument(),
    );
  });

  test("meldet den Export an Analytics, mit Typ «csv»", async () => {
    fireEvent.click(await openCsvMenuItem());

    expect(trackEvent).toHaveBeenCalledWith(AnalyticsEvent.EXPENSES_EXPORTED, {
      type: "csv",
    });
  });

  test("Fehler erscheint oben auf der Seite, geht an Sentry, Knopf bleibt nutzbar", async () => {
    const downloadError = new Error("Download blockiert");
    mockedDownloadExpenseCsv.mockImplementationOnce(() => {
      throw downloadError;
    });

    fireEvent.click(await openCsvMenuItem());

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(Sentry.captureException).toHaveBeenCalledWith(downloadError, {
      extra: {context: "CSV exportieren"},
    });
    expect(getExportButton()).toBeEnabled();
  });

  test("nicht geladener App-Teil: deutsche Meldung und Sentry-Warnung statt Rohfehler", async () => {
    // So meldet Safari einen fehlgeschlagenen dynamischen Import. Die
    // Originalmeldung filtert Sentry weg und ist für Nutzer unverständlich.
    vi.mocked(Sentry.captureMessage).mockClear();
    mockedDownloadExpenseCsv.mockImplementationOnce(() => {
      throw new TypeError("Importing a module script failed.");
    });

    fireEvent.click(await openCsvMenuItem());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(TEXT_ERROR_MODULE_LOAD_FAILED);
    expect(alert).not.toHaveTextContent("Importing a module script failed");
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(Sentry.captureMessage).toHaveBeenCalledWith(
      "App-Teil konnte nicht nachgeladen werden",
      {level: "warning", extra: {context: "CSV exportieren"}},
    );
    expect(getExportButton()).toBeEnabled();
  });
});

/* =====================================================================
// Ausgaben mit Belegen (ZIP)
// ===================================================================== */
describe("EventExpenseTrackingPage: Ausgaben mit Belegen (ZIP)", () => {
  /** Ausgabe mit Beleg des einzigen Kochs im `mockEvent`. */
  const receiptExpense: ExpenseDomain = {
    ...mockExpense,
    id: "expense-zip-1",
    budgetId: kitchenBudget.id,
    payeeType: ExpensePayeeType.EXISTING_USER,
    payeeUserId: "user-123",
    attachmentPath: "evt-1/expenses/expense-zip-1.pdf",
  };
  /** Dieselbe Ausgabe ohne Beleg. */
  const expenseWithoutReceipt: ExpenseDomain = {
    ...receiptExpense,
    id: "expense-zip-2",
    attachmentPath: null,
  };
  const mockedDownloadExpenseZip = vi.mocked(downloadExpenseZip);

  beforeEach(() => {
    mockedDownloadExpenseZip
      .mockReset()
      .mockResolvedValue({failedReceiptNumbers: []});
    vi.mocked(trackEvent).mockClear();
    vi.mocked(Sentry.captureException).mockClear();
  });

  /** Knopf «Exportieren» in der Titelkarte. */
  const getExportButton = () => screen.getByRole("button", {name: TEXT_EXPORT});

  /**
   * Rendert die freigeschaltete Seite und öffnet das Menü «Exportieren».
   * Der Name des Eintrags kann eine Zweitzeile enthalten, darum der
   * Vergleich über den Anfang.
   *
   * @param expenses - Ausgaben des Anlasses.
   * @returns Der Menüeintrag «Ausgaben mit Belegen (ZIP)».
   */
  const openZipMenuItem = async (
    expenses: ExpenseDomain[] = [receiptExpense],
  ) => {
    await renderUnlockedPage([kitchenBudget], expenses);
    await waitFor(() => expect(getExportButton()).toBeEnabled());
    fireEvent.click(getExportButton());
    return screen.findByRole("menuitem", {
      name: (accessibleName) => accessibleName.startsWith(TEXT_EXPORT_ZIP),
    });
  };

  /** Wartet, bis der Fortschrittsdialog wieder zu ist. */
  const waitForDialogClosed = () =>
    waitFor(() =>
      expect(
        screen.queryByRole("dialog", {name: TEXT_EXPORT_ZIP_PROGRESS_TITLE}),
      ).not.toBeInTheDocument(),
    );

  test("ohne Beleg ist der Eintrag gesperrt und sagt warum", async () => {
    const menuItem = await openZipMenuItem([expenseWithoutReceipt]);

    expect(menuItem).toHaveAttribute("aria-disabled", "true");
    expect(menuItem).toHaveTextContent(TEXT_NO_RECEIPTS_AVAILABLE);
  });

  test("mit Beleg ist der Eintrag aktiv, ohne Zweitzeile", async () => {
    const menuItem = await openZipMenuItem();

    expect(menuItem).not.toHaveAttribute("aria-disabled", "true");
    expect(menuItem).not.toHaveTextContent(TEXT_NO_RECEIPTS_AVAILABLE);
  });

  test("Klick übergibt Ausgaben, Budgets, Anlass und Beleg-URL und schliesst das Menü", async () => {
    fireEvent.click(await openZipMenuItem());

    await waitFor(() =>
      expect(mockedDownloadExpenseZip).toHaveBeenCalledTimes(1),
    );
    const [params] = mockedDownloadExpenseZip.mock.calls[0];
    expect(params).toEqual(
      expect.objectContaining({
        expenses: [receiptExpense],
        budgets: [kitchenBudget],
        event: mockEvent,
      }),
    );
    await expect(
      params.getAttachmentUrl("evt-1/expenses/expense-zip-1.pdf"),
    ).resolves.toBe(
      "https://mock.supabase.co/storage/v1/object/sign/receipts/events/evt-1/expenses/expense-zip-1.pdf?token=test",
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("menuitem", {name: TEXT_EXPORT_CSV}),
      ).not.toBeInTheDocument(),
    );
  });

  test("meldet den Export an Analytics, mit Typ «zip»", async () => {
    fireEvent.click(await openZipMenuItem());

    await waitFor(() =>
      expect(trackEvent).toHaveBeenCalledWith(
        AnalyticsEvent.EXPENSES_EXPORTED,
        {type: "zip"},
      ),
    );
  });

  test("während des Downloads Dialog mit Fortschritt, danach weg", async () => {
    let finishDownload: () => void = () => undefined;
    mockedDownloadExpenseZip.mockImplementation(async ({onProgress}) => {
      onProgress({loaded: 1, total: 3});
      await new Promise<void>((resolve) => {
        finishDownload = resolve;
      });
      return {failedReceiptNumbers: []};
    });

    fireEvent.click(await openZipMenuItem());

    const dialog = await screen.findByRole("dialog", {
      name: TEXT_EXPORT_ZIP_PROGRESS_TITLE,
    });
    expect(await within(dialog).findByRole("status")).toHaveTextContent(
      "Belege werden geladen (1 von 3)",
    );

    await act(async () => finishDownload());
    await waitForDialogClosed();
  });

  test("Dialog erscheint sofort, schon vor dem ersten Fortschritt", async () => {
    let finishDownload: () => void = () => undefined;
    mockedDownloadExpenseZip.mockImplementation(async () => {
      await new Promise<void>((resolve) => {
        finishDownload = resolve;
      });
      return {failedReceiptNumbers: []};
    });

    fireEvent.click(await openZipMenuItem());

    expect(
      await screen.findByRole("dialog", {name: TEXT_EXPORT_ZIP_PROGRESS_TITLE}),
    ).toBeInTheDocument();

    await act(async () => finishDownload());
    await waitForDialogClosed();
  });

  test("ein Beleg nicht geladen: Hinweis mit der Nummer", async () => {
    mockedDownloadExpenseZip.mockResolvedValue({failedReceiptNumbers: [2]});

    fireEvent.click(await openZipMenuItem());

    expect(
      await screen.findByText(
        "Beleg 2 konnte nicht geladen werden und fehlt im ZIP.",
      ),
    ).toBeInTheDocument();
  });

  test("mehrere Belege nicht geladen: Hinweis mit allen Nummern", async () => {
    mockedDownloadExpenseZip.mockResolvedValue({failedReceiptNumbers: [2, 5]});

    fireEvent.click(await openZipMenuItem());

    expect(
      await screen.findByText(
        "Belege 2, 5 konnten nicht geladen werden und fehlen im ZIP.",
      ),
    ).toBeInTheDocument();
  });

  test("alles geladen: kein Hinweis", async () => {
    fireEvent.click(await openZipMenuItem());

    await waitFor(() =>
      expect(mockedDownloadExpenseZip).toHaveBeenCalledTimes(1),
    );
    await waitForDialogClosed();
    expect(
      screen.queryByText(/konnten? nicht geladen werden/),
    ).not.toBeInTheDocument();
  });

  test("Fehler erscheint oben auf der Seite, geht an Sentry, Dialog schliesst", async () => {
    const zipError = new Error("ZIP kaputt");
    mockedDownloadExpenseZip.mockRejectedValue(zipError);

    fireEvent.click(await openZipMenuItem());

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(Sentry.captureException).toHaveBeenCalledWith(zipError, {
      extra: {context: "ZIP exportieren"},
    });
    await waitForDialogClosed();
    expect(getExportButton()).toBeEnabled();
  });
});
