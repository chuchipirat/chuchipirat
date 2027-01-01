/**
 * Tests für propertyConflict: ob eine Eigenschaft im Namen der
 * Produkteigenschaft im Dialog widerspricht, und wie sich das lösen lässt.
 */
import {
  findPropertyConflict,
  resolvePropertyConflict,
} from "../propertyConflict";
import {NameProperty} from "../../Matching/productMatching.types";
import {Allergen, Diet, DietProperties} from "../../product.types";

/* =====================================================================
// Test-Daten
// ===================================================================== */
const diet = (dietValue: Diet, allergens: Allergen[] = []): DietProperties => ({
  diet: dietValue,
  allergens,
});

/* =====================================================================
// Widerspruch finden
// ===================================================================== */
describe("findPropertyConflict: Diät", () => {
  test.each([
    [NameProperty.VEGAN, Diet.Meat, "ist Fleisch"],
    [NameProperty.VEGAN, Diet.Vegetarian, "Vegetarisch"],
    [NameProperty.VEGETARIAN, Diet.Meat, "ist Fleisch"],
  ])("%s bei Diät %s: Widerspruch mit «%s»", (property, dietValue, label) => {
    expect(findPropertyConflict(property, diet(dietValue))).toEqual({
      currentLabel: label,
      resolveLabel:
        property === NameProperty.VEGAN
          ? "Auf «Vegan» setzen"
          : "Auf «Vegetarisch» setzen",
    });
  });

  test.each([
    [NameProperty.VEGAN, Diet.Vegan],
    [NameProperty.VEGETARIAN, Diet.Vegetarian],
    // Vegan ist auch vegetarisch
    [NameProperty.VEGETARIAN, Diet.Vegan],
  ])("%s bei Diät %s: kein Widerspruch", (property, dietValue) => {
    expect(findPropertyConflict(property, diet(dietValue))).toBeNull();
  });
});

describe("findPropertyConflict: Unverträglichkeiten", () => {
  test("laktosefrei, aber «mit Laktose» angekreuzt", () => {
    expect(
      findPropertyConflict(
        NameProperty.LACTOSE_FREE,
        diet(Diet.Vegetarian, [Allergen.Lactose]),
      ),
    ).toEqual({
      currentLabel: "mit Laktose",
      resolveLabel: "«mit Laktose» abwählen",
    });
  });

  test("glutenfrei, aber «mit Gluten» angekreuzt", () => {
    expect(
      findPropertyConflict(
        NameProperty.GLUTEN_FREE,
        diet(Diet.Vegan, [Allergen.Lactose, Allergen.Gluten]),
      ),
    ).toEqual({
      currentLabel: "mit Gluten",
      resolveLabel: "«mit Gluten» abwählen",
    });
  });

  test.each([
    [NameProperty.LACTOSE_FREE, [] as Allergen[]],
    [NameProperty.LACTOSE_FREE, [Allergen.Gluten]],
    [NameProperty.GLUTEN_FREE, [Allergen.Lactose]],
  ])("%s ohne passenden Haken: kein Widerspruch", (property, allergens) => {
    // «ist Fleisch» spielt für Unverträglichkeiten keine Rolle
    expect(findPropertyConflict(property, diet(Diet.Meat, allergens))).toBe(
      null,
    );
  });
});

/* =====================================================================
// Widerspruch lösen
// ===================================================================== */
describe("resolvePropertyConflict", () => {
  test("vegan setzt die Diät auf Vegan, Unverträglichkeiten bleiben", () => {
    expect(
      resolvePropertyConflict(
        NameProperty.VEGAN,
        diet(Diet.Meat, [Allergen.Gluten]),
      ),
    ).toEqual(diet(Diet.Vegan, [Allergen.Gluten]));
  });

  test("vegetarisch setzt die Diät auf Vegetarisch", () => {
    expect(
      resolvePropertyConflict(NameProperty.VEGETARIAN, diet(Diet.Meat)),
    ).toEqual(diet(Diet.Vegetarian));
  });

  test("laktosefrei nimmt nur Laktose weg, Diät bleibt", () => {
    expect(
      resolvePropertyConflict(
        NameProperty.LACTOSE_FREE,
        diet(Diet.Vegetarian, [Allergen.Lactose, Allergen.Gluten]),
      ),
    ).toEqual(diet(Diet.Vegetarian, [Allergen.Gluten]));
  });

  test("glutenfrei nimmt nur Gluten weg", () => {
    expect(
      resolvePropertyConflict(
        NameProperty.GLUTEN_FREE,
        diet(Diet.Meat, [Allergen.Lactose, Allergen.Gluten]),
      ),
    ).toEqual(diet(Diet.Meat, [Allergen.Lactose]));
  });

  test.each([Diet.Vegetarian, Diet.Vegan])(
    "vegetarisch lässt Diät %s stehen",
    (dietValue) => {
      expect(
        resolvePropertyConflict(NameProperty.VEGETARIAN, diet(dietValue)),
      ).toEqual(diet(dietValue));
    },
  );

  test.each(Object.values(NameProperty))(
    "%s ändert die Eingabe nicht, sondern liefert eine neue Kopie",
    (property) => {
      const before = diet(Diet.Meat, [Allergen.Lactose, Allergen.Gluten]);
      const snapshot = {...before, allergens: [...before.allergens]};

      const after = resolvePropertyConflict(property, before);

      expect(before).toEqual(snapshot);
      expect(after).not.toBe(before);
      expect(after.allergens).not.toBe(before.allergens);
    },
  );

  test("danach gibt es keinen Widerspruch mehr", () => {
    Object.values(NameProperty).forEach((property) => {
      const resolved = resolvePropertyConflict(
        property,
        diet(Diet.Meat, [Allergen.Lactose, Allergen.Gluten]),
      );

      expect(findPropertyConflict(property, resolved)).toBeNull();
    });
  });
});
