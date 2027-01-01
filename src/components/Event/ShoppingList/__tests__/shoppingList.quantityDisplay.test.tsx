/**
 * Tests für die Mengenanzeige der Einkaufsliste im Einkaufsmodus.
 *
 * Regression: Offene Positionen wurden auf 2, abgehakte auf 3 signifikante
 * Stellen gerundet. Beim Abhaken sprang die Menge deshalb um (aus 2'000 g
 * Butter wurden 1'980 g). Beide Zustände zeigen höchstens 2 Nachkommastellen.
 */
// Polyfill für jsdom (react-router wird transitiv über event.tsx geladen)
import {TextEncoder, TextDecoder} from "util";
Object.assign(globalThis, {TextEncoder, TextDecoder});

vi.mock("@sentry/react", () => ({
  captureException: vi.fn(),
  addBreadcrumb: vi.fn(),
}));

vi.mock("../../../Shared/customDialogContext", async () => ({
  ...(await vi.importActual<
    typeof import("../../../Shared/customDialogContext")
  >("../../../Shared/customDialogContext")),
  useCustomDialog: () => ({customDialog: vi.fn()}),
}));

// Die Listenauswahl lädt Rezeptänderungen und spielt für die Anzeige keine Rolle
vi.mock("../../Event/eventSharedComponents", async () => ({
  ...(await vi.importActual<typeof import("../../Event/eventSharedComponents")>(
    "../../Event/eventSharedComponents",
  )),
  EventListCard: () => null,
}));

import React from "react";
import {fireEvent, render, screen, within} from "@testing-library/react";

import {EventShoppingListPage} from "../shoppingList";
import {ItemType, ShoppingList} from "../shoppingList.class";
import {DatabaseContext} from "../../../Database/DatabaseContext";
import {EventMasterDataContext} from "../../Event/eventMasterDataContext";
import * as TEXT from "../../../../constants/text";

const LIST_ID = "list-1";
const ITEM_NAME = "Testartikel";

/* =====================================================================
// Hilfsfunktionen
// ===================================================================== */

/**
 * Erzeugt eine Einkaufsliste mit einer einzigen, offenen Position.
 *
 * @param quantity Menge der Position.
 * @param unit Einheit der Position.
 * @returns Einkaufsliste mit einer Abteilung.
 */
const createShoppingList = (quantity: number, unit: string): ShoppingList => {
  const shoppingList = new ShoppingList();
  shoppingList.uid = LIST_ID;
  shoppingList.list[0] = {
    departmentUid: "department-0",
    departmentName: "Milchprodukte",
    items: [
      {
        id: "row-1",
        supabaseId: "row-1",
        checked: false,
        quantity,
        unit,
        item: {uid: "item-1", name: ITEM_NAME},
        type: ItemType.food,
      },
    ],
  };
  return shoppingList;
};

const database = {
  shoppingLists: {updateItemChecked: vi.fn().mockResolvedValue(undefined)},
} as never;

const masterData = {
  products: [],
  units: [],
  departments: [],
  unitConversionBasic: null,
  unitConversionProducts: null,
};

const shoppingListCollection = {
  noOfLists: 1,
  lists: {
    [LIST_ID]: {
      properties: {uid: LIST_ID, name: "Liste", selectedMeals: []},
      trace: {},
    },
  },
} as never;

const menuplan = {
  dates: [],
  mealTypes: {entries: {}, order: []},
  meals: {},
  menues: {},
} as never;

/**
 * Hält die Einkaufsliste wie `event.tsx` im State, damit das Abhaken ein
 * erneutes Rendern auslöst.
 *
 * @param initialShoppingList Liste beim ersten Rendern.
 */
const ShoppingListPageHarness = ({
  initialShoppingList,
}: {
  initialShoppingList: ShoppingList;
}) => {
  const [shoppingList, setShoppingList] = React.useState(initialShoppingList);
  const saveInProgressRef = React.useRef(0);

  return (
    <EventShoppingListPage
      authUser={{} as never}
      menuplan={menuplan}
      event={{uid: "event-1", name: "Anlass"} as never}
      materials={[]}
      recipes={{}}
      shoppingListCollection={shoppingListCollection}
      shoppingList={shoppingList}
      saveInProgressRef={saveInProgressRef}
      getPersistedItemIds={() => ["row-1"]}
      fetchMissingData={vi.fn()}
      onShoppingListUpdate={(updatedList) =>
        setShoppingList({...updatedList, list: {...updatedList.list}})
      }
      onShoppingCollectionUpdate={vi.fn()}
      initialListId={LIST_ID}
    />
  );
};

/**
 * Rendert die Seite mit einer Position und wechselt in den Einkaufsmodus.
 *
 * @param quantity Menge der Position.
 * @param unit Einheit der Position.
 */
const renderInShoppingMode = (quantity: number, unit: string) => {
  render(
    <DatabaseContext.Provider value={database}>
      <EventMasterDataContext.Provider value={masterData}>
        <ShoppingListPageHarness
          initialShoppingList={createShoppingList(quantity, unit)}
        />
      </EventMasterDataContext.Provider>
    </DatabaseContext.Provider>,
  );
  fireEvent.click(screen.getByRole("button", {name: TEXT.SHOPPING_MODE}));
};

/**
 * Liest den sichtbaren Text der Position. Der Tausendertrenner wird
 * vereinheitlicht, weil `Intl` je nach ICU-Version ’ oder ' liefert.
 *
 * @returns Menge, Einheit und Name ohne Trennzeichen dazwischen.
 */
const getItemText = (): string =>
  (screen.getByText(ITEM_NAME).closest("li")?.textContent ?? "").replace(
    /’/g,
    "'",
  );

/** Hakt die einzige Position ab. */
const checkItem = () => {
  const row = screen.getByText(ITEM_NAME).closest("li") as HTMLElement;
  fireEvent.click(within(row).getByRole("checkbox"));
};

/* =====================================================================
// Tests
// ===================================================================== */

describe("Einkaufsliste — Mengenanzeige im Einkaufsmodus", () => {
  test.each([
    {quantity: 1980, unit: "g", expectedQuantity: "1'980"},
    {quantity: 13.2, unit: "l", expectedQuantity: "13.2"},
    {quantity: 1234, unit: "g", expectedQuantity: "1'234"},
    {quantity: 3.254, unit: "kg", expectedQuantity: "3.25"},
  ])(
    "zeigt $quantity $unit vor und nach dem Abhaken gleich an",
    ({quantity, unit, expectedQuantity}) => {
      renderInShoppingMode(quantity, unit);
      const expectedText = `${expectedQuantity}${unit}${ITEM_NAME}`;

      expect.soft(getItemText()).toBe(expectedText);

      checkItem();

      expect(screen.getByRole("checkbox")).toBeChecked();
      expect(getItemText()).toBe(expectedText);
    },
  );

  test("zeigt eine Position ohne Menge vor und nach dem Abhaken ohne Zahl an", () => {
    renderInShoppingMode(0, "");

    expect(getItemText()).toBe(ITEM_NAME);

    checkItem();

    expect(getItemText()).toBe(ITEM_NAME);
  });
});
