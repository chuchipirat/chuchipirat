/**
 * Unit-Tests fuer MaterialPage.
 *
 * Testet die Materialverwaltungsseite: initiales Laden, Anzeige der
 * Materialien, Fehlerbehandlung, Sichtbarkeit der Bearbeitungsbuttons
 * und die Speicherfunktion.
 */
// Polyfill fuer jsdom (react-router benoetigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(globalThis, {TextEncoder, TextDecoder});

import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {MemoryRouter} from "react-router";

import {MaterialPage} from "../materials";
import {DatabaseContext} from "../../Database/DatabaseContext";

/* ===================================================================
// ======================== Mock-Setup ================================
// =================================================================== */

/** Mock: useAuthUser — gibt einen CommunityLeader-Benutzer zurueck */
const mockAuthUser = {
  uid: "auth-uuid-123",
  email: "leader@chuchipirat.ch",
  roles: ["communityLeader"],
};
vi.mock("../../Session/authUserContext", () => ({
  useAuthUser: () => mockAuthUser,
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

/** Mock: MaterialRepository-Methoden */
const mockGetAllMaterials = vi.fn();
const mockUpdateMaterial = vi.fn();

/** Mock-DatabaseService */
const mockDatabase = {
  materials: {
    getAllMaterials: mockGetAllMaterials,
    updateMaterial: mockUpdateMaterial,
  },
} as any;

/** Testdaten: Materialien */
const mockMaterials = [
  {
    uid: "mat-1",
    name: "Teller",
    type: 2,
    usable: true,
    qaChecked: false,
    qaCheckedAt: null,
  },
  {
    uid: "mat-2",
    name: "Servietten",
    type: 1,
    usable: true,
    qaChecked: false,
    qaCheckedAt: null,
  },
];

/* ===================================================================
// ======================== Render-Helper =============================
// =================================================================== */

/**
 * Rendert die MaterialPage mit allen noetigen Providern.
 */
/**
 * Zeitlimit für Tests, die den ganzen Ablauf Bearbeiten → Deaktivieren-Dialog
 * → Speichern klicken. Lokal dauert das gut 2 s, auf dem langsameren
 * CI-Runner über die 5 s von Vitest.
 */
const FULL_FLOW_TIMEOUT_MS = 15_000;

/** Wie lange der Test auf das Schliessen eines Dialogs wartet. */
const DIALOG_CLOSE_TIMEOUT_MS = 5_000;

const renderMaterialPage = () => {
  return render(
    <MemoryRouter initialEntries={["/materials"]}>
      <DatabaseContext.Provider value={mockDatabase}>
        <MaterialPage />
      </DatabaseContext.Provider>
    </MemoryRouter>,
  );
};

/* ===================================================================
// ======================== Tests =====================================
// =================================================================== */

beforeEach(() => {
  vi.clearAllMocks();
  mockGetAllMaterials.mockResolvedValue(mockMaterials);
  mockUpdateMaterial.mockResolvedValue(undefined);
});

describe("MaterialPage", () => {
  describe("Erfolglose Suche (Analytics)", () => {
    test("meldet den Begriff beim Verlassen des Suchfelds, nicht beim Tippen", async () => {
      renderMaterialPage();
      await screen.findByText("Teller");

      const searchField = screen.getByPlaceholderText("Suche...");
      fireEvent.change(searchField, {target: {value: "xy"}});
      fireEvent.change(searchField, {target: {value: "xyz"}});
      expect(mockTrackEvent).not.toHaveBeenCalled();

      fireEvent.blur(searchField);
      expect(mockTrackEvent.mock.calls).toEqual([
        ["search_no_results", {source: "material", searchTerm: "xyz"}],
      ]);
    });
  });

  describe("UID", () => {
    const FIRST_UID = "3f2a9c41-7d5e-4b7a-9c1d-0e8f6a2b4c5d";
    const SECOND_UID = "b81d04e7-1c2f-4f60-8a3b-5d9c7e6f1a20";

    beforeEach(() => {
      mockGetAllMaterials.mockResolvedValue([
        {...mockMaterials[0], uid: FIRST_UID},
        {...mockMaterials[1], uid: SECOND_UID},
      ]);
    });

    test("die Spalte ist sichtbar", async () => {
      renderMaterialPage();
      await screen.findByText("Teller");

      expect(
        screen.getByRole("columnheader", {name: "UID"}),
      ).toBeInTheDocument();
      expect(screen.getByText(FIRST_UID)).toBeInTheDocument();
    });

    test("die Suche nach einer UID zeigt nur diesen Eintrag", async () => {
      renderMaterialPage();
      await screen.findByText("Teller");

      fireEvent.change(screen.getByPlaceholderText("Suche..."), {
        target: {value: SECOND_UID},
      });

      expect(await screen.findByText("Servietten")).toBeInTheDocument();
      expect(screen.queryByText("Teller")).not.toBeInTheDocument();
    });
  });

  describe("Initialer Zustand", () => {
    test("Seitentitel wird angezeigt", async () => {
      renderMaterialPage();

      await waitFor(() => {
        expect(screen.getByText("Materialien")).toBeInTheDocument();
      });
    });

    test("getAllMaterials() wird beim Laden aufgerufen", async () => {
      renderMaterialPage();

      await waitFor(() => {
        expect(mockGetAllMaterials).toHaveBeenCalledWith(false);
      });
    });

    test("Materialien werden angezeigt", async () => {
      renderMaterialPage();

      await waitFor(() => {
        expect(screen.getByText("Teller")).toBeInTheDocument();
        expect(screen.getByText("Servietten")).toBeInTheDocument();
      });
    });
  });

  describe("Fehlerbehandlung beim Laden", () => {
    test("Fehler beim Laden wird als Alert angezeigt", async () => {
      mockGetAllMaterials.mockRejectedValue(new Error("DB Fehler"));
      renderMaterialPage();

      await waitFor(() => {
        expect(screen.getByRole("alert")).toBeInTheDocument();
      });
    });
  });

  describe("Buttons und Bearbeitungsmodus", () => {
    test("'Bearbeiten'-Button wird angezeigt", async () => {
      renderMaterialPage();

      await waitFor(() => {
        expect(
          screen.getByRole("button", {name: /Bearbeiten/i}),
        ).toBeInTheDocument();
      });
    });

    test("Speichern ohne Änderungen schreibt nichts in die DB", async () => {
      renderMaterialPage();

      await waitFor(() => expect(mockGetAllMaterials).toHaveBeenCalled());

      // Bearbeitungsmodus aktivieren, dann direkt speichern ohne Änderung
      await userEvent.click(screen.getByRole("button", {name: /Bearbeiten/i}));
      await waitFor(() =>
        expect(
          screen.getByRole("button", {name: /Speichern/i}),
        ).toBeInTheDocument(),
      );
      await userEvent.click(screen.getByRole("button", {name: /Speichern/i}));

      // Da kein Material geändert wurde, darf updateMaterial nicht aufgerufen werden
      expect(mockUpdateMaterial).not.toHaveBeenCalled();
    });

    test(
      "Speichern ruft updateMaterial nur für geänderte Materialien auf",
      async () => {
        renderMaterialPage();

        await waitFor(() => expect(mockGetAllMaterials).toHaveBeenCalled());

        // Bearbeitungsmodus aktivieren
        await userEvent.click(
          screen.getByRole("button", {name: /Bearbeiten/i}),
        );

        // Zeile mit "Teller" finden und darin die «Nutzbar»-Checkbox anklicken.
        // Im Edit-Modus enthält jede DataGrid-Zeile: 1 Selection-Checkbox (unchecked),
        // 1 Usable-Checkbox (checked) und 1 QA-Checkbox (unchecked).
        // Wir suchen die einzige bereits aktivierte Checkbox in der Zeile.
        const tellerRow = screen.getByRole("row", {name: /Teller/i});
        const checkboxesInRow = within(tellerRow).getAllByRole("checkbox");
        const usableCheckbox = checkboxesInRow.find(
          (checkbox) => (checkbox as HTMLInputElement).checked,
        );
        expect(usableCheckbox).toBeDefined();
        await userEvent.click(usableCheckbox!);

        // Abwählen fragt zuerst nach dem Grund
        await userEvent.click(
          screen.getByRole("radio", {name: "Kein Produkt"}),
        );
        await userEvent.click(
          screen.getByRole("button", {name: "Deaktivieren"}),
        );

        // Der Dialog schliesst mit einer Animation. Bis sie fertig ist, ist die
        // Seite dahinter aria-hidden und «Speichern» für Testing Library nicht
        // auffindbar; auf dem langsamen CI-Runner dauert das über 1 s.
        await waitFor(
          () => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
          {timeout: DIALOG_CLOSE_TIMEOUT_MS},
        );

        // Speichern
        await userEvent.click(
          await screen.findByRole("button", {name: /Speichern/i}),
        );

        // Nur mat-1 wurde geändert → genau ein updateMaterial-Aufruf, mit Grund
        await waitFor(() => {
          expect(mockUpdateMaterial).toHaveBeenCalledTimes(1);
          expect(mockUpdateMaterial).toHaveBeenCalledWith(
            expect.objectContaining({
              uid: "mat-1",
              usable: false,
              deactivation: {
                reason: "not_a_product",
                note: null,
                replacementUid: null,
              },
            }),
            mockAuthUser,
          );
        });
      },
      FULL_FLOW_TIMEOUT_MS,
    );
  });
});
