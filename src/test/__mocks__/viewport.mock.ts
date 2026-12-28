/**
 * Simuliert die Fensterbreite in Tests. jsdom kennt kein brauchbares
 * `matchMedia`, darum trifft ohne diesen Mock keine Media Query zu.
 */

/** Fensterbreite in Pixeln oder `null`, wenn nichts simuliert wird. */
let viewportWidth: number | null = null;

/** Alle abonnierten Queries, damit ein Breitenwechsel sie benachrichtigt. */
const changeListeners = new Set<() => void>();

/**
 * Prüft `min-width` und `max-width` einer Media Query gegen die simulierte
 * Breite. Andere Bedingungen (zum Beispiel `prefers-color-scheme`) treffen nie zu.
 *
 * @param query Media Query, wie sie `theme.breakpoints` erzeugt.
 * @returns `true`, wenn alle Breiten-Bedingungen erfüllt sind.
 */
const matchesViewport = (query: string): boolean => {
  const conditions = [...query.matchAll(/\((min|max)-width:\s*([\d.]+)px\)/g)];
  if (viewportWidth === null || conditions.length === 0) return false;

  const width = viewportWidth;
  return conditions.every(([, bound, limit]) =>
    bound === "min" ? width >= Number(limit) : width <= Number(limit),
  );
};

/**
 * Setzt die simulierte Fensterbreite. Ist schon etwas gerendert, gehört der
 * Aufruf in `act`, weil er Komponenten neu rendern lässt.
 *
 * @param width Breite in Pixeln.
 * @example
 * mockViewportWidth(390); // Handy
 * act(() => mockViewportWidth(844)); // Handy gedreht
 */
export const mockViewportWidth = (width: number): void => {
  viewportWidth = width;
  window.matchMedia = ((query: string) => ({
    get matches() {
      return matchesViewport(query);
    },
    media: query,
    addEventListener: (_type: string, listener: () => void) =>
      changeListeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) =>
      changeListeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  changeListeners.forEach((listener) => listener());
};

/** Entfernt den Mock wieder; gehört in `afterEach`. */
export const resetViewportWidth = (): void => {
  viewportWidth = null;
  changeListeners.clear();
  Reflect.deleteProperty(window, "matchMedia");
};
