/**
 * Daten für die Karte des laufenden Anlasses: Menüplan, Rezeptbilder und Gruppen.
 * Was davon heute noch ansteht, entscheidet `todaysMealGroups.ts`.
 */
import {useEffect, useState} from "react";
import {useDatabase} from "../Database/DatabaseContext";
import {EventGroupConfiguration} from "../Event/GroupConfiguration/groupConfiguration.class";
import {
  buildTodaysMealGroups,
  getTodaysRecipeUids,
  OngoingMealTypeGroup,
} from "./todaysMealGroups";
import {RecipeType} from "../Recipe/recipe.class";
import {captureUnexpectedError} from "../../utils/errorUtils";

/**
 * Heute noch anstehende Mahlzeiten eines Anlasses.
 *
 * @param groupConfiguration Gruppen des Anlasses, nötig für den Text der Portionen.
 * @param mealGroups Mahlzeiten mit ihren Rezepten, leer wenn heute nichts mehr ansteht.
 */
export type TodaysMeals = {
  groupConfiguration: EventGroupConfiguration;
  mealGroups: OngoingMealTypeGroup[];
};

/**
 * Lädt die heute noch anstehenden Mahlzeiten eines Anlasses samt Rezeptbildern.
 *
 * @param eventUid UID des Anlasses.
 * @returns Die Mahlzeiten oder `null`, solange sie laden oder wenn das Laden
 *   fehlschlug. `null` heisst also «unbekannt» und nicht «nichts geplant».
 * @example
 * const todaysMeals = useTodaysMeals(event.uid);
 */
export const useTodaysMeals = (eventUid: string): TodaysMeals | null => {
  const database = useDatabase();
  const [data, setData] = useState<TodaysMeals | null>(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);

    Promise.all([
      database.menuplan.getMenuplanForUi(eventUid),
      database.eventGroupConfig.getGroupConfig(eventUid),
      database.menuplan.getCutoffTimes(),
    ])
      .then(async ([menuplan, groupConfigDomain, cutoffTimes]) => {
        if (cancelled) return;
        const groupConfiguration =
          database.eventGroupConfig.groupConfigDomainToUi(
            groupConfigDomain,
            eventUid,
          );

        const recipesByUid = await database.recipes.getRecipesByIds(
          getTodaysRecipeUids(menuplan),
        );
        const recipePictures = new Map(
          Array.from(recipesByUid.entries()).map(([uid, recipe]) => [
            uid,
            {
              pictureSrc: recipe.pictureSrc,
              type: recipe.recipeType as RecipeType,
            },
          ]),
        );

        if (!cancelled) {
          setData({
            groupConfiguration,
            mealGroups: buildTodaysMealGroups(
              menuplan,
              recipePictures,
              cutoffTimes,
            ),
          });
        }
      })
      .catch((fetchError) => {
        captureUnexpectedError(fetchError);
      });

    return () => {
      cancelled = true;
    };
  }, [eventUid, database]);

  return data;
};
