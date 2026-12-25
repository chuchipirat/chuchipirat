/**
 * Tests für DialogDeactivateItem: Grund (Pflicht), Hinweis und Ersatz beim
 * Deaktivieren eines Produkts oder Materials.
 */
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen, within} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {DialogDeactivateItem} from "../dialogDeactivateItem";
import {ItemDeactivationReason} from "../../Matching/productMatching.types";

const OPTIONS = [
  {uid: "p-philadelphia", name: "Philadelphia", usable: true},
  {uid: "p-frischkaese", name: "Frischkäse", usable: true},
  {uid: "p-quark-alt", name: "Quark alt", usable: false},
];

const renderDialog = () => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  render(
    <DialogDeactivateItem
      open={true}
      itemUid="p-philadelphia"
      itemName="Philadelphia"
      target="product"
      replacementOptions={OPTIONS}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return {onConfirm, onCancel};
};

const confirmButton = () => screen.getByRole("button", {name: "Deaktivieren"});

describe("DialogDeactivateItem", () => {
  test("Titel mit Namen, fünf Gründe, Bestätigen erst nach Wahl des Grunds", async () => {
    renderDialog();

    expect(screen.getByText("«Philadelphia» deaktivieren")).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(confirmButton()).toBeDisabled();

    await userEvent.click(screen.getByRole("radio", {name: "Marke"}));

    expect(confirmButton()).toBeEnabled();
  });

  test("Grund, Hinweis (getrimmt) und Ersatz gehen an onConfirm", async () => {
    const {onConfirm} = renderDialog();

    await userEvent.click(screen.getByRole("radio", {name: "Marke"}));
    await userEvent.type(
      screen.getByRole("textbox", {name: "Hinweis (optional)"}),
      "  Bitte den allgemeinen Begriff verwenden.  ",
    );
    await userEvent.click(
      screen.getByRole("combobox", {name: "Ersatz-Produkt (optional)"}),
    );
    await userEvent.click(
      await screen.findByRole("option", {name: "Frischkäse"}),
    );
    await userEvent.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledWith({
      reason: ItemDeactivationReason.BRAND,
      note: "Bitte den allgemeinen Begriff verwenden.",
      replacementUid: "p-frischkaese",
    });
  });

  test("ohne Hinweis und Ersatz beide null; nur Leerzeichen gelten als leer", async () => {
    const {onConfirm} = renderDialog();

    await userEvent.click(screen.getByRole("radio", {name: "Kein Produkt"}));
    await userEvent.type(
      screen.getByRole("textbox", {name: "Hinweis (optional)"}),
      "   ",
    );
    await userEvent.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledWith({
      reason: ItemDeactivationReason.NOT_A_PRODUCT,
      note: null,
      replacementUid: null,
    });
  });

  test("als Ersatz nur andere, aktive Einträge", async () => {
    renderDialog();

    await userEvent.click(
      screen.getByRole("combobox", {name: "Ersatz-Produkt (optional)"}),
    );
    const listbox = await screen.findByRole("listbox");

    expect(
      within(listbox)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Frischkäse"]);
  });

  test("Hinweis höchstens 300 Zeichen", () => {
    renderDialog();

    expect(
      screen.getByRole("textbox", {name: "Hinweis (optional)"}),
    ).toHaveAttribute("maxlength", "300");
  });

  test("Abbrechen ruft onCancel, nicht onConfirm", async () => {
    const {onConfirm, onCancel} = renderDialog();

    await userEvent.click(screen.getByRole("radio", {name: "Marke"}));
    await userEvent.click(screen.getByRole("button", {name: "Abbrechen"}));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test("Material: Ersatz heisst Ersatz-Material", () => {
    render(
      <DialogDeactivateItem
        open={true}
        itemUid="m-1"
        itemName="Alufolie"
        target="material"
        replacementOptions={[]}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(
      screen.getByRole("combobox", {name: "Ersatz-Material (optional)"}),
    ).toBeInTheDocument();
  });
});
