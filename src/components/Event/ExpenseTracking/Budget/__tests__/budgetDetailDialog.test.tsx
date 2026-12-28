import {fireEvent, render, screen} from "@testing-library/react";
import {dialogClasses} from "@mui/material/Dialog";
import {budget as mockBudget} from "../__mocks__/budget.mock";
import {
  PLEASE_PROVIDE_AMOUNT as TEXT_PLEASE_PROVIDE_AMOUNT,
  PLEASE_PROVIDE_ICON as TEXT_PLEASE_PROVIDE_ICON,
  PLEASE_PROVIDE_NAME as TEXT_PLEASE_PROVIDE_NAME,
} from "../../../../../constants/text/expenseTracking";
import {
  pressBack,
  settleHistory,
} from "../../../../../test/__mocks__/browserHistory.mock";
import {
  mockViewportWidth,
  resetViewportWidth,
} from "../../../../../test/__mocks__/viewport.mock";
import {installOverlayHistory} from "../../../../Navigation/overlayHistory";
import {CustomDialog} from "../../../../Shared/customDialog";
import {CustomDialogContextProvider} from "../../../../Shared/customDialogContext";
import * as TEXT from "../../../../../constants/text";
import {BudgetDetailDialog} from "../budgetDetailDialog";
import {BudgetDomain, BudgetIcon} from "../budget.types";

describe("Budget Details Tests", () => {
  test("zeigt Validierungsfehler bei leerem Formular", () => {
    const onCreate = vi.fn();
    render(
      <BudgetDetailDialog
        open
        onClose={vi.fn()}
        onCreate={onCreate}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        budget={null}
      />,
    );

    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    // TEXT_SAVE
    expect(screen.getByText(TEXT_PLEASE_PROVIDE_NAME)).toBeInTheDocument();
    expect(screen.getByText(TEXT_PLEASE_PROVIDE_AMOUNT)).toBeInTheDocument();
    expect(screen.getByText(TEXT_PLEASE_PROVIDE_ICON)).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });

  test("ruft onCreate mit den eingegebenen Werten auf, wenn gültig", () => {
    const onCreate = vi.fn();
    render(
      <BudgetDetailDialog
        open
        onClose={vi.fn()}
        onCreate={onCreate}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        budget={null}
      />,
    );

    expect(screen.getByText("Neues Budget")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: "Löschen"}),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("");

    fireEvent.change(screen.getByLabelText("Name"), {
      target: {value: "Transport"},
    });
    fireEvent.change(screen.getByLabelText("Betrag"), {target: {value: "150"}});
    fireEvent.click(screen.getByLabelText("transport")); // icon aria-label = iconOption value
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Transport",
        amount: "150",
        icon: "transport",
      }),
    );
  });
  test("Betrag öffnet auf dem Handy die Zahlentastatur", () => {
    render(
      <BudgetDetailDialog
        open
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        budget={null}
      />,
    );

    expect(screen.getByLabelText("Betrag")).toHaveAttribute(
      "inputmode",
      "decimal",
    );
  });
  test("Ruft den Dialog im Änderungsmodus", () => {
    const onCreate = vi.fn();
    const onEdit = vi.fn();

    render(
      <BudgetDetailDialog
        open
        onClose={vi.fn()}
        onCreate={onCreate}
        onEdit={onEdit}
        onDelete={vi.fn()}
        budget={mockBudget}
      />,
    );

    expect(screen.getByText("Budget")).toBeInTheDocument();

    // Text input: name
    expect(screen.getByLabelText("Name")).toHaveValue("Küche");

    // Text input: amount (1000 cents → toFixed(2))
    expect(screen.getByLabelText("Betrag")).toHaveValue("10.00");

    // Radio button: budget type
    expect(screen.getByLabelText("Fixbetrag")).toBeChecked();
    expect(screen.getByLabelText("Pro Person & Tag")).not.toBeChecked();

    // Icon picker: selected icon vs. another one
    expect(screen.getByLabelText("kitchen")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByLabelText("transport")).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // Currency select (MUI renders a combobox, so check its shown text)
    expect(screen.getByRole("combobox", {name: /Währung/})).toHaveTextContent(
      "CHF",
    );

    expect(screen.queryByRole("button", {name: "Löschen"})).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Name"), {
      target: {value: "Motto"},
    });
    fireEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(onCreate).not.toHaveBeenCalled();
    expect(onEdit).toHaveBeenCalledWith(
      "budget-id-001",
      expect.objectContaining({
        name: "Motto",
        currency: "CHF",
        amount: "10.00",
        icon: BudgetIcon.KITCHEN,
      }),
    );
  });
  test("Ruft den Dialog um Eintrag zu löschen", () => {
    const onCreate = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <BudgetDetailDialog
        open
        onClose={vi.fn()}
        onCreate={onCreate}
        onEdit={onEdit}
        onDelete={onDelete}
        budget={mockBudget}
      />,
    );
    fireEvent.click(screen.getByRole("button", {name: "Löschen"}));

    expect(onCreate).not.toHaveBeenCalled();
    expect(onEdit).not.toHaveBeenCalled();
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining(mockBudget));
  });
});

