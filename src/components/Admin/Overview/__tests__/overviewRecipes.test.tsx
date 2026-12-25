/**
 * Unit-Tests für Admin/Overview/overviewRecipes.tsx.
 *
 * Testet die Suchfunktionalität in allen 4 Modi (Rezeptname, Rezept-ID,
 * Ersteller-ID, Ersteller-Name), Fehlerbehandlung und Empty States.
 *
 * Der Supabase-Client und AuthUser werden vollständig gemockt.
 * RecipeDrawer wird gemockt um die schweren Abhängigkeiten zu vermeiden.
 */
import {TextEncoder, TextDecoder} from "util";
Object.assign(globalThis, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {MemoryRouter} from "react-router";

import OverviewRecipePage from "../overviewRecipes";
import {DatabaseContext} from "../../../Database/DatabaseContext";

/* ===================================================================
// ======================== Mocks =====================================
// =================================================================== */

vi.mock("../../../Recipe/RecipeDrawer", () => ({
  __esModule: true,
  RecipeDrawer: () => null,
}));

vi.mock("../../../Session/authUserContext", () => ({
  useAuthUser: () => ({uid: "admin-user-1", email: "admin@test.ch"}),
}));

/** Mock: useCustomDialog — simuliert den Bestätigungsdialog */
const mockCustomDialog = vi.fn();
vi.mock("../../../Shared/customDialogContext", async () => ({
  ...(await vi.importActual<
    typeof import("../../../Shared/customDialogContext")
  >("../../../Shared/customDialogContext")),
  useCustomDialog: () => ({customDialog: mockCustomDialog}),
}));

/* Mock-DB-Methoden */
const mockSearchByName = vi.fn();
const mockSearchByRecipeId = vi.fn();
const mockSearchByCreatorId = vi.fn();
const mockSearchByCreatorIds = vi.fn();
const mockFindAuthUids = vi.fn();
const mockFindDisplayNames = vi.fn().mockResolvedValue(new Map());
const mockUpdateRecipeType = vi.fn();

/** Hilfsdaten: öffentliches Kurzrezept */
const publicShortDomain = {
  uid: "recipe-uuid-001",
  name: "Gemüsesuppe",
  source: "",
  pictureSrc: "",
  tags: [],
  menuTypes: [1],
  dietProperties: {allergens: [], diet: 3},
  outdoorKitchenSuitable: false,
  avgRating: 0,
  noRatings: 0,
  noComments: 0,
  recipeType: "public",
  variantName: null,
  createdAt: new Date("2026-01-01"),
  createdBy: "creator-uuid-111",
};

/** Hilfsdaten: privates Kurzrezept */
const privateShortDomain = {
  ...publicShortDomain,
  uid: "recipe-uuid-002",
  name: "Privates Rezept",
  recipeType: "private",
};

/**
 * Mock-DatabaseService.
 * Verwendet reguläre Repositories (kein admin-Bypass) — entspricht dem
 * nach der RLS-Korrektur (20260306000001_fix_recipes_rls.sql) erwarteten Verhalten.
 */
const mockDatabase: any = {
  recipes: {
    searchByName: mockSearchByName,
    searchByRecipeId: mockSearchByRecipeId,
    searchByCreatorId: mockSearchByCreatorId,
    searchByCreatorIds: mockSearchByCreatorIds,
    getRecipe: vi.fn(),
    updateRecipeType: mockUpdateRecipeType,
  },
  users: {
    findIdsByDisplayName: mockFindAuthUids,
    findDisplayNamesByIds: mockFindDisplayNames,
  },
  recipeIngredients: {
    getIngredientsForRecipe: vi.fn().mockResolvedValue([]),
  },
  recipePreparationSteps: {
    getStepsForRecipe: vi.fn().mockResolvedValue([]),
  },
  recipeMaterials: {
    getMaterialsForRecipe: vi.fn().mockResolvedValue([]),
  },
};

beforeEach(() => vi.clearAllMocks());

/* ===================================================================
// ======================== Render-Helper =============================
// =================================================================== */

const renderPage = () =>
  render(
    <MemoryRouter>
      <DatabaseContext.Provider value={mockDatabase}>
        <OverviewRecipePage />
      </DatabaseContext.Provider>
    </MemoryRouter>,
  );

/* ===================================================================
// ======================== Tests =====================================
// =================================================================== */

describe("OverviewRecipePage (Admin)", () => {
  /* ------------------------------------------
  // 1. Leerer Zustand vor der Suche
  // ------------------------------------------ */
  test("Zeigt Hinweistext vor der ersten Suche, kein DB-Aufruf", () => {
    renderPage();

    expect(screen.getByText(/Suchbegriff eingeben/i)).toBeInTheDocument();

    expect(mockSearchByName).not.toHaveBeenCalled();
  });

  /* ------------------------------------------
  // 2. Suche nach Rezeptname → Ergebnisse
  // ------------------------------------------ */
  test("Suche nach Rezeptname ruft searchByName auf und zeigt Karten", async () => {
    mockSearchByName.mockResolvedValue([publicShortDomain]);

    renderPage();

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Gemüse");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await waitFor(() => {
      expect(mockSearchByName).toHaveBeenCalledWith("Gemüse", "all");
    });

    expect(await screen.findByText("Gemüsesuppe")).toBeInTheDocument();
  });

  /* ------------------------------------------
  // 3. Suche nach Rezept-ID
  // ------------------------------------------ */
  test("Suche nach Rezept-ID ruft searchByRecipeId auf", async () => {
    mockSearchByRecipeId.mockResolvedValue([publicShortDomain]);

    renderPage();

    // Suchmodus auf Rezept-ID umschalten
    await userEvent.click(screen.getByRole("radio", {name: /Rezept-ID/i}));

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "recipe-uuid-001");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await waitFor(() => {
      expect(mockSearchByRecipeId).toHaveBeenCalledWith("recipe-uuid-001");
    });
  });

  /* ------------------------------------------
  // 4. Private Rezepte zeigen Lock-Icon
  // ------------------------------------------ */
  test("Karte eines privaten Rezepts zeigt Lock-Icon", async () => {
    mockSearchByName.mockResolvedValue([privateShortDomain]);

    renderPage();

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Privat");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await waitFor(() => {
      expect(screen.getByTitle("privat")).toBeInTheDocument();
    });
  });

  /* ------------------------------------------
  // 5. Suche nach Ersteller-ID
  // ------------------------------------------ */
  test("Suche nach Ersteller-ID ruft searchByCreatorId auf", async () => {
    mockSearchByCreatorId.mockResolvedValue([publicShortDomain]);

    renderPage();

    await userEvent.click(screen.getByRole("radio", {name: /Ersteller-ID/i}));

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "creator-uuid-111");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await waitFor(() => {
      expect(mockSearchByCreatorId).toHaveBeenCalledWith(
        "creator-uuid-111",
        "all",
      );
    });
  });

  /* ------------------------------------------
  // 6. Suche nach Ersteller-Name (zweistufig)
  // ------------------------------------------ */
  test("Suche nach Ersteller-Name führt zweistufige Suche durch", async () => {
    mockFindAuthUids.mockResolvedValue(["creator-uuid-111"]);
    mockSearchByCreatorIds.mockResolvedValue([publicShortDomain]);

    renderPage();

    await userEvent.click(screen.getByRole("radio", {name: /Ersteller-Name/i}));

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Max");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await waitFor(() => {
      expect(mockFindAuthUids).toHaveBeenCalledWith("Max");
      expect(mockSearchByCreatorIds).toHaveBeenCalledWith(
        ["creator-uuid-111"],
        "all",
      );
    });
  });

  /* ------------------------------------------
  // 7. Keine Ergebnisse → Hinweistext
  // ------------------------------------------ */
  test("Zeigt Hinweistext wenn keine Rezepte gefunden", async () => {
    mockSearchByName.mockResolvedValue([]);

    renderPage();

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Unbekannt");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await waitFor(() => {
      expect(screen.getByText(/Keine Rezepte gefunden/i)).toBeInTheDocument();
    });
  });

  /* ------------------------------------------
  // 8. Fehler → AlertMessage
  // ------------------------------------------ */
  test("Zeigt Fehlermeldung wenn searchByName fehlschlägt", async () => {
    mockSearchByName.mockRejectedValue(new Error("Datenbankfehler"));

    renderPage();

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Irgendwas");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await waitFor(() => {
      expect(screen.getByText(/Datenbankfehler/i)).toBeInTheDocument();
    });
  });

  /* ------------------------------------------
  // 9. Öffentliches Rezept zeigt «Auf privat setzen»-Button
  // ------------------------------------------ */
  test("Öffentliches Rezept zeigt 'Auf privat setzen'-Button im Detail-Dialog", async () => {
    mockSearchByName.mockResolvedValue([publicShortDomain]);

    renderPage();

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Gemüse");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    // Karte anklicken → Detail-Dialog öffnet sich
    await userEvent.click(await screen.findByText("Gemüsesuppe"));

    expect(
      await screen.findByRole("button", {name: /Rezept auf privat setzen/i}),
    ).toBeInTheDocument();
  });

  /* ------------------------------------------
  // 10. Privates Rezept zeigt keinen «Auf privat setzen»-Button
  // ------------------------------------------ */
  test("Privates Rezept zeigt keinen 'Auf privat setzen'-Button", async () => {
    mockSearchByName.mockResolvedValue([privateShortDomain]);

    renderPage();

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Privat");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    // Karte anklicken → Detail-Dialog öffnet sich
    await userEvent.click(await screen.findByText("Privates Rezept"));

    // Dialog ist offen (Schliessen-Button sichtbar), aber kein «Auf privat setzen»
    await waitFor(() => {
      expect(
        screen.getByRole("button", {name: /Schliessen/i}),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", {name: /Rezept auf privat setzen/i}),
    ).not.toBeInTheDocument();
  });

  /* ------------------------------------------
  // 11. Bestätigung setzt Rezept auf privat
  // ------------------------------------------ */
  test("Bestätigung setzt Rezept auf privat", async () => {
    mockSearchByName.mockResolvedValue([publicShortDomain]);
    mockCustomDialog.mockResolvedValue(true);
    mockUpdateRecipeType.mockResolvedValue(undefined);

    renderPage();

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Gemüse");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await userEvent.click(await screen.findByText("Gemüsesuppe"));

    const makePrivateButton = await screen.findByRole("button", {
      name: /Rezept auf privat setzen/i,
    });
    await userEvent.click(makePrivateButton);

    await waitFor(() => {
      expect(mockUpdateRecipeType).toHaveBeenCalledWith(
        "recipe-uuid-001",
        "private",
      );
    });

    // Erfolgsmeldung wird angezeigt
    expect(
      await screen.findByText(/Rezepttyp wurde erfolgreich geändert/i),
    ).toBeInTheDocument();
  });

  /* ------------------------------------------
  // 12. Abbrechen der Bestätigung ändert nichts
  // ------------------------------------------ */
  test("Abbrechen der Bestätigung ändert nichts", async () => {
    mockSearchByName.mockResolvedValue([publicShortDomain]);
    mockCustomDialog.mockResolvedValue(false);

    renderPage();

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Gemüse");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await userEvent.click(await screen.findByText("Gemüsesuppe"));

    const makePrivateButton = await screen.findByRole("button", {
      name: /Rezept auf privat setzen/i,
    });
    await userEvent.click(makePrivateButton);

    await waitFor(() => {
      expect(mockCustomDialog).toHaveBeenCalled();
    });
    expect(mockUpdateRecipeType).not.toHaveBeenCalled();
  });

  /* ------------------------------------------
  // 13. Fehler bei updateRecipeType zeigt Fehlermeldung
  // ------------------------------------------ */
  test("Fehler bei updateRecipeType zeigt Fehlermeldung", async () => {
    mockSearchByName.mockResolvedValue([publicShortDomain]);
    mockCustomDialog.mockResolvedValue(true);
    mockUpdateRecipeType.mockRejectedValue(new Error("DB-Fehler"));

    renderPage();

    const input = screen.getByLabelText(/Suchbegriff/i);
    await userEvent.type(input, "Gemüse");
    await userEvent.click(screen.getByRole("button", {name: /Suche/i}));

    await userEvent.click(await screen.findByText("Gemüsesuppe"));

    const makePrivateButton = await screen.findByRole("button", {
      name: /Rezept auf privat setzen/i,
    });
    await userEvent.click(makePrivateButton);

    await waitFor(() => {
      expect(screen.getByText(/DB-Fehler/i)).toBeInTheDocument();
    });
  });
});
