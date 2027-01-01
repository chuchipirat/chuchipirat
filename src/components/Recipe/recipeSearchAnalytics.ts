/**
 * Beschreibt eine Rezeptsuche für Umami: Suchmodus, Suchbegriff, gewählte
 * Filter und Trefferbereich.
 *
 * Reine Funktionen ohne Seiteneffekte; gesendet wird in
 * `useRecipeSearchTracking`.
 */
import {Allergen, Diet} from "../Product/product.types";
import {MenuType, SELECTABLE_MENU_TYPES} from "./recipe.class";
import {INITIAL_SEARCH_SETTINGS, SearchSettings} from "./recipeList.types";

/** Höchstlänge des gemeldeten Suchbegriffs. */
const MAX_SEARCH_TERM_LENGTH = 100;

/** Ort der Suche: Rezeptseite oder Rezept-Schublade im Menüplan. */
export type RecipeSearchSource = "recipe" | "recipe_drawer";

/** Womit gesucht wird (`none` = nur gestöbert). */
export type RecipeSearchMode = "none" | "text" | "filter" | "text_and_filter";

/** Name eines Filters der erweiterten Suche. */
export type RecipeFilterName =
  | "diet"
  | "allergens"
  | "menuType"
  | "outdoorKitchen"
  | "recipeType"
  | "onlyMine";

/** Properties eines Umami-Events. */
type EventData = Record<string, string | number | boolean>;

/**
 * Ermittelt die Filter der erweiterten Suche, die vom Standard abweichen.
 *
 * @param searchSettings Sucheinstellungen (der Suchtext zählt nicht als Filter).
 * @returns Namen der aktiven Filter, immer in derselben Reihenfolge.
 * @example
 * getActiveRecipeFilters({...INITIAL_SEARCH_SETTINGS, diet: Diet.Vegan}) // ["diet"]
 */
export const getActiveRecipeFilters = (
  searchSettings: SearchSettings,
): RecipeFilterName[] => {
  const activeByFilter: [RecipeFilterName, boolean][] = [
    ["diet", searchSettings.diet !== INITIAL_SEARCH_SETTINGS.diet],
    ["allergens", !searchSettings.allergens.includes(Allergen.None)],
    ["menuType", searchSettings.menuTypes.length > 0],
    ["outdoorKitchen", searchSettings.outdoorKitchenSuitable],
    [
      "recipeType",
      searchSettings.recipeType !== INITIAL_SEARCH_SETTINGS.recipeType,
    ],
    ["onlyMine", searchSettings.showOnlyMyRecipes],
  ];
  return activeByFilter
    .filter(([, isActive]) => isActive)
    .map(([filterName]) => filterName);
};

/**
 * Bestimmt, ob mit Text, mit Filtern, mit beidem oder gar nicht gesucht wird.
 *
 * @param searchSettings Sucheinstellungen.
 * @returns Suchmodus.
 * @example
 * getRecipeSearchMode({...INITIAL_SEARCH_SETTINGS, searchString: "Reis"}) // "text"
 */
export const getRecipeSearchMode = (
  searchSettings: SearchSettings,
): RecipeSearchMode => {
  const hasText = searchSettings.searchString.trim() !== "";
  const hasFilters = getActiveRecipeFilters(searchSettings).length > 0;
  if (hasText && hasFilters) return "text_and_filter";
  if (hasText) return "text";
  return hasFilters ? "filter" : "none";
};

/**
 * Fasst die Trefferzahl zu einem Bereich zusammen, damit der Report in Umami
 * wenige, vergleichbare Zeilen hat.
 *
 * @param count Anzahl Treffer; `null`, solange sie nicht bekannt ist.
 * @returns `"0"`, `"1-5"`, `"6-24"`, `"25+"` oder `"unknown"`.
 * @example
 * getResultCountBucket(12) // "6-24"
 */
export const getResultCountBucket = (count: number | null): string => {
  if (count === null) return "unknown";
  if (count === 0) return "0";
  if (count <= 5) return "1-5";
  return count <= 24 ? "6-24" : "25+";
};

/**
 * Vereinheitlicht einen Suchbegriff, damit gleiche Suchen in Umami in einer
 * Zeile landen. Umlaute bleiben, damit der Begriff lesbar ist.
 *
 * @param searchString Eingetippter Suchtext.
 * @returns Klein geschriebener Begriff ohne überzählige Leerzeichen, höchstens 100 Zeichen.
 * @example
 * normalizeSearchTerm(" Hörnli  Ghackets ") // "hörnli ghackets"
 */
export const normalizeSearchTerm = (searchString: string): string =>
  searchString
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .slice(0, MAX_SEARCH_TERM_LENGTH);

/**
 * Baut die gewählten Filterwerte als einzelne Properties auf. So lässt sich in
 * Umami zum Beispiel direkt zählen, wie oft glutenfrei gesucht wird, egal
 * welche Filter sonst noch aktiv sind.
 *
 * @param searchSettings Sucheinstellungen.
 * @returns Nur die Properties der aktiven Filter.
 */
const buildFilterValues = (searchSettings: SearchSettings): EventData => {
  const {diet, allergens, menuTypes, recipeType} = searchSettings;
  const activeFilters = getActiveRecipeFilters(searchSettings);
  return {
    ...(activeFilters.includes("diet") && {
      diet: diet === Diet.Vegan ? "vegan" : "vegetarian",
    }),
    ...(allergens.includes(Allergen.Gluten) && {glutenFree: true}),
    ...(allergens.includes(Allergen.Lactose) && {lactoseFree: true}),
    ...(activeFilters.includes("menuType") && {
      // Feste Reihenfolge, damit gleiche Kombinationen denselben Wert ergeben
      menuTypes: SELECTABLE_MENU_TYPES.filter((menuType) =>
        menuTypes.includes(menuType),
      )
        .map((menuType) => MenuType[menuType])
        .join(","),
    }),
    ...(activeFilters.includes("outdoorKitchen") && {outdoorKitchen: true}),
    ...(activeFilters.includes("recipeType") && {recipeType}),
    ...(activeFilters.includes("onlyMine") && {onlyMine: true}),
  };
};

/**
 * Baut die Properties des Events `recipe_search` auf.
 *
 * @param params.searchSettings Sucheinstellungen der abgeschlossenen Suche.
 * @param params.source Ort der Suche.
 * @param params.resultCount Anzahl Treffer; `null`, solange sie nicht bekannt ist.
 * @returns Properties; Suchbegriff und Filter fehlen, wenn sie nicht benutzt wurden.
 * @example
 * buildRecipeSearchEventData({
 *   searchSettings: {...INITIAL_SEARCH_SETTINGS, searchString: "Reis"},
 *   source: "recipe",
 *   resultCount: 3,
 * }) // {source: "recipe", searchMode: "text", searchTerm: "reis", resultCount: "1-5"}
 */
export const buildRecipeSearchEventData = ({
  searchSettings,
  source,
  resultCount,
}: {
  searchSettings: SearchSettings;
  source: RecipeSearchSource;
  resultCount: number | null;
}): EventData => {
  const searchTerm = normalizeSearchTerm(searchSettings.searchString);
  const filters = getActiveRecipeFilters(searchSettings).join(",");
  return {
    source,
    searchMode: getRecipeSearchMode(searchSettings),
    ...(searchTerm && {searchTerm}),
    ...(filters && {filters}),
    ...buildFilterValues(searchSettings),
    resultCount: getResultCountBucket(resultCount),
  };
};
