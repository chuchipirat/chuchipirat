/**
 * Unit-Tests für das Erstellen der Abrechnung (downloadExpenseReport.tsx,
 * Story 7.3a): Ablauf Laden → Zeichnen → Download, Ergebnis mit den
 * fehlenden Belegen und ein Sentry-Ereignis pro Abrechnung. Seit Story
 * 7.3b: Zwischenschritt für PDF-Belege, verschlüsselte PDFs. Seit Story
 * 7.4: Adresse und IBAN gehen ans Dokument, nie an Sentry. Seit Story 7.5:
 * Zweidurchlauf für die Seitenverweise und Prüfung der Seitenzahl.
 *
 * `loadReceipts`, `embedPdfReceipts`, `generateAndDownloadPdf`, das Zählen
 * der Seiten, react-pdf und Sentry werden gemockt. Das PDF-Dokument
 * ebenfalls: geprüft wird nur, was es als Props bekommt.
 * `ExpenseReport.build` läuft echt (reine Funktion).
 */
vi.mock("../receiptLoader", async () => ({
  ...(await vi.importActual<typeof import("../receiptLoader")>(
    "../receiptLoader",
  )),
  loadReceipts: vi.fn(),
}));
vi.mock("../embedPdfReceipts", () => ({embedPdfReceipts: vi.fn()}));
vi.mock("../../../../Shared/pdfUtils", () => ({
  generateAndDownloadPdf: vi.fn(),
}));
vi.mock("../expenseReportPdf", () => ({ExpenseReportPdf: () => null}));
vi.mock("../reportPageCount", () => ({
  countPdfPages: vi.fn(),
  checkPageCount: vi.fn(),
}));
// Durchlauf 1 zeichnet mit `pdf(...)`; nur `toBlob().arrayBuffer()` wird gebraucht
vi.mock("@react-pdf/renderer", () => ({
  pdf: vi.fn(() => ({
    toBlob: async () => ({arrayBuffer: async () => new ArrayBuffer(4)}),
  })),
}));
vi.mock("@sentry/react", () => ({captureException: vi.fn()}));

import React from "react";
import * as Sentry from "@sentry/react";

import AuthUser from "../../../../Session/authUser.class";
import {generateAndDownloadPdf} from "../../../../Shared/pdfUtils";
import {Event} from "../../../Event/event.class";
import {BudgetDomain, BudgetIcon, BudgetType} from "../../Budget/budget.types";
import {ExpenseDomain, ExpensePayeeType} from "../../Expense/expense.types";
import {downloadExpenseReport} from "../downloadExpenseReport";
import {embedPdfReceipts} from "../embedPdfReceipts";
import {
  LoadedReceipt,
  ReportMode,
  ReportOptions,
  ReportProgress,
} from "../expenseReport.types";
import {EncryptedReceiptError, loadReceipts} from "../receiptLoader";
import {checkPageCount, countPdfPages} from "../reportPageCount";
import {pdf} from "@react-pdf/renderer";

const mockedLoadReceipts = vi.mocked(loadReceipts);
const mockedGenerateAndDownloadPdf = vi.mocked(generateAndDownloadPdf);
const mockedEmbedPdfReceipts = vi.mocked(embedPdfReceipts);
const mockedCountPdfPages = vi.mocked(countPdfPages);
const mockedCheckPageCount = vi.mocked(checkPageCount);

/** Seiten der Abrechnung ohne Belege, wie Durchlauf 1 sie zählt. */
const REPORT_PAGE_COUNT = 2;

/**
 * Props des Dokuments eines Durchlaufs.
 *
 * @param element - Das gezeichnete `<ExpenseReportPdf …/>`.
 * @returns Seine Props.
 */
const propsOf = (element: unknown) =>
  (
    element as React.ReactElement<{
      loadedReceipts: LoadedReceipt[];
      receiptStartPages: Map<number, number>;
      eventName: string;
      refundDetailsByPayeeKey: unknown;
    }>
  ).props;

/**
 * Führt Durchlauf 1 aus und liefert das Dokument von Durchlauf 2, so wie
 * `generateAndDownloadPdf` es zeichnet.
 *
 * @returns Das Dokument von Durchlauf 2.
 */
const runDocumentFactory = async () => {
  const createDocument = mockedGenerateAndDownloadPdf.mock
    .calls[0][0] as () => Promise<React.ReactElement>;
  return createDocument();
};

/* =====================================================================
// Fixture
// ===================================================================== */

const BUDGET: BudgetDomain = {
  id: "budget-kitchen",
  eventId: "event-1",
  name: "Küche",
  budgetType: BudgetType.FIXED_AMOUNT,
  amountInCents: 100000,
  currency: "CHF",
  icon: BudgetIcon.KITCHEN,
};

