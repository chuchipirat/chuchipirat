/**
 * Übersetzt Produkte und Materialien in die Einträge, die der Index der
 * Abgleich-Logik erwartet.
 */
import {Material} from "../../Material/material.types";
import {MatchCandidate} from "../Matching/productMatching.types";
import {Product} from "../product.types";

/**
 * Macht aus einem Produkt einen Eintrag für den Index.
 *
 * @param product Produkt von `/products`, auch deaktiviert.
 * @returns Nur die Felder, die der Index braucht.
 */
const productToCandidate = (product: Product): MatchCandidate => ({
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
const materialToCandidate = (material: Material): MatchCandidate => ({
  uid: material.uid,
  name: material.name,
  source: "material",
  usable: material.usable,
});

/**
 * Fasst Produkte und Materialien zu einer Liste für den Index zusammen.
 *
 * Deaktivierte Einträge bleiben drin: Ein gleicher Name soll auch dann
 * blockieren, und ein Material mit gleichem Namen ergibt den Hinweis
 * «in der anderen Liste».
 *
 * @param products Produkte, zuerst in der Liste.
 * @param materials Materialien; leer, wenn sie nicht geladen werden konnten.
 * @returns Einträge mit Herkunft `product` bzw. `material`.
 * @example
 * toMatchCandidates([zimt], [alufolie])
 * // [{uid: "p-zimt", name: "Zimt", source: "product", usable: true},
 * //  {uid: "m-alufolie", name: "Alufolie", source: "material", usable: true}]
 */
export const toMatchCandidates = (
  products: Product[],
  materials: Material[],
): MatchCandidate[] => [
  ...products.map((product) => productToCandidate(product)),
  ...materials.map((material) => materialToCandidate(material)),
];