describe("BudgetDetailDialog: Handy und Zurück", () => {
  const renderDialog = () => {
    const onClose = vi.fn();
    const onCreate = vi.fn();
    render(
      <BudgetDetailDialog
        open
        onClose={onClose}
        onCreate={onCreate}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        budget={null}
      />,
    );
    return {onClose, onCreate};
  };

  beforeAll(() => {
    installOverlayHistory();
  });

  beforeEach(() => {
    window.history.pushState({idx: 1}, "", "/before");
    window.history.pushState({idx: 2}, "", "/page");
  });

  afterEach(async () => {
    resetViewportWidth();
    await settleHistory();
  });

  test.each([
    {width: 390, isFullScreen: true},
    {width: 1280, isFullScreen: false},
  ])("bei $width px Vollbild: $isFullScreen", ({width, isFullScreen}) => {
    mockViewportWidth(width);
    renderDialog();

    expect(
      screen
        .getByRole("dialog")
        .classList.contains(dialogClasses.paperFullScreen),
    ).toBe(isFullScreen);
  });

  test("Zurück schliesst den Dialog, ohne zu speichern", async () => {
    const {onClose, onCreate} = renderDialog();
    await settleHistory();

    await pressBack();

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCreate).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/page");
  });
});

describe("BudgetDetailDialog: Rückfrage vor dem Verwerfen", () => {
  const renderDialog = (budget: BudgetDomain | null) => {
    const callbacks = {
      onClose: vi.fn(),
      onCreate: vi.fn(),
      onEdit: vi.fn(),
      onDelete: vi.fn(),
    };
    render(
      <CustomDialogContextProvider>
        <>
          <BudgetDetailDialog open budget={budget} {...callbacks} />
          <CustomDialog />
        </>
      </CustomDialogContextProvider>,
    );
    return callbacks;
  };

  const changeField = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), {target: {value}});

  const clickButton = (name: string) =>
    fireEvent.click(screen.getByRole("button", {name}));

  const queryQuestion = () =>
    screen.queryByRole("dialog", {name: TEXT.UNSAVED_CHANGES});

  test.each([
    {name: "neues Budget", budget: null},
    {name: "bestehendes Budget", budget: mockBudget},
  ])("$name: unverändert schliesst «Abbrechen» sofort", ({budget}) => {
    const {onClose} = renderDialog(budget);

    clickButton("Abbrechen");

    expect(queryQuestion()).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test.each([
    {field: "Name", change: () => changeField("Name", "Transport")},
    {field: "Betrag", change: () => changeField("Betrag", "99")},
    {
      field: "Art",
      change: () => fireEvent.click(screen.getByLabelText("Pro Person & Tag")),
    },
    {
      field: "Icon",
      change: () => fireEvent.click(screen.getByLabelText("transport")),
    },
  ])("fragt nach, wenn «$field» geändert ist", ({change}) => {
    const {onClose} = renderDialog(mockBudget);
    change();

    clickButton("Abbrechen");

    expect(queryQuestion()).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  test("zurückgeändert fragt es nicht", () => {
    const {onClose} = renderDialog(mockBudget);
    changeField("Name", "Transport");
    changeField("Name", mockBudget.name);

    clickButton("Abbrechen");

    expect(queryQuestion()).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("Speichern fragt nie", () => {
    const {onClose, onEdit} = renderDialog(mockBudget);
    changeField("Name", "Transport");

    clickButton("Speichern");

    expect(queryQuestion()).not.toBeInTheDocument();
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("Löschen fragt nicht nach den Änderungen", () => {
    const {onClose, onDelete} = renderDialog(mockBudget);
    changeField("Name", "Transport");

    clickButton("Löschen");

    expect(queryQuestion()).not.toBeInTheDocument();
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
