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
import {BudgetDetailDialog} from "../budgetDetailDialog";
import {BudgetIcon} from "../budget.types";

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
