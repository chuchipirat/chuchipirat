/**
 * Unit-Tests für das PDF der Einkaufsliste (Seitenumbruch und Mengenanzeige).
 *
 * Regressionstest für einen Bug, bei dem eine sehr kurze Einkaufsliste
 * (z.B. 1 Abteilung mit 1 Artikel) die Abteilungsüberschrift auf einer
 * Seite und den zugehörigen Artikel auf der nächsten Seite platzierte.
 *
 * @react-pdf/renderer wird gemockt: Die PDF-Bausteine werden als einfache
 * Elemente gerendert, damit React DOM und Testing Library den Baum prüfen
 * können. Ein echtes PDF entsteht dabei nicht.
 */

vi.mock("@react-pdf/renderer", async () => {
  const React = await vi.importActual<typeof import("react")>("react");
  const createComponent = (name: string) =>
    React.forwardRef((props: any, _ref: any) =>
      React.createElement(name, null, props.children),
    );
  return {
    Document: createComponent("Document"),
    Page: createComponent("Page"),
    View: createComponent("View"),
    Text: createComponent("Text"),
    Font: {
      register: vi.fn(),
      registerEmojiSource: vi.fn(),
    },
    StyleSheet: {
      create: <T extends Record<string, any>>(styles: T): T => styles,
    },
  };
});
vi.mock("../../../Shared/pdfFontRegistration", () => ({}));
// Kopf- und Fusszeile (Logo, Datum) spielen für die Liste keine Rolle
vi.mock("../../../Shared/pdfComponents", () => ({
  Header: () => null,
  Footer: () => null,
}));

import {createElement} from "react";
import {render} from "@testing-library/react";

import {
  formatShoppingList,
  LineType,
  ShoppingListPdf,
} from "../shoppingListPdf";
import {ShoppingList, ItemType} from "../shoppingList.class";

/**
 * Baut eine minimale ShoppingList mit den übergebenen Abteilungen auf.
 *
 * @param departments - Liste von Abteilungen mit Artikelanzahl.
 * @returns ShoppingList-Fixture für formatShoppingList().
 */
function buildShoppingList(
  departments: {name: string; itemCount: number}[],
): ShoppingList {
  const list: ShoppingList["list"] = {};
  departments.forEach((department, pos) => {
    list[pos] = {
      departmentUid: `dept-${pos}`,
      departmentName: department.name,
      items: Array.from({length: department.itemCount}, (_, itemIndex) => ({
        checked: false,
        quantity: itemIndex + 1,
        unit: "kg",
        item: {
          uid: `item-${pos}-${itemIndex}`,
          name: `Artikel ${pos}-${itemIndex}`,
        },
        type: ItemType.food,
        id: `row-${pos}-${itemIndex}`,
      })),
    };
  });
  return {uid: "list-1", list} as ShoppingList;
}

