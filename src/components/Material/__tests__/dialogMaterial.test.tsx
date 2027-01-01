/**
 * Unit-Tests fuer DialogMaterial im EDIT- und CREATE-Modus.
 *
 * Im CREATE-Modus wird database.materials.insertMaterial (Supabase) aufgerufen.
 * Im EDIT-Modus werden die geaenderten Werte per handleOk-Callback zurueckgegeben.
 * Die Tests pruefen: Vorausfuellen des Formulars, Validierung,
 * Callback-Verhalten, Checkbox- und Radio-Logik, die Hinweise zum Namen und
 * das Anlegen-Protokoll. Die Abgleich-Logik läuft echt; gemockt sind nur die
 * Lade-Methoden für Wortliste, Synonyme, Produkte und deaktivierte Einträge.
 */
import type {Mock} from "vitest";
import {TextEncoder, TextDecoder} from "util";
Object.assign(globalThis, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import * as Sentry from "@sentry/react";
import {DialogMaterial, MaterialDialog} from "../dialogMaterial";
import {createEmptyMaterial, Material, MaterialType} from "../material.types";
import {createEmptyProduct, Product} from "../../Product/product.types";
import AuthUser from "../../Session/authUser.class";
import {DatabaseContext} from "../../Database/DatabaseContext";
import {
  CreationDecision,
  CreationItemType,
  CreationOrigin,
} from "../../Product/CreationLog/creationLog.types";
import {NameHintKind} from "../../Product/Matching/nameHint.types";
import {
  ItemDeactivationReason,
  MATCHING_RULES_VERSION,
  MatchRule,
} from "../../Product/Matching/productMatching.types";
import {ERROR_MATERIAL_WITH_THIS_NAME_ALREADY_EXISTS} from "../../../constants/text/masterdata";
import {
  NAME_CHECK_BLOCKED_REASON,
  NAME_CHECK_PREPARING,
} from "../../../constants/text";
import {SAVED_RULES} from "../../Product/NameRules/__mocks__/nameRules.mock";
import {buildTestCheckBase} from "../../Product/NameCheck/__mocks__/checkBase.mock";
import {SharedNameCheck} from "../../Product/NameCheck/nameCheck.types";

/* ===================================================================
// ======================== Mocks =====================================
// =================================================================== */

// Auto-Mock: Alle Exports von @sentry/react werden zu vi.fn(),
// damit vi.spyOn auf nicht-konfigurierbare Properties funktioniert.
vi.mock("@sentry/react");

/**
 * Mock-DatabaseService mit insertMaterial- und logCreation-Stub sowie den
 * Lade-Methoden der Namensprüfung.
 */
const mockInsertMaterial = vi.fn();
const mockLogCreation = vi.fn().mockResolvedValue(undefined);
const mockGetAllNameWords = vi.fn();
const mockGetAllSynonyms = vi.fn();
const mockGetDeactivatedProducts = vi.fn();
const mockGetAllProducts = vi.fn();
const mockGetDeactivatedMaterials = vi.fn();
const mockGetAllMaterials = vi.fn();
const mockGetAllAliases = vi.fn();
const mockDatabase = {
  materials: {
    insertMaterial: mockInsertMaterial,
    getDeactivatedMaterials: mockGetDeactivatedMaterials,
    getAllMaterials: mockGetAllMaterials,
  },
  products: {
    getDeactivatedProducts: mockGetDeactivatedProducts,
    getAllProducts: mockGetAllProducts,
  },
  productNameWords: {getAllNameWords: mockGetAllNameWords},
  productSynonyms: {getAllSynonyms: mockGetAllSynonyms},
  itemAliases: {getAllAliases: mockGetAllAliases},
  itemCreationLogs: {logCreation: mockLogCreation},
} as any;

const mockAuthUser = {
  uid: "user-1",
  email: "admin@test.ch",
  roles: ["admin"],
} as AuthUser;

/* ===================================================================
// ======================== Test-Daten ================================
// =================================================================== */

const material = (uid: string, name: string): Material => ({
  ...createEmptyMaterial(),
  uid,
  name,
  type: MaterialType.usage,
  usable: true,
});

const product = (uid: string, name: string): Product => ({
  ...createEmptyProduct(),
  uid,
  name,
  usable: true,
});

const mockMaterials: Material[] = [
  material("mat-1", "Schwingbesen"),
  material("mat-2", "Alufolie"),
];

const mockProducts: Product[] = [
  product("prod-1", "Tomaten"),
  product("prod-2", "Zimt"),
];

/**
 * Lade-Methoden der Namensprüfung: Wortliste mit «vegan» (Eigenschaft) und
 * «gemahlen» (Zubereitung), keine deaktivierten Einträge.
 */
const mockNameCheckSources = () => {
  mockGetAllNameWords.mockResolvedValue(SAVED_RULES.nameWords);
  mockGetAllSynonyms.mockResolvedValue(SAVED_RULES.synonyms);
  mockGetDeactivatedProducts.mockResolvedValue([]);
  mockGetDeactivatedMaterials.mockResolvedValue([]);
  mockGetAllProducts.mockResolvedValue(mockProducts);
  mockGetAllMaterials.mockResolvedValue(mockMaterials);
  mockGetAllAliases.mockResolvedValue([]);
};

/** Lade-Methoden, die nie antworten: Die Prüfung bleibt in Vorbereitung. */
const mockNameCheckSourcesPending = () => {
  const neverResolves = () => new Promise(() => undefined);
  mockGetAllNameWords.mockImplementation(neverResolves);
  mockGetAllSynonyms.mockImplementation(neverResolves);
  mockGetDeactivatedProducts.mockImplementation(neverResolves);
  mockGetDeactivatedMaterials.mockImplementation(neverResolves);
  mockGetAllProducts.mockImplementation(neverResolves);
  mockGetAllMaterials.mockImplementation(neverResolves);
  mockGetAllAliases.mockImplementation(neverResolves);
};

beforeEach(() => {
  vi.clearAllMocks();
  mockLogCreation.mockResolvedValue(undefined);
  mockNameCheckSources();
});

/* ===================================================================
// ======================== Render-Helper =============================
// =================================================================== */

interface RenderEditOptions {
  dialogOpen?: boolean;
  materialName?: string;
  materialUid?: string;
  materialType?: MaterialType;
  materialUsable?: boolean;
  handleOk?: Mock;
  handleClose?: Mock;
}

/**
 * Rendert den DialogMaterial im EDIT-Modus mit konfigurierbaren Props.
 *
 * @param options - Optionale Konfiguration der Dialog-Props
 * @returns Objekt mit den Mock-Callbacks
 */
const renderEditDialog = (options: RenderEditOptions = {}) => {
  const {
    dialogOpen = true,
    materialName = "Schwingbesen",
    materialUid = "mat-1",
    materialType = MaterialType.usage,
    materialUsable = true,
    handleOk = vi.fn(),
    handleClose = vi.fn(),
  } = options;

  render(
    <DatabaseContext.Provider value={mockDatabase}>
      <DialogMaterial
        dialogType={MaterialDialog.EDIT}
        origin={CreationOrigin.MATERIALS_ADMIN}
        materialName={materialName}
        materialUid={materialUid}
        materialType={materialType}
        materialUsable={materialUsable}
        materials={mockMaterials}
        dialogOpen={dialogOpen}
        handleOk={handleOk}
        handleClose={handleClose}
        handleChooseExisting={vi.fn()}
        authUser={mockAuthUser}
      />
    </DatabaseContext.Provider>,
  );

  return {handleOk, handleClose};
};

interface RenderCreateOptions {
  dialogOpen?: boolean;
  materialName?: string;
  materialType?: MaterialType;
  materials?: Material[];
  products?: Product[];
  handleOk?: Mock;
  handleClose?: Mock;
  sharedNameCheck?: SharedNameCheck;
}

/**
 * Rendert den DialogMaterial im CREATE-Modus mit konfigurierbaren Props.
 * Ohne `products` lädt der Dialog sie selbst (wie aus der Materialliste).
 *
 * @param options - Optionale Konfiguration der Dialog-Props
 * @returns Objekt mit den Mock-Callbacks
 */
const renderCreateDialog = (options: RenderCreateOptions = {}) => {
  const {
    dialogOpen = true,
    materialName = "",
    materialType = MaterialType.usage,
    materials = mockMaterials,
    products,
    handleOk = vi.fn(),
    handleClose = vi.fn(),
    sharedNameCheck,
  } = options;
  const handleChooseExisting = vi.fn();

  render(
    <DatabaseContext.Provider value={mockDatabase}>
      <DialogMaterial
        dialogType={MaterialDialog.CREATE}
        origin={CreationOrigin.MATERIAL_LIST}
        materialName={materialName}
        materialUid=""
        materialType={materialType}
        materialUsable={true}
        materials={materials}
        products={products}
        sharedNameCheck={sharedNameCheck}
        dialogOpen={dialogOpen}
        handleOk={handleOk}
        handleClose={handleClose}
        handleChooseExisting={handleChooseExisting}
        authUser={mockAuthUser}
      />
    </DatabaseContext.Provider>,
  );

  return {handleOk, handleClose, handleChooseExisting};
};

/** Das Namensfeld im Dialog. */
const nameField = () => screen.getByRole("textbox", {name: /material/i});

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

const EXACT_TITLE = "Dieses Material gibt es schon";
const SIMILAR_TITLE = "Meinst du ein bestehendes Material?";
const OTHER_LIST_TITLE = "Das gibt es als Produkt";
const BLOCKED_REASON = NAME_CHECK_BLOCKED_REASON("material");
const EDIT_BLOCKED_REASON =
  "Du kannst das Material speichern, sobald du einen anderen Namen eingibst.";

/* ===================================================================
// ======================== Tests — EDIT ==============================
// =================================================================== */

describe("DialogMaterial — EDIT", () => {
  test("«Nutzbar» abwählen fragt nach dem Grund; Speichern gibt die Deaktivierung zurück", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk});
    await screen.findByDisplayValue("Schwingbesen");

    await userEvent.click(screen.getByRole("checkbox", {name: "Nutzbar"}));
    await userEvent.click(screen.getByRole("radio", {name: "Kein Produkt"}));
    await userEvent.click(
      screen.getByRole("combobox", {name: "Ersatz-Material (optional)"}),
    );
    await userEvent.click(
      await screen.findByRole("option", {name: "Alufolie"}),
    );
    await userEvent.click(screen.getByRole("button", {name: "Deaktivieren"}));
    await userEvent.click(
      await screen.findByRole("button", {name: /speichern/i}),
    );

    expect(handleOk).toHaveBeenCalledWith(
      expect.objectContaining({
        usable: false,
        deactivation: {
          reason: ItemDeactivationReason.NOT_A_PRODUCT,
          note: null,
          replacementUid: "mat-2",
        },
      }),
    );
  });

  test("Wird mit vorausgefuellten Werten geoeffnet", async () => {
    renderEditDialog();

    await waitFor(() => {
      expect(screen.getByDisplayValue("Schwingbesen")).toBeInTheDocument();
    });

    // Korrekte Radio-Auswahl (usage)
    const usageRadio = screen.getByRole("radio", {name: /gebrauchsmaterial/i});
    expect(usageRadio).toBeChecked();

    // Checkbox "Nutzbar" ist angehakt
    expect(screen.getByRole("checkbox", {name: /nutzbar/i})).toBeChecked();
  });

  test("OK gibt das geaenderte Material zurueck", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk});

    const nameInput = await waitFor(() =>
      screen.getByDisplayValue("Schwingbesen"),
    );
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Backform");

    await userEvent.click(screen.getByRole("button", {name: /speichern/i}));

    expect(handleOk).toHaveBeenCalledTimes(1);
    const calledWith = handleOk.mock.calls[0][0];
    expect(calledWith.uid).toBe("mat-1");
    expect(calledWith.name).toBe("Backform");
    expect(calledWith.type).toBe(MaterialType.usage);
    expect(calledWith.usable).toBe(true);
  });

  test("Abbrechen schliesst Dialog ohne Callback", async () => {
    const handleOk = vi.fn();
    const handleClose = vi.fn();
    renderEditDialog({handleOk, handleClose});

    await waitFor(() => screen.getByDisplayValue("Schwingbesen"));
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(handleOk).not.toHaveBeenCalled();
  });

  test("Validierung: leerer Name zeigt Fehlermeldung", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk});

    const nameInput = await waitFor(() =>
      screen.getByDisplayValue("Schwingbesen"),
    );
    await userEvent.clear(nameInput);

    await userEvent.click(screen.getByRole("button", {name: /speichern/i}));

    expect(screen.getByText("Bitte Materialname eingeben")).toBeInTheDocument();
    expect(handleOk).not.toHaveBeenCalled();
  });

  test("Validierung: kein Typ zeigt Fehlermeldung", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk, materialType: MaterialType.none});

    await waitFor(() => screen.getByDisplayValue("Schwingbesen"));

    await userEvent.click(screen.getByRole("button", {name: /speichern/i}));

    expect(screen.getByText("Bitte Materialtyp wählen")).toBeInTheDocument();
    expect(handleOk).not.toHaveBeenCalled();
  });

  test("Usable-Checkbox aendert Wert", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk, materialUsable: true});

    await waitFor(() => screen.getByDisplayValue("Schwingbesen"));

    const usableCheckbox = screen.getByRole("checkbox", {name: /nutzbar/i});
    await userEvent.click(usableCheckbox); // abwählen
    // Abwählen fragt zuerst nach dem Grund
    await userEvent.click(screen.getByRole("radio", {name: "Anderes"}));
    await userEvent.click(screen.getByRole("button", {name: "Deaktivieren"}));

    await userEvent.click(
      await screen.findByRole("button", {name: /speichern/i}),
    );

    expect(handleOk).toHaveBeenCalledTimes(1);
    expect(handleOk.mock.calls[0][0].usable).toBe(false);
  });

  test("eigener Name blockiert nicht: kein Hinweis, Speichern frei", async () => {
    // «Schwingbesen» gibt es schon; beim Bearbeiten ist das das Material selbst
    renderEditDialog();
    await waitForCheck();

    expect(mockGetAllNameWords).toHaveBeenCalled();
    expect(screen.queryByText(EXACT_TITLE)).not.toBeInTheDocument();
    expect(screen.getByRole("button", {name: /speichern/i})).toBeEnabled();
  });

  test("Name eines anderen Materials: Speichern gesperrt, Grund, kein Verwenden", async () => {
    const handleOk = vi.fn();
    renderEditDialog({handleOk});
    await waitForCheck();

    await typeName("Alufolie");

    expect(screen.getByText(EXACT_TITLE)).toBeInTheDocument();
    const saveButton = screen.getByRole("button", {name: /speichern/i});
    expect(saveButton).toBeDisabled();
    expect(saveButton).toHaveAccessibleDescription(EDIT_BLOCKED_REASON);
    expect(
      screen.queryByRole("button", {name: "Alufolie verwenden"}),
    ).not.toBeInTheDocument();
    expect(handleOk).not.toHaveBeenCalled();
  });

  test("andere Hinweise erscheinen beim Bearbeiten nicht", async () => {
    renderEditDialog();
    await waitForCheck();

    // Beim Anlegen gäbe das «Meinst du ein bestehendes Material?»
    await typeName("Alufolij");

    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(screen.getByRole("button", {name: /speichern/i})).toBeEnabled();
  });

  test("während der Vorbereitung verhindert der Rückfall den Namen eines anderen Materials", async () => {
    mockNameCheckSourcesPending();
    const handleOk = vi.fn();
    renderEditDialog({handleOk});
    await waitFor(() => screen.getByDisplayValue("Schwingbesen"));

    await typeName("Alufolie");
    await userEvent.click(screen.getByRole("button", {name: /speichern/i}));

    expect(
      screen.getByText(ERROR_MATERIAL_WITH_THIS_NAME_ALREADY_EXISTS),
    ).toBeInTheDocument();
    expect(handleOk).not.toHaveBeenCalled();
  });

  test("während der Vorbereitung: der eigene Name geht durch", async () => {
    mockNameCheckSourcesPending();
    const handleOk = vi.fn();
    renderEditDialog({handleOk});
    await waitFor(() => screen.getByDisplayValue("Schwingbesen"));

    await userEvent.click(screen.getByRole("button", {name: /speichern/i}));

    expect(handleOk).toHaveBeenCalledTimes(1);
  });
});

