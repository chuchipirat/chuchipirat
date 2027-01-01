/**
 * Unit-Tests fuer DialogProduct im EDIT- und CREATE-Modus.
 *
 * Das CREATE-Verfahren nutzt Supabase (database.products.insertProduct).
 * Die Tests pruefen: Vorausfuellen des Formulars, Validierung,
 * Callback-Verhalten, Checkbox-/Radio-Logik, die Hinweise zum Namen und das
 * Anlegen-Protokoll. Die Abgleich-Logik läuft echt; gemockt sind nur die
 * Lade-Methoden für Wortliste, Synonyme und deaktivierte Einträge.
 */
import type {Mock} from "vitest";
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as Sentry from "@sentry/react";

import {DialogProduct, ProductDialog} from "../dialogProduct";
import {Allergen, Diet} from "../product.types";
import Department from "../../Department/department.class";
import {Unit, UnitDimension} from "../../Unit/unit.class";
import AuthUser from "../../Session/authUser.class";
import {DatabaseContext} from "../../Database/DatabaseContext";
import {
  CreationDecision,
  CreationItemType,
  CreationOrigin,
} from "../CreationLog/creationLog.types";
import {NameHintKind} from "../Matching/nameHint.types";
import {
  ItemDeactivationReason,
  MATCHING_RULES_VERSION,
  MatchRule,
} from "../Matching/productMatching.types";
import {ERROR_PRODUCT_WITH_THIS_NAME_ALREADY_EXISTS} from "../../../constants/text/masterdata";
import {
  NAME_CHECK_BLOCKED_REASON,
  NAME_CHECK_PREPARING,
} from "../../../constants/text";
import {SAVED_RULES} from "../NameRules/__mocks__/nameRules.mock";
import {createEmptyMaterial, Material} from "../../Material/material.types";
import {buildTestCheckBase} from "../NameCheck/__mocks__/checkBase.mock";
import {SharedNameCheck} from "../NameCheck/nameCheck.types";

/* ===================================================================
// ======================== Mocks =====================================
// =================================================================== */

/** Sentry-Mock */
vi.mock("@sentry/react", () => ({
  captureException: vi.fn(),
}));

/**
 * Mock-DatabaseService mit insertProduct-, insertFeed- und logCreation-Stub
 * sowie den Lade-Methoden der Namensprüfung.
 */
const mockInsertProduct = vi.fn();
const mockInsertFeed = vi.fn().mockResolvedValue({});
const mockLogCreation = vi.fn().mockResolvedValue(undefined);
const mockGetAllNameWords = vi.fn();
const mockGetAllSynonyms = vi.fn();
const mockGetDeactivatedProducts = vi.fn();
const mockGetDeactivatedMaterials = vi.fn();
const mockGetAllMaterials = vi.fn();
const mockGetAllAliases = vi.fn();
const mockDatabase = {
  products: {
    insertProduct: mockInsertProduct,
    getDeactivatedProducts: mockGetDeactivatedProducts,
  },
  materials: {
    getDeactivatedMaterials: mockGetDeactivatedMaterials,
    getAllMaterials: mockGetAllMaterials,
  },
  productNameWords: {getAllNameWords: mockGetAllNameWords},
  productSynonyms: {getAllSynonyms: mockGetAllSynonyms},
  itemAliases: {getAllAliases: mockGetAllAliases},
  feeds: {
    insertFeed: mockInsertFeed,
  },
  itemCreationLogs: {
    logCreation: mockLogCreation,
  },
} as any;

/** DepartmentAutocomplete wird durch ein einfaches Input ersetzt */
vi.mock("../../Department/departmentAutocomplete", () => ({
  DepartmentAutocomplete: ({department}: any) => (
    <input
      data-testid="department-autocomplete"
      readOnly
      value={department?.name || ""}
    />
  ),
}));

/** UnitAutocomplete wird durch ein einfaches Input ersetzt */
vi.mock("../../Unit/unitAutocomplete", () => ({
  UnitAutocomplete: ({unitKey}: any) => (
    <input data-testid="unit-autocomplete" readOnly value={unitKey || ""} />
  ),
}));

/* ===================================================================
// ======================== Test-Daten ================================
// =================================================================== */

const mockAuthUser = {
  uid: "auth-uuid-123",
  email: "admin@chuchipirat.ch",
  roles: ["admin"],
} as AuthUser;

const mockDepartment: Department = Object.assign(new Department(), {
  uid: "dept-1",
  name: "Gemüse",
  pos: 1,
  usable: true,
});

const mockUnit: Unit = {
  uid: "unit-1",
  key: "kg",
  name: "Kilogramm",
  dimension: UnitDimension.mass,
} as Unit;

const mockProducts = [
  {
    uid: "prod-1",
    name: "Tomaten",
    department: {uid: "dept-1", name: "Gemüse"},
    shoppingUnit: "kg",
    dietProperties: {allergens: [], diet: Diet.Vegan},
    usable: true,
  },
  {
    uid: "prod-2",
    name: "Zimt",
    department: {uid: "dept-2", name: "Gewürze"},
    shoppingUnit: "g",
    dietProperties: {allergens: [], diet: Diet.Vegan},
    usable: true,
  },
];

