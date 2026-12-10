/**
 * Tests für DialogRenameAliases: Rückfrage je umbenanntem Eintrag.
 */
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {DialogRenameAliases} from "../dialogRenameAliases";

const RENAMES = [
  {uid: "p-1", oldName: "Zimt, gemahlen", newName: "Zimt"},
  {uid: "p-2", oldName: "Tomatem", newName: "Tomaten"},
];

const renderDialog = (renames = RENAMES) => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  render(
    <DialogRenameAliases
      renames={renames}
      target="product"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return {onConfirm, onCancel};
};

describe("DialogRenameAliases", () => {
  test("ohne Umbenennungen geschlossen", () => {
    renderDialog([]);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("je Umbenennung eine Checkbox, alle vorausgewählt", () => {
    renderDialog();

    expect(
      screen.getByText("Alte Namen als Alias behalten?"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", {name: "«Zimt, gemahlen» → «Zimt»"}),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", {name: "«Tomatem» → «Tomaten»"}),
    ).toBeChecked();
  });

  test("Speichern gibt die behaltenen IDs zurück", async () => {
    const {onConfirm} = renderDialog();

    // Tippfehler: alten Namen nicht behalten
    await userEvent.click(
      screen.getByRole("checkbox", {name: "«Tomatem» → «Tomaten»"}),
    );
    await userEvent.click(screen.getByRole("button", {name: "Speichern"}));

    expect(onConfirm).toHaveBeenCalledWith(["p-1"]);
  });

  test("Abbrechen ruft onCancel", async () => {
    const {onConfirm, onCancel} = renderDialog();

    await userEvent.click(screen.getByRole("button", {name: "Abbrechen"}));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
