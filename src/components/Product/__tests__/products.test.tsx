/**
 * Unit-Tests fuer ProductsPage.
 *
 * Testet die Produkte-Seite: initiales Laden, Anzeige der Produkte,
 * Bearbeitungsmodus, selektives Speichern und Fehlerbehandlung.
 */
// Polyfill fuer jsdom (react-router benoetigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {MemoryRouter} from "react-router";

import {ProductsPage} from "../products";
import {DatabaseContext} from "../../Database/DatabaseContext";
import {SAVED_RULES} from "../NameRules/__mocks__/nameRules.mock";
import {SIMILAR_PAIRS_FOUND} from "../../../constants/text/productQa";

/* ===================================================================
// ======================== Mock-Setup ================================
// =================================================================== */

/** Mock: useAuthUser — gibt einen Benutzer mit communityLeader- und Admin-Rolle zurueck */
const mockAuthUser = {
  uid: "auth-uuid-123",
  email: "admin@chuchipirat.ch",
  roles: ["communityLeader", "admin"],
};
vi.mock("../../Session/authUserContext", () => ({
  useAuthUser: () => mockAuthUser,
}));

/** Mock: useCustomDialog — simuliert den Bestaetigungsdialog */
const mockCustomDialog = vi.fn();
vi.mock("../../Shared/customDialogContext", async () => ({
  ...(await vi.importActual<typeof import("../../Shared/customDialogContext")>(
    "../../Shared/customDialogContext",
  )),
  useCustomDialog: () => ({customDialog: mockCustomDialog}),
}));

/** Mock: trackEvent — zeichnet gesendete Analytics-Events auf */
const mockTrackEvent = vi.fn();
vi.mock("../../Analytics/analyticsService", async () => ({
  ...(await vi.importActual<typeof import("../../Analytics/analyticsService")>(
    "../../Analytics/analyticsService",
  )),
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}));

/** Mock: ImageRepository */
vi.mock("../../../constants/imageRepository", () => ({
  ImageRepository: {
    getEnvironmentRelatedPicture: () => ({SIGN_IN_HEADER: "test-image.png"}),
  },
}));

/** Mock: @mui/x-data-grid — DataGrid rendert nicht korrekt in jsdom */
vi.mock("@mui/x-data-grid", () => ({
  DataGrid: ({rows, columnVisibilityModel}: any) => (
    <div
      data-testid="mock-data-grid"
      data-uid-visible={String(columnVisibilityModel?.uid)}
    >
      {rows?.map((row: any) => (
        <div key={row.uid} data-testid={`row-${row.uid}`}>
          {row.name}
        </div>
      ))}
    </div>
  ),
  gridClasses: {
    main: "main",
    columnHeaders: "columnHeaders",
    virtualScroller: "virtualScroller",
  },
}));
vi.mock("@mui/x-data-grid/locales", () => ({
  deDE: {components: {MuiDataGrid: {defaultProps: {localeText: {}}}}},
}));

/** Mock: ProductRepository-Methoden */
const mockGetAllProducts = vi.fn();
const mockUpdateProduct = vi.fn();
const mockGetAllDepartments = vi.fn();
const mockGetAllUnits = vi.fn();
const mockGetAllNameWords = vi.fn();
const mockGetAllSynonyms = vi.fn();
const mockGetDuplicateDismissals = vi.fn();
const mockDismissDuplicatePair = vi.fn();

/** Mock-DatabaseService */
const mockDatabase = {
  products: {
    getAllProducts: mockGetAllProducts,
    updateProduct: mockUpdateProduct,
  },
  departments: {
    getAllDepartments: mockGetAllDepartments,
  },
  units: {
    getAllUnits: mockGetAllUnits,
  },
  productNameWords: {
    getAllNameWords: mockGetAllNameWords,
  },
  productSynonyms: {
    getAllSynonyms: mockGetAllSynonyms,
  },
  adminOps: {
    getDuplicateDismissals: mockGetDuplicateDismissals,
    dismissDuplicatePair: mockDismissDuplicatePair,
  },
} as any;

/** Testdaten: Produkte */
const mockProducts = [
  {
    uid: "prod-1",
    name: "Tomaten",
    department: {uid: "dept-1", name: "Gemuese"},
    shoppingUnit: "kg",
    dietProperties: {allergens: [], diet: 3},
    usable: true,
  },
  {
    uid: "prod-2",
    name: "Milch",
    department: {uid: "dept-2", name: "Milchprodukte"},
    shoppingUnit: "l",
    dietProperties: {allergens: [1], diet: 2},
    usable: true,
  },
];

