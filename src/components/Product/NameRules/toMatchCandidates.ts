/**
 * Übersetzt Produkte und Materialien in die Einträge, die der Index der
 * Abgleich-Logik erwartet.
 */
import {
  MatchCandidate,
  DeactivatedItem,
  MatchSource,
} from "../Matching/productMatching.types";
import {Product} from "../product.types";

/**
 * Eintrag einer Seitenliste, nur mit den Feldern, die der Index liest.
 *
 * Schmal statt `Product`/`Material`, damit auch direkt geladene Listen
 * (`ProductDomain`) ohne Umwandlung passen; ein Material hat dieselben Felder.
 */
type ListItem = Pick<Product, "uid" | "name" | "usable">;

/** Deaktivierte Namen, die zusätzlich zu den Seitenlisten in den Index kommen. */
export type DeactivatedItems = {
  /** Deaktivierte Produkte. */
  products: DeactivatedItem[];
  /** Deaktivierte Materialien. */
  materials: DeactivatedItem[];
};

/** Standard ohne deaktivierte Namen, z.B. für den Regel-Tester. */
const NO_DEACTIVATED_ITEMS: DeactivatedItems = {products: [], materials: []};

/**
 * Macht aus einem Produkt einen Eintrag für den Index.
 *
 * @param product Produkt von `/products`, auch deaktiviert.
 * @returns Nur die Felder, die der Index braucht.
 */
const productToCandidate = (product: ListItem): MatchCandidate => ({
  uid: product.uid,
  name: product.name,
  source: "product",
  usable: product.usable,
});

/**
 * Macht aus einem Material einen Eintrag für den Index.
 *
 * @param material Material, auch deaktiviert.
 * @returns Nur die Felder, die der Index braucht.
 */
const materialToCandidate = (material: ListItem): MatchCandidate => ({
  uid: material.uid,
  name: material.name,
  source: "material",
  usable: material.usable,
});

/**
 * Macht aus einem deaktivierten Namen einen Eintrag für den Index.
 *
 * @param deactivatedItem Deaktiviertes Produkt oder Material.
 * @param source Liste, aus der der Name stammt.
 * @returns Eintrag mit `usable: false`: blockiert den gleichen Namen, wird
 * aber nie vorgeschlagen.
 */
const deactivatedToCandidate = (
  deactivatedItem: DeactivatedItem,
  source: MatchSource,
): MatchCandidate => ({
  uid: deactivatedItem.uid,
  name: deactivatedItem.name,
  source,
  usable: false,
});

/**
 * Fasst Produkte, Materialien und deaktivierte Namen zu einer Liste für den
 * Index zusammen.
 *
 * Deaktivierte Einträge bleiben drin: Ein gleicher Name soll auch dann
 * blockieren, und ein Material mit gleichem Namen ergibt den Hinweis
 * «in der anderen Liste». Steht ein deaktivierter Name schon in einer
 * Seitenliste (z.B. auf `/products`), zählt nur der Eintrag der Seitenliste:
 * Er ist aktueller, und doppelt gäbe es zwei gleiche Vorschläge.
 *
 * @param products Produkte, zuerst in der Liste.
 * @param materials Materialien; leer, wenn sie nicht geladen werden konnten.
 * @param deactivated Deaktivierte Namen, die die Seite nicht geladen hat;
 * ohne Angabe keine.
 * @returns Einträge in der Reihenfolge Produkte, Materialien, deaktivierte
 * Produkte, deaktivierte Materialien; jede `uid` einmal.
 * @example
 * toMatchCandidates([zimt], [alufolie], {
 *   products: [{uid: "p-zimt-alt", name: "Zimt alt"}],
 *   materials: [],
 * })
 * // [{uid: "p-zimt", name: "Zimt", source: "product", usable: true},
 * //  {uid: "m-alufolie", name: "Alufolie", source: "material", usable: true},
 * //  {uid: "p-zimt-alt", name: "Zimt alt", source: "product", usable: false}]
 */
export const toMatchCandidates = (
  products: ListItem[],
  materials: ListItem[],
  deactivated: DeactivatedItems = NO_DEACTIVATED_ITEMS,
): MatchCandidate[] => {
  const listedCandidates = [
    ...products.map((product) => productToCandidate(product)),
    ...materials.map((material) => materialToCandidate(material)),
  ];

  const listedUids = new Set(
    listedCandidates.map((candidate) => candidate.uid),
  );

  const deactivatedCandidates = [
    ...deactivated.products.map((deactivatedProduct) =>
      deactivatedToCandidate(deactivatedProduct, "product"),
    ),
    ...deactivated.materials.map((deactivatedMaterial) =>
      deactivatedToCandidate(deactivatedMaterial, "material"),
    ),
  ];

  return [
    ...listedCandidates,
    ...deactivatedCandidates.filter(
      (candidate) => !listedUids.has(candidate.uid),
    ),
  ];
};
