/**
 * Unit-Tests für menuplan.mealTypeCard.tsx.
 *
 * Testet das Rendering der Mahlzeitentyp-Karte mit Kontextmenü.
 */
import React from "react";
import {render, screen, fireEvent} from "@testing-library/react";

import {MealTypeCard} from "../menuplan.mealTypeCard";
import type {MealType} from "../menuplan.types";
import {
  RENAME as TEXT_RENAME,
  DELETE as TEXT_DELETE,
  TOOLTIP_MOVE_UP as TEXT_TOOLTIP_MOVE_UP,
  TOOLTIP_MOVE_DOWN as TEXT_TOOLTIP_MOVE_DOWN,
} from "../../../../constants/text";

const mockCustomDialog = vi.fn().mockResolvedValue({valid: false, input: ""});
vi.mock("../../../Shared/customDialogContext", () => ({
  useCustomDialog: () => ({customDialog: mockCustomDialog}),
  DialogType: {SingleTextInput: "SingleTextInput"},
}));

vi.mock("../../../../constants/styles", () => ({
  useCustomStyles: vi.fn(() => ({cardMealType: {}})),
}));

const defaultMealType: MealType = {uid: "mt-1", name: "Frühstück"};

const defaultProps = {
  mealType: defaultMealType,
  index: 0,
  isLastElement: false,
  onMealTypeUpdate: vi.fn(),
  onMoveDragAndDropElement: vi.fn(),
};

describe("MealTypeCard", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("sollte den Namen des Mahlzeitentyps anzeigen", () => {
    render(<MealTypeCard {...defaultProps} />);

    expect(screen.getByText("Frühstück")).toBeInTheDocument();
  });

  it("sollte Kontextmenü mit Umbenennen, Löschen, Hoch, Runter anzeigen", () => {
    render(<MealTypeCard {...defaultProps} />);

    // Kontextmenü öffnen
    const menuButton = screen.getByRole("button", {name: "settings"});
    fireEvent.click(menuButton);

    expect(screen.getByText(TEXT_RENAME)).toBeInTheDocument();
    expect(screen.getByText(TEXT_DELETE)).toBeInTheDocument();
    expect(screen.getByText(TEXT_TOOLTIP_MOVE_UP)).toBeInTheDocument();
    expect(screen.getByText(TEXT_TOOLTIP_MOVE_DOWN)).toBeInTheDocument();
  });

  it("sollte 'Hoch'-MenuItem deaktivieren wenn index=0", () => {
    render(<MealTypeCard {...defaultProps} index={0} />);

    const menuButton = screen.getByRole("button", {name: "settings"});
    fireEvent.click(menuButton);

    const moveUpItem = screen.getByText(TEXT_TOOLTIP_MOVE_UP).closest("li");
    expect(moveUpItem).toHaveAttribute("aria-disabled", "true");
  });

  it("sollte 'Runter'-MenuItem deaktivieren wenn isLastElement", () => {
    render(<MealTypeCard {...defaultProps} isLastElement={true} />);

    const menuButton = screen.getByRole("button", {name: "settings"});
    fireEvent.click(menuButton);

    const moveDownItem = screen
      .getByText(TEXT_TOOLTIP_MOVE_DOWN)
      .closest("li");
    expect(moveDownItem).toHaveAttribute("aria-disabled", "true");
  });

  it("sollte onMealTypeUpdate mit DELETE aufrufen wenn Löschen geklickt wird", () => {
    render(<MealTypeCard {...defaultProps} />);

    const menuButton = screen.getByRole("button", {name: "settings"});
    fireEvent.click(menuButton);
    fireEvent.click(screen.getByText(TEXT_DELETE));

    expect(defaultProps.onMealTypeUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        action: expect.anything(),
        mealType: defaultMealType,
      })
    );
  });

  it("sollte onMoveDragAndDropElement mit 'down' aufrufen", () => {
    render(<MealTypeCard {...defaultProps} />);

    const menuButton = screen.getByRole("button", {name: "settings"});
    fireEvent.click(menuButton);
    fireEvent.click(screen.getByText(TEXT_TOOLTIP_MOVE_DOWN));

    expect(defaultProps.onMoveDragAndDropElement).toHaveBeenCalledWith(
      expect.objectContaining({
        direction: "down",
        itemUid: "mt-1",
      })
    );
  });

  it("sollte das Kontextmenü synchron beim Klick auf 'Umbenennen' schliessen, bevor der Dialog aufgelöst ist", () => {
    let resolveDialog: (value: unknown) => void = () => {};
    mockCustomDialog.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveDialog = resolve;
      }),
    );

    render(<MealTypeCard {...defaultProps} />);

    const menuButton = screen.getByRole("button", {name: "settings"});
    fireEvent.click(menuButton);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.click(screen.getByText(TEXT_RENAME));

    // Menü muss sofort geschlossen sein — der Dialog wurde absichtlich
    // noch nicht aufgelöst (resolveDialog noch nicht aufgerufen).
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    resolveDialog({valid: false, input: ""});
  });
});
