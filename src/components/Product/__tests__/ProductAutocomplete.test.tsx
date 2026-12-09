/**
 * Unit-Tests fuer die ProductAutocomplete-Komponente.
 *
 * Prueft Rendering, Filterverhalten, onChange-Callback
 * und das optionale Anlegen neuer Produkte aus dem Dropdown.
 */
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen, waitFor} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {ProductAutocomplete} from "../productAutocomplete";
import {Product, Diet} from "../product.types";
import {products as mockProducts} from "../__mocks__/products.mock";
import {buildTestCheckBase} from "../NameCheck/__mocks__/checkBase.mock";
import {NAME_CHECK_DID_YOU_MEAN} from "../../../constants/text/nameCheck";

/* ===================================================================
// ======================== Mocks =====================================
// =================================================================== */

/** sortArray gibt das Array unveraendert zurueck */
jest.mock("../../Shared/utils.class", () => ({
  Utils: {
    sortArray: ({array}: {array: unknown[]}) => array,
  },
}));

/** IngredientProduct wird direkt aus recipe.class importiert — Mock genuegt */
jest.mock("../../Recipe/recipe.class", () => ({
  __esModule: true,
}));

/* ===================================================================
// ======================== Hilfsfunktionen ===========================
// =================================================================== */

/**
 * Erstellt ein minimales Produkt fuer Tests.
 *
 * @param overrides - Optionale Felder, die ueberschrieben werden sollen.
 * @returns Ein vollstaendiges Product-Objekt.
 */
function createTestProduct(overrides: Partial<Product> = {}): Product {
  return {
    uid: "test-uid",
    name: "Testprodukt",
    department: {uid: "dept-1", name: "Testdepartment"},
    shoppingUnit: "kg",
    dietProperties: {allergens: [], diet: Diet.Vegan},
    usable: true,
    qaChecked: false,
    qaCheckedAt: null,
    ...overrides,
  };
}

/**
 * Standard-Props fuer die ProductAutocomplete-Komponente.
 *
 * @param overrides - Optionale Props, die ueberschrieben werden sollen.
 * @returns Vollstaendige Props fuer ProductAutocomplete.
 */
function defaultProps(
  overrides: Partial<React.ComponentProps<typeof ProductAutocomplete>> = {},
) {
  return {
    componentKey: "test-key",
    product: createTestProduct({uid: "okt0", name: "Oktopus"}),
    products: mockProducts,
    onChange: jest.fn(),
    ...overrides,
  };
}

/* ===================================================================
// ======================== Tests =====================================
// =================================================================== */

describe("ProductAutocomplete", () => {
  test("Zeigt den Namen des ausgewaehlten Produkts im Eingabefeld", () => {
    render(<ProductAutocomplete {...defaultProps()} />);

    const input = screen.getByRole("combobox");
    expect(input).toHaveValue("Oktopus");
  });

  test('Zeigt "hinzufuegen"-Option wenn allowCreateNewProduct=true und neuer Name eingegeben wird', async () => {
    const user = userEvent.setup();
    render(
      <ProductAutocomplete
        {...defaultProps({allowCreateNewProduct: true})}
      />,
    );

    const input = screen.getByRole("combobox");
    await user.clear(input);
    await user.type(input, "Neues Produkt");

    // Die Dropdown-Option mit "hinzufügen" sollte sichtbar sein
    await waitFor(() => {
      expect(
        screen.getByText(/"Neues Produkt" hinzufügen/),
      ).toBeInTheDocument();
    });
  });

  test('Zeigt keine "hinzufuegen"-Option wenn allowCreateNewProduct=false', async () => {
    const user = userEvent.setup();
    render(
      <ProductAutocomplete
        {...defaultProps({allowCreateNewProduct: false})}
      />,
    );

    const input = screen.getByRole("combobox");
    await user.clear(input);
    await user.type(input, "Neues Produkt");

    // Kurz warten, damit das Dropdown aktualisiert wird
    await waitFor(() => {
      expect(
        screen.queryByText(/hinzufügen/),
      ).not.toBeInTheDocument();
    });
  });

  test("Ruft onChange mit korrekten Parametern auf bei Produktauswahl", async () => {
    const handleChange = jest.fn();
    const user = userEvent.setup();

    render(
      <ProductAutocomplete
        {...defaultProps({
          product: {uid: "", name: ""},
          onChange: handleChange,
        })}
      />,
    );

    const input = screen.getByRole("combobox");
    await user.clear(input);
    await user.type(input, "Mozzarella");

    // Warten bis die Option in der Liste auftaucht und dann klicken
    const option = await screen.findByText("Mozzarella");
    await user.click(option);

    expect(handleChange).toHaveBeenCalled();
    const callArgs = handleChange.mock.calls[0];
    // Argument 2 (newValue) sollte das Mozzarella-Produkt sein
    expect(callArgs[1]).toEqual(
      expect.objectContaining({uid: "mozza", name: "Mozzarella"}),
    );
    // Argument 3 (action/reason) sollte "selectOption" sein
    expect(callArgs[2]).toBe("selectOption");
    // Argument 4 (objectId) enthaelt den componentKey
    expect(callArgs[3]).toBe("product_test-key");
  });

  test("Rendert mit benutzerdefiniertem Label", () => {
    render(
      <ProductAutocomplete
        {...defaultProps({label: "Spezialzutat"})}
      />,
    );

    expect(screen.getByLabelText("Spezialzutat")).toBeInTheDocument();
  });
});

