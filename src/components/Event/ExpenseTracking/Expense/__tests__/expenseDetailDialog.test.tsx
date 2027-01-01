import type {Mock} from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {ExpenseDetailDialog} from "../expenseDetailDialog";
import {BudgetDomain} from "../../Budget/budget.types";
import {budget, budget2} from "../../Budget/__mocks__/budget.mock";
import {expense} from "../__mocks__/expense.mock";
import {ExpensePayeeType} from "../expense.types";
import {
  PLEASE_PROVIDE_LABEL as TEXT_PLEASE_PROVIDE_LABEL,
  PLEASE_PROVIDE_AMOUNT as TEXT_PLEASE_PROVIDE_AMOUNT,
  PLEASE_PROVIDE_BUDGET as TEXT_PLEASE_PROVIDE_BUDGET,
  PLEASE_PROVIDE_DATE as TEXT_PLEASE_PROVIDE_DATE,
  PLEASE_PROVIDE_CURRENCY as TEXT_PLEASE_PROVIDE_CURRENCY,
  PLEASE_PROVIDE_LABEL,
  PLEASE_PROVIDE_PAYEE as TEXT_PLEASE_PROVIDE_PAYEE,
  PLEASE_PROVIDE_PAYEE_NAME as TEXT_PLEASE_PROVIDE_PAYEE_NAME,
  DROP_ATTACHMENT_HINT as TEXT_DROP_ATTACHMENT_HINT,
  ATTACHMENT_INVALID_TYPE as TEXT_ATTACHMENT_INVALID_TYPE,
  ATTACHMENT_TOO_LARGE as TEXT_ATTACHMENT_TOO_LARGE,
  EXPENSE_RECEIPT_OPEN_FAILED as TEXT_EXPENSE_RECEIPT_OPEN_FAILED,
  ATTACHMENT_DELETED_NEXT_NIGHT as TEXT_ATTACHMENT_DELETED_NEXT_NIGHT,
  ATTACHMENT_RETENTION_HINT as TEXT_ATTACHMENT_RETENTION_HINT,
  EXPENSE_RECEIPT_OPEN_LINK as TEXT_EXPENSE_RECEIPT_OPEN_LINK,
  EXPENSE_RECEIPT_TAB_BLOCKED as TEXT_EXPENSE_RECEIPT_TAB_BLOCKED,
} from "../../../../../constants/text";
import dayjs from "dayjs";
import {Cook} from "../../../Event/event.class";
import {cook1, cook2} from "../../../Event/__mocks__/event.mock";