describe("formatShoppingList", () => {
  test("Abteilungsüberschrift und ihr einziges Item landen auf derselben Seite (1 Abteilung, 1 Artikel)", () => {
    const shoppingList = buildShoppingList([{name: "Früchte", itemCount: 1}]);

    const pages = formatShoppingList(shoppingList);

    expect(pages).toHaveLength(1);

    const entries = pages[0].list.flatMap((line) => [line.left, line.right]);
    const departmentEntry = entries.find(
      (entry) => entry?.type === LineType.DEPARTMENT,
    );
    const itemEntry = entries.find((entry) => entry?.type === LineType.ITEM);

    expect(departmentEntry).toBeDefined();
    expect(itemEntry).toBeDefined();
  });

  test("funktioniert weiterhin für mehrere Abteilungen mit mehreren Artikeln", () => {
    const shoppingList = buildShoppingList([
      {name: "Früchte", itemCount: 3},
      {name: "Gemüse", itemCount: 2},
    ]);

    const pages = formatShoppingList(shoppingList);

    const entries = pages.flatMap((page) =>
      page.list.flatMap((line) => [line.left, line.right]),
    );
    const departmentNames = entries
      .filter((entry) => entry?.type === LineType.DEPARTMENT)
      .map((entry) => (entry as {name: string}).name);
    const itemCount = entries.filter(
      (entry) => entry?.type === LineType.ITEM,
    ).length;

    expect(departmentNames).toEqual(["Früchte", "Gemüse"]);
    expect(itemCount).toBe(5);
  });

  test("sortiert die Positionen einer Abteilung alphabetisch (wie die UI)", () => {
    const shoppingList = {
      uid: "list-1",
      list: {
        0: {
          departmentUid: "dept-0",
          departmentName: "Früchte",
          items: [
            {
              checked: false,
              quantity: 1,
              unit: "kg",
              item: {uid: "i3", name: "Zitrone"},
              type: ItemType.food,
              id: "r3",
            },
            {
              checked: false,
              quantity: 1,
              unit: "kg",
              item: {uid: "i1", name: "Apfel"},
              type: ItemType.food,
              id: "r1",
            },
            {
              checked: false,
              quantity: 1,
              unit: "kg",
              item: {uid: "i0", name: ""},
              type: ItemType.none,
              id: "r0",
            },
            {
              checked: false,
              quantity: 1,
              unit: "kg",
              item: {uid: "i2", name: "Banane"},
              type: ItemType.food,
              id: "r2",
            },
          ],
        },
      },
    } as unknown as ShoppingList;

    const pages = formatShoppingList(shoppingList);
    // Lesereihenfolge = erst die linke Spalte von oben nach unten, dann die
    // rechte Spalte.
    const orderedEntries = pages.flatMap((page) => [
      ...page.list.map((line) => line.left),
      ...page.list.map((line) => line.right),
    ]);
    const itemNames = orderedEntries
      .filter((entry) => entry?.type === LineType.ITEM)
      .map((entry) => (entry as {name: string}).name);

    // Alphabetisch, leerer Name zuletzt.
    expect(itemNames).toEqual(["Apfel", "Banane", "Zitrone", ""]);
  });

  test("eine Abteilungsüberschrift ist nie der letzte Eintrag einer Seite (Items werden immer direkt danach geschrieben)", () => {
    // Mehrere kleine Abteilungen hintereinander — prüft, dass die
    // Mindestgrösse von 2 Zeilen auch für spätere (Rest-)Seiten gilt,
    // nicht nur für die erste Seite der Liste. Da eine Abteilung immer
    // direkt gefolgt von ihrem ersten Item geschrieben wird, bedeutet eine
    // Überschrift als letzter Eintrag einer Seite, dass das Item auf die
    // nächste Seite verdrängt wurde (genau der gemeldete Bug).
    const shoppingList = buildShoppingList(
      Array.from({length: 6}, (_, index) => ({
        name: `Abteilung ${index}`,
        itemCount: 1,
      })),
    );

    const pages = formatShoppingList(shoppingList);

    pages.forEach((page) => {
      const entries = page.list
        .flatMap((line) => [line.left, line.right])
        .filter((entry) => entry !== null);
      const lastEntry = entries[entries.length - 1];
      if (lastEntry) {
        expect(lastEntry.type).not.toBe(LineType.DEPARTMENT);
      }
    });
  });
});

describe("ShoppingListPdf", () => {
  // Gleiche Rundung wie im Einkaufsmodus, sonst zeigen App und PDF
  // unterschiedliche Mengen
  test.each([
    {quantity: 1234, expectedQuantity: "1'234"},
    {quantity: 3.254, expectedQuantity: "3.25"},
    {quantity: 0, expectedQuantity: ""},
  ])(
    "zeigt die Menge $quantity mit höchstens 2 Nachkommastellen",
    ({quantity, expectedQuantity}) => {
      const shoppingList = buildShoppingList([{name: "Früchte", itemCount: 1}]);
      shoppingList.list[0].items[0].quantity = quantity;

      const {container} = render(
        createElement(ShoppingListPdf, {
          shoppingList,
          shoppingListName: "Liste",
          shoppingListSelectedTimeSlice: "",
          eventName: "Anlass",
          authUser: {publicProfile: {displayName: "Test"}} as never,
        }),
      );

      // `Intl` liefert je nach ICU-Version ’ oder ' als Tausendertrenner
      const pdfText = (container.textContent ?? "").replace(/’/g, "'");
      expect(pdfText).toContain(`Früchte${expectedQuantity}kgArtikel 0-0`);
    },
  );
});