const mockAlufolie: Material = {
  ...createEmptyMaterial(),
  uid: "mat-1",
  name: "Alufolie",
  usable: true,
};

/**
 * Lade-Methoden der Namensprüfung: Wortliste mit «vegan» (Eigenschaft) und
 * «gemahlen» (Zubereitung), keine deaktivierten Einträge, keine Materialien.
 */
const mockNameCheckSources = () => {
  mockGetAllNameWords.mockResolvedValue(SAVED_RULES.nameWords);
  mockGetAllSynonyms.mockResolvedValue(SAVED_RULES.synonyms);
  mockGetDeactivatedProducts.mockResolvedValue([]);
  mockGetDeactivatedMaterials.mockResolvedValue([]);
  mockGetAllMaterials.mockResolvedValue([]);
  mockGetAllAliases.mockResolvedValue([]);
};

/** Lade-Methoden, die nie antworten: Die Prüfung bleibt in Vorbereitung. */
const mockNameCheckSourcesPending = () => {
  const neverResolves = () => new Promise(() => undefined);
  mockGetAllNameWords.mockImplementation(neverResolves);
  mockGetAllSynonyms.mockImplementation(neverResolves);
  mockGetDeactivatedProducts.mockImplementation(neverResolves);
  mockGetDeactivatedMaterials.mockImplementation(neverResolves);
  mockGetAllMaterials.mockImplementation(neverResolves);
  mockGetAllAliases.mockImplementation(neverResolves);
};

/* ===================================================================
// ======================== Render-Helper =============================
// =================================================================== */

interface RenderDialogOptions {
  dialogOpen?: boolean;
  productName?: string;
  productUid?: string;
  allergens?: Allergen[];
  diet?: Diet;
  usable?: boolean;
  selectedDepartment?: Department;
  handleOk?: Mock;
  handleClose?: Mock;
  materials?: Material[];
  sharedNameCheck?: SharedNameCheck;
}

/**
 * Rendert den DialogProduct im EDIT-Modus mit konfigurierbaren Props.
 *
 * @param options - Optionale Konfiguration der Dialog-Props
 * @returns Objekt mit den Mock-Callbacks
 */
const renderEditDialog = (options: RenderDialogOptions = {}) => {
  const {
    dialogOpen = true,
    productName = "Tomaten",
    productUid = "prod-1",
    allergens = [],
    diet = Diet.Vegan,
    usable = true,
    selectedDepartment = mockDepartment,
    handleOk = vi.fn(),
    handleClose = vi.fn(),
  } = options;

  render(
    <DatabaseContext.Provider value={mockDatabase}>
      <DialogProduct
        dialogType={ProductDialog.EDIT}
        origin={CreationOrigin.PRODUCTS_ADMIN}
        productName={productName}
        productUid={productUid}
        productDietProperties={{allergens, diet}}
        productUsable={usable}
        products={mockProducts as any}
        dialogOpen={dialogOpen}
        handleOk={handleOk}
        handleClose={handleClose}
        handleChooseExisting={vi.fn()}
        selectedDepartment={selectedDepartment}
        selectedUnit={mockUnit}
        usable={usable}
        departments={[mockDepartment]}
        units={[mockUnit]}
        authUser={mockAuthUser}
      />
    </DatabaseContext.Provider>,
  );

  return {handleOk, handleClose};
};

/* ===================================================================
// ======================== Tests =====================================
// =================================================================== */

