/**
 * Unit-Tests für den Inhalt des Hinweises zu fehlenden Einträgen einer
 * Einkaufs- oder Materialliste: Fundorte, Stand (deaktiviert mit Grund und
 * Ersatz oder neu angelegt) und der passende nächste Schritt.
 */
import {describeMissingListItems} from "../describeMissingListItems";
import {ItemType} from "../shoppingList.class";
import {MissingListItem} from "../missingListItems";
import {
  DeactivatedItem,
  ItemDeactivationReason,
} from "../../../Product/Matching/productMatching.types";
import {Product} from "../../../Product/product.types";
import {Material} from "../../../Material/material.types";

/** Fehlendes Produkt aus einem Rezept. */
const missingProduct = (uid: string, name: string): MissingListItem => ({
  uid,
  name,
  itemType: ItemType.food,
  recipeNames: ["Cheesecake"],
  inMenuplan: false,
});

/** Deaktivierter Eintrag mit Grund, Hinweis und Ersatz. */
const deactivatedItem = (
  uid: string,
  deactivation: Partial<DeactivatedItem["deactivation"]> = {},
): DeactivatedItem => ({
  uid,
  name: uid,
  deactivation: {
    reason: ItemDeactivationReason.BRAND,
    note: null,
    replacementUid: null,
    ...deactivation,
  },
});

const frischkaese = {uid: "p-frischkaese", name: "Frischkäse"} as Product;
const activeItems = {products: [frischkaese], materials: [] as Material[]};

describe("describeMissingListItems", () => {
  test("nennt bei einem deaktivierten Produkt Grund und Ersatz", () => {
    const description = describeMissingListItems({
      missingItems: [missingProduct("p-phil", "Philadelphia")],
      deactivatedItems: {
        products: [
          deactivatedItem("p-phil", {replacementUid: "p-frischkaese"}),
        ],
        materials: [],
      },
      activeItems,
      listKind: "shoppingList",
    });

    expect(description.lines).toEqual([
      {
        key: `${ItemType.food}:p-phil`,
        name: "Philadelphia",
        sources: "Rezept «Cheesecake»",
        status: "Deaktiviert (Grund: Marke). Ersatz: «Frischkäse».",
      },
    ]);
    expect(description.nextStep).toBe(
      "Ersetze die deaktivierten Einträge im Rezept oder im Menüplan und aktualisiere danach die Einkaufsliste.",
    );
  });

  test("nennt den Grund «anderes» nicht, aber den Hinweis des Admins", () => {
    const description = describeMissingListItems({
      missingItems: [missingProduct("p-alt", "Restengemüse")],
      deactivatedItems: {
        products: [
          deactivatedItem("p-alt", {
            reason: ItemDeactivationReason.OTHER,
            note: "Nimm das Gemüse der Saison.",
          }),
        ],
        materials: [],
      },
      activeItems,
      listKind: "shoppingList",
    });

    expect(description.lines[0].status).toBe(
      "Deaktiviert. Nimm das Gemüse der Saison.",
    );
  });

  test("ein nicht deaktivierter Eintrag gilt als neu angelegt", () => {
    const description = describeMissingListItems({
      missingItems: [missingProduct("p-neu", "Dinkelreis")],
      deactivatedItems: {products: [], materials: []},
      activeItems,
      listKind: "shoppingList",
    });

    expect(description.lines[0].status).toBe(
      "Neu angelegt, nachdem du den Anlass geöffnet hast.",
    );
    expect(description.nextStep).toBe(
      "Lade die Seite neu und aktualisiere danach die Einkaufsliste, damit die neu angelegten Einträge dazukommen.",
    );
  });

  test("nennt beide nächsten Schritte, wenn beides vorkommt", () => {
    const description = describeMissingListItems({
      missingItems: [
        missingProduct("p-phil", "Philadelphia"),
        missingProduct("p-neu", "Dinkelreis"),
      ],
      deactivatedItems: {products: [deactivatedItem("p-phil")], materials: []},
      activeItems,
      listKind: "shoppingList",
    });

    expect(description.nextStep).toContain(
      "Ersetze die deaktivierten Einträge",
    );
    expect(description.nextStep).toContain("Lade die Seite neu");
  });

  test("ohne geladenen Stand bleibt der Stand leer und der Schritt allgemein", () => {
    const description = describeMissingListItems({
      missingItems: [missingProduct("p-phil", "Philadelphia")],
      deactivatedItems: null,
      activeItems,
      listKind: "shoppingList",
    });

    expect(description.lines[0].status).toBeNull();
    expect(description.nextStep).toBe(
      "Prüfe die Rezepte und den Menüplan und aktualisiere danach die Einkaufsliste.",
    );
  });

  test("sucht ein deaktiviertes Material unter den Materialien, nicht den Produkten", () => {
    const grillkohle: MissingListItem = {
      uid: "shared-uid",
      name: "Grillkohle",
      itemType: ItemType.material,
      recipeNames: [],
      inMenuplan: true,
    };

    const description = describeMissingListItems({
      missingItems: [grillkohle],
      deactivatedItems: {
        products: [deactivatedItem("shared-uid")],
        materials: [],
      },
      activeItems,
      listKind: "shoppingList",
    });

    expect(description.lines[0]).toMatchObject({
      sources: "direkt im Menüplan",
      status: "Neu angelegt, nachdem du den Anlass geöffnet hast.",
    });
  });

  test("nennt mehrere Rezepte und den Menüplan zusammen", () => {
    const description = describeMissingListItems({
      missingItems: [
        {
          ...missingProduct("p-phil", "Philadelphia"),
          recipeNames: ["Cheesecake", "Tiramisu"],
          inMenuplan: true,
        },
      ],
      deactivatedItems: {products: [deactivatedItem("p-phil")], materials: []},
      activeItems,
      listKind: "shoppingList",
    });

    expect(description.lines[0].sources).toBe(
      "Rezepte «Cheesecake», «Tiramisu» und direkt im Menüplan",
    );
  });

  test("nennt im nächsten Schritt die Materialliste", () => {
    const gaskartusche: MissingListItem = {
      uid: "m-gaskartusche",
      name: "Gaskartusche",
      itemType: ItemType.material,
      recipeNames: ["Risotto"],
      inMenuplan: false,
    };

    const deactivated = describeMissingListItems({
      missingItems: [gaskartusche],
      deactivatedItems: {
        products: [],
        materials: [deactivatedItem("m-gaskartusche")],
      },
      activeItems,
      listKind: "materialList",
    });
    const notLoaded = describeMissingListItems({
      missingItems: [gaskartusche],
      deactivatedItems: {products: [], materials: []},
      activeItems,
      listKind: "materialList",
    });
    const unknown = describeMissingListItems({
      missingItems: [gaskartusche],
      deactivatedItems: null,
      activeItems,
      listKind: "materialList",
    });

    expect(deactivated.nextStep).toBe(
      "Ersetze die deaktivierten Einträge im Rezept oder im Menüplan und aktualisiere danach die Materialliste.",
    );
    expect(notLoaded.nextStep).toBe(
      "Lade die Seite neu und aktualisiere danach die Materialliste, damit die neu angelegten Einträge dazukommen.",
    );
    expect(unknown.nextStep).toBe(
      "Prüfe die Rezepte und den Menüplan und aktualisiere danach die Materialliste.",
    );
  });
});