/**
 * Erstellt eine Ausgabe von Anna.
 *
 * @param id - ID der Ausgabe.
 * @param day - Tag im Juli 2026 (bestimmt die Belegnummer).
 * @param attachmentPath - Pfad des Belegs, `null` ohne Beleg.
 * @returns Die Ausgabe.
 */
const makeExpense = (
  id: string,
  day: number,
  attachmentPath: string | null,
): ExpenseDomain => ({
  id,
  eventId: "event-1",
  budgetId: BUDGET.id,
  date: new Date(2026, 6, day),
  amountInCents: 1000,
  currency: "CHF",
  label: `Einkauf ${day}`,
  comment: null,
  payeeType: ExpensePayeeType.EXISTING_USER,
  payeeUserId: "user-anna",
  payeeName: null,
  attachmentPath,
  attachmentOriginalFilename: null,
});

/** Beleg 1 (Bild) und Beleg 2 (ohne Beleg, Leerseite). */
const EXPENSES = [
  makeExpense("expense-image", 9, "event-1/expenses/expense-image.jpg"),
  makeExpense("expense-missing", 10, null),
];

/** Anlass mit Anna als Köchin. */
const buildEvent = (): Event => {
  const event = new Event();
  event.uid = "event-1";
  event.name = "Sommerlager";
  event.cooks = [
    {uid: "user-anna", displayName: "Anna", motto: "", pictureSrc: ""},
  ];
  return event;
};

/** Test-IBAN: darf nur im Dokument auftauchen, nie im Sentry-Kontext. */
const TEST_IBAN = "CH9300762011623852957";
const REFUND_DETAILS = {
  street: "Bahnhofstrasse 1",
  postalCode: "8001",
  city: "Zürich",
  iban: TEST_IBAN,
};

const OPTIONS: ReportOptions = {
  mode: ReportMode.PER_PERSON,
  payeeSelection: {kind: "single", payeeKey: "user-anna"},
  includeComments: false,
  includeMissingReceiptPages: true,
};

/**
 * Ruft `downloadExpenseReport` mit der Fixture auf. Angemeldet ist Anna.
 *
 * @param options - Optionen (Standard: nur Anna).
 * @returns Ergebnis und die übergebenen Callbacks.
 */
const runDownload = async (options: ReportOptions = OPTIONS) => {
  const authUser = new AuthUser();
  authUser.uid = "user-anna";
  const getAttachmentUrl = vi.fn(
    async (attachmentPath: string) => `https://storage.test/${attachmentPath}`,
  );
  const onProgress = vi.fn<(progress: ReportProgress) => void>();
  const onError = vi.fn();
  const result = await downloadExpenseReport({
    expenses: EXPENSES,
    budgets: [BUDGET],
    event: buildEvent(),
    authUser,
    options,
    refundDetails: REFUND_DETAILS,
    getAttachmentUrl,
    onProgress,
    onError,
  });
  return {result, getAttachmentUrl, onProgress, onError};
};

/**
 * Lässt `loadReceipts` die Belege mit den gegebenen Arten liefern.
 *
 * @param toLoadedReceipt - Macht aus einem Beleg den geladenen Eintrag.
 */
const mockLoadedReceipts = (
  toLoadedReceipt: (
    receipt: LoadedReceipt["receipt"],
    index: number,
  ) => LoadedReceipt,
) => {
  mockedLoadReceipts.mockImplementation(async (receipts) =>
    receipts.map(toLoadedReceipt),
  );
};

/** Alle Belege als Leerseite: kein Fehler. */
const allMissing = (receipt: LoadedReceipt["receipt"]): LoadedReceipt => ({
  kind: "missing",
  receipt,
});

beforeEach(() => {
  vi.clearAllMocks();
  mockLoadedReceipts(allMissing);
  mockedGenerateAndDownloadPdf.mockResolvedValue(true);
  mockedCountPdfPages.mockResolvedValue(REPORT_PAGE_COUNT);
  mockedCheckPageCount.mockImplementation(async (bytes) => bytes);
});

/* =====================================================================
// Tests
// ===================================================================== */

