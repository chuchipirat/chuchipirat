/**
 * Unit-Tests für die heute noch anstehenden Mahlzeiten (todaysMealGroups.ts).
 */
import {MealTypeCutoffDomain} from "../../Database/Repository/MenuplanRepository";
import {MenuplanData} from "../../Event/Menuplan/menuplan.types";
import {createEmptyMenuplan} from "../../Event/Menuplan/menuplanService";
import {RecipeType} from "../../Recipe/recipe.class";
import {
  buildTodaysMealGroups,
  getTodaysRecipeUids,
  isMealTypeStillRelevant,
} from "../todaysMealGroups";

const NOON = new Date(2026, 6, 6, 12, 0);

const CUTOFF_TIMES: MealTypeCutoffDomain[] = [
  {
    id: "cutoff-breakfast",
    names: ["Zmorge", "Frühstück"],
    cutoffTime: "10:00",
    sortOrder: 1,
  },
  {
    id: "cutoff-dinner",
    names: ["Znacht"],
    cutoffTime: "20:30",
    sortOrder: 2,
  },
];

type PlannedMeal = {
  mealTypeName: string;
  recipeName: string;
  date?: string;
  recipeUid?: string;
};

/**
 * Baut einen Menüplan mit einem Rezept pro Mahlzeit. Die Reihenfolge der
 * Mahlzeit-Typen wird separat angegeben, damit sie von der Reihenfolge der
 * Mahlzeiten abweichen kann.
 *
 * @param plannedMeals - Die eingeplanten Mahlzeiten.
 * @param mealTypeOrder - Namen der Mahlzeit-Typen in Sortierreihenfolge.
 * @returns Der Menüplan.
 */
function buildMenuplan(
  plannedMeals: PlannedMeal[],
  mealTypeOrder: string[],
): MenuplanData {
  const menuplan = createEmptyMenuplan();
  menuplan.mealTypes = {
    entries: Object.fromEntries(
      mealTypeOrder.map((name) => [
        `type-${name}`,
        {uid: `type-${name}`, name},
      ]),
    ),
    order: mealTypeOrder.map((name) => `type-${name}`),
  };
  plannedMeals.forEach((plannedMeal, index) => {
    menuplan.meals[`meal-${index}`] = {
      uid: `meal-${index}`,
      date: plannedMeal.date ?? "2026-07-06",
      mealType: `type-${plannedMeal.mealTypeName}`,
      menuOrder: [`menue-${index}`],
    };
    menuplan.menues[`menue-${index}`] = {
      uid: `menue-${index}`,
      name: "",
      mealRecipeOrder: [`mealRecipe-${index}`],
      materialOrder: [],
      productOrder: [],
    };
    menuplan.mealRecipes[`mealRecipe-${index}`] = {
      uid: `mealRecipe-${index}`,
      recipe: {
        recipeUid: plannedMeal.recipeUid ?? `recipe-${index}`,
        name: plannedMeal.recipeName,
        type: RecipeType.private,
        createdFromUid: "user-1",
      },
      plan: [],
      totalPortions: 0,
    };
  });
  return menuplan;
}

describe("getTodaysRecipeUids", () => {
  test("nennt jedes Rezept von heute genau einmal", () => {
    const menuplan = buildMenuplan(
      [
        {mealTypeName: "Zmorge", recipeName: "Zopf", recipeUid: "zopf"},
        {mealTypeName: "Znacht", recipeName: "Rösti", recipeUid: "roesti"},
        {mealTypeName: "Znacht", recipeName: "Zopf", recipeUid: "zopf"},
      ],
      ["Zmorge", "Znacht"],
    );

    expect(getTodaysRecipeUids(menuplan, NOON)).toEqual(["zopf", "roesti"]);
  });

  test("lässt andere Tage und gelöschte Rezepte weg", () => {
    const menuplan = buildMenuplan(
      [
        {
          mealTypeName: "Znacht",
          recipeName: "Morgen",
          recipeUid: "tomorrow",
          date: "2026-07-07",
        },
        {mealTypeName: "Znacht", recipeName: "Gelöscht", recipeUid: ""},
      ],
      ["Znacht"],
    );

    expect(getTodaysRecipeUids(menuplan, NOON)).toEqual([]);
  });
});