describe("DialogProduct — EDIT", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNameCheckSources();
  });

  test("Wird mit vorausgefuellten Werten geöffnet", async () => {
    renderEditDialog();

    await waitFor(() => {
      expect(screen.getByDisplayValue("Tomaten")).toBeInTheDocument();
    });
    expect(screen.getByTestId("department-autocomplete")).toHaveValue("Gemüse");
    expect(screen.getByTestId("unit-autocomplete")).toHaveValue("kg");
  });

  test("«Nutzbar» abwählen fragt nach dem Grund; OK gibt die Deaktivierung zurück", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk});
    await screen.findByDisplayValue("Tomaten");

    await userEvent.click(screen.getByRole("checkbox", {name: "Nutzbar"}));
    expect(screen.getByText("«Tomaten» deaktivieren")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("radio", {name: "Mehrere Produkte in einem"}),
    );
    await userEvent.click(screen.getByRole("button", {name: "Deaktivieren"}));

    // Der Grund-Dialog schliesst mit einer Blende; bis dahin ist der Dialog
    // dahinter verborgen
    expect(
      await screen.findByRole("checkbox", {name: "Nutzbar"}),
    ).not.toBeChecked();
    expect(
      screen.queryByText("«Tomaten» deaktivieren"),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", {name: /^ok$/i}));

    expect(handleOk).toHaveBeenCalledWith(
      expect.objectContaining({
        usable: false,
        deactivation: {
          reason: ItemDeactivationReason.COMBINATION,
          note: null,
          replacementUid: null,
        },
      }),
    );
  });

  test("Abbrechen im Grund-Dialog lässt das Produkt nutzbar", async () => {
    renderEditDialog();
    await screen.findByDisplayValue("Tomaten");

    await userEvent.click(screen.getByRole("checkbox", {name: "Nutzbar"}));
    await userEvent.click(screen.getByRole("button", {name: "Abbrechen"}));

    expect(
      await screen.findByRole("checkbox", {name: "Nutzbar"}),
    ).toBeChecked();
  });

  test("ein deaktiviertes Produkt wieder anwählen gilt sofort, ohne Deaktivierung", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk, usable: false});
    await screen.findByDisplayValue("Tomaten");

    await userEvent.click(screen.getByRole("checkbox", {name: "Nutzbar"}));
    await userEvent.click(screen.getByRole("button", {name: /^ok$/i}));

    expect(handleOk).toHaveBeenCalledWith(
      expect.objectContaining({usable: true, deactivation: null}),
    );
  });

  test("OK gibt das geaenderte Produkt zurueck", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk});

    // Name ändern
    const nameInput = await waitFor(() => screen.getByDisplayValue("Tomaten"));
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Kartoffeln");

    // OK klicken
    await userEvent.click(screen.getByRole("button", {name: /^ok$/i}));

    expect(handleOk).toHaveBeenCalledTimes(1);
    const calledWith = handleOk.mock.calls[0][0];
    expect(calledWith.name).toBe("Kartoffeln");
    expect(calledWith.uid).toBe("prod-1");
  });

  test("Name-Validierung: leerer Name zeigt Fehlermeldung", async () => {
    renderEditDialog();

    const nameInput = await waitFor(() => screen.getByDisplayValue("Tomaten"));
    await userEvent.clear(nameInput);

    await userEvent.click(screen.getByRole("button", {name: /^ok$/i}));

    // Fehlermeldung sollte erscheinen
    expect(
      screen.getByText(/produkt angeben|bitte.*produkt/i),
    ).toBeInTheDocument();
  });

  test("Abteilungs-Validierung: fehlende Abteilung verhindert Callback", async () => {
    // Leeres Objekt ohne 'name'-Property → Validierung schlägt fehl.
    // Das Dialog-Formular zeigt keinen sichtbaren Abteilungsfehler, aber
    // der OK-Callback wird nicht ausgeführt.
    const handleOk = vi.fn();
    renderEditDialog({selectedDepartment: {} as Department, handleOk});

    await waitFor(() => screen.getByDisplayValue("Tomaten"));

    await userEvent.click(screen.getByRole("button", {name: /^ok$/i}));

    expect(handleOk).not.toHaveBeenCalled();
  });

  test("Abbrechen schliesst den Dialog ohne Callback", async () => {
    const handleOk = vi.fn();
    const handleClose = vi.fn();
    renderEditDialog({handleOk, handleClose});

    await waitFor(() => screen.getByDisplayValue("Tomaten"));

    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(handleOk).not.toHaveBeenCalled();
  });

  test("Lactose-Checkbox setzt allergens korrekt", async () => {
    // Ohne Laktose starten
    renderEditDialog({allergens: []});

    await waitFor(() => screen.getByDisplayValue("Tomaten"));

    // Laktose-Checkbox sollte nicht angehakt sein
    const lactoseCheckbox = screen.getByRole("checkbox", {
      name: /laktose|lactose/i,
    });
    expect(lactoseCheckbox).not.toBeChecked();

    // Laktose anklicken
    await userEvent.click(lactoseCheckbox);

    expect(lactoseCheckbox).toBeChecked();
  });

  test("Diaet-Radio aendert diet-Wert", async () => {
    // Mit Fleisch-Diät starten
    renderEditDialog({diet: Diet.Meat});

    await waitFor(() => screen.getByDisplayValue("Tomaten"));

    // Vegan-Radio auswählen
    const veganRadio = screen.getByRole("radio", {name: /vegan/i});
    await userEvent.click(veganRadio);

    expect(veganRadio).toBeChecked();
  });

  test("eigener Name blockiert nicht: kein Hinweis, OK frei", async () => {
    // «Tomaten» gibt es schon; beim Bearbeiten ist das das Produkt selbst
    renderEditDialog();
    await waitForCheck();

    expect(mockGetAllNameWords).toHaveBeenCalled();
    expect(screen.queryByText(EXACT_TITLE)).not.toBeInTheDocument();
    expect(screen.getByRole("button", {name: /^ok$/i})).toBeEnabled();
  });

  test("Name eines anderen Produkts: OK gesperrt, Grund, kein Verwenden", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk});
    await waitForCheck();

    await typeName("Zimt");

    expect(screen.getByText(EXACT_TITLE)).toBeInTheDocument();
    const okButton = screen.getByRole("button", {name: /^ok$/i});
    expect(okButton).toBeDisabled();
    expect(okButton).toHaveAccessibleDescription(EDIT_BLOCKED_REASON);
    expect(
      screen.queryByRole("button", {name: "Zimt verwenden"}),
    ).not.toBeInTheDocument();
    expect(handleOk).not.toHaveBeenCalled();
  });

  test("andere Hinweise erscheinen beim Bearbeiten nicht", async () => {
    renderEditDialog();
    await waitForCheck();

    // Beim Anlegen gäbe das «Zubereitung im Namen» und «Trotzdem erstellen»
    await typeName("Zimt, gemahlen");

    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(screen.getByRole("button", {name: /^ok$/i})).toBeEnabled();
  });

  test("während der Vorbereitung verhindert der Rückfall den Namen eines anderen Produkts", async () => {
    mockNameCheckSourcesPending();
    const handleOk = vi.fn();
    renderEditDialog({handleOk});
    await waitFor(() => screen.getByDisplayValue("Tomaten"));

    await typeName("Zimt");
    await userEvent.click(screen.getByRole("button", {name: /^ok$/i}));

    expect(
      screen.getByText(ERROR_PRODUCT_WITH_THIS_NAME_ALREADY_EXISTS),
    ).toBeInTheDocument();
    expect(handleOk).not.toHaveBeenCalled();
  });

  test("während der Vorbereitung: der eigene Name geht durch", async () => {
    mockNameCheckSourcesPending();
    const handleOk = vi.fn();
    renderEditDialog({handleOk});
    await waitFor(() => screen.getByDisplayValue("Tomaten"));

    await userEvent.click(screen.getByRole("button", {name: /^ok$/i}));

    expect(handleOk).toHaveBeenCalledTimes(1);
  });
});