/** Produkte für die Duplikat-Suche: ein Tippfehler, ein Synonym, ein deaktiviertes. */
const productsWithDuplicates = [
  ...mockProducts,
  {...mockProducts[0], uid: "prod-3", name: "Tomatem"},
  {...mockProducts[0], uid: "prod-4", name: "Karotten"},
  {...mockProducts[0], uid: "prod-5", name: "Rüebli"},
  {...mockProducts[0], uid: "prod-6", name: "Milk", usable: false},
];

/* ===================================================================
// ======================== Render-Helper =============================
// =================================================================== */

/**
 * Rendert die ProductsPage mit allen noetigen Providern.
 */
const renderProductsPage = () => {
  return render(
    <MemoryRouter initialEntries={["/products"]}>
      <DatabaseContext.Provider value={mockDatabase}>
        <ProductsPage />
      </DatabaseContext.Provider>
    </MemoryRouter>,
  );
};

/* ===================================================================
// ======================== Tests =====================================
// =================================================================== */

beforeEach(() => {
  vi.clearAllMocks();
  mockGetAllProducts.mockResolvedValue(mockProducts);
  mockUpdateProduct.mockResolvedValue(mockProducts[0]);
  mockGetAllDepartments.mockResolvedValue([
    {uid: "dept-1", name: "Gemuese"},
    {uid: "dept-2", name: "Milchprodukte"},
  ]);
  mockGetAllNameWords.mockResolvedValue(SAVED_RULES.nameWords);
  mockGetAllSynonyms.mockResolvedValue(SAVED_RULES.synonyms);
  mockGetDuplicateDismissals.mockResolvedValue([]);
  mockDismissDuplicatePair.mockResolvedValue(undefined);
  mockGetAllUnits.mockResolvedValue([
    {uid: "unit-1", key: "kg", name: "Kilogramm", dimension: 1},
    {uid: "unit-2", key: "l", name: "Liter", dimension: 2},
  ]);
});

