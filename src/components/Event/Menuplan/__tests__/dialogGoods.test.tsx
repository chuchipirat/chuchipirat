/**
 * Unit-Tests für dialogGoods.tsx.
 *
 * Testet die getQuantityError-Validierungslogik (intern) durch Rendering
 * des Dialogs und Prüfung der Fehlermeldungen.
 */
import React from "react";
import "@testing-library/jest-dom";
import {render, screen, fireEvent} from "@testing-library/react";

import {DialogGoods} from "../dialogGoods";
import {GoodsType} from "../menuplan.types";
import AuthUser from "../../../Session/authUser.class";
import {Product} from "../../../Product/product.types";
import {Material} from "../../../Material/material.types";
import {Unit} from "../../../Unit/unit.class";
import Department from "../../../Department/department.class";

import {
  QUANTITY_MUST_NOT_BE_NEGATIVE as TEXT_QUANTITY_MUST_NOT_BE_NEGATIVE,
  CANCEL as TEXT_CANCEL,
  OK as TEXT_OK,
  PRODUCTS as TEXT_PRODUCTS,
  MATERIAL as TEXT_MATERIAL,
} from "../../../../constants/text";


// Supabase Mocks
// Prüfung der Seite: ein fester Stand, damit die Weitergabe prüfbar ist
const mockCheckBase = {index: "index", vocabulary: "vocabulary"};
const mockUseNameCheckContext = jest.fn((_params: unknown) => ({
  checkBase: mockCheckBase,
  isPreparing: false,
  hasLoadError: false,
}));
jest.mock("../../../Product/NameCheck/useNameCheckContext", () => ({
  useNameCheckContext: (params: unknown) => mockUseNameCheckContext(params),
}));
const mockDialogProduct = jest.fn((_props: Record<string, unknown>) => null);
const mockDialogMaterial = jest.fn((_props: Record<string, unknown>) => null);
const mockProductAutocomplete = jest.fn((_props: Record<string, unknown>) => (
  <div data-testid="product-autocomplete" />
));
const mockMaterialAutocomplete = jest.fn((_props: Record<string, unknown>) => (
  <div data-testid="material-autocomplete" />
));

jest.mock("../../../Product/dialogProduct", () => ({
  __esModule: true,
  DialogProduct: (props: Record<string, unknown>) => mockDialogProduct(props),
  PRODUCT_POP_UP_VALUES_INITIAL_STATE: {
    name: "",
    uid: "",
    dietProperties: {},
    usable: true,
  },
  ProductDialog: {CREATE: "CREATE", EDIT: "EDIT"},
}));
jest.mock("../../../Material/dialogMaterial", () => ({
  __esModule: true,
  DialogMaterial: (props: Record<string, unknown>) =>
    mockDialogMaterial(props),
  MATERIAL_POP_UP_VALUES_INITIAL_STATE: {
    name: "",
    uid: "",
    type: 0,
    usable: true,
  },
  MaterialDialog: {CREATE: "CREATE", EDIT: "EDIT"},
}));
jest.mock("../../../Product/productAutocomplete", () => ({
  __esModule: true,
  ProductAutocomplete: (props: Record<string, unknown>) =>
    mockProductAutocomplete(props),
}));
jest.mock("../../../Material/materialAutocomplete", () => ({
  __esModule: true,
  MaterialAutocomplete: (props: Record<string, unknown>) =>
    mockMaterialAutocomplete(props),
}));
jest.mock("../../../Unit/unitAutocomplete", () => ({
  UnitAutocomplete: () => <div data-testid="unit-autocomplete" />,
}));


function buildAuthUser(): AuthUser {
  const user = new AuthUser();
  user.uid = "user-1";
  user.publicProfile = {
    displayName: "Test User",
    motto: "",
    pictureSrc: "",
  };
  return user;
}

const defaultProps = {
  open: true,
  goodsType: GoodsType.PRODUCT,
  units: [] as Unit[],
  products: [] as Product[],
  materials: [] as Material[],
  productToUpdate: null,
  materialToUpdate: null,
  departments: [] as Department[],
  authUser: buildAuthUser(),
  onCancel: jest.fn(),
  onOk: jest.fn(),
  onMaterialCreate: jest.fn(),
  onProductCreate: jest.fn(),
};