/* ===================================================================
// ======================== CREATE-Modus Tests ========================
// =================================================================== */

/**
 * Rendert den DialogProduct im CREATE-Modus.
 */
const renderCreateDialog = (options: Partial<RenderDialogOptions> = {}) => {
  const {
    dialogOpen = true,
    productName = "Avocado",
    handleOk = vi.fn(),
    handleClose = vi.fn(),
    materials,
    sharedNameCheck,
  } = options;

  const handleChooseExisting = vi.fn();

  render(
    <DatabaseContext.Provider value={mockDatabase}>
      <DialogProduct
        dialogType={ProductDialog.CREATE}
        origin={CreationOrigin.RECIPE}
        productName={productName}
        productUid=""
        productDietProperties={{allergens: [], diet: Diet.Meat}}
        products={mockProducts as any}
        materials={materials}
        sharedNameCheck={sharedNameCheck}
        dialogOpen={dialogOpen}
        handleOk={handleOk}
        handleClose={handleClose}
        handleChooseExisting={handleChooseExisting}
        selectedDepartment={mockDepartment}
        selectedUnit={mockUnit}
        usable={true}
        departments={[mockDepartment]}
        units={[mockUnit]}
        authUser={mockAuthUser}
      />
    </DatabaseContext.Provider>,
  );

  return {handleOk, handleClose, handleChooseExisting};
};

/** Das Namensfeld im Dialog. */
const nameField = () => screen.getByRole("textbox", {name: /produkt/i});

/** Ersetzt den Namen im Feld, Zeichen für Zeichen wie beim Tippen. */
const typeName = async (name: string) => {
  await userEvent.clear(nameField());
  await userEvent.type(nameField(), name);
};

/** Wartet, bis die Prüfung bereit ist (Ladetext weg). */
const waitForCheck = () =>
  waitFor(() =>
    expect(screen.queryByText(NAME_CHECK_PREPARING)).not.toBeInTheDocument(),
  );

const EXACT_TITLE = "Dieses Produkt gibt es schon";
const SIMILAR_TITLE = "Meinst du ein bestehendes Produkt?";
const BLOCKED_REASON = NAME_CHECK_BLOCKED_REASON("product");
const EDIT_BLOCKED_REASON =
  "Du kannst das Produkt speichern, sobald du einen anderen Namen eingibst.";