describe("ProductsPage", () => {
  describe("Erfolglose Suche (Analytics)", () => {
    test("meldet den Begriff beim Verlassen des Suchfelds, nicht beim Tippen", async () => {
      renderProductsPage();
      await screen.findByText("Tomaten");

      const searchField = screen.getByPlaceholderText("Suche...");
      fireEvent.change(searchField, {target: {value: "xy"}});
      fireEvent.change(searchField, {target: {value: "xyz"}});
      expect(mockTrackEvent).not.toHaveBeenCalled();

      fireEvent.blur(searchField);
      expect(mockTrackEvent.mock.calls).toEqual([
        ["search_no_results", {source: "product", searchTerm: "xyz"}],
      ]);
    });
  });

  describe("UID", () => {
    const FIRST_UID = "3f2a9c41-7d5e-4b7a-9c1d-0e8f6a2b4c5d";
    const SECOND_UID = "b81d04e7-1c2f-4f60-8a3b-5d9c7e6f1a20";

    beforeEach(() => {
      mockGetAllProducts.mockResolvedValue([
        {...mockProducts[0], uid: FIRST_UID},
        {...mockProducts[1], uid: SECOND_UID},
      ]);
    });

    test("die Spalte ist sichtbar", async () => {
      renderProductsPage();
      await screen.findByText("Tomaten");

      expect(screen.getByTestId("mock-data-grid")).toHaveAttribute(
        "data-uid-visible",
        "true",
      );
    });

    test("die Suche nach einer UID zeigt nur diesen Eintrag", async () => {
      renderProductsPage();
      await screen.findByText("Tomaten");

      fireEvent.change(screen.getByPlaceholderText("Suche..."), {
        target: {value: SECOND_UID},
      });

      expect(await screen.findByText("Milch")).toBeInTheDocument();
      expect(screen.queryByText("Tomaten")).not.toBeInTheDocument();
    });
  });

  describe("Initialer Zustand", () => {
    test("Seitentitel wird angezeigt", async () => {
      renderProductsPage();

      await waitFor(() => {
        expect(screen.getByText("Produkte")).toBeInTheDocument();
      });
    });

    test("getAllProducts() wird beim Laden aufgerufen", async () => {
      renderProductsPage();

      await waitFor(() => {
        expect(mockGetAllProducts).toHaveBeenCalledWith({
          onlyUsable: false,
          withDepartmentName: true,
        });
      });
    });

    test("Produkte werden angezeigt", async () => {
      renderProductsPage();

      await waitFor(() => {
        expect(screen.getByText("Tomaten")).toBeInTheDocument();
        expect(screen.getByText("Milch")).toBeInTheDocument();
      });
    });

    test("Fehler beim Laden wird als Alert angezeigt", async () => {
      mockGetAllProducts.mockRejectedValue(new Error("DB Fehler"));
      renderProductsPage();

      await waitFor(() => {
        expect(screen.getByRole("alert")).toBeInTheDocument();
      });
    });

    test("'anpassen'-Button wird angezeigt", async () => {
      renderProductsPage();

      await waitFor(() => {
        expect(
          screen.getByRole("button", {name: /anpassen/i}),
        ).toBeInTheDocument();
      });
    });
  });

  describe("Speichern", () => {
    test("Speichern ohne Änderungen schreibt nichts in die DB", async () => {
      renderProductsPage();

      // Warten bis Produkte geladen sind
      await waitFor(() => expect(mockGetAllProducts).toHaveBeenCalled());

      // Bearbeitungsmodus aktivieren
      await userEvent.click(screen.getByRole("button", {name: /anpassen/i}));
      await waitFor(() =>
        expect(
          screen.getByRole("button", {name: /Speichern/i}),
        ).toBeInTheDocument(),
      );

      // Speichern ohne eine Änderung vorzunehmen
      await userEvent.click(screen.getByRole("button", {name: /Speichern/i}));

      expect(mockUpdateProduct).not.toHaveBeenCalled();
    });
  });

  describe("Duplikat-Suche", () => {
    /** Lädt die Seite mit den Produkten der Suche und klickt «Duplikate suchen». */
    const searchDuplicates = async () => {
      mockGetAllProducts.mockResolvedValue(productsWithDuplicates);
      renderProductsPage();
      await screen.findByText("Tomatem");
      await userEvent.click(
        screen.getByRole("button", {name: "Duplikate suchen"}),
      );
    };

    test("lädt Wortliste, Synonyme und bestätigte Paare", async () => {
      await searchDuplicates();

      await waitFor(() => {
        expect(mockGetAllNameWords).toHaveBeenCalledTimes(1);
        expect(mockGetAllSynonyms).toHaveBeenCalledTimes(1);
        expect(mockGetDuplicateDismissals).toHaveBeenCalledTimes(1);
      });
    });

    test("zeigt die Paare mit Regel und Score", async () => {
      await searchDuplicates();

      expect(await screen.findByText("Tippfehler · 80 %")).toBeInTheDocument();
      expect(screen.getByText("Synonym · 100 %")).toBeInTheDocument();
      expect(
        screen.getByText(SIMILAR_PAIRS_FOUND(2), {exact: false}),
      ).toBeInTheDocument();
    });

    test("ein deaktiviertes Produkt bildet kein Paar", async () => {
      await searchDuplicates();

      await screen.findByText("Tippfehler · 80 %");
      // «Milk» wäre ein Tippfehler zu «Milch», ist aber deaktiviert
      expect(screen.getAllByText(/ · \d+ %$/)).toHaveLength(2);
    });

    test("ein bestätigtes Paar erscheint nicht mehr", async () => {
      mockGetDuplicateDismissals.mockResolvedValue([
        {productAId: "prod-1", productBId: "prod-3"},
      ]);
      await searchDuplicates();

      expect(await screen.findByText("Synonym · 100 %")).toBeInTheDocument();
      expect(screen.queryByText("Tippfehler · 80 %")).not.toBeInTheDocument();
    });

    test("«Kein Duplikat» bestätigt das Paar und blendet es aus", async () => {
      mockGetDuplicateDismissals.mockResolvedValue([
        {productAId: "prod-4", productBId: "prod-5"},
      ]);
      await searchDuplicates();
      await screen.findByText("Tippfehler · 80 %");

      await userEvent.click(
        screen.getByRole("button", {
          name: "Kein Duplikat — nicht mehr anzeigen",
        }),
      );

      await waitFor(() =>
        expect(mockDismissDuplicatePair).toHaveBeenCalledWith(
          "prod-1",
          "prod-3",
        ),
      );
      await waitFor(() =>
        expect(screen.queryByText("Tippfehler · 80 %")).not.toBeInTheDocument(),
      );
    });

    test("schlägt das Laden fehl, erscheint ein Fehler und keine Paare", async () => {
      mockGetAllSynonyms.mockRejectedValue(new Error("DB Fehler"));
      await searchDuplicates();

      // Neben der Meldung «wird gesucht» erscheint die Fehlermeldung
      await waitFor(() =>
        expect(screen.getAllByRole("alert").length).toBeGreaterThan(1),
      );
      expect(screen.getByText(/DB Fehler/)).toBeInTheDocument();
      expect(screen.queryByText(/ · \d+ %$/)).not.toBeInTheDocument();
    });
  });
});