/* ===================================================================
// ======================== Tests — CREATE ============================
// =================================================================== */

describe("DialogMaterial — CREATE", () => {
  test("mit der Prüfung der Seite: Hinweise sofort, nichts selbst geladen", async () => {
    renderCreateDialog({
      materialName: "Alufolie",
      sharedNameCheck: {
        checkBase: buildTestCheckBase(mockProducts, mockMaterials),
      },
    });

    expect(screen.getByText(EXACT_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(NAME_CHECK_PREPARING)).not.toBeInTheDocument();
    await waitFor(() => expect(mockGetAllNameWords).not.toHaveBeenCalled());
    expect(mockGetAllProducts).not.toHaveBeenCalled();
  });

  test("Wird mit vorausgefuelltem Namen geoeffnet", async () => {
    renderCreateDialog({materialName: "Pfanne"});

    await waitFor(() => {
      expect(screen.getByDisplayValue("Pfanne")).toBeInTheDocument();
    });
  });

  test("gleicher Name inzwischen angelegt: Hinweis am Namen, kein Sentry", async () => {
    mockInsertMaterial.mockRejectedValueOnce({
      code: "23505",
      details: "Key (normalize_name(name))=(pfanne) already exists.",
      hint: null,
      message:
        'duplicate key value violates unique constraint "materials_name_normalized_key"',
    });
    const handleOk = vi.fn();
    renderCreateDialog({materialName: "Pfanne", handleOk});
    await waitForCheck();
    await userEvent.click(
      screen.getByRole("radio", {name: /verbrauchsmaterial/i}),
    );

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    expect(
      await screen.findByText(
        "Ein Material mit diesem Namen wurde gerade angelegt. Lade die Seite neu und wähle es aus der Liste.",
      ),
    ).toBeInTheDocument();
    expect(handleOk).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("Erfolgreiches Anlegen ruft insertMaterial und handleOk auf", async () => {
    const handleOk = vi.fn();
    const domainResult = {
      uid: "new-mat-99",
      name: "Pfanne",
      type: MaterialType.consumable,
      usable: true,
    };
    mockInsertMaterial.mockResolvedValueOnce(domainResult);

    renderCreateDialog({materialName: "Pfanne", handleOk});
    await waitForCheck();

    // Typ wählen (consumable)
    const consumableRadio = screen.getByRole("radio", {
      name: /verbrauchsmaterial/i,
    });
    await userEvent.click(consumableRadio);

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    await waitFor(() => {
      expect(mockInsertMaterial).toHaveBeenCalledTimes(1);
    });

    const insertArg = mockInsertMaterial.mock.calls[0][0];
    expect(insertArg.name).toBe("Pfanne");
    expect(insertArg.type).toBe(MaterialType.consumable);
    expect(insertArg.usable).toBe(true);
    expect(mockInsertMaterial.mock.calls[0][1]).toBe(mockAuthUser);

    await waitFor(() => expect(handleOk).toHaveBeenCalledTimes(1));
    const calledWith = handleOk.mock.calls[0][0];
    expect(calledWith.uid).toBe("new-mat-99");
    expect(calledWith.name).toBe("Pfanne");
    expect(calledWith.type).toBe(MaterialType.consumable);
  });

  test("Abbrechen schliesst Dialog ohne DB-Aufruf", async () => {
    const handleOk = vi.fn();
    const handleClose = vi.fn();
    renderCreateDialog({handleOk, handleClose, materialName: "Pfanne"});

    await waitFor(() => screen.getByDisplayValue("Pfanne"));
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(mockInsertMaterial).not.toHaveBeenCalled();
  });

  test("Validierung: leerer Name verhindert DB-Aufruf", async () => {
    renderCreateDialog({materialName: ""});

    // Typ wählen, damit nur der Name fehlt
    const usageRadio = screen.getByRole("radio", {name: /gebrauchsmaterial/i});
    await userEvent.click(usageRadio);

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    expect(screen.getByText("Bitte Materialname eingeben")).toBeInTheDocument();
    expect(mockInsertMaterial).not.toHaveBeenCalled();
  });

  test("Validierung: kein Typ verhindert DB-Aufruf", async () => {
    renderCreateDialog({
      materialName: "Pfanne",
      materialType: MaterialType.none,
    });
    await waitForCheck();

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    expect(screen.getByText("Bitte Materialtyp wählen")).toBeInTheDocument();
    expect(mockInsertMaterial).not.toHaveBeenCalled();
  });

  test("insertMaterial-Fehler fuehrt nicht zum Absturz", async () => {
    const handleOk = vi.fn();
    mockInsertMaterial.mockRejectedValueOnce(new Error("DB-Fehler"));
    const sentrySpy = vi
      .spyOn(Sentry, "captureException")
      .mockImplementation(() => "");

    renderCreateDialog({materialName: "Pfanne", handleOk});
    await waitForCheck();

    const usageRadio = screen.getByRole("radio", {name: /gebrauchsmaterial/i});
    await userEvent.click(usageRadio);

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    // Kein Absturz, handleOk wird nicht aufgerufen
    await waitFor(() => expect(mockInsertMaterial).toHaveBeenCalledTimes(1));
    expect(handleOk).not.toHaveBeenCalled();
    expect(sentrySpy).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(
        "Das Material konnte nicht angelegt werden. Prüfe deine Internetverbindung und versuche es nochmals.",
      ),
    ).toBeInTheDocument();

    sentrySpy.mockRestore();
  });

  test("zeigt beim Öffnen den Ladetext, danach die Hinweise", async () => {
    renderCreateDialog({materialName: "Schwingbesen"});

    expect(screen.getByText(NAME_CHECK_PREPARING)).toBeInTheDocument();
    expect(await screen.findByText(EXACT_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(NAME_CHECK_PREPARING)).not.toBeInTheDocument();
  });

  test("gleicher Name: Erstellen gesperrt, Grund daneben", async () => {
    renderCreateDialog({materialName: "Schwingbesen"});
    await screen.findByText(EXACT_TITLE);

    const createButton = screen.getByRole("button", {name: /^erstellen$/i});
    expect(createButton).toBeDisabled();
    expect(screen.getByText(BLOCKED_REASON)).toBeInTheDocument();
    expect(createButton).toHaveAccessibleDescription(BLOCKED_REASON);
  });

  test("ähnlicher Name: Trotzdem erstellen, kein Grund", async () => {
    renderCreateDialog({materialName: "Schwingbesem"});
    await screen.findByText(SIMILAR_TITLE);

    expect(
      screen.getByRole("button", {name: "Trotzdem erstellen"}),
    ).toBeEnabled();
    expect(screen.queryByText(BLOCKED_REASON)).not.toBeInTheDocument();
  });

  test("Name eines Produkts: Hinweis, aber nicht gesperrt", async () => {
    renderCreateDialog({materialName: "Zimt", products: mockProducts});
    await screen.findByText(OTHER_LIST_TITLE);

    expect(
      screen.getByRole("button", {name: "Trotzdem erstellen"}),
    ).toBeEnabled();
    expect(screen.queryByText(BLOCKED_REASON)).not.toBeInTheDocument();
  });

  test("Eigenschaft im Namen wird ausgeblendet: Erstellen bleibt", async () => {
    renderCreateDialog({materialName: "Becher, vegan"});
    await waitForCheck();

    expect(screen.queryByText("Eigenschaft im Namen")).not.toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(screen.getByRole("button", {name: /^erstellen$/i})).toBeEnabled();
  });

  test("ohne Hinweise: Erstellen", async () => {
    renderCreateDialog({materialName: "Pfanne"});
    await waitForCheck();

    expect(screen.getByRole("button", {name: /^erstellen$/i})).toBeEnabled();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  test("Hinweise ändern sich beim Tippen", async () => {
    renderCreateDialog({materialName: "Pfanne"});
    await waitForCheck();

    await typeName("Schwingbesen");

    expect(screen.getByText(EXACT_TITLE)).toBeInTheDocument();
    expect(screen.getByRole("button", {name: /^erstellen$/i})).toBeDisabled();
  });

  test("Name ohne Zubereitung übernehmen setzt das Feld, danach gesperrt", async () => {
    renderCreateDialog({materialName: "Alufolie, gemahlen"});
    await screen.findByText("Zubereitung im Namen");

    await userEvent.click(
      screen.getByRole("button", {name: "Name auf «Alufolie» ändern"}),
    );

    expect(nameField()).toHaveValue("Alufolie");
    expect(await screen.findByText(EXACT_TITLE)).toBeInTheDocument();
    expect(screen.getByRole("button", {name: /^erstellen$/i})).toBeDisabled();
  });

  test("«Schwingbesen verwenden» übernimmt das bestehende Material", async () => {
    const {handleChooseExisting, handleOk} = renderCreateDialog({
      materialName: "schwingbesen",
    });
    await screen.findByText(EXACT_TITLE);

    await userEvent.click(
      screen.getByRole("button", {name: "Schwingbesen verwenden"}),
    );

    expect(handleChooseExisting).toHaveBeenCalledTimes(1);
    expect(handleChooseExisting.mock.calls[0][0]).toBe(mockMaterials[0]);
    expect(handleOk).not.toHaveBeenCalled();
    expect(mockInsertMaterial).not.toHaveBeenCalled();
  });

  test("Vorschlag aus der Liste übernimmt das bestehende Material", async () => {
    const {handleChooseExisting} = renderCreateDialog({
      materialName: "Schwingbesem",
    });
    await screen.findByText(SIMILAR_TITLE);

    await userEvent.click(
      screen.getByRole("button", {name: "Schwingbesen verwenden"}),
    );

    expect(handleChooseExisting).toHaveBeenCalledWith(mockMaterials[0]);
  });

  test("ohne übergebene Produkte lädt der Dialog sie für die Prüfung", async () => {
    renderCreateDialog({materialName: "Zimt"});

    expect(await screen.findByText(OTHER_LIST_TITLE)).toBeInTheDocument();
    expect(mockGetAllProducts).toHaveBeenCalled();
  });

  test("übergebene Produkte werden geprüft, nicht nachgeladen", async () => {
    renderCreateDialog({materialName: "Zimt", products: mockProducts});

    expect(await screen.findByText(OTHER_LIST_TITLE)).toBeInTheDocument();
    expect(mockGetAllProducts).not.toHaveBeenCalled();
  });

  test("während der Vorbereitung verhindert die alte Prüfung den gleichen Namen", async () => {
    mockNameCheckSourcesPending();
    renderCreateDialog({materialName: "Schwingbesen"});
    await waitFor(() => screen.getByDisplayValue("Schwingbesen"));

    await userEvent.click(screen.getByRole("button", {name: /^erstellen$/i}));

    expect(
      screen.getByText(ERROR_MATERIAL_WITH_THIS_NAME_ALREADY_EXISTS),
    ).toBeInTheDocument();
    expect(mockInsertMaterial).not.toHaveBeenCalled();
  });
});

/* ===================================================================
// ======================== Anlegen-Protokoll =========================
// =================================================================== */

/** Ein angelegtes Material, wie es insertMaterial zurückgibt. */
const insertedPan = {
  uid: "new-mat-99",
  name: "Pfanne",
  type: MaterialType.usage,
  usable: true,
  qaChecked: false,
  qaCheckedAt: null,
};

/** Wartet einen Makrotask ab, damit nicht abgewartete Promises fertig sind. */
const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Der Eintrag, der beim ersten Aufruf an logCreation ging. */
const loggedEntry = () => mockLogCreation.mock.calls[0][0];

/** Arten der protokollierten Hinweise. */
const loggedKinds = (): NameHintKind[] =>
  loggedEntry().hints.map((hint: {kind: NameHintKind}) => hint.kind);

/** Wählt den Typ und klickt auf den Hauptbutton (auch «Trotzdem erstellen»). */
const submitAsUsageMaterial = async () => {
  await userEvent.click(
    screen.getByRole("radio", {name: /gebrauchsmaterial/i}),
  );
  await userEvent.click(screen.getByRole("button", {name: /erstellen$/i}));
};

describe("DialogMaterial — Anlegen-Protokoll", () => {
  test("Abbrechen ohne Hinweise schreibt einen Abbruch mit Herkunft und aktueller Regelversion", async () => {
    renderCreateDialog({materialName: "Pfanne"});
    await waitForCheck();

    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry()).toEqual({
      itemType: CreationItemType.MATERIAL,
      origin: CreationOrigin.MATERIAL_LIST,
      enteredName: "Pfanne",
      finalName: null,
      decision: CreationDecision.CANCELLED,
      hints: [],
      rulesVersion: MATCHING_RULES_VERSION,
      resultProductId: null,
      resultMaterialId: null,
      resultName: null,
    });
  });

  test("Anlegen schreibt created mit dem neuen Material", async () => {
    mockInsertMaterial.mockResolvedValueOnce(insertedPan);
    const {handleOk} = renderCreateDialog({materialName: "Pfanne"});
    await waitForCheck();

    await submitAsUsageMaterial();
    await waitFor(() => expect(handleOk).toHaveBeenCalledTimes(1));

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry()).toMatchObject({
      itemType: CreationItemType.MATERIAL,
      enteredName: "Pfanne",
      finalName: "Pfanne",
      decision: CreationDecision.CREATED,
      hints: [],
      resultProductId: null,
      resultMaterialId: "new-mat-99",
      resultName: "Pfanne",
    });
  });

  test("Vorschlag übernommen: suggestion_taken mit dem Hinweis samt Regel", async () => {
    // Erst nach dem Öffnen getippt: Der Hinweis stammt vom Abschluss
    renderCreateDialog({materialName: "Pfanne"});
    await waitForCheck();
    await typeName("Schwingbesem");

    await userEvent.click(
      screen.getByRole("button", {name: "Schwingbesen verwenden"}),
    );

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry()).toMatchObject({
      itemType: CreationItemType.MATERIAL,
      enteredName: "Pfanne",
      finalName: null,
      decision: CreationDecision.SUGGESTION_TAKEN,
      resultProductId: null,
      resultMaterialId: "mat-1",
      resultName: "Schwingbesen",
    });
    expect(loggedEntry().hints).toEqual([
      {
        kind: NameHintKind.SIMILAR_PRODUCT,
        rule: MatchRule.TYPO,
        score: expect.any(Number),
        word: null,
        suggestions: [{id: "mat-1", name: "Schwingbesen", source: "material"}],
      },
    ]);
  });

  test("Trotzdem erstellen schreibt created mit den Hinweisen", async () => {
    mockInsertMaterial.mockResolvedValueOnce({...insertedPan, name: "Zimt"});
    const {handleOk} = renderCreateDialog({materialName: "Pfanne"});
    await waitForCheck();
    await typeName("Zimt");

    await submitAsUsageMaterial();
    await waitFor(() => expect(handleOk).toHaveBeenCalledTimes(1));

    expect(loggedEntry()).toMatchObject({
      enteredName: "Pfanne",
      finalName: "Zimt",
      decision: CreationDecision.CREATED,
      rulesVersion: MATCHING_RULES_VERSION,
    });
    expect(loggedKinds()).toEqual([NameHintKind.OTHER_LIST]);
  });

  test("Hinweise beim Öffnen werden gemerkt, auch wenn der Name danach ändert", async () => {
    renderCreateDialog({materialName: "Schwingbesen"});
    await screen.findByText(EXACT_TITLE);

    await typeName("Pfanne");
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(loggedKinds()).toEqual([NameHintKind.EXACT_PRODUCT]);
    expect(loggedEntry().hints[0].rule).toBe(MatchRule.EXACT);
  });

  test("beim zweiten Öffnen werden die Öffnen-Hinweise wieder gemerkt", async () => {
    // Die Aufrufer lassen den Dialog gemountet und wechseln nur `dialogOpen`
    const dialogWith = (dialogOpen: boolean, materialName: string) => (
      <DatabaseContext.Provider value={mockDatabase}>
        <DialogMaterial
          dialogType={MaterialDialog.CREATE}
          origin={CreationOrigin.MATERIAL_LIST}
          materialName={materialName}
          materialUid=""
          materialType={MaterialType.usage}
          materialUsable={true}
          materials={mockMaterials}
          dialogOpen={dialogOpen}
          handleOk={vi.fn()}
          handleClose={vi.fn()}
          handleChooseExisting={vi.fn()}
          authUser={mockAuthUser}
        />
      </DatabaseContext.Provider>
    );
    const {rerender} = render(dialogWith(true, "Schwingbesem"));
    await screen.findByText(SIMILAR_TITLE);
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    rerender(dialogWith(false, "Schwingbesem"));
    rerender(dialogWith(true, "Schwingbesen"));
    await screen.findByText(EXACT_TITLE);
    await typeName("Pfanne");
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(mockLogCreation).toHaveBeenCalledTimes(2);
    const secondEntry = mockLogCreation.mock.calls[1][0];
    expect(secondEntry.enteredName).toBe("Schwingbesen");
    expect(
      secondEntry.hints.map((hint: {kind: NameHintKind}) => hint.kind),
    ).toEqual([NameHintKind.EXACT_PRODUCT]);
  });

  test("ESC schreibt einen Abbruch mit den sichtbaren Hinweisen", async () => {
    renderCreateDialog({materialName: "Pfanne"});
    await waitForCheck();
    await typeName("Schwingbesem");

    await userEvent.keyboard("{Escape}");

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry().decision).toBe(CreationDecision.CANCELLED);
    expect(loggedKinds()).toEqual([NameHintKind.SIMILAR_PRODUCT]);
  });

  test("Klick auf den Hintergrund schreibt nichts (Dialog bleibt offen)", async () => {
    const {handleClose} = renderCreateDialog({materialName: "Pfanne"});
    await waitForCheck();

    const dialogContainer = document.querySelector(".MuiDialog-container");
    expect(dialogContainer).not.toBeNull();
    await userEvent.click(dialogContainer as Element);

    expect(handleClose).not.toHaveBeenCalled();
    expect(mockLogCreation).not.toHaveBeenCalled();
  });

  test("Anlegen schlägt fehl: kein Eintrag, der Vorgang läuft weiter", async () => {
    mockInsertMaterial.mockRejectedValueOnce(new Error("insert failed"));
    renderCreateDialog({materialName: "Pfanne"});
    await waitForCheck();

    await submitAsUsageMaterial();
    await flushPromises();

    expect(mockLogCreation).not.toHaveBeenCalled();

    // Danach abbrechen: derselbe Vorgang wird als Abbruch geschrieben
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));
    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry()).toMatchObject({
      enteredName: "Pfanne",
      decision: CreationDecision.CANCELLED,
    });
  });

  test("während der Vorbereitung: der Rückfall merkt sich den gleichen Namen", async () => {
    mockNameCheckSourcesPending();
    renderCreateDialog({materialName: "Schwingbesen"});
    await waitFor(() => screen.getByDisplayValue("Schwingbesen"));

    await submitAsUsageMaterial();
    expect(
      screen.getByText(ERROR_MATERIAL_WITH_THIS_NAME_ALREADY_EXISTS),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));

    expect(mockLogCreation).toHaveBeenCalledTimes(1);
    expect(loggedEntry().decision).toBe(CreationDecision.CANCELLED);
    expect(loggedEntry().hints).toEqual([
      {
        kind: NameHintKind.EXACT_PRODUCT,
        rule: null,
        score: null,
        word: null,
        suggestions: [{id: "mat-1", name: "Schwingbesen", source: "material"}],
      },
    ]);
  });

  test("EDIT-Modus schreibt weder bei Speichern noch bei Abbrechen oder ESC", async () => {
    renderEditDialog();
    await waitFor(() => screen.getByDisplayValue("Schwingbesen"));

    await userEvent.click(screen.getByRole("button", {name: /speichern/i}));
    await userEvent.click(screen.getByRole("button", {name: /abbrechen/i}));
    await userEvent.keyboard("{Escape}");

    expect(mockLogCreation).not.toHaveBeenCalled();
  });
});
