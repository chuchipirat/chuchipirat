/**
 * Hook, der das Suchverhalten der Rezeptsuche an Umami meldet: jede
 * abgeschlossene Suche und jede Wahl eines Rezepts aus der Liste.
 */
import React from "react";

import {trackEvent} from "../Analytics/analyticsService";
import {AnalyticsEvent} from "../Analytics/analyticsEvents";
import {useDebouncedValue} from "../../hooks/useDebouncedValue";
import {SearchSettings} from "./recipeList.types";
import {buildRecipeListQuery, getRecipeListQueryKey} from "./recipeListUtils";
import {
  RecipeSearchSource,
  buildRecipeSearchEventData,
  getRecipeSearchMode,
} from "./recipeSearchAnalytics";
import {UseRecipeListResult} from "./useRecipeList";

/**
 * Pause ohne Änderung, nach der eine Suche als abgeschlossen gilt. Bewusst
 * länger als beim Laden der Liste, damit Tipp-Pausen nicht als Suchen zählen.
 */
const SEARCH_SETTLED_MS = 1500;

/** Art der Wahl: Rezept öffnen oder direkt in den Menüplan übernehmen. */
type RecipeSelectAction = "open" | "select";

/**
 * Parameter für {@link useRecipeSearchTracking}.
 *
 * @param searchSettings Aktuelle Sucheinstellungen.
 * @param list Stand der Rezeptliste zu diesen Einstellungen.
 * @param source Ort der Suche.
 */
type UseRecipeSearchTrackingParams = {
  searchSettings: SearchSettings;
  list: Pick<
    UseRecipeListResult,
    "total" | "isProvisional" | "restoredFromCache"
  >;
  source: RecipeSearchSource;
};

/**
 * Meldet abgeschlossene Suchen selbstständig und die Wahl eines Rezepts auf
 * Aufruf. Dieselbe Suche wird nicht zweimal hintereinander gemeldet (z.B. nach
 * dem Nachladen oder nach der Rückkehr aus einem Rezept).
 *
 * @param params Siehe {@link UseRecipeSearchTrackingParams}.
 * @returns `trackResultSelected`: beim Öffnen oder Übernehmen eines Rezepts aufrufen.
 * @example
 * const {trackResultSelected} = useRecipeSearchTracking({searchSettings, list, source: "recipe"});
 * trackResultSelected("open");
 */
export const useRecipeSearchTracking = ({
  searchSettings,
  list,
  source,
}: UseRecipeSearchTrackingParams) => {
  const {total, isProvisional, restoredFromCache} = list;
  const queryKey = getRecipeListQueryKey(buildRecipeListQuery(searchSettings));
  const settledQueryKey = useDebouncedValue(queryKey, SEARCH_SETTLED_MS);
  // Eine wiederhergestellte Suche wurde schon vor dem Öffnen des Rezepts gemeldet
  const lastReportedKeyRef = React.useRef(restoredFromCache ? queryKey : null);

  const reportSearch = React.useCallback(() => {
    if (
      getRecipeSearchMode(searchSettings) === "none" ||
      lastReportedKeyRef.current === queryKey
    ) {
      return;
    }
    lastReportedKeyRef.current = queryKey;
    trackEvent(
      AnalyticsEvent.RECIPE_SEARCH,
      buildRecipeSearchEventData({searchSettings, source, resultCount: total}),
    );
  }, [searchSettings, queryKey, source, total]);

  React.useEffect(() => {
    if (settledQueryKey !== queryKey || isProvisional) return;
    reportSearch();
  }, [settledQueryKey, queryKey, isProvisional, reportSearch]);

  const trackResultSelected = (action: RecipeSelectAction) => {
    // Schnelle Wahl vor Ablauf der Pause: Die Seite wird beim Öffnen verlassen,
    // die Suche ginge sonst verloren
    reportSearch();
    trackEvent(AnalyticsEvent.RECIPE_SEARCH_RESULT_SELECTED, {
      source,
      searchMode: getRecipeSearchMode(searchSettings),
      action,
    });
  };

  return {trackResultSelected};
};
