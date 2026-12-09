/**
 * Tests für toMatchCandidates: macht aus Produkten und Materialien die
 * Einträge, die der Index der Abgleich-Logik erwartet.
 */
import {toMatchCandidates} from "../toMatchCandidates";
import {createEmptyProduct, Product} from "../../product.types";
import {createEmptyMaterial, Material} from "../../../Material/material.types";
import {
  ItemDeactivation,
  ItemDeactivationReason,
} from "../../Matching/productMatching.types";

/** Deaktivierung ohne Grund-Details; für den Index zählt nur, dass sie deaktiviert sind. */
const OTHER: ItemDeactivation = {
  reason: ItemDeactivationReason.OTHER,
  note: null,
  replacementUid: null,
};

const product = (uid: string, name: string, usable = true): Product => ({
  ...createEmptyProduct(),
  uid,
  name,
  usable,
});

const material = (uid: string, name: string, usable = true): Material => ({
  ...createEmptyMaterial(),
  uid,
  name,
  usable,
});

describe("toMatchCandidates", () => {
  test("Produkte und Materialien mit Herkunft, Produkte zuerst", () => {
    const candidates = toMatchCandidates(
      [product("p-zimt", "Zimt")],
      [material("m-alufolie", "Alufolie")],
    );

    expect(candidates).toEqual([
      {uid: "p-zimt", name: "Zimt", source: "product", usable: true},
      {uid: "m-alufolie", name: "Alufolie", source: "material", usable: true},
    ]);
  });

  test("deaktivierte Einträge bleiben drin, damit ein gleicher Name blockiert", () => {
    const candidates = toMatchCandidates(
      [product("p-alt", "Zimt alt", false)],
      [material("m-alt", "Folie alt", false)],
    );

    expect(candidates.map((candidate) => candidate.usable)).toEqual([
      false,
      false,
    ]);
  });

  test("ohne Materialien nur die Produkte", () => {
    expect(toMatchCandidates([product("p-zimt", "Zimt")], [])).toEqual([
      {uid: "p-zimt", name: "Zimt", source: "product", usable: true},
    ]);
  });

  test("übernimmt nur die Felder des Index, nicht das ganze Produkt", () => {
    const [candidate] = toMatchCandidates([product("p-zimt", "Zimt")], []);

    expect(Object.keys(candidate).sort()).toEqual(
      ["name", "source", "uid", "usable"].sort(),
    );
  });

  test("deaktivierte Namen kommen mit usable: false und ihrer Liste dazu", () => {
    const candidates = toMatchCandidates(
      [product("p-zimt", "Zimt")],
      [material("m-alufolie", "Alufolie")],
      {
        products: [{uid: "p-zimt-alt", name: "Zimt alt", deactivation: OTHER}],
        materials: [
          {uid: "m-folie-alt", name: "Folie alt", deactivation: OTHER},
        ],
      },
    );

    expect(candidates).toEqual(
      expect.arrayContaining([
        {uid: "p-zimt-alt", name: "Zimt alt", source: "product", usable: false},
        {
          uid: "m-folie-alt",
          name: "Folie alt",
          source: "material",
          usable: false,
        },
      ]),
    );
    expect(candidates).toHaveLength(4);
  });

  test("steht ein deaktivierter schon in der Seitenliste, zählt er nur einmal", () => {
    // `/products` lädt Deaktivierte schon mit; doppelt gäbe zwei gleiche Vorschläge
    const candidates = toMatchCandidates(
      [product("p-zimt-alt", "Zimt alt", false)],
      [material("m-folie-alt", "Folie alt", false)],
      {
        products: [
          {uid: "p-zimt-alt", name: "Zimt (alter Name)", deactivation: OTHER},
        ],
        materials: [
          {uid: "m-folie-alt", name: "Folie (alter Name)", deactivation: OTHER},
        ],
      },
    );

    expect(candidates).toEqual([
      {uid: "p-zimt-alt", name: "Zimt alt", source: "product", usable: false},
      {
        uid: "m-folie-alt",
        name: "Folie alt",
        source: "material",
        usable: false,
      },
    ]);
  });

  test("ohne deaktivierte Namen wie bisher nur die beiden Listen", () => {
    const withoutDeactivated = toMatchCandidates(
      [product("p-zimt", "Zimt")],
      [material("m-alufolie", "Alufolie")],
    );
    const withEmptyDeactivated = toMatchCandidates(
      [product("p-zimt", "Zimt")],
      [material("m-alufolie", "Alufolie")],
      {products: [], materials: []},
    );

    expect(withEmptyDeactivated).toEqual(withoutDeactivated);
    expect(withoutDeactivated).toHaveLength(2);
  });
});
