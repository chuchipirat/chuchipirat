/**
 * Unit-Tests für die Factory-Funktionen in product.types
 * (createEmptyProduct, createEmptyDietProperty).
 */
// Polyfill fuer jsdom (react-router benoetigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(globalThis, {TextEncoder, TextDecoder});

import {
  Diet,
  createEmptyDietProperty,
  createEmptyProduct,
} from "../product.types";

// =====================================================================
// createEmptyDietProperty
// =====================================================================

describe("createEmptyDietProperty", () => {
  it("gibt korrekte Standardwerte zurueck", () => {
    const dietProperty = createEmptyDietProperty();

    expect(dietProperty.allergens).toEqual([]);
    expect(dietProperty.diet).toBe(Diet.Meat);
  });

  it("gibt bei jedem Aufruf ein neues Objekt zurueck", () => {
    const first = createEmptyDietProperty();
    const second = createEmptyDietProperty();

    expect(first).not.toBe(second);
    expect(first.allergens).not.toBe(second.allergens);
  });
});

// =====================================================================
// createEmptyProduct
// =====================================================================

describe("createEmptyProduct", () => {
  it("gibt korrekte Standardwerte zurueck", () => {
    const product = createEmptyProduct();

    expect(product.uid).toBe("");
    expect(product.name).toBe("");
    expect(product.department).toEqual({uid: "", name: ""});
    expect(product.shoppingUnit).toBe("");
    expect(product.dietProperties).toEqual({
      allergens: [],
      diet: Diet.Meat,
    });
    expect(product.usable).toBe(false);
  });

  it("gibt bei jedem Aufruf ein neues Objekt zurueck", () => {
    const first = createEmptyProduct();
    const second = createEmptyProduct();

    expect(first).not.toBe(second);
    expect(first.department).not.toBe(second.department);
    expect(first.dietProperties).not.toBe(second.dietProperties);
  });
});