vi.mock("@mui/x-date-pickers", () => ({
  DatePicker: (props: any) => (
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

const budgets: BudgetDomain[] = [{...budget}, {...budget2}];
const cooks: Cook[] = [cook1, cook2];

describe("Ausgabe Detail Test", () => {
  test("zeigt Validierungsfehler bei leerem Formular", () => {
    const onCreate = vi.fn();
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={onCreate}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(screen.getByText(TEXT_PLEASE_PROVIDE_AMOUNT)).toBeInTheDocument();
    expect(screen.getByText(TEXT_PLEASE_PROVIDE_CURRENCY)).toBeInTheDocument();
    expect(screen.getByText(TEXT_PLEASE_PROVIDE_LABEL)).toBeInTheDocument();
    expect(screen.getByText(TEXT_PLEASE_PROVIDE_BUDGET)).toBeInTheDocument();
    expect(screen.getByText(TEXT_PLEASE_PROVIDE_PAYEE)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", {name: "Neue Person erfassen"}));
    expect(
      screen.getByText(TEXT_PLEASE_PROVIDE_PAYEE_NAME),
    ).toBeInTheDocument();

    expect(onCreate).not.toHaveBeenCalled();
  });
  describe("Zeigt Validierungsfehler bei falschen Einträgen", () => {
    test("Validierungsfehler: Datum", () => {
      const onEdit = vi.fn();
      const mockExpense = {...expense};
      mockExpense.date = new Date(NaN);

      render(
        <ExpenseDetailDialog
          open
          expense={mockExpense}
          budgets={budgets}
          defaultBudgetId={null}
          cooks={cooks}
          onClose={vi.fn()}
          onCreate={vi.fn()}
          onEdit={onEdit}
          onDelete={vi.fn()}
        />,
      );
      fireEvent.click(screen.getByRole("button", {name: "Speichern"}));
      expect(screen.getByText(TEXT_PLEASE_PROVIDE_DATE)).toBeInTheDocument();
      expect(onEdit).not.toHaveBeenCalled();
    });
    test("Validierungsfehler: Betrag", () => {
      const onEdit = vi.fn();
      const mockExpense = {...expense};
      mockExpense.amountInCents = -100;

      render(
        <ExpenseDetailDialog
          open
          expense={mockExpense}
          budgets={budgets}
          defaultBudgetId={null}
          cooks={cooks}
          onClose={vi.fn()}
          onCreate={vi.fn()}
          onEdit={onEdit}
          onDelete={vi.fn()}
        />,
      );
      fireEvent.click(screen.getByRole("button", {name: "Speichern"}));
      expect(screen.getByText(TEXT_PLEASE_PROVIDE_AMOUNT)).toBeInTheDocument();
      expect(onEdit).not.toHaveBeenCalled();
    });
    test("Validierungsfehler: Bezeichnung", () => {
      const onEdit = vi.fn();
      const mockExpense = {...expense};
      mockExpense.label = "      ";

      render(
        <ExpenseDetailDialog
          open
          expense={mockExpense}
          budgets={budgets}
          defaultBudgetId={null}
          cooks={cooks}
          onClose={vi.fn()}
          onCreate={vi.fn()}
          onEdit={onEdit}
          onDelete={vi.fn()}
        />,
      );
      fireEvent.click(screen.getByRole("button", {name: "Speichern"}));
      expect(screen.getByText(PLEASE_PROVIDE_LABEL)).toBeInTheDocument();
      expect(onEdit).not.toHaveBeenCalled();
    });
  });
  test("ruft onCreate mit den eingegebenen Werten auf, wenn gültig", () => {
    const onCreate = vi.fn();
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={onCreate}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText("Neue Ausgabe")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: "Löschen"}),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Bezeichnung")).toHaveValue("");

    // Werte eingeben
    fireEvent.change(screen.getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.change(screen.getByLabelText("Betrag"), {
      target: {value: "11.50"},
    });
    // Dropdown wählen
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Währung"}));
    fireEvent.click(screen.getByRole("option", {name: "EUR"}));

    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Motto"}));

    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        label: "Coop",
        amount: "11.50",
        currency: "EUR",
        budgetId: "budget-id-002",
      }),
    );
  });
  test("Betrag öffnet auf dem Handy die Zahlentastatur", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Betrag")).toHaveAttribute(
      "inputmode",
      "decimal",
    );
  });
  test("Richtige Vorbelegung des Budgets", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={"budget-id-002"}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText("Motto")).toBeInTheDocument();
  });
  test("Datum wird beim Bearbeiten mit dem Datum der Ausgabe vorbelegt", () => {
    const mockExpense = {...expense, date: new Date(2026, 9, 15)};
    render(
      <ExpenseDetailDialog
        open
        expense={mockExpense}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByTestId("datepicker-Datum")).toHaveValue(
      dayjs(mockExpense.date).format("YYYY-MM-DD"),
    );
  });
  test("Datum wird beim Anlegen mit dem heutigen Datum vorbelegt", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByTestId("datepicker-Datum")).toHaveValue(
      dayjs().format("YYYY-MM-DD"),
    );
  });
  test("Kommentar ist optional", () => {
    const mockExpense = {...expense};
    mockExpense.comment = null;
    const onEdit = vi.fn();

    render(
      <ExpenseDetailDialog
        open
        expense={mockExpense}
        budgets={budgets}
        defaultBudgetId={"budget-id-002"}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={onEdit}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));
    expect(onEdit).toHaveBeenCalled();
  });
  test("Leere Budget hat keinen Einfluss", () => {
    const mockExpense = {...expense};
    const onEdit = vi.fn();

    render(
      <ExpenseDetailDialog
        open
        expense={mockExpense}
        budgets={[]}
        defaultBudgetId={"budget-id-002"}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={onEdit}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));
    expect(onEdit).toHaveBeenCalled();
  });
  test("Wechsel des Ausgabentyp, löscht vorherige Werte", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));

    // Werte eingeben
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Name"}));
    fireEvent.click(screen.getByRole("option", {name: "Fondueli Fritz"}));

    fireEvent.click(screen.getByRole("radio", {name: "Neue Person erfassen"}));
    expect(screen.getByLabelText("Name")).toHaveValue("");

    fireEvent.change(screen.getByLabelText("Name"), {
      target: {value: "Beispiel Benno"},
    });

    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));
    expect(
      within(screen.getByRole("combobox", {name: "Name"})).queryByText(
        "Fondueli Fritz",
      ),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", {name: "Neue Person erfassen"}));
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });
});
describe("Bestehende Person vorauswählen", () => {
  const renderWithCooks = (
    dialogCooks: Cook[],
    overrides: Partial<React.ComponentProps<typeof ExpenseDetailDialog>> = {},
  ) =>
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={dialogCooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        {...overrides}
      />,
    );
  const nameField = () => screen.getByRole("combobox", {name: "Name"});

  test("nur eine Person: ist ausgewählt", () => {
    renderWithCooks([cook1]);

    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));

    expect(nameField()).toHaveTextContent(cook1.displayName);
  });

  test("mehrere Personen: keine Vorauswahl", () => {
    renderWithCooks(cooks);

    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));

    expect(nameField()).not.toHaveTextContent(cook1.displayName);
    expect(nameField()).not.toHaveTextContent(cook2.displayName);
  });

  test("neue Ausgabe: die eigene Person ist ausgewählt und wird gespeichert", () => {
    const onCreate = vi.fn();
    renderWithCooks(cooks, {
      authUserId: cook2.uid,
      budgets: [budget],
      onCreate,
    });

    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));
    expect(nameField()).toHaveTextContent(cook2.displayName);

    fireEvent.change(screen.getByLabelText("Bezeichnung"), {
      target: {value: "Sackmesser"},
    });
    fireEvent.change(screen.getByLabelText("Betrag"), {
      target: {value: "12.00"},
    });
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        payeeType: ExpensePayeeType.EXISTING_USER,
        payeeUserId: cook2.uid,
      }),
    );
  });

  test("neue Ausgabe: eine andere Person bleibt wählbar", () => {
    renderWithCooks(cooks, {authUserId: cook2.uid});

    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));
    fireEvent.mouseDown(nameField());
    fireEvent.click(screen.getByRole("option", {name: cook1.displayName}));

    expect(nameField()).toHaveTextContent(cook1.displayName);
  });

  test("eigene Person gehört nicht zum Anlass: keine Vorauswahl", () => {
    renderWithCooks(cooks, {authUserId: "user-uid-unknown"});

    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));

    expect(nameField()).not.toHaveTextContent(cook1.displayName);
    expect(nameField()).not.toHaveTextContent(cook2.displayName);
  });

  test("bestehende Ausgabe: die eigene Person wird nicht vorgeschlagen", () => {
    renderWithCooks(cooks, {
      authUserId: cook2.uid,
      expense: {
        ...expense,
        payeeType: ExpensePayeeType.NO_REFUND_NEEDED,
        payeeUserId: null,
      },
    });

    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));

    expect(nameField()).not.toHaveTextContent(cook2.displayName);
  });

  test("ohne Bestehende Person: nichts vorausgewählt", () => {
    renderWithCooks([cook1]);

    expect(
      screen.queryByRole("combobox", {name: "Name"}),
    ).not.toBeInTheDocument();
  });
});

