/**
 * Styles der Anlass-Karte (`eventCard.tsx`) in ihren drei Anordnungen.
 */

/**
 * Anordnung der Anlass-Karte: Bild über dem Text (`card`), kleines Bild neben dem
 * Text (`row`) oder Zeile unter 600 px und Karte darüber (`rowOnMobile`).
 */
export type EventCardLayout = "card" | "row" | "rowOnMobile";

/**
 * Wählt den Wert zur Anordnung. So steht jede Eigenschaft nur einmal, mit beiden
 * Werten nebeneinander.
 *
 * @param layout Gewählte Anordnung.
 * @param values Werte für Karte und Zeile.
 * @returns Der passende Wert, bei `rowOnMobile` beide nach Breakpoint.
 * @example
 * byLayout("rowOnMobile", {card: "column", row: "row"}) // {xs: "row", sm: "column"}
 */
const byLayout = <Value>(
  layout: EventCardLayout,
  {card, row}: {card: Value; row: Value},
) => {
  if (layout === "rowOnMobile") return {xs: row, sm: card};
  return layout === "row" ? row : card;
};

/**
 * Styles der Anlass-Karte. Karte und Zeile sind dieselben Elemente, nur diese
 * Werte unterscheiden sich.
 *
 * @param layout Gewählte Anordnung.
 * @returns Style-Objekte für die `sx`-Prop.
 */
export const getEventCardStyles = (layout: EventCardLayout) => ({
  content: {
    flexDirection: byLayout(layout, {card: "column", row: "row"}),
    alignItems: byLayout(layout, {card: "stretch", row: "center"}),
  },
  media: {
    width: byLayout(layout, {card: "100%", row: "88px"}),
    overflow: "hidden",
    flexShrink: 0,
  },
  image: {
    aspectRatio: byLayout(layout, {card: "16 / 9", row: "1 / 1"}),
    objectFit: byLayout(layout, {card: "contain", row: "cover"}),
    objectPosition: "center",
    transition: "transform 0.5s ease",
  },
  header: {
    flexGrow: byLayout(layout, {card: 0, row: 1}),
    padding: byLayout(layout, {card: 2, row: 1.5}),
    minWidth: 0,
    "& .MuiCardHeader-title": {
      typography: byLayout(layout, {card: "h5", row: "subtitle1"}),
      overflowWrap: "anywhere",
    },
  },
  /** Auf der Karte über dem Bild, in der Zeile hinter dem Text, weil es das kleine Bild verdecken würde. */
  countdown: {
    position: byLayout(layout, {card: "absolute", row: "static"}),
    order: byLayout(layout, {card: 0, row: 1}),
    marginRight: byLayout(layout, {card: 0, row: 1.5}),
    top: 8,
    left: 8,
    zIndex: 1,
  },
});
