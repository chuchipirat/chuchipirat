/**
 * Widerspruch zwischen einer Eigenschaft im Namen («vegan», «laktosefrei»)
 * und der Produkteigenschaft im Dialog, und wie er sich lösen lässt.
 */
import {
  HAS_GLUTEN,
  HAS_LACTOSE,
  IS_MEAT,
  IS_VEGAN,
  IS_VEGETARIAN,
  NAME_CHECK_PROPERTY_SET,
  NAME_CHECK_PROPERTY_UNCHECK,
} from "../../../constants/text";
import {NameProperty} from "../Matching/productMatching.types";
import {Allergen, Diet, DietProperties} from "../product.types";

/** Was dem Namen widerspricht und wie der Button zum Lösen heisst. */
export type PropertyConflict = {
  /** Gewählte Produkteigenschaft, wie im Dialog beschriftet: «ist Fleisch», «mit Laktose». */
  currentLabel: string;
  /** Beschriftung des Buttons: «Auf «Vegan» setzen», ««mit Laktose» abwählen». */
  resolveLabel: string;
};

/** Beschriftung jeder Diät, wie im Dialog bei den Optionen. */
const DIET_LABEL: Record<Diet, string> = {
  [Diet.Vegan]: IS_VEGAN,
  [Diet.Vegetarian]: IS_VEGETARIAN,
  [Diet.Meat]: IS_MEAT,
};

/**
 * Prüft, ob die Produkteigenschaft der Eigenschaft im Namen widerspricht.
 *
 * Vegan widerspricht jeder anderen Diät; vegetarisch nur «ist Fleisch», denn
 * Vegan ist auch vegetarisch. Laktose- und glutenfrei widersprechen nur dem
 * passenden Haken, die Diät spielt dort keine Rolle.
 *
 * @param property Eigenschaft aus dem Namen.
 * @param dietProperties Produkteigenschaft, wie sie im Dialog steht.
 * @returns Widerspruch mit Beschriftungen, oder `null`, wenn alles passt.
 * @example
 * findPropertyConflict(NameProperty.VEGAN, {diet: Diet.Meat, allergens: []})
 * // {currentLabel: "ist Fleisch", resolveLabel: "Auf «Vegan» setzen"}
 */
export const findPropertyConflict = (
  property: NameProperty,
  dietProperties: DietProperties,
): PropertyConflict | null => {
  switch (property) {
    case NameProperty.VEGAN:
      return dietProperties.diet !== Diet.Vegan
        ? {
            currentLabel: DIET_LABEL[dietProperties.diet],
            resolveLabel: NAME_CHECK_PROPERTY_SET(IS_VEGAN),
          }
        : null;
    case NameProperty.VEGETARIAN:
      return dietProperties.diet === Diet.Meat
        ? {
            currentLabel: DIET_LABEL[dietProperties.diet],
            resolveLabel: NAME_CHECK_PROPERTY_SET(IS_VEGETARIAN),
          }
        : null;
    case NameProperty.LACTOSE_FREE:
      return dietProperties.allergens.includes(Allergen.Lactose)
        ? {
            currentLabel: HAS_LACTOSE,
            resolveLabel: NAME_CHECK_PROPERTY_UNCHECK(HAS_LACTOSE),
          }
        : null;
    case NameProperty.GLUTEN_FREE:
      return dietProperties.allergens.includes(Allergen.Gluten)
        ? {
            currentLabel: HAS_GLUTEN,
            resolveLabel: NAME_CHECK_PROPERTY_UNCHECK(HAS_GLUTEN),
          }
        : null;
  }
};

/**
 * Passt die Produkteigenschaft an die Eigenschaft im Namen an.
 *
 * Ändert nur, was widerspricht: vegetarisch macht aus «ist Fleisch»
 * «Vegetarisch» und lässt Vegan stehen; laktose- und glutenfrei entfernen nur
 * ihren Haken. Liefert immer eine neue Kopie, auch für `allergens`, weil der
 * Dialog sie direkt in seinen Zustand übernimmt.
 *
 * @param property Eigenschaft aus dem Namen.
 * @param dietProperties Produkteigenschaft, wie sie im Dialog steht; bleibt unverändert.
 * @returns Neue Produkteigenschaft ohne Widerspruch.
 * @example
 * resolvePropertyConflict(NameProperty.LACTOSE_FREE,
 *   {diet: Diet.Vegan, allergens: [Allergen.Lactose, Allergen.Gluten]})
 * // {diet: Diet.Vegan, allergens: [Allergen.Gluten]}
 */
export const resolvePropertyConflict = (
  property: NameProperty,
  dietProperties: DietProperties,
): DietProperties => {
  switch (property) {
    case NameProperty.VEGAN:
      return {allergens: [...dietProperties.allergens], diet: Diet.Vegan};
    case NameProperty.VEGETARIAN:
      return dietProperties.diet === Diet.Meat
        ? {allergens: [...dietProperties.allergens], diet: Diet.Vegetarian}
        : {allergens: [...dietProperties.allergens], diet: dietProperties.diet};
    case NameProperty.LACTOSE_FREE:
      return {
        allergens: dietProperties.allergens.filter(
          (allergen) => allergen !== Allergen.Lactose,
        ),
        diet: dietProperties.diet,
      };
    case NameProperty.GLUTEN_FREE:
      return {
        allergens: dietProperties.allergens.filter(
          (allergen) => allergen !== Allergen.Gluten,
        ),
        diet: dietProperties.diet,
      };
  }
};