describe("DialogProduct — CREATE", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNameCheckSources();
  });

  test("insertProduct wird mit korrekten Argumenten aufgerufen", async () => {
    const insertedProduct = {
      uid: "new-uid-1",
      name: "Avocado",
      department: {uid: "dept-1", name: "Gemüse"},
      shoppingUnit: "kg",
      dietProperties: {allergens: [], diet: Diet.Meat},
      usable: true,
    };
    mockInsertProduct.mockResolvedValue(insertedProduct);

    const handleOk = vi.fn();
    renderCreateDialog({handleOk});
    await waitForCheck();

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    expect(mockInsertProduct).toHaveBeenCalledTimes(1);
    const callArgs = mockInsertProduct.mock.calls[0][0];
    expect(callArgs.name).toBe("Avocado");
    expect(callArgs.usable).toBe(true);
    expect(callArgs).not.toHaveProperty("nameSingular");

    // handleOk wird asynchron nach insertProduct aufgerufen
    await waitFor(() => {
      expect(handleOk).toHaveBeenCalledTimes(1);
    });
    expect(handleOk.mock.calls[0][0].uid).toBe("new-uid-1");
    expect(handleOk.mock.calls[0][0].name).toBe("Avocado");
  });

  test("gleicher Name inzwischen angelegt: Hinweis am Namen, kein Sentry", async () => {
    // Die geladene Liste kennt «Avocado» nicht, erst die DB lehnt ab
    mockInsertProduct.mockRejectedValue({
      code: "23505",
      details: "Key (normalize_name(name))=(zimt) already exists.",
      hint: null,
      message:
        'duplicate key value violates unique constraint "products_name_normalized_key"',
    });
    const handleOk = vi.fn();
    renderCreateDialog({handleOk});
    await waitForCheck();

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    expect(
      await screen.findByText(
        "Ein Produkt mit diesem Namen wurde gerade angelegt. Lade die Seite neu und wähle es aus der Liste.",
      ),
    ).toBeInTheDocument();
    expect(handleOk).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("anderer Fehler beim Anlegen geht an Sentry", async () => {
    mockInsertProduct.mockRejectedValue(new Error("Netzwerk weg"));
    renderCreateDialog();
    await waitForCheck();

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    await waitFor(() => expect(Sentry.captureException).toHaveBeenCalled());
  });

  test("anderer Fehler beim Anlegen zeigt eine Meldung im Dialog", async () => {
    mockInsertProduct.mockRejectedValue(new Error("Netzwerk weg"));
    const {handleOk} = renderCreateDialog();
    await waitForCheck();

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    expect(
      await screen.findByText(
        "Das Produkt konnte nicht angelegt werden. Prüfe deine Internetverbindung und versuche es nochmals.",
      ),
    ).toBeInTheDocument();
    expect(handleOk).not.toHaveBeenCalled();
  });

  test("die Fehlermeldung verschwindet, wenn der nächste Versuch klappt", async () => {
    mockInsertProduct
      .mockRejectedValueOnce(new Error("Netzwerk weg"))
      .mockResolvedValueOnce({
        uid: "new-uid-1",
        name: "Avocado",
        department: {uid: "dept-1", name: "Gemüse"},
        shoppingUnit: "kg",
        dietProperties: {allergens: [], diet: Diet.Meat},
        usable: true,
      });
    const {handleOk} = renderCreateDialog();
    await waitForCheck();
    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));
    await screen.findByText(/konnte nicht angelegt werden/);

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    await waitFor(() => expect(handleOk).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByText(/konnte nicht angelegt werden/),
    ).not.toBeInTheDocument();
  });

  test("Alias: eigene Karte, «Verwenden» wählt das Ziel, Button bleibt «Trotzdem erstellen»", async () => {
    mockGetAllAliases.mockResolvedValue([
      {
        uid: "alias-1",
        itemType: "product",
        itemUid: "prod-1",
        name: "Paradeiser",
        source: "merge",
        createdAt: "2026-12-09T10:00:00Z",
      },
    ]);
    const {handleChooseExisting} = renderCreateDialog({
      productName: "Paradeiser",
    });

    expect(
      await screen.findByText("Heisst bei uns anders"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {name: /^trotzdem erstellen$/i}),
    ).toBeEnabled();

    await userEvent.click(
      screen.getByRole("button", {name: "Tomaten verwenden"}),
    );

    expect(handleChooseExisting).toHaveBeenCalledWith(
      expect.objectContaining({uid: "prod-1", name: "Tomaten"}),
    );
  });

  test("mit der Prüfung der Seite: Hinweise sofort, nichts selbst geladen", async () => {
    renderCreateDialog({
      productName: "Tomaten",
      sharedNameCheck: {
        checkBase: buildTestCheckBase(mockProducts, [mockAlufolie]),
      },
    });

    expect(screen.getByText(EXACT_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(NAME_CHECK_PREPARING)).not.toBeInTheDocument();
    await waitFor(() => expect(mockGetAllNameWords).not.toHaveBeenCalled());
    expect(mockGetAllMaterials).not.toHaveBeenCalled();
  });

  test("solange die Seite vorbereitet, zeigt der Dialog den Ladetext", () => {
    renderCreateDialog({
      productName: "Tomaten",
      sharedNameCheck: {checkBase: null},
    });

    expect(screen.getByText(NAME_CHECK_PREPARING)).toBeInTheDocument();
    expect(mockGetAllNameWords).not.toHaveBeenCalled();
  });

  test("zeigt beim Öffnen den Ladetext, danach die Hinweise", async () => {
    renderCreateDialog({productName: "Tomaten"});

    expect(screen.getByText(NAME_CHECK_PREPARING)).toBeInTheDocument();
    expect(await screen.findByText(EXACT_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(NAME_CHECK_PREPARING)).not.toBeInTheDocument();
  });

  test("kein Warn-Hinweis «Neues Produkt?» und kein zweiter Dialog", async () => {
    renderCreateDialog({productName: "Tomatem"});
    await screen.findByText(SIMILAR_TITLE);

    expect(screen.queryByText(/Neues Produkt\?/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  test("gleicher Name: Erstellen gesperrt, Grund daneben", async () => {
    renderCreateDialog({productName: "Tomaten"});
    await screen.findByText(EXACT_TITLE);

    const createButton = screen.getByRole("button", {name: /^erstellen$/i});
    expect(createButton).toBeDisabled();
    expect(screen.getByText(BLOCKED_REASON)).toBeInTheDocument();
    expect(createButton).toHaveAccessibleDescription(BLOCKED_REASON);
  });

  test("ähnlicher Name: Trotzdem erstellen, kein Grund", async () => {
    renderCreateDialog({productName: "Tomatem"});
    await screen.findByText(SIMILAR_TITLE);

    expect(
      screen.getByRole("button", {name: "Trotzdem erstellen"}),
    ).toBeEnabled();
    expect(screen.queryByText(BLOCKED_REASON)).not.toBeInTheDocument();
  });

  test("nur eine Eigenschaft: Erstellen bleibt", async () => {
    renderCreateDialog({productName: "Tofu, vegan"});
    await screen.findByText("Eigenschaft im Namen");

    expect(screen.getByRole("button", {name: /^erstellen$/i})).toBeEnabled();
  });

  test("Eigenschaft widerspricht der Diät: Satz und Button, Erstellen bleibt", async () => {
    // Neue Produkte starten mit «ist Fleisch»
    renderCreateDialog({productName: "Tofu, vegan"});
    await screen.findByText("Eigenschaft im Namen");

    expect(
      screen.getByText(
        "«vegan» steht im Namen, die Produkteigenschaft ist aber «ist Fleisch».",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {name: "Auf «Vegan» setzen"}),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", {name: /^erstellen$/i})).toBeEnabled();
  });

  test("«Auf «Vegan» setzen» wählt Vegan, danach kein Widerspruch", async () => {
    renderCreateDialog({productName: "Tofu, vegan"});
    await screen.findByText("Eigenschaft im Namen");

    await userEvent.click(
      screen.getByRole("button", {name: "Auf «Vegan» setzen"}),
    );

    expect(screen.getByRole("radio", {name: /vegan/i})).toBeChecked();
    expect(
      screen.getByText(
        "«vegan» ist eine Eigenschaft. Prüfe, ob die Produkteigenschaft unten passt.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: "Auf «Vegan» setzen"}),
    ).not.toBeInTheDocument();
  });

  test("Diät von Hand auf Vegan: Widerspruch verschwindet", async () => {
    renderCreateDialog({productName: "Tofu, vegan"});
    await screen.findByText("Eigenschaft im Namen");

    await userEvent.click(screen.getByRole("radio", {name: /vegan/i}));

    expect(
      screen.queryByRole("button", {name: "Auf «Vegan» setzen"}),
    ).not.toBeInTheDocument();
  });

  test("nach dem Lösen wird das Produkt als Vegan erstellt", async () => {
    mockInsertProduct.mockResolvedValue({
      uid: "new-uid-3",
      name: "Tofu, vegan",
      department: {uid: "dept-1", name: "Gemüse"},
      shoppingUnit: "kg",
      dietProperties: {allergens: [], diet: Diet.Vegan},
      usable: true,
    });
    const {handleOk} = renderCreateDialog({productName: "Tofu, vegan"});
    await screen.findByText("Eigenschaft im Namen");

    await userEvent.click(
      screen.getByRole("button", {name: "Auf «Vegan» setzen"}),
    );
    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));
    await waitFor(() => expect(handleOk).toHaveBeenCalledTimes(1));

    expect(mockInsertProduct.mock.calls[0][0].dietProperties.diet).toBe(
      Diet.Vegan,
    );
  });

  test("ohne Hinweise: Erstellen", async () => {
    renderCreateDialog({productName: "Avocado"});
    await waitForCheck();

    expect(screen.getByRole("button", {name: /^erstellen$/i})).toBeEnabled();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  test("Hinweise ändern sich beim Tippen", async () => {
    renderCreateDialog({productName: "Avocado"});
    await waitForCheck();

    await typeName("Zimt, gemahlen");

    expect(screen.getByText("Zubereitung im Namen")).toBeInTheDocument();
    expect(
      screen.getByRole("button", {name: "Trotzdem erstellen"}),
    ).toBeInTheDocument();
  });

  test("Name auf «Zimt» ändern setzt das Feld, danach gesperrt", async () => {
    renderCreateDialog({productName: "Zimt, gemahlen"});
    await screen.findByText("Zubereitung im Namen");

    await userEvent.click(
      screen.getByRole("button", {name: "Name auf «Zimt» ändern"}),
    );

    expect(nameField()).toHaveValue("Zimt");
    expect(await screen.findByText(EXACT_TITLE)).toBeInTheDocument();
    expect(screen.getByRole("button", {name: /^erstellen$/i})).toBeDisabled();
  });

  test("«Tomaten verwenden» übernimmt das bestehende Produkt", async () => {
    const {handleChooseExisting} = renderCreateDialog({productName: "tomaten"});
    await screen.findByText(EXACT_TITLE);

    await userEvent.click(
      screen.getByRole("button", {name: "Tomaten verwenden"}),
    );

    expect(handleChooseExisting).toHaveBeenCalledTimes(1);
    expect(handleChooseExisting.mock.calls[0][0]).toBe(mockProducts[0]);
    expect(mockInsertProduct).not.toHaveBeenCalled();
  });

  test("Vorschlag aus der Liste übernimmt das bestehende Produkt", async () => {
    const {handleChooseExisting} = renderCreateDialog({productName: "Tomatem"});
    await screen.findByText(SIMILAR_TITLE);

    await userEvent.click(
      screen.getByRole("button", {name: "Tomaten verwenden"}),
    );

    expect(handleChooseExisting).toHaveBeenCalledWith(mockProducts[0]);
  });

  test("übergebene Materialien werden geprüft, nicht nachgeladen", async () => {
    renderCreateDialog({productName: "Alufolie", materials: [mockAlufolie]});

    expect(
      await screen.findByText("Das gibt es als Material"),
    ).toBeInTheDocument();
    expect(mockGetAllMaterials).not.toHaveBeenCalled();
  });

  test("während der Vorbereitung verhindert die alte Prüfung den gleichen Namen", async () => {
    mockNameCheckSourcesPending();
    renderCreateDialog({productName: "Tomaten"});

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    expect(
      screen.getByText(ERROR_PRODUCT_WITH_THIS_NAME_ALREADY_EXISTS),
    ).toBeInTheDocument();
    expect(mockInsertProduct).not.toHaveBeenCalled();
  });
});

/* ===================================================================
// ======================== Anlegen-Protokoll =========================
// =================================================================== */

/** Ein angelegtes Produkt, wie es insertProduct zurückgibt. */
const insertedTomatoes = {
  uid: "new-uid-2",
  name: "Tomatem",
  department: {uid: "dept-1", name: "Gemüse"},
  shoppingUnit: "kg",
  dietProperties: {allergens: [], diet: Diet.Meat},
  usable: true,
};

/** Wartet einen Makrotask ab, damit nicht abgewartete Promises fertig sind. */
const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Der Eintrag, der beim ersten Aufruf an logCreation ging. */
const loggedEntry = () => mockLogCreation.mock.calls[0][0];

/** Arten der protokollierten Hinweise. */
const loggedKinds = (): NameHintKind[] =>
  loggedEntry().hints.map((hint: {kind: NameHintKind}) => hint.kind);

describe("DialogProduct — Anlegen-Protokoll", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogCreation.mockResolvedValue(undefined);
    mockNameCheckSources();
  });

  test("Abbrechen ohne Hinweise schreibt einen Abbruch mit Herkunft und aktueller Regelversion", async () => {
    renderCreateDialog({productName: "Avocado"});
    await waitForCheck();

    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry()).toEqual({
      itemType: CreationItemType.PRODUCT,
      origin: CreationOrigin.RECIPE,
      enteredName: "Avocado",
      finalName: null,
      decision: CreationDecision.CANCELLED,
      hints: [],
      rulesVersion: MATCHING_RULES_VERSION,
      resultProductId: null,
      resultMaterialId: null,
      resultName: null,
    });
  });

  test("Vorschlag übernommen: suggestion_taken mit dem Hinweis samt Regel", async () => {
    // Erst nach dem Öffnen getippt: Der Hinweis stammt vom Abschluss
    renderCreateDialog({productName: "Avocado"});
    await waitForCheck();
    await typeName("Tomatem");

    await userEvent.click(
      screen.getByRole("button", {name: "Tomaten verwenden"}),
    );

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry()).toMatchObject({
      enteredName: "Avocado",
      finalName: null,
      decision: CreationDecision.SUGGESTION_TAKEN,
      resultProductId: "prod-1",
      resultMaterialId: null,
      resultName: "Tomaten",
    });
    expect(loggedEntry().hints).toEqual([
      {
        kind: NameHintKind.SIMILAR_PRODUCT,
        rule: MatchRule.TYPO,
        score: expect.any(Number),
        word: null,
        suggestions: [{id: "prod-1", name: "Tomaten", source: "product"}],
      },
    ]);
  });

  test("Trotzdem erstellen schreibt created mit den Hinweisen", async () => {
    mockInsertProduct.mockResolvedValue(insertedTomatoes);
    const {handleOk} = renderCreateDialog({productName: "Avocado"});
    await waitForCheck();
    await typeName("Tomatem");

    await userEvent.click(
      screen.getByRole("button", {name: "Trotzdem erstellen"}),
    );
    await waitFor(() => expect(handleOk).toHaveBeenCalledTimes(1));

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry()).toMatchObject({
      enteredName: "Avocado",
      finalName: "Tomatem",
      decision: CreationDecision.CREATED,
      resultProductId: "new-uid-2",
      resultName: "Tomatem",
      rulesVersion: MATCHING_RULES_VERSION,
    });
    expect(loggedKinds()).toEqual([NameHintKind.SIMILAR_PRODUCT]);
  });

  test("Hinweise beim Öffnen werden gemerkt, auch wenn der Name danach ändert", async () => {
    renderCreateDialog({productName: "Tomaten"});
    await screen.findByText(EXACT_TITLE);

    await typeName("Avocado");
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(loggedKinds()).toEqual([NameHintKind.EXACT_PRODUCT]);
    expect(loggedEntry().hints[0].rule).toBe(MatchRule.EXACT);
  });

  test("beim zweiten Öffnen werden die Öffnen-Hinweise wieder gemerkt", async () => {
    // Die Aufrufer lassen den Dialog gemountet und wechseln nur `dialogOpen`
    const dialogWith = (dialogOpen: boolean, productName: string) => (
      <DatabaseContext.Provider value={mockDatabase}>
        <DialogProduct
          dialogType={ProductDialog.CREATE}
          origin={CreationOrigin.RECIPE}
          productName={productName}
          productUid=""
          productDietProperties={{allergens: [], diet: Diet.Meat}}
          products={mockProducts as any}
          dialogOpen={dialogOpen}
          handleOk={vi.fn()}
          handleClose={vi.fn()}
          handleChooseExisting={vi.fn()}
          selectedDepartment={mockDepartment}
          selectedUnit={mockUnit}
          departments={[mockDepartment]}
          units={[mockUnit]}
          authUser={mockAuthUser}
        />
      </DatabaseContext.Provider>
    );
    const {rerender} = render(dialogWith(true, "Tomatem"));
    await screen.findByText(SIMILAR_TITLE);
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    rerender(dialogWith(false, "Tomatem"));
    rerender(dialogWith(true, "Tomaten"));
    await screen.findByText(EXACT_TITLE);
    await typeName("Avocado");
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(mockLogCreation).toHaveBeenCalledTimes(2);
    const secondEntry = mockLogCreation.mock.calls[1][0];
    expect(secondEntry.enteredName).toBe("Tomaten");
    expect(
      secondEntry.hints.map((hint: {kind: NameHintKind}) => hint.kind),
    ).toEqual([NameHintKind.EXACT_PRODUCT]);
  });

  test("Zwischenstände beim Tippen landen nicht im Protokoll", async () => {
    // Auf dem Weg zu «Zimt, gemahlen» steht kurz «Zimt» im Feld (gleicher Name)
    renderCreateDialog({productName: "Avocado"});
    await waitForCheck();

    await typeName("Zimt, gemahlen");
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(loggedKinds()).not.toContain(NameHintKind.EXACT_PRODUCT);
    expect(loggedKinds()).toContain(NameHintKind.DETAIL_WORD);
  });

  test("ESC schreibt einen Abbruch mit den sichtbaren Hinweisen", async () => {
    renderCreateDialog({productName: "Avocado"});
    await waitForCheck();
    await typeName("Tomatem");

    await userEvent.keyboard("{Escape}");

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry().decision).toBe(CreationDecision.CANCELLED);
    expect(loggedKinds()).toEqual([NameHintKind.SIMILAR_PRODUCT]);
  });

  test("Klick auf den Hintergrund schreibt nichts (Dialog bleibt offen)", async () => {
    const {handleClose} = renderCreateDialog({productName: "Avocado"});
    await waitForCheck();

    const dialogContainer = document.querySelector(".MuiDialog-container");
    expect(dialogContainer).not.toBeNull();
    await userEvent.click(dialogContainer as Element);

    expect(handleClose).not.toHaveBeenCalled();
    expect(mockLogCreation).not.toHaveBeenCalled();
  });

  test("Anlegen schlägt fehl: kein Eintrag, der Vorgang läuft weiter", async () => {
    mockInsertProduct.mockRejectedValue(new Error("insert failed"));
    renderCreateDialog({productName: "Avocado"});
    await waitForCheck();

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));
    await flushPromises();

    expect(mockLogCreation).not.toHaveBeenCalled();

    // Danach abbrechen: derselbe Vorgang wird als Abbruch geschrieben
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));
    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry()).toMatchObject({
      enteredName: "Avocado",
      decision: CreationDecision.CANCELLED,
    });
  });

  test("während der Vorbereitung: der Rückfall merkt sich den gleichen Namen", async () => {
    mockNameCheckSourcesPending();
    renderCreateDialog({productName: "Tomaten"});

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(loggedEntry().decision).toBe(CreationDecision.CANCELLED);
    expect(loggedKinds()).toEqual([NameHintKind.EXACT_PRODUCT]);
  });

  test("EDIT-Modus schreibt weder bei OK noch bei Abbrechen", async () => {
    renderEditDialog();
    await waitFor(() => screen.getByDisplayValue("Tomaten"));

    await userEvent.click(screen.getByRole("button", {name: /^ok$/i}));
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));
    await userEvent.keyboard("{Escape}");

    expect(mockLogCreation).not.toHaveBeenCalled();
  });
});