describe("Mutationsprobe", () => {
  test("Nach Typ-Wechsel wird die alte Auswahl nicht mitgeschickt", () => {
    const onCreate = vi.fn();
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={onCreate}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    // Erst bestehende Person wählen...
    fireEvent.click(screen.getByRole("radio", {name: "Bestehende Person"}));
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Name"}));
    fireEvent.click(screen.getByRole("option", {name: "Fondueli Fritz"}));

    // ...dann zu Neue Person wechseln und einen Namen eintippen
    fireEvent.click(screen.getByRole("radio", {name: "Neue Person erfassen"}));
    fireEvent.change(screen.getByLabelText("Name"), {
      target: {value: "Beispiel Benno"},
    });

    fireEvent.change(screen.getByLabelText("Bezeichnung"), {
      target: {value: "Sackmesser"},
    });
    fireEvent.change(screen.getByLabelText("Betrag"), {
      target: {value: "12.00"},
    });
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Währung"}));
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Küche"}));

    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        payeeType: "new_person",
        payeeUserId: null, // die frühere Auswahl (cook2) darf hier nicht mehr stehen
        payeeName: "Beispiel Benno",
      }),
    );
  });
});

/* =====================================================================
// Ausgaben-Beleg
// ===================================================================== */
describe("Ausgaben-Beleg", () => {
  /**
   * Baut eine Testdatei. `size` überschreibt die tatsächliche Länge (für den
   * "zu gross"-Test, ohne ein echtes 10-MB-Array anlegen zu müssen).
   *
   * @param name - Dateiname.
   * @param type - MIME-Typ.
   * @param size - Optionale Grösse in Bytes.
   * @returns Die Testdatei.
   */
  const makeFile = (name: string, type: string, size?: number): File => {
    const file = new File(["Testinhalt"], name, {type});
    if (size != null) {
      Object.defineProperty(file, "size", {value: size});
    }
    return file;
  };

  /**
   * Wählt eine Datei über das versteckte `<input type="file">` aus. Der
   * MUI-`Dialog` rendert per Portal in `document.body`, nicht in den
   * `container` von `render()` — deshalb wird über `document` gesucht.
   *
   * @param file - Die auszuwählende Datei.
   */
  const selectFile = (file: File) => {
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    fireEvent.change(input, {target: {files: [file]}});
  };

  /** Findet die Dropzone (das `<label>`, das das Datei-Input umschliesst). */
  const getDropzone = () =>
    document.querySelector('input[type="file"]')!.closest("label")!;

  test("zeigt die Dropzone, wenn (noch) kein Beleg vorhanden ist", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText(TEXT_DROP_ATTACHMENT_HINT)).toBeInTheDocument();
  });

  test("«Beleg anzeigen» öffnet den bestehenden Beleg", () => {
    const handleOpenAttachment = vi.fn();
    render(
      <ExpenseDetailDialog
        open
        expense={{
          ...expense,
          attachmentPath: "evt-1/expenses/expense-id-001.pdf",
          attachmentOriginalFilename: "quittung.pdf",
        }}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        handleOpenAttachment={handleOpenAttachment}
      />,
    );

    fireEvent.click(screen.getByRole("button", {name: "Beleg anzeigen"}));

    expect(handleOpenAttachment).toHaveBeenCalledWith(
      "evt-1/expenses/expense-id-001.pdf",
    );
  });

  const renderWithOpenAttachment = (handleOpenAttachment: Mock) =>
    render(
      <ExpenseDetailDialog
        open
        expense={{
          ...expense,
          attachmentPath: "evt-1/expenses/expense-id-001.pdf",
          attachmentOriginalFilename: "quittung.pdf",
        }}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        handleOpenAttachment={handleOpenAttachment}
      />,
    );

  test("Fehler beim Öffnen erscheint im Dialog", async () => {
    renderWithOpenAttachment(vi.fn().mockRejectedValue(new Error("intern")));

    fireEvent.click(screen.getByRole("button", {name: "Beleg anzeigen"}));

    expect(
      await screen.findByText(TEXT_EXPENSE_RECEIPT_OPEN_FAILED),
    ).toBeInTheDocument();
  });

  test("Tab blockiert: zeigt einen echten Link auf den Beleg", async () => {
    const signedUrl = "https://storage.test/sign/quittung.pdf?token=test";
    renderWithOpenAttachment(vi.fn().mockResolvedValue(signedUrl));

    fireEvent.click(screen.getByRole("button", {name: "Beleg anzeigen"}));

    const link = await screen.findByRole("link", {
      name: TEXT_EXPENSE_RECEIPT_OPEN_LINK,
    });
    expect(link).toHaveAttribute("href", signedUrl);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(
      screen.getByText(TEXT_EXPENSE_RECEIPT_TAB_BLOCKED),
    ).toBeInTheDocument();
  });

  test("Tab geöffnet: zeigt weder Link noch Fehler", async () => {
    const handleOpenAttachment = vi.fn().mockResolvedValue(null);
    renderWithOpenAttachment(handleOpenAttachment);

    fireEvent.click(screen.getByRole("button", {name: "Beleg anzeigen"}));

    await waitFor(() => expect(handleOpenAttachment).toHaveBeenCalled());
    expect(
      screen.queryByRole("link", {name: TEXT_EXPENSE_RECEIPT_OPEN_LINK}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(TEXT_EXPENSE_RECEIPT_OPEN_FAILED),
    ).not.toBeInTheDocument();
  });

  test("zeigt einen bestehenden Beleg direkt als Dateiname statt der Dropzone", () => {
    const mockExpense = {
      ...expense,
      attachmentPath: "evt-1/expenses/expense-id-001.pdf",
      attachmentOriginalFilename: "quittung.pdf",
    };
    render(
      <ExpenseDetailDialog
        open
        expense={mockExpense}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText("quittung.pdf")).toBeInTheDocument();
    expect(
      screen.queryByText(TEXT_DROP_ATTACHMENT_HINT),
    ).not.toBeInTheDocument();
  });

  test("Dateiauswahl über das Dateidialog-Input zeigt den Dateinamen an", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    selectFile(makeFile("beleg.pdf", "application/pdf"));

    expect(screen.getByText("beleg.pdf")).toBeInTheDocument();
    expect(
      screen.queryByText(TEXT_DROP_ATTACHMENT_HINT),
    ).not.toBeInTheDocument();
  });

  test("Drag & Drop einer Datei auf die Dropzone übernimmt sie wie die Dateiauswahl", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    const dropzone = getDropzone();
    const file = makeFile("beleg.jpg", "image/jpeg");

    fireEvent.dragOver(dropzone, {dataTransfer: {files: [file]}});
    fireEvent.drop(dropzone, {dataTransfer: {files: [file]}});

    expect(screen.getByText("beleg.jpg")).toBeInTheDocument();
  });

  test("lehnt einen nicht erlaubten Dateityp ab und zeigt den Fehlertext", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    selectFile(makeFile("notizen.txt", "text/plain"));

    expect(screen.getByText(TEXT_ATTACHMENT_INVALID_TYPE)).toBeInTheDocument();
    // Dropzone bleibt stehen — die Datei wurde nicht übernommen
    expect(screen.getByText(TEXT_DROP_ATTACHMENT_HINT)).toBeInTheDocument();
    expect(screen.queryByText("notizen.txt")).not.toBeInTheDocument();
  });

  test("lehnt eine zu grosse Datei ab und zeigt den Fehlertext", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    selectFile(
      makeFile("grosse-datei.pdf", "application/pdf", 11 * 1024 * 1024),
    );

    expect(screen.getByText(TEXT_ATTACHMENT_TOO_LARGE)).toBeInTheDocument();
    expect(screen.getByText(TEXT_DROP_ATTACHMENT_HINT)).toBeInTheDocument();
    expect(screen.queryByText("grosse-datei.pdf")).not.toBeInTheDocument();
  });

  test("eine gültige Datei nach einem abgelehnten Versuch löscht den Fehlertext", () => {
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    selectFile(makeFile("notizen.txt", "text/plain"));
    expect(screen.getByText(TEXT_ATTACHMENT_INVALID_TYPE)).toBeInTheDocument();

    selectFile(makeFile("beleg.pdf", "application/pdf"));
    expect(
      screen.queryByText(TEXT_ATTACHMENT_INVALID_TYPE),
    ).not.toBeInTheDocument();
    expect(screen.getByText("beleg.pdf")).toBeInTheDocument();
  });

  test("Löschen-Icon markiert den Beleg zum Entfernen, die Dropzone erscheint wieder", () => {
    const mockExpense = {
      ...expense,
      attachmentPath: "evt-1/expenses/expense-id-001.pdf",
      attachmentOriginalFilename: "quittung.pdf",
    };
    render(
      <ExpenseDetailDialog
        open
        expense={mockExpense}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", {name: "Beleg löschen"}));

    // Dateiname bleibt (durchgestrichen) sichtbar, bis gespeichert wird —
    // damit die Markierung per "Rückgängig" zurückgenommen werden kann.
    expect(screen.getByText("quittung.pdf")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: "Beleg löschen"}),
    ).not.toBeInTheDocument();
    expect(screen.getByText(TEXT_DROP_ATTACHMENT_HINT)).toBeInTheDocument();
  });

  test("Rückgängig hebt die Lösch-Markierung wieder auf", () => {
    const mockExpense = {
      ...expense,
      attachmentPath: "evt-1/expenses/expense-id-001.pdf",
      attachmentOriginalFilename: "quittung.pdf",
    };
    render(
      <ExpenseDetailDialog
        open
        expense={mockExpense}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", {name: "Beleg löschen"}));
    fireEvent.click(screen.getByRole("button", {name: "Rückgängig"}));

    expect(
      screen.getByRole("button", {name: "Beleg löschen"}),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(TEXT_DROP_ATTACHMENT_HINT),
    ).not.toBeInTheDocument();
  });

  test("Speichern nach dem Markieren zum Entfernen sendet removeAttachment:true, ohne attachmentFile", () => {
    const onEdit = vi.fn();
    const mockExpense = {
      ...expense,
      attachmentPath: "evt-1/expenses/expense-id-001.pdf",
      attachmentOriginalFilename: "quittung.pdf",
    };
    render(
      <ExpenseDetailDialog
        open
        expense={mockExpense}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={onEdit}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", {name: "Beleg löschen"}));
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(onEdit).toHaveBeenCalledWith(
      mockExpense.id,
      expect.objectContaining({removeAttachment: true, attachmentFile: null}),
    );
  });

  test("eine neue Datei nach dem Markieren zum Entfernen hebt die Markierung wieder auf", () => {
    const onEdit = vi.fn();
    const mockExpense = {
      ...expense,
      attachmentPath: "evt-1/expenses/expense-id-001.pdf",
      attachmentOriginalFilename: "quittung.pdf",
    };
    render(
      <ExpenseDetailDialog
        open
        expense={mockExpense}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={onEdit}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", {name: "Beleg löschen"}));
    selectFile(makeFile("neu.pdf", "application/pdf"));

    // Die Markierung ist aufgehoben: Dateiname (der neuen Datei) statt Dropzone
    expect(screen.getByText("neu.pdf")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(onEdit).toHaveBeenCalledWith(
      mockExpense.id,
      expect.objectContaining({
        removeAttachment: false,
        attachmentFile: expect.objectContaining({name: "neu.pdf"}),
      }),
    );
  });

  test("Speichern einer neuen Ausgabe mit ausgewähltem Beleg sendet die Datei mit", () => {
    const onCreate = vi.fn();
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={onCreate}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Bezeichnung"), {
      target: {value: "Coop"},
    });
    fireEvent.change(screen.getByLabelText("Betrag"), {
      target: {value: "11.50"},
    });
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Währung"}));
    fireEvent.click(screen.getByRole("option", {name: "CHF"}));
    fireEvent.mouseDown(screen.getByRole("combobox", {name: "Budget"}));
    fireEvent.click(screen.getByRole("option", {name: "Motto"}));

    selectFile(makeFile("beleg.pdf", "application/pdf"));
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        attachmentFile: expect.objectContaining({name: "beleg.pdf"}),
      }),
    );
  });
});

describe("Aufbewahrungsfrist vorbei", () => {
  const renderWithRetention = (isReceiptRetentionOver: boolean) =>
    render(
      <ExpenseDetailDialog
        open
        expense={null}
        budgets={budgets}
        defaultBudgetId={null}
        cooks={cooks}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        isReceiptRetentionOver={isReceiptRetentionOver}
      />,
    );

  test("Hinweis: neuer Beleg wird in der nächsten Nacht gelöscht", () => {
    renderWithRetention(true);

    expect(
      screen.getByText(TEXT_ATTACHMENT_DELETED_NEXT_NIGHT),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(TEXT_ATTACHMENT_RETENTION_HINT),
    ).not.toBeInTheDocument();
  });

  test("innerhalb der Frist: der gewohnte Hinweis", () => {
    renderWithRetention(false);

    expect(
      screen.getByText(TEXT_ATTACHMENT_RETENTION_HINT),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(TEXT_ATTACHMENT_DELETED_NEXT_NIGHT),
    ).not.toBeInTheDocument();
  });
});