describe("isMealTypeStillRelevant", () => {
  test("vor der Grenzzeit ist die Mahlzeit relevant", () => {
    expect(isMealTypeStillRelevant("Znacht", CUTOFF_TIMES, NOON)).toBe(true);
  });

  test("nach der Grenzzeit nicht mehr", () => {
    expect(isMealTypeStillRelevant("Zmorge", CUTOFF_TIMES, NOON)).toBe(false);
  });

  test("genau zur Grenzzeit nicht mehr", () => {
    const atCutoff = new Date(2026, 6, 6, 20, 30);
    expect(isMealTypeStillRelevant("Znacht", CUTOFF_TIMES, atCutoff)).toBe(
      false,
    );
  });

  test("Gross- und Kleinschreibung, Leerzeichen und Synonyme spielen keine Rolle", () => {
    expect(isMealTypeStillRelevant(" frühstück ", CUTOFF_TIMES, NOON)).toBe(
      false,
    );
  });

  test("ein unbekannter Name bleibt immer sichtbar", () => {
    const lateEvening = new Date(2026, 6, 6, 23, 59);
    expect(
      isMealTypeStillRelevant("Mitternachtssnack", CUTOFF_TIMES, lateEvening),
    ).toBe(true);
  });
});

describe("buildTodaysMealGroups", () => {
  test("nimmt nur die Mahlzeiten von heute", () => {
    const menuplan = buildMenuplan(
      [
        {mealTypeName: "Znacht", recipeName: "Älplermagronen"},
        {mealTypeName: "Znacht", recipeName: "Risotto", date: "2026-07-07"},
      ],
      ["Znacht"],
    );

    const groups = buildTodaysMealGroups(menuplan, new Map(), [], NOON);

    expect(groups).toHaveLength(1);
    expect(groups[0].recipes.map((recipe) => recipe.recipeName)).toEqual([
      "Älplermagronen",
    ]);
  });

  test("sortiert nach der Reihenfolge der Mahlzeit-Typen", () => {
    const menuplan = buildMenuplan(
      [
        {mealTypeName: "Znacht", recipeName: "Risotto"},
        {mealTypeName: "Zmittag", recipeName: "Rösti"},
      ],
      ["Zmittag", "Znacht"],
    );

    const groups = buildTodaysMealGroups(menuplan, new Map(), [], NOON);

    expect(groups.map((group) => group.mealTypeName)).toEqual([
      "Zmittag",
      "Znacht",
    ]);
  });

  test("lässt Mahlzeiten nach ihrer Grenzzeit weg", () => {
    const menuplan = buildMenuplan(
      [
        {mealTypeName: "Zmorge", recipeName: "Porridge"},
        {mealTypeName: "Znacht", recipeName: "Risotto"},
      ],
      ["Zmorge", "Znacht"],
    );

    const groups = buildTodaysMealGroups(
      menuplan,
      new Map(),
      CUTOFF_TIMES,
      NOON,
    );

    expect(groups.map((group) => group.mealTypeName)).toEqual(["Znacht"]);
  });

  test("überspringt gelöschte Rezepte, ohne eine leere Gruppe zu zeigen", () => {
    const menuplan = buildMenuplan(
      [{mealTypeName: "Znacht", recipeName: "Gelöscht", recipeUid: ""}],
      ["Znacht"],
    );

    expect(buildTodaysMealGroups(menuplan, new Map(), [], NOON)).toEqual([]);
  });

  test("übernimmt Bild und Typ aus den geladenen Rezepten", () => {
    const menuplan = buildMenuplan(
      [{mealTypeName: "Znacht", recipeName: "Risotto"}],
      ["Znacht"],
    );
    const recipePictures = new Map([
      ["recipe-0", {pictureSrc: "risotto.jpg", type: RecipeType.public}],
    ]);

    const [group] = buildTodaysMealGroups(menuplan, recipePictures, [], NOON);

    expect(group.recipes[0]).toMatchObject({
      mealPlanRecipeUid: "mealRecipe-0",
      recipeUid: "recipe-0",
      pictureSrc: "risotto.jpg",
      recipeType: RecipeType.public,
    });
  });

  test("ohne geladenes Rezept bleibt das Bild leer und der Typ aus dem Menüplan", () => {
    const menuplan = buildMenuplan(
      [{mealTypeName: "Znacht", recipeName: "Risotto"}],
      ["Znacht"],
    );

    const [group] = buildTodaysMealGroups(menuplan, new Map(), [], NOON);

    expect(group.recipes[0]).toMatchObject({
      pictureSrc: "",
      recipeType: RecipeType.private,
    });
  });
});