/* ===================================================================
// ======================== Meinst du …? ==============================
// =================================================================== */

describe("ProductAutocomplete mit Prüfung der Seite", () => {
  const PRODUCTS = [
    createTestProduct({uid: "p-tomaten", name: "Tomaten"}),
    createTestProduct({uid: "p-karotten", name: "Karotten"}),
    createTestProduct({uid: "p-zimt", name: "Zimt"}),
    createTestProduct({uid: "p-zimtstangen", name: "Zimtstangen"}),
  ];
  const CHECK_BASE = buildTestCheckBase(PRODUCTS, [
    {uid: "m-alufolie", name: "Alufolie", usable: true},
  ]);

  /** Rendert das Dropdown leer, mit Prüfung, und tippt einen Namen. */
  const typeInDropdown = async (
    text: string,
    overrides: Partial<React.ComponentProps<typeof ProductAutocomplete>> = {},
  ) => {
    const handleChange = jest.fn();
    const user = userEvent.setup();
    render(
      <ProductAutocomplete
        {...defaultProps({
          product: {uid: "", name: ""},
          products: PRODUCTS,
          checkBase: CHECK_BASE,
          onChange: handleChange,
          ...overrides,
        })}
      />,
    );
    await user.type(screen.getByRole("combobox"), text);
    return {handleChange, user};
  };

  /**
   * Überschriften im offenen Dropdown. Über die MUI-Klasse, weil eine
   * Überschrift keine eigene Rolle hat; leere Überschriften zählen mit.
   */
  const groupHeaders = () =>
    screen.getByRole("listbox").querySelectorAll(".MuiListSubheader-root");

  /** Texte der Einträge im offenen Dropdown, in ihrer Reihenfolge. */
  const optionTexts = () =>
    screen.getAllByRole("option").map((option) => option.textContent);

  test("Tippfehler: «Meinst du …?» mit dem Produkt vor «hinzufügen»", async () => {
    await typeInDropdown("Tomatem");

    expect(await screen.findByText(NAME_CHECK_DID_YOU_MEAN)).toBeInTheDocument();
    expect(optionTexts()).toEqual(["Tomaten", '"Tomatem" hinzufügen']);
    // Nur die Vorschläge haben eine Überschrift, «hinzufügen» nicht
    expect(groupHeaders()).toHaveLength(1);
  });

  test("Synonym: «Rüebli» findet «Karotten»", async () => {
    await typeInDropdown("Rüebli");

    expect(await screen.findByText(NAME_CHECK_DID_YOU_MEAN)).toBeInTheDocument();
    expect(screen.getByRole("option", {name: "Karotten"})).toBeInTheDocument();
  });

  test("ein Vorschlag kommt ohne Zusatzfeld beim Aufrufer an", async () => {
    const {handleChange, user} = await typeInDropdown("Tomatem");

    await user.click(await screen.findByRole("option", {name: "Tomaten"}));

    const selected = handleChange.mock.calls[0][1];
    expect(selected).toEqual(PRODUCTS[0]);
    expect(selected).not.toHaveProperty("dropdownGroup");
    expect(handleChange.mock.calls[0][2]).toBe("selectOption");
  });

  test("ein normaler Treffer kommt ebenso ohne Zusatzfeld an", async () => {
    const {handleChange, user} = await typeInDropdown("Zimtst");

    await user.click(await screen.findByRole("option", {name: "Zimtstangen"}));

    expect(handleChange.mock.calls[0][1]).toEqual(PRODUCTS[3]);
  });

  test("ohne Vorschläge keine Überschrift", async () => {
    await typeInDropdown("Zimt");

    await screen.findByRole("option", {name: "Zimtstangen"});
    expect(screen.queryByText(NAME_CHECK_DID_YOU_MEAN)).not.toBeInTheDocument();
    expect(groupHeaders()).toHaveLength(0);
  });

  test("Materialien werden nicht vorgeschlagen", async () => {
    await typeInDropdown("Alufolien");

    await screen.findByText(/"Alufolien" hinzufügen/);
    expect(screen.queryByText(NAME_CHECK_DID_YOU_MEAN)).not.toBeInTheDocument();
  });

  test("gleicher Name in anderer Schreibweise: kein «hinzufügen»", async () => {
    await typeInDropdown("tomaten ");

    await screen.findByRole("option", {name: "Tomaten"});
    expect(screen.queryByText(/hinzufügen/)).not.toBeInTheDocument();
  });

  test("Tab übernimmt den ersten Vorschlag, wie sonst den ersten Eintrag", async () => {
    const {handleChange, user} = await typeInDropdown("Tomatem");
    await screen.findByText(NAME_CHECK_DID_YOU_MEAN);

    await user.tab();

    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange.mock.calls[0][1]).toEqual(PRODUCTS[0]);
  });

  test("ohne Prüfung der Seite wie bisher: keine Vorschläge", async () => {
    await typeInDropdown("Tomatem", {checkBase: undefined});

    await screen.findByText(/"Tomatem" hinzufügen/);
    expect(screen.queryByText(NAME_CHECK_DID_YOU_MEAN)).not.toBeInTheDocument();
  });

  test("solange die Seite vorbereitet, wie bisher", async () => {
    await typeInDropdown("Tomatem", {checkBase: null});

    await screen.findByText(/"Tomatem" hinzufügen/);
    expect(screen.queryByText(NAME_CHECK_DID_YOU_MEAN)).not.toBeInTheDocument();
  });
});
