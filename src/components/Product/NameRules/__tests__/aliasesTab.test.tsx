/**
 * Tests für AliasesTab: Liste, Löschen und Formular.
 */
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {AliasesTab} from "../aliasesTab";
import {AliasProblem} from "../aliasValidation";
import {UseItemAliasesReturn} from "../useItemAliases";
import {ItemAliasSource} from "../../Matching/productMatching.types";
import {createEmptyProduct, Product} from "../../product.types";
import {createEmptyMaterial} from "../../../Material/material.types";

const PRODUCTS: Product[] = [
  {
    ...createEmptyProduct(),
    uid: "p-frischkaese",
    name: "Frischkäse",
    usable: true,
  },
  {...createEmptyProduct(), uid: "p-alt", name: "Quark alt", usable: false},
];

const ALIASES = [
  {
    uid: "alias-2",
    itemType: "material" as const,
    itemUid: "m-alufolie",
    name: "Alu",
    source: ItemAliasSource.MANUAL,
    createdAt: "2026-12-09T10:00:00Z",
  },
  {
    uid: "alias-1",
    itemType: "product" as const,
    itemUid: "p-frischkaese",
    name: "Philadelphia",
    source: ItemAliasSource.MERGE,
    createdAt: "2026-12-09T10:00:00Z",
  },
];

const state = (
  overrides: Partial<UseItemAliasesReturn> = {},
): UseItemAliasesReturn => ({
  aliases: ALIASES,
  materials: [
    {
      ...createEmptyMaterial(),
      uid: "m-alufolie",
      name: "Alufolie",
      usable: true,
    },
  ],
  isLoading: false,
  hasLoadError: false,
  hasSaveError: false,
  addAlias: jest.fn().mockResolvedValue(null),
  deleteAlias: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

describe("AliasesTab", () => {
  test("Liste: Alias → Ziel, Liste und Herkunft, nach Alias sortiert", () => {
    render(<AliasesTab aliases={state()} products={PRODUCTS} />);

    const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows[0]).toContain("Alu → Alufolie");
    expect(rows[0]).toContain("Material · Von Hand");
    expect(rows[1]).toContain("Philadelphia → Frischkäse");
    expect(rows[1]).toContain("Produkt · Zusammengeführt");
  });

  test("Löschen ohne Rückfrage", async () => {
    const aliases = state();
    render(<AliasesTab aliases={aliases} products={PRODUCTS} />);

    await userEvent.click(
      screen.getByRole("button", {name: "«Philadelphia» löschen"}),
    );

    expect(aliases.deleteAlias).toHaveBeenCalledWith("alias-1");
  });

  test("Hinzufügen mit Name und Produkt; danach leer", async () => {
    const aliases = state();
    render(<AliasesTab aliases={aliases} products={PRODUCTS} />);

    await userEvent.type(
      screen.getByRole("textbox", {name: "Alias"}),
      "Gervais",
    );
    await userEvent.click(screen.getByRole("combobox", {name: "Produkt"}));
    await userEvent.click(
      await screen.findByRole("option", {name: "Frischkäse"}),
    );
    await userEvent.click(screen.getByRole("button", {name: "Hinzufügen"}));

    expect(aliases.addAlias).toHaveBeenCalledWith("Gervais", "p-frischkaese");
    expect(screen.getByRole("textbox", {name: "Alias"})).toHaveValue("");
  });

  test("nur aktive Produkte als Ziel", async () => {
    render(<AliasesTab aliases={state()} products={PRODUCTS} />);

    await userEvent.click(screen.getByRole("combobox", {name: "Produkt"}));

    expect(
      await screen.findByRole("option", {name: "Frischkäse"}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", {name: "Quark alt"}),
    ).not.toBeInTheDocument();
  });

  test.each([
    [AliasProblem.ALREADY_ALIAS, "Diesen Alias gibt es schon."],
    [AliasProblem.ACTIVE_NAME, "So heisst schon ein Produkt."],
    [AliasProblem.NO_TARGET, "Wähle das Produkt, zu dem der Alias führt."],
  ])("Problem %s erscheint am Feld, Eingabe bleibt", async (problem, text) => {
    const aliases = state({addAlias: jest.fn().mockResolvedValue(problem)});
    render(<AliasesTab aliases={aliases} products={PRODUCTS} />);

    await userEvent.type(screen.getByRole("textbox", {name: "Alias"}), "Zimt");
    await userEvent.click(screen.getByRole("button", {name: "Hinzufügen"}));

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByRole("textbox", {name: "Alias"})).toHaveValue("Zimt");
  });

  test("leere Liste mit Erklärung", () => {
    render(<AliasesTab aliases={state({aliases: []})} products={PRODUCTS} />);

    expect(screen.getByText(/Noch keine Aliasse/)).toBeInTheDocument();
  });

  test("Ladefehler statt Liste", () => {
    render(
      <AliasesTab aliases={state({hasLoadError: true})} products={PRODUCTS} />,
    );

    expect(
      screen.getByText("Die Aliasse konnten nicht geladen werden."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
