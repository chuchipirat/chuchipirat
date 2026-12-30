/**
 * Ermittelt aus dem Menüplan, was heute noch gekocht wird.
 *
 * Reine Funktionen ohne Datenbankzugriff, das Laden übernimmt `useTodaysMeals`.
 */
import {formatLocalDate} from "../../utils/dateUtils";
import {MealTypeCutoffDomain} from "../Database/Repository/MenuplanRepository";
import {MenuplanData, PortionPlan} from "../Event/Menuplan/menuplan.types";
import {RecipeType} from "../Recipe/recipe.class";

/**
 * Prüft, ob ein Mahlzeit-Typ anhand seines Namens noch relevant ist (Cutoff-
 * Zeit aus der Admin-Konfiguration noch nicht erreicht). Mahlzeit-Typ-Namen
 * sind komplett freier Text pro Event — Namen ohne Konfigurationstreffer
 * gelten daher immer als relevant (sicherer Fallback statt versehentlichem
 * Ausblenden einer nicht erkannten Mahlzeit).
 *
 * @param mealTypeName - Name des Mahlzeit-Typs (Freitext, zum Beispiel «Zmorge»).
 * @param cutoffTimes - Admin-konfigurierte Cutoff-Zeiten.
 * @param now - Referenzzeitpunkt (Standard: jetzt).
 * @returns true, wenn die Mahlzeit noch relevant ist.
 */
export function isMealTypeStillRelevant(
  mealTypeName: string,
  cutoffTimes: MealTypeCutoffDomain[],
  now: Date = new Date(),
): boolean {
  const normalizedName = mealTypeName.trim().toLowerCase();
  const match = cutoffTimes.find((cutoff) =>
    cutoff.names.some((name) => name.trim().toLowerCase() === normalizedName),
  );
  if (!match) return true;

  const [hours, minutes] = match.cutoffTime.split(":").map(Number);
  const cutoffDate = new Date(now);
  cutoffDate.setHours(hours, minutes, 0, 0);

  return now < cutoffDate;
}

/** Ein heute noch anstehendes Rezept mit allen für die kleine Karte nötigen Anzeigedaten. */
export type OngoingMealRecipeDisplay = {
  mealPlanRecipeUid: string;
  recipeUid: string;
  recipeName: string;
  variantName?: string;
  recipeType: RecipeType;
  pictureSrc: string;
  plan: PortionPlan[];
};

/** Ein Mahlzeit-Typ mit den heute noch anstehenden Rezepten. */
export type OngoingMealTypeGroup = {
  mealTypeName: string;
  recipes: OngoingMealRecipeDisplay[];
};

/**
 * Baut die heute noch anstehenden Mahlzeiten eines Menuplans, gruppiert nach
 * Mahlzeit-Typ (in dessen Sortierreihenfolge) und gefiltert nach den
 * admin-konfigurierten Cutoff-Zeiten.
 *
 * @param menuplan - Der vollständige Menuplan des Events.
 * @param recipePictures - Bild-URL und Typ je Rezept-UID (separat geladen, da MenuplanData keine Bilder führt).
 * @param cutoffTimes - Admin-konfigurierte Cutoff-Zeiten.
 * @param now - Referenzzeitpunkt für das Datum und die Cutoff-Zeiten (Standard: jetzt).
 * @returns Nach Mahlzeit-Typ gruppierte, sortierte, noch relevante Rezeptlisten.
 */
export function buildTodaysMealGroups(
  menuplan: MenuplanData,
  recipePictures: Map<string, {pictureSrc: string; type: RecipeType}>,
  cutoffTimes: MealTypeCutoffDomain[],
  now: Date = new Date(),
): OngoingMealTypeGroup[] {
  const todayStr = formatLocalDate(now);
  const mealTypeUidsSeen: string[] = [];
  const grouped = new Map<string, OngoingMealRecipeDisplay[]>();

  Object.values(menuplan.meals)
    .filter((meal) => meal.date === todayStr)
    .forEach((meal) => {
      meal.menuOrder.forEach((menueUid) => {
        menuplan.menues[menueUid]?.mealRecipeOrder.forEach((mealRecipeUid) => {
          const mealRecipe = menuplan.mealRecipes[mealRecipeUid];
          if (!mealRecipe?.recipe.recipeUid) return; // gelöschtes Rezept überspringen

          if (!grouped.has(meal.mealType)) {
            grouped.set(meal.mealType, []);
            mealTypeUidsSeen.push(meal.mealType);
          }
          const picture = recipePictures.get(mealRecipe.recipe.recipeUid);
          grouped.get(meal.mealType)!.push({
            mealPlanRecipeUid: mealRecipe.uid,
            recipeUid: mealRecipe.recipe.recipeUid,
            recipeName: mealRecipe.recipe.name,
            variantName: mealRecipe.recipe.variantName,
            recipeType: picture?.type ?? mealRecipe.recipe.type,
            pictureSrc: picture?.pictureSrc ?? "",
            plan: mealRecipe.plan,
          });
        });
      });
    });

  return mealTypeUidsSeen
    .map((mealTypeUid) => ({
      mealTypeName: menuplan.mealTypes.entries[mealTypeUid]?.name ?? "",
      sortIndex: menuplan.mealTypes.order.indexOf(mealTypeUid),
      recipes: grouped.get(mealTypeUid) ?? [],
    }))
    .filter((group) =>
      isMealTypeStillRelevant(group.mealTypeName, cutoffTimes, now),
    )
    .sort((mealA, mealB) => mealA.sortIndex - mealB.sortIndex)
    .map(({mealTypeName, recipes}) => ({mealTypeName, recipes}));
}

/**
 * Sammelt die Rezepte, die heute im Menüplan stehen, um ihre Bilder zu laden.
 * Gelöschte Rezepte fehlen.
 *
 * @param menuplan - Der vollständige Menuplan des Events.
 * @param now - Referenzzeitpunkt für das Datum (Standard: jetzt).
 * @returns UID jedes Rezepts, auch bei mehrfacher Einplanung nur einmal.
 * @example
 * await database.recipes.getRecipesByIds(getTodaysRecipeUids(menuplan));
 */
export function getTodaysRecipeUids(
  menuplan: MenuplanData,
  now: Date = new Date(),
): string[] {
  const todayString = formatLocalDate(now);

  const recipeUids = Object.values(menuplan.meals)
    .filter((meal) => meal.date === todayString)
    .flatMap((meal) => meal.menuOrder)
    .flatMap((menuUid) => menuplan.menues[menuUid]?.mealRecipeOrder ?? [])
    .map(
      (mealRecipeUid) => menuplan.mealRecipes[mealRecipeUid]?.recipe.recipeUid,
    )
    .filter((recipeUid) => Boolean(recipeUid));

  return [...new Set(recipeUids)];
}
