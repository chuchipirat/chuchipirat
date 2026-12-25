/**
 * Unit-Tests für die Sentry-Meldung beim Laden der Rezeptseite (RecipePage).
 *
 * Regression CHUCHIPIRAT-HR: Ein Netzaussetzer beim Laden (postgrest-js
 * verpackt den fehlgeschlagenen fetch() in `{code: "", details, hint,
 * message}`) wurde ungefiltert an Sentry gemeldet.
 */
// Polyfill für jsdom (react-router benötigt TextEncoder/TextDecoder)
import type {Mock} from "vitest";
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import * as Sentry from "@sentry/react";
import {render, waitFor} from "@testing-library/react";
import {MemoryRouter} from "react-router";

import {RecipePage} from "../recipe";
import {DatabaseContext} from "../../Database/DatabaseContext";
import {DatabaseService} from "../../Database/DatabaseService";

vi.mock("@sentry/react", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

// RecipeView zieht @react-pdf/renderer (ESM-only) nach — für diese Tests irrelevant
vi.mock("../recipe.view", () => ({RecipeView: () => null}));

vi.mock("../../Session/authUserContext", () => ({
  useAuthUser: () => ({uid: "user-1", roles: ["basic"]}),
}));

vi.mock("../../Shared/customDialogContext", async () => ({
  ...(await vi.importActual<typeof import("../../Shared/customDialogContext")>(
    "../../Shared/customDialogContext",
  )),
  useCustomDialog: () => ({customDialog: vi.fn()}),
}));

const mockGetRecipe = vi.fn();
const mockDatabase = {
  recipes: {getRecipe: mockGetRecipe},
  recipeIngredients: {getIngredientsForRecipe: vi.fn().mockResolvedValue([])},
  recipePreparationSteps: {getStepsForRecipe: vi.fn().mockResolvedValue([])},
  recipeMaterials: {getMaterialsForRecipe: vi.fn().mockResolvedValue([])},
  recipeRatings: {getRatingForUser: vi.fn().mockResolvedValue(null)},
  users: {findDisplayNamesByIds: vi.fn().mockResolvedValue(new Map())},
} as unknown as DatabaseService;

/** Rendert die Rezeptseite für eine bestehende Rezept-UID. */
const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/recipe/recipe-1"]}>
      <DatabaseContext.Provider value={mockDatabase}>
        <RecipePage />
      </DatabaseContext.Provider>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe("RecipePage — Rezept laden", () => {
  test("meldet einen Netzaussetzer nicht an Sentry", async () => {
    mockGetRecipe.mockRejectedValue({
      code: "",
      details: "TypeError: Failed to fetch",
      hint: "",
      message: "TypeError: Failed to fetch (api.chuchipirat.ch)",
    });

    renderPage();

    await waitFor(() => expect(mockGetRecipe).toHaveBeenCalledWith("recipe-1"));
    // Microtasks abarbeiten, damit der catch-Block sicher gelaufen ist
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  // CHUCHIPIRAT-J8: Aufruf von /recipe/swissmilk.ch, ein Rezept mit dieser
  // UID gibt es nicht
  test("meldet ein nicht vorhandenes Rezept nicht an Sentry", async () => {
    mockGetRecipe.mockResolvedValue(null);

    renderPage();

    await waitFor(() => expect(mockGetRecipe).toHaveBeenCalledWith("recipe-1"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("meldet einen echten Fehler weiterhin an Sentry", async () => {
    mockGetRecipe.mockRejectedValue({
      code: "42P01",
      details: "",
      hint: "",
      message: "relation does not exist",
    });

    renderPage();

    await waitFor(() =>
      expect(Sentry.captureException).toHaveBeenCalledTimes(1),
    );
    const [reportedError] = (Sentry.captureException as Mock).mock.calls[0];
    expect(reportedError).toBeInstanceOf(Error);
  });
});