describe("downloadExpenseReport: Ablauf", () => {
  test("lädt die Belege der Abrechnung mit getAttachmentUrl und onProgress", async () => {
    const {getAttachmentUrl, onProgress} = await runDownload();

    expect(mockedLoadReceipts).toHaveBeenCalledTimes(1);
    const [receipts, dependencies] = mockedLoadReceipts.mock.calls[0];
    expect(receipts.map((receipt) => receipt.receiptNumber)).toEqual([1, 2]);
    expect(dependencies).toEqual({getAttachmentUrl, onProgress});
  });

  test("meldet nach dem Laden «rendering», dann wird gezeichnet", async () => {
    const {onProgress} = await runDownload();

    expect(onProgress).toHaveBeenLastCalledWith({stage: "rendering"});
    expect(onProgress.mock.invocationCallOrder[0]).toBeLessThan(
      mockedGenerateAndDownloadPdf.mock.invocationCallOrder[0],
    );
  });

  test("PDF mit den geladenen Belegen, Dateiname und Sentry-Kontext", async () => {
    const {onError} = await runDownload();

    const [, fileName, passedOnError, sentryContext] =
      mockedGenerateAndDownloadPdf.mock.calls[0];
    // das Dokument ist <ExpenseReportPdf …/>, seine Props reichen zum Prüfen
    const props = propsOf(await runDocumentFactory());
    expect(props.loadedReceipts.map((entry) => entry.kind)).toEqual([
      "missing",
      "missing",
    ]);
    expect(props.eventName).toBe("Sommerlager");
    expect(fileName).toBe("Abrechnung Sommerlager Anna.pdf");
    expect(passedOnError).toBe(onError);
    expect(sentryContext).toEqual({
      eventUid: "event-1",
      mode: ReportMode.PER_PERSON,
      receiptCount: 2,
      pdfReceiptPageCount: 0,
    });
  });
});

describe("downloadExpenseReport: Zweidurchlauf (Story 7.5)", () => {
  test("Durchlauf 1 zeichnet die Abrechnung ohne Belegseiten und zählt sie", async () => {
    await runDownload();
    await runDocumentFactory();

    expect(pdf).toHaveBeenCalledTimes(1);
    const firstPass = propsOf(vi.mocked(pdf).mock.calls[0][0]);
    expect(firstPass.loadedReceipts).toEqual([]);
    // Platzhalter gleicher Breite für die Spalte «Beleg»
    expect([...firstPass.receiptStartPages.keys()]).toEqual([1, 2]);
    expect(mockedCountPdfPages).toHaveBeenCalledTimes(1);
  });

  test("Durchlauf 2: alle Belege, Verweise ab der Seite nach der Abrechnung", async () => {
    await runDownload();
    const secondPass = propsOf(await runDocumentFactory());

    expect(secondPass.loadedReceipts).toHaveLength(2);
    // 2 Abrechnungsseiten, dann Beleg 1 auf Seite 3, Beleg 2 auf Seite 4
    expect([...secondPass.receiptStartPages]).toEqual([
      [1, 3],
      [2, 4],
    ]);
  });

  test("Seitenzahl weicht ab: der Zwischenschritt wirft", async () => {
    const mismatch = new Error("Seitenzahl …");
    mockedCheckPageCount.mockRejectedValue(mismatch);
    await runDownload();
    await runDocumentFactory();

    const transformPdf = mockedGenerateAndDownloadPdf.mock.calls[0][4];
    // `generateAndDownloadPdf` meldet den Fehler an Sentry und `onError`
    await expect(transformPdf!(new Uint8Array([9]))).rejects.toBe(mismatch);
  });
});

describe("downloadExpenseReport: Ergebnis", () => {
  test("ohne Fehler: keine Nummern", async () => {
    const {result} = await runDownload();

    expect(result).toEqual({failedReceiptNumbers: []});
  });

  test("Nummern der nicht geladenen Belege", async () => {
    mockLoadedReceipts((receipt) => ({
      kind: "failed",
      receipt,
      error: new Error("HTTP 404"),
    }));

    const {result} = await runDownload();

    expect(result).toEqual({failedReceiptNumbers: [1, 2]});
  });

  test("ohne PDF (false) keine Nummern, der Fehler steht schon oben", async () => {
    mockLoadedReceipts((receipt) => ({
      kind: "failed",
      receipt,
      error: new Error("HTTP 404"),
    }));
    mockedGenerateAndDownloadPdf.mockResolvedValue(false);

    const {result} = await runDownload();

    expect(result).toEqual({failedReceiptNumbers: []});
  });
});