describe("DialogGoods", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("sollte den Dialog für Produkte rendern", () => {
    render(<DialogGoods {...defaultProps} />);

    expect(screen.getByText(TEXT_PRODUCTS)).toBeInTheDocument();
    expect(screen.getByText(TEXT_CANCEL)).toBeInTheDocument();
    expect(screen.getByText(TEXT_OK)).toBeInTheDocument();
  });

  it("sollte den Dialog für Materialien rendern", () => {
    render(
      <DialogGoods {...defaultProps} goodsType={GoodsType.MATERIAL} />
    );

    expect(screen.getByText(TEXT_MATERIAL)).toBeInTheDocument();
  });

  it("sollte den OK-Button deaktivieren wenn kein Produkt/Material gewählt ist", () => {
    render(<DialogGoods {...defaultProps} />);

    const okButton = screen.getByText(TEXT_OK).closest("button");
    expect(okButton).toBeDisabled();
  });

  it("sollte onCancel aufrufen wenn Abbrechen geklickt wird", () => {
    render(<DialogGoods {...defaultProps} />);

    fireEvent.click(screen.getByText(TEXT_CANCEL));

    expect(defaultProps.onCancel).toHaveBeenCalledTimes(1);
  });

  it("sollte Fehlermeldung bei negativer Menge anzeigen", () => {
    render(<DialogGoods {...defaultProps} />);

    // Menge auf -1 setzen
    const quantityInput = screen.getByLabelText(/Menge/i);
    fireEvent.change(quantityInput, {target: {id: "quantity", value: "-1"}});

    // Fehlermeldung sichtbar
    expect(
      screen.getByText(TEXT_QUANTITY_MUST_NOT_BE_NEGATIVE),
    ).toBeInTheDocument();
  });

  it("sollte den OK-Button NICHT deaktivieren wenn die Menge leer ist (Produkt gewählt)", () => {
    const product = {uid: "product-1", name: "Testprodukt"} as Product;
    const productToUpdate = {
      uid: "menuplan-product-1",
      quantity: 0,
      unit: "",
      productUid: "product-1",
      productName: "Testprodukt",
      planMode: 0,
      plan: [],
      totalQuantity: 0,
    };

    render(
      <DialogGoods
        {...defaultProps}
        products={[product]}
        productToUpdate={productToUpdate as never}
      />,
    );

    const okButton = screen.getByText(TEXT_OK).closest("button");
    expect(okButton).not.toBeDisabled();
    expect(
      screen.queryByText(TEXT_QUANTITY_MUST_NOT_BE_NEGATIVE),
    ).not.toBeInTheDocument();
  });

  it("sollte beim Bestätigen mit geleerter Menge onOk mit quantity: 0 aufrufen (nicht mit leerem String)", () => {
    const product = {uid: "product-1", name: "Testprodukt"} as Product;
    const productToUpdate = {
      uid: "menuplan-product-1",
      quantity: 0,
      unit: "",
      productUid: "product-1",
      productName: "Testprodukt",
      planMode: 0,
      plan: [],
      totalQuantity: 0,
    };

    render(
      <DialogGoods
        {...defaultProps}
        products={[product]}
        productToUpdate={productToUpdate as never}
      />,
    );

    const quantityInput = screen.getByLabelText(/Menge/i);
    // Zahl eingeben und danach wieder löschen — der interne State kann
    // dabei kurzzeitig den rohen leeren String statt einer Zahl enthalten.
    fireEvent.change(quantityInput, {target: {id: "quantity", value: "5"}});
    fireEvent.change(quantityInput, {target: {id: "quantity", value: ""}});

    const okButton = screen.getByText(TEXT_OK).closest("button");
    expect(okButton).not.toBeDisabled();
    fireEvent.click(okButton!);

    expect(defaultProps.onOk).toHaveBeenCalledWith(
      expect.objectContaining({quantity: 0}),
    );
  });

  it("sollte Fehlermeldung bei zu grosser Menge anzeigen", () => {
    render(<DialogGoods {...defaultProps} />);

    // Menge auf 100000 setzen
    const quantityInput = screen.getByLabelText(/Menge/i);
    fireEvent.change(quantityInput, {
      target: {id: "quantity", value: "100000"},
    });

    // TEXT_QUANTITY_TOO_LARGE enthält \u2009 (thin space) — getByText
    // normalisiert Whitespace und findet den Thin Space nicht exakt.
    // Daher via id des MUI-HelperText-Elements suchen.
    const helperText = document.getElementById("quantity-helper-text");
    expect(helperText).toBeInTheDocument();
    expect(helperText!.textContent).toContain("99");
    expect(helperText!.textContent).toContain("999");
  });
});

describe("DialogGoods: Prüfung für Dropdown und Anlegen-Dialoge", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  /** Props des letzten Renders einer gemockten Komponente. */
  const lastProps = (component: jest.Mock) =>
    component.mock.calls[component.mock.calls.length - 1][0];

  test("bereitet die Prüfung mit den Listen vor, solange der Dialog offen ist", () => {
    render(<DialogGoods {...defaultProps} />);

    expect(mockUseNameCheckContext).toHaveBeenLastCalledWith({
      products: defaultProps.products,
      materials: defaultProps.materials,
      isActive: true,
    });
  });

  test("geschlossen wird nichts vorbereitet", () => {
    render(<DialogGoods {...defaultProps} open={false} />);

    expect(mockUseNameCheckContext).toHaveBeenLastCalledWith(
      expect.objectContaining({isActive: false}),
    );
  });

  test("das Produkt-Dropdown bekommt den Index der Prüfung", () => {
    render(<DialogGoods {...defaultProps} />);

    expect(lastProps(mockProductAutocomplete).checkBase).toBe(mockCheckBase);
  });

  test("das Material-Dropdown bekommt den Index der Prüfung", () => {
    render(<DialogGoods {...defaultProps} goodsType={GoodsType.MATERIAL} />);

    expect(lastProps(mockMaterialAutocomplete).checkBase).toBe(mockCheckBase);
  });

  test("beide Anlegen-Dialoge nutzen dieselbe Prüfung", () => {
    render(<DialogGoods {...defaultProps} />);

    expect(lastProps(mockDialogProduct).sharedNameCheck).toEqual(
      expect.objectContaining({checkBase: mockCheckBase}),
    );
    expect(lastProps(mockDialogMaterial).sharedNameCheck).toEqual(
      expect.objectContaining({checkBase: mockCheckBase}),
    );
  });
});
