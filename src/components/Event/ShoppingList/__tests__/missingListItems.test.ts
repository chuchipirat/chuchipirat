/**
 * Unit-Tests für das Sammeln fehlender Einträge, das Einkaufs- und
 * Materialliste gemeinsam nutzen: jeder Eintrag nur einmal, Fundorte ohne
 * Doppelte, sortiert nach Name.
 */
import {
  MissingListItemCollection,
  noteMissingListItem,
  sortMissingListItems,
} from "../missingListItems";
import {ItemType} from "../shoppingList.class";

describe("noteMissingListItem", () => {
  test("merkt sich einen Eintrag aus einem Rezept", () => {
    const missingItems: MissingListItemCollection = new Map();

    noteMissingListItem(missingItems, {
      uid: "m-gaskartusche",
      name: "Gaskartusche",
      itemType: ItemType.material,
      recipeName: "Risotto",
    });

    expect(sortMissingListItems(missingItems)).toEqual([
      {
        uid: "m-gaskartusche",
        name: "Gaskartusche",
        itemType: ItemType.material,
        recipeNames: ["Risotto"],
        inMenuplan: false,
      },
    ]);
  });

  test("führt Rezepte und Menüplan in einem Eintrag zusammen, ohne doppelte Rezepte", () => {
    const missingItems: MissingListItemCollection = new Map();
    const gaskartusche = {
      uid: "m-gaskartusche",
      name: "Gaskartusche",
      itemType: ItemType.material as const,
    };

    noteMissingListItem(missingItems, {...gaskartusche, recipeName: "Risotto"});
    noteMissingListItem(missingItems, {...gaskartusche, recipeName: "Risotto"});
    noteMissingListItem(missingItems, {...gaskartusche, recipeName: "Fondue"});
    noteMissingListItem(missingItems, gaskartusche);

    const [missingItem] = sortMissingListItems(missingItems);
    expect(missingItem.recipeNames).toEqual(["Risotto", "Fondue"]);
    expect(missingItem.inMenuplan).toBe(true);
    expect(sortMissingListItems(missingItems)).toHaveLength(1);
  });

  test("trennt Produkt und Material mit derselben ID", () => {
    const missingItems: MissingListItemCollection = new Map();

    noteMissingListItem(missingItems, {
      uid: "same-id",
      name: "Zucker",
      itemType: ItemType.food,
    });
    noteMissingListItem(missingItems, {
      uid: "same-id",
      name: "Zuckerstreuer",
      itemType: ItemType.material,
    });

    expect(sortMissingListItems(missingItems)).toHaveLength(2);
  });
});

describe("sortMissingListItems", () => {
  test("sortiert nach Name, Umlaute wie im Deutschen statt ans Ende", () => {
    const missingItems: MissingListItemCollection = new Map();
    ["Zange", "Ölkanne", "Messer"].forEach((name) =>
      noteMissingListItem(missingItems, {
        uid: name,
        name,
        itemType: ItemType.material,
      }),
    );

    expect(
      sortMissingListItems(missingItems).map((missingItem) => missingItem.name),
    ).toEqual(["Messer", "Ölkanne", "Zange"]);
  });
});