describe("downloadExpenseReport: Sentry", () => {
  test("ein Ereignis mit allen Ausgaben-IDs", async () => {
    const firstError = new Error("HTTP 404");
    mockLoadedReceipts((receipt, index) => ({
      kind: "failed",
      receipt,
      error: index === 0 ? firstError : new Error("HTTP 403"),
    }));

    await runDownload();

    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    expect(Sentry.captureException).toHaveBeenCalledWith(firstError, {
      extra: {
        context: "Abrechnung: Belege laden",
        eventUid: "event-1",
        expenseIds: ["expense-image", "expense-missing"],
      },
    });
  });

  test("Netzfehler werden nicht gemeldet", async () => {
    mockLoadedReceipts((receipt) => ({
      kind: "failed",
      receipt,
      error: new TypeError("Failed to fetch"),
    }));

    const {result} = await runDownload();

    expect(Sentry.captureException).not.toHaveBeenCalled();
    // im Ergebnis bleiben sie, der Hinweis erscheint trotzdem
    expect(result.failedReceiptNumbers).toEqual([1, 2]);
  });

  test("ohne Fehler kein Ereignis", async () => {
    await runDownload();

    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});

describe("downloadExpenseReport: PDF-Belege (Story 7.3b)", () => {
  /** Beleg 1 als PDF mit 3 Seiten, Beleg 2 als Leerseite. */
  const withPdfReceipt = (
    receipt: LoadedReceipt["receipt"],
    index: number,
  ): LoadedReceipt =>
    index === 0
      ? {kind: "pdf", receipt, bytes: new Uint8Array([37, 80]), pageCount: 3}
      : {kind: "missing", receipt};

  test("ohne PDF-Beleg: Zwischenschritt prüft nur die Seitenzahl", async () => {
    await runDownload();
    await runDocumentFactory();

    const transformPdf = mockedGenerateAndDownloadPdf.mock.calls[0][4];
    const reportBytes = new Uint8Array([9]);
    expect(await transformPdf!(reportBytes)).toBe(reportBytes);
    // 2 Abrechnungsseiten + 2 Leerseiten
    expect(mockedCheckPageCount).toHaveBeenCalledWith(reportBytes, 4);
    expect(mockedEmbedPdfReceipts).not.toHaveBeenCalled();
  });

  test("mit PDF-Beleg: Zwischenschritt setzt die Seiten mit den Slots ein", async () => {
    mockLoadedReceipts(withPdfReceipt);
    const embeddedBytes = new Uint8Array([1, 2, 3]);
    mockedEmbedPdfReceipts.mockResolvedValue(embeddedBytes);

    await runDownload();
    await runDocumentFactory();

    const transformPdf = mockedGenerateAndDownloadPdf.mock.calls[0][4];
    const reportBytes = new Uint8Array([9]);
    expect(await transformPdf!(reportBytes)).toBe(embeddedBytes);
    const [passedBytes, slots, expectedPageCount] =
      mockedEmbedPdfReceipts.mock.calls[0];
    expect(passedBytes).toBe(reportBytes);
    // 3 Seiten des PDF-Belegs + 1 Leerseite
    expect(slots.map((slot) => slot.pageNumber)).toEqual([1, 2, 3, 1]);
    // dabei gleich geprüft: 2 Abrechnungsseiten + 4 Belegseiten
    expect(expectedPageCount).toBe(6);
    expect(mockedCheckPageCount).not.toHaveBeenCalled();
  });

  test("Sentry-Kontext zählt die Seiten der PDF-Belege", async () => {
    mockLoadedReceipts(withPdfReceipt);

    await runDownload();

    expect(mockedGenerateAndDownloadPdf.mock.calls[0][3]).toMatchObject({
      pdfReceiptPageCount: 3,
    });
  });

  test("verschlüsseltes PDF: nicht an Sentry, aber im Ergebnis", async () => {
    mockLoadedReceipts((receipt) => ({
      kind: "failed",
      receipt,
      error: new EncryptedReceiptError(),
    }));

    const {result} = await runDownload();

    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(result.failedReceiptNumbers).toEqual([1, 2]);
  });
});

describe("downloadExpenseReport: Rückerstattung an (Story 7.4)", () => {
  /** Was das Dokument als `refundDetailsByPayeeKey` bekam. */
  const getRefundDetailsByPayeeKey = async () =>
    propsOf(await runDocumentFactory()).refundDetailsByPayeeKey;

  test("eine Person: Angaben gehören zur gewählten Person", async () => {
    await runDownload({
      ...OPTIONS,
      payeeSelection: {kind: "single", payeeKey: "user-ben"},
    });

    expect(await getRefundDetailsByPayeeKey()).toEqual({
      "user-ben": REFUND_DETAILS,
    });
  });

  test("«Alle Personen»: Angaben gehören zur angemeldeten Person", async () => {
    await runDownload({...OPTIONS, payeeSelection: {kind: "all"}});

    expect(await getRefundDetailsByPayeeKey()).toEqual({
      "user-anna": REFUND_DETAILS,
    });
  });

  test("IBAN und Adresse nie im Sentry-Kontext (F7)", async () => {
    mockLoadedReceipts((receipt) => ({
      kind: "failed",
      receipt,
      error: new Error("HTTP 404"),
    }));

    await runDownload();

    const sentryContext = JSON.stringify([
      mockedGenerateAndDownloadPdf.mock.calls[0][3],
      vi.mocked(Sentry.captureException).mock.calls,
    ]);
    expect(sentryContext).not.toContain(TEST_IBAN);
    expect(sentryContext).not.toContain("Bahnhofstrasse");
  });
});
