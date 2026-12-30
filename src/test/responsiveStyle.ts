/**
 * Liest CSS-Werte, die von der Fensterbreite abhängen. jsdom wertet Media Queries
 * nicht aus, darum sieht `toHaveStyle` Breakpoints aus `sx` nicht.
 */

/**
 * Prüft, ob eine Media Query mit `min-width` und `max-width` zur Breite passt.
 *
 * @param query Text der Media Query, zum Beispiel `(min-width:600px)`.
 * @param width Breite in Pixeln.
 * @returns `true`, wenn alle Bedingungen erfüllt sind.
 */
const matchesWidth = (query: string, width: number): boolean => {
  const conditions = [...query.matchAll(/(min|max)-width:\s*([\d.]+)px/g)];
  return (
    conditions.length > 0 &&
    conditions.every(([, bound, limit]) =>
      bound === "min" ? width >= Number(limit) : width <= Number(limit),
    )
  );
};

/**
 * Liefert den CSS-Wert, der bei einer Fensterbreite für ein Element gilt. Die
 * letzte passende Regel gewinnt, die Spezifität bleibt unberücksichtigt.
 *
 * @param element Gerendertes Element.
 * @param property CSS-Eigenschaft in Schreibweise mit Bindestrich.
 * @param width Fensterbreite in Pixeln.
 * @returns Der Wert oder leerer Text, wenn keine Regel ihn setzt.
 * @example
 * getStyleAtWidth(card, "flex-direction", 390); // "row"
 */
export const getStyleAtWidth = (
  element: Element,
  property: string,
  width: number,
): string => {
  let value = "";
  const readRules = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule) {
        if (matchesWidth(rule.media.mediaText, width)) readRules(rule.cssRules);
      } else if (
        rule instanceof CSSStyleRule &&
        element.matches(rule.selectorText)
      ) {
        value = rule.style.getPropertyValue(property) || value;
      }
    }
  };
  Array.from(document.styleSheets).forEach((sheet) =>
    readRules(sheet.cssRules),
  );
  return value;
};
