/**
 * Unit-Tests für die Beschreibung einer Rezeptsuche in Umami
 * (Suchmodus, Filter, Suchbegriff, Trefferbereich).
 */
import {Allergen, Diet} from "../../Product/product.types";
import {MenuType, RecipeType} from "../recipe.class";
import {INITIAL_SEARCH_SETTINGS, SearchSettings} from "../recipeList.types";
import {
  buildRecipeSearchEventData,
  getActiveRecipeFilters,
  getRecipeSearchMode,
  getResultCountBucket,
  normalizeSearchTerm,
} from "../recipeSearchAnalytics";

const createSettings = (
  update: Partial<SearchSettings> = {},
): SearchSettings => ({...INITIAL_SEARCH_SETTINGS, ...update});

const ALL_FILTERS: Partial<SearchSettings> = {
  diet: Diet.Vegetarian,
  allergens: [Allergen.Gluten, Allergen.Lactose],
  menuTypes: [MenuType.Dessert, MenuType.MainCourse],
  outdoorKitchenSuitable: true,
  recipeType: RecipeType.private,
  showOnlyMyRecipes: true,
};

describe("getActiveRecipeFilters", () => {
  test.each<[string, Partial<SearchSettings>]>([
    ["diet", {diet: Diet.Vegan}],
    ["allergens", {allergens: [Allergen.Gluten]}],
    ["menuType", {menuTypes: [MenuType.Dessert]}],
    ["outdoorKitchen", {outdoorKitchenSuitable: true}],
    ["recipeType", {recipeType: RecipeType.public}],
    ["onlyMine", {showOnlyMyRecipes: true}],
  ])("erkennt den Filter %s", (filterName, update) => {
    expect(getActiveRecipeFilters(createSettings(update))).toEqual([
      filterName,
    ]);
  });

  test("ohne Filter ist die Liste leer, auch bei offener erweiterter Suche mit Text", () => {
    expect(
      getActiveRecipeFilters(
        createSettings({searchString: "Reis", showAdvancedSearch: true}),
      ),
    ).toEqual([]);
  });

  test("hat eine feste Reihenfolge", () => {
    expect(getActiveRecipeFilters(createSettings(ALL_FILTERS))).toEqual([
      "diet",
      "allergens",
      "menuType",
      "outdoorKitchen",
      "recipeType",
      "onlyMine",
    ]);
  });
});

describe("getRecipeSearchMode", () => {
  test.each<[string, Partial<SearchSettings>]>([
    ["none", {}],
    ["none", {searchString: "   "}],
    ["text", {searchString: "Reis"}],
    ["filter", {diet: Diet.Vegan}],
    ["text_and_filter", {searchString: "Reis", diet: Diet.Vegan}],
  ])("%s für %o", (searchMode, update) => {
    expect(getRecipeSearchMode(createSettings(update))).toBe(searchMode);
  });
});

describe("getResultCountBucket", () => {
  test.each<[number | null, string]>([
    [null, "unknown"],
    [0, "0"],
    [1, "1-5"],
    [5, "1-5"],
    [6, "6-24"],
    [24, "6-24"],
    [25, "25+"],
  ])("%s ergibt %s", (count, bucket) => {
    expect(getResultCountBucket(count)).toBe(bucket);
  });
});

describe("normalizeSearchTerm", () => {
  test("vereinheitlicht Gross-/Kleinschreibung und Leerzeichen, behält Umlaute", () => {
    expect(normalizeSearchTerm("  Hörnli   Ghackets ")).toBe("hörnli ghackets");
  });

  test("kürzt auf 100 Zeichen", () => {
    expect(normalizeSearchTerm("a".repeat(150))).toHaveLength(100);
  });
});

describe("buildRecipeSearchEventData", () => {
  test("Textsuche enthält keine Filter-Angaben", () => {
    expect(
      buildRecipeSearchEventData({
        searchSettings: createSettings({searchString: "Reis"}),
        source: "recipe",
        resultCount: 3,
      }),
    ).toEqual({
      source: "recipe",
      searchMode: "text",
      searchTerm: "reis",
      resultCount: "1-5",
    });
  });

  test("jeder gewählte Filterwert steht in einer eigenen Property", () => {
    expect(
      buildRecipeSearchEventData({
        searchSettings: createSettings(ALL_FILTERS),
        source: "recipe_drawer",
        resultCount: 0,
      }),
    ).toEqual({
      source: "recipe_drawer",
      searchMode: "filter",
      filters: "diet,allergens,menuType,outdoorKitchen,recipeType,onlyMine",
      diet: "vegetarian",
      glutenFree: true,
      lactoseFree: true,
      menuTypes: "MainCourse,Dessert",
      outdoorKitchen: true,
      recipeType: "private",
      onlyMine: true,
      resultCount: "0",
    });
  });

  test.each<[Allergen, string, string]>([
    [Allergen.Gluten, "glutenFree", "lactoseFree"],
    [Allergen.Lactose, "lactoseFree", "glutenFree"],
  ])("Allergen %s setzt nur %s", (allergen, expected, absent) => {
    const eventData = buildRecipeSearchEventData({
      searchSettings: createSettings({allergens: [allergen]}),
      source: "recipe",
      resultCount: 1,
    });
    expect(eventData).toHaveProperty(expected, true);
    expect(eventData).not.toHaveProperty(absent);
  });
});
