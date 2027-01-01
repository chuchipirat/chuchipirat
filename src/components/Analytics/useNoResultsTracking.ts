/**
 * Hook, der erfolglose Suchen an Umami meldet (`search_no_results`).
 */
import React from "react";

import {useDebouncedValue} from "../../hooks/useDebouncedValue";
import {AnalyticsEvent} from "./analyticsEvents";
import {trackEvent} from "./analyticsService";

/**
 * Pause ohne Tippen, nach der ein Begriff als fertig gilt. Bewusst lang, damit
 * Zwischenstände nicht gemeldet werden; wer schneller weitergeht, verlässt
 * dabei das Feld und wird darüber erfasst.
 */
const SEARCH_TERM_SETTLED_MS = 3000;

/**
 * Parameter für {@link useNoResultsTracking}.
 *
 * @param searchString Aktueller Inhalt des Suchfelds.
 * @param hasNoResults Ob die Suche nach genau diesem Text keine Treffer hat.
 * @param source Ort der Suche (z.B. `product`).
 */
type UseNoResultsTrackingParams = {
  searchString: string;
  hasNoResults: boolean;
  source: "recipe" | "recipe_drawer" | "product" | "material";
};

/**
 * Meldet einen erfolglosen Suchbegriff erst, wenn die Person bei ihm stehen
 * bleibt: nach einer längeren Pause oder beim Verlassen des Suchfelds. Derselbe
 * Begriff wird nicht zweimal hintereinander gemeldet; ein Begriff, der beim
 * Einhängen schon im Feld steht (wiederhergestellte Suche), gilt als gemeldet.
 *
 * @param params Siehe {@link UseNoResultsTrackingParams}.
 * @returns `onSearchFieldBlur`: als `onBlur` ans Suchfeld geben.
 * @example
 * const {onSearchFieldBlur} = useNoResultsTracking({
 *   searchString,
 *   hasNoResults: filteredProducts.length === 0,
 *   source: "product",
 * });
 */
export const useNoResultsTracking = ({
  searchString,
  hasNoResults,
  source,
}: UseNoResultsTrackingParams) => {
  const term = searchString.trim();
  const settledTerm = useDebouncedValue(term, SEARCH_TERM_SETTLED_MS);
  // Als State statt direkter Meldung: Beim Verlassen des Felds kann die Antwort
  // der Datenbank noch offen sein, dann wird gemeldet, sobald sie da ist
  const [termOnBlur, setTermOnBlur] = React.useState("");
  const lastReportedTermRef = React.useRef(term);

  React.useEffect(() => {
    const isFinished = term === settledTerm || term === termOnBlur;
    if (
      !term ||
      !isFinished ||
      !hasNoResults ||
      lastReportedTermRef.current === term
    ) {
      return;
    }
    lastReportedTermRef.current = term;
    trackEvent(AnalyticsEvent.SEARCH_NO_RESULTS, {source, searchTerm: term});
  }, [term, settledTerm, termOnBlur, hasNoResults, source]);

  const onSearchFieldBlur = () => setTermOnBlur(term);

  return {onSearchFieldBlur};
};
