/**
 * Unit-Tests für die Persistenz-Pfade in useShoppingListHandlers.
 *
 * Regression Einkaufslisten-Save-Race:
 * - B1a: Der `saveInProgressRef`-Zähler wird synchron hoch- und nach dem Save
 *   sofort wieder heruntergezählt (kein `setTimeout(500)` mehr), damit das
 *   Realtime-Echo den optimistischen lokalen Stand nicht überschreibt.
 * - B3: Der Kontextmenü-Eintrag „Löschen" persistiert die Änderung jetzt
 *   (vorher nur lokale Mutation → Zeile kam beim nächsten Echo zurück).
 * - CHUCHIPIRAT-FV: Ein Fehler beim Rezepte-Laden für «Herkunft» (TRACE) lief
 *   als UnhandledRejection aus dem Click-Handler heraus.
 */
// Polyfill für jsdom (react-router wird transitiv über event.tsx geladen)
import {TextEncoder, TextDecoder} from "util";
Object.assign(globalThis, {TextEncoder, TextDecoder});

// @react-pdf/renderer ist ESM-only — useShoppingListHandlers.tsx importiert
// transitiv davon.
jest.mock("@react-pdf/renderer", () => ({
  Document: () => null,
  Page: () => null,
  View: () => null,
  Text: () => null,
  Link: () => null,
  Svg: () => null,
  Path: () => null,
  Font: {register: jest.fn(), registerEmojiSource: jest.fn()},
  StyleSheet: {create: (styles: unknown) => styles},
  pdf: jest.fn(),
}));
jest.mock("@react-pdf/types", () => ({}));
jest.mock("../../../Shared/pdfFontRegistration", () => ({}));

jest.mock("@sentry/react", () => ({
  captureException: jest.fn(),
  addBreadcrumb: jest.fn(),
}));

const customDialogMock = jest.fn();
jest.mock("../../../Shared/customDialogContext", () => ({
  ...jest.requireActual("../../../Shared/customDialogContext"),
  useCustomDialog: () => ({customDialog: customDialogMock}),
}));

import React from "react";
import {renderHook, act, waitFor} from "@testing-library/react";
import * as Sentry from "@sentry/react";

import {useShoppingListHandlers} from "../useShoppingListHandlers";
import {ShoppingList, ItemType} from "../shoppingList.class";
import {DatabaseContext} from "../../../Database/DatabaseContext";
import {Action} from "../../../../constants/actions";
import Department from "../../../Department/department.class";
import {UsedRecipes} from "../../UsedRecipes/usedRecipes.class";

const LIST_ID = "list-1";

const makeDepartment = (pos: number, uid: string): Department => {
  const department = new Department();
  department.pos = pos;
  department.uid = uid;
  department.name = `Abteilung ${pos}`;
  return department;
};

/** Einkaufsliste mit zwei Freitext-Positionen in Abteilung 0. */
const makeShoppingList = (): ShoppingList => {
  const shoppingList = new ShoppingList();
  shoppingList.uid = LIST_ID;
  shoppingList.list[0] = {
    departmentUid: "dep-0",
    departmentName: "Abteilung 0",
    items: [
      {
        id: "row-a",
        checked: false,
        quantity: 1,
        unit: "kg",
        item: {uid: "item-a", name: "Artikel A"},
        type: ItemType.custom,
      },
      {
        id: "row-b",
        checked: false,
        quantity: 2,
        unit: "kg",
        item: {uid: "item-b", name: "Artikel B"},
        type: ItemType.custom,
      },
    ],
  };
  return shoppingList;
};

type Deferred = {promise: Promise<void>; resolve: () => void; reject: (e: unknown) => void};
const defer = (): Deferred => {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
};

const renderHandlers = (
  overrides: {saveListItems?: jest.Mock; database?: Record<string, unknown>} = {},
) => {
  const saveListItems =
    overrides.saveListItems ?? jest.fn().mockResolvedValue(undefined);
  const saveInProgressRef: React.MutableRefObject<number> = {current: 0};
  const shoppingList = makeShoppingList();
  const onShoppingListUpdate = jest.fn();

  const mockDatabase = {
    shoppingLists: {
      saveListItems,
      updateListHeader: jest.fn().mockResolvedValue(undefined),
      updateItemChecked: jest.fn().mockResolvedValue(undefined),
    },
    ...overrides.database,
  } as never;
  const onDispatchError = jest.fn();

  const shoppingListCollection = {
    lists: {
      [LIST_ID]: {
        properties: {selectedMenues: [], hasManuallyAddedItems: false},
        trace: {},
      },
    },
  } as never;

  const wrapper = ({children}: {children: React.ReactNode}) => (
    <DatabaseContext.Provider value={mockDatabase}>
      {children}
    </DatabaseContext.Provider>
  );

  const {result} = renderHook(
    () =>
      useShoppingListHandlers({
        authUser: {} as never,
        event: {uid: "event-1", name: "Event"} as never,
        menuplan: {} as never,
        products: [],
        materials: [],
        departments: [makeDepartment(0, "dep-0")],
        units: [],
        unitConversionBasic: null,
        unitConversionProducts: null,
        shoppingListCollection,
        shoppingList,
        selectedListItem: LIST_ID,
        saveInProgressRef,
        getPersistedItemIds: () =>
          Object.values(shoppingList.list).flatMap((department) =>
            department.items.map((entry) => entry.id),
          ),
        fetchMissingData: jest.fn(),
        onShoppingListUpdate,
        onShoppingCollectionUpdate: jest.fn(),
        onDispatchLoading: jest.fn(),
        onDispatchSetSelectedListItem: jest.fn(),
        onDispatchError,
        onDispatchSnackbar: jest.fn(),
      }),
    {wrapper},
  );

  return {
    result,
    saveListItems,
    saveInProgressRef,
    onShoppingListUpdate,
    shoppingList,
    onDispatchError,
  };
};

/** Öffnet das Kontextmenü für eine Position (Button-ID: `btn_<dept>_<uid>_<unit>`). */
const openContextMenu = (
  result: {current: ReturnType<typeof useShoppingListHandlers>},
  buttonId: string,
) => {
  act(() => {
    result.current.onOpenContextMenu({
      currentTarget: {id: buttonId},
    } as never);
  });
};

describe("useShoppingListHandlers — Kontextmenü-Delete (B3) + Save-Flag (B1a)", () => {
  beforeEach(() => jest.clearAllMocks());

  test("persistiert die Liste nach dem Löschen einer Position (ohne die gelöschte Zeile)", async () => {
    const {result, saveListItems} = renderHandlers();

    openContextMenu(result, "btn_0_item-b_kg");

    await act(async () => {
      await result.current.onContextMenuClick({
        currentTarget: {dataset: {action: Action.DELETE}},
      } as never);
    });

    expect(saveListItems).toHaveBeenCalledTimes(1);
    const [listId, rows] = saveListItems.mock.calls[0];
    expect(listId).toBe(LIST_ID);
    const names = (rows as {free_text_name?: string}[]).map((r) => r.free_text_name);
    expect(names).toContain("Artikel A");
    expect(names).not.toContain("Artikel B");
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("hält saveInProgressRef während des Saves + kurzer Nachlaufzeit oben, danach 0", async () => {
    jest.useFakeTimers();
    const deferred = defer();
    const saveListItems = jest.fn().mockReturnValue(deferred.promise);
    const {result, saveInProgressRef} = renderHandlers({saveListItems});

    openContextMenu(result, "btn_0_item-b_kg");

    let clickPromise!: Promise<void>;
    act(() => {
      clickPromise = result.current.onContextMenuClick({
        currentTarget: {dataset: {action: Action.DELETE}},
      } as never);
    });

    // Save läuft → Zähler > 0
    expect(saveInProgressRef.current).toBe(1);

    await act(async () => {
      deferred.resolve();
      await clickPromise;
    });

    // Nach dem Settle noch oben (Nachlauf-Fenster für WAL-Echos)
    expect(saveInProgressRef.current).toBe(1);

    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(saveInProgressRef.current).toBe(0);
    jest.useRealTimers();
  });

  test("neues Item aus der Vorlagen-Zeile übernimmt deren ID (Fokus-Regression)", async () => {
    const {result, onShoppingListUpdate} = renderHandlers();

    await act(async () => {
      await result.current.onChangeItem({
        source: "textfield",
        event: {target: {id: "quantity_0_tmpl-row-0"}} as never,
        value: "5",
      });
    });

    const updatedList = onShoppingListUpdate.mock.calls.at(-1)?.[0];
    const createdItem = updatedList.list[0].items.find(
      (entry: {item: {uid: string}}) => entry.item.uid === "tmpl-row-0",
    );
    // Die ID ist die Vorlagen-ID (field[2]) — nicht die frische UUID aus
    // createEmptyListItem —, damit der React-Key der ListItem-Zeile stabil
    // bleibt und der Fokus im Mengenfeld nach dem Re-Render erhalten bleibt.
    expect(createdItem.id).toBe("tmpl-row-0");
    expect(createdItem.quantity).toBe(5);
  });

  test("nachlaufendes leeres Blur auf verbrauchter Vorlagen-Zeile löscht das Item nicht", async () => {
    const {result, saveListItems, onShoppingListUpdate} = renderHandlers();

    // 1. Auswahl per Dropdown → neues Item entsteht aus der Vorlagen-Zeile.
    await act(async () => {
      await result.current.onChangeItem({
        source: "autocompleteItem",
        event: {target: {id: "item_0_tmpl-row-0"}} as never,
        objectId: "item_0_tmpl-row-0",
        reason: "selectOption" as never,
        value: {
          uid: "p1",
          name: "Zitrone",
          itemType: ItemType.food,
          department: {uid: "dep-0"},
        } as never,
      });
    });

    // 2. Der Auswahl hinterherlaufendes Blur mit leerem Wert auf derselben
    //    (jetzt verbrauchten) Vorlagen-Zeilen-UID.
    await act(async () => {
      await result.current.onChangeItem({
        source: "autocompleteItem",
        event: {target: {id: "item_0_tmpl-row-0"}} as never,
        objectId: "item_0_tmpl-row-0",
        reason: "blur" as never,
        value: null as never,
      });
    });

    const lastList = onShoppingListUpdate.mock.calls.at(-1)?.[0];
    const zitroneRows = Object.values(lastList.list).flatMap((department) =>
      (department as {items: {item: {name: string}}[]}).items.filter(
        (entry) => entry.item.name === "Zitrone",
      ),
    );
    // Genau ein Zitrone-Item, keine Regression durch das zweite Event.
    expect(zitroneRows).toHaveLength(1);
    // Kein Save mit einem Payload, der die neu hinzugefügte Zeile weglässt.
    for (const call of saveListItems.mock.calls) {
      const rows = call[1] as {free_text_name?: string; product_id?: string}[];
      expect(rows.some((row) => row.product_id === "p1")).toBe(true);
    }
  });

  test("dekrementiert den Zähler auch bei fehlgeschlagenem Save", async () => {
    jest.useFakeTimers();
    const saveListItems = jest.fn().mockRejectedValue(new Error("boom"));
    const {result, saveInProgressRef} = renderHandlers({saveListItems});

    openContextMenu(result, "btn_0_item-b_kg");

    await act(async () => {
      await result.current.onContextMenuClick({
        currentTarget: {dataset: {action: Action.DELETE}},
      } as never);
    });

    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(saveInProgressRef.current).toBe(0);
    expect(Sentry.captureException).toHaveBeenCalled();
    jest.useRealTimers();
  });

  test("Liste inzwischen gelöscht: Speichern scheitert still, ohne Sentry und ohne Fehleranzeige", async () => {
    // Fehlerform aus Sentry (CHUCHIPIRAT-JM): andere Köch*in hat die Liste gelöscht
    const saveListItems = jest.fn().mockRejectedValue({
      code: "23503",
      details: 'Key (list_id)=(list-1) is not present in table "event_shopping_lists".',
      hint: null,
      message:
        'insert or update on table "event_shopping_list_items" violates foreign key constraint "event_shopping_list_items_list_id_fkey"',
    });
    const {result, onDispatchError} = renderHandlers({saveListItems});

    openContextMenu(result, "btn_0_item-b_kg");
    await act(async () => {
      await result.current.onContextMenuClick({
        currentTarget: {dataset: {action: Action.DELETE}},
      } as never);
    });

    await waitFor(() => expect(saveListItems).toHaveBeenCalled());
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(onDispatchError).not.toHaveBeenCalled();
  });
});

describe("useShoppingListHandlers — Abhaken einer Position", () => {
  beforeEach(() => jest.clearAllMocks());

  /**
   * Hakt die Position `item-a` (Abteilung 0, Einheit kg) ab. Die Checkbox
   * heisst `chk_<Abteilung>_<UID>_<Einheit>`.
   */
  const clickCheckboxOfItemA = (
    result: {current: ReturnType<typeof useShoppingListHandlers>},
  ) => {
    act(() => {
      result.current.onCheckboxClick({
        target: {name: "chk_0_item-a_kg"},
      } as never);
    });
  };

  test("hält saveInProgressRef nach dem Speichern noch kurz oben, damit das eigene Echo ignoriert wird", async () => {
    // Das Realtime-Echo des eigenen Abhakens kommt oft erst nach der Antwort
    // des Servers. Fällt der Zähler sofort auf 0, gilt es als fremde Änderung
    // und die Position leuchtet auf.
    jest.useFakeTimers();
    const deferred = defer();
    const updateItemChecked = jest.fn().mockReturnValue(deferred.promise);
    const {result, saveInProgressRef, shoppingList} = renderHandlers({
      database: {
        shoppingLists: {
          saveListItems: jest.fn().mockResolvedValue(undefined),
          updateListHeader: jest.fn().mockResolvedValue(undefined),
          updateItemChecked,
        },
      },
    });
    // Bereits gespeicherte Position: granularer Update-Pfad
    shoppingList.list[0].items[0].supabaseId = "db-row-a";

    clickCheckboxOfItemA(result);

    expect(updateItemChecked).toHaveBeenCalledWith("db-row-a", true);
    expect(saveInProgressRef.current).toBe(1);

    await act(async () => {
      deferred.resolve();
      await deferred.promise;
    });

    // Nach der Antwort noch oben (Nachlauf-Fenster für das Echo) …
    act(() => {
      jest.advanceTimersByTime(399);
    });
    expect(saveInProgressRef.current).toBe(1);

    // … und erst nach 400 ms wieder frei
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(saveInProgressRef.current).toBe(0);
    jest.useRealTimers();
  });

  test("zählt auch nach einem Fehler beim Speichern wieder auf 0 herunter", async () => {
    jest.useFakeTimers();
    const updateItemChecked = jest.fn().mockRejectedValue(new Error("offline"));
    const {result, saveInProgressRef, shoppingList} = renderHandlers({
      database: {
        shoppingLists: {
          saveListItems: jest.fn().mockResolvedValue(undefined),
          updateListHeader: jest.fn().mockResolvedValue(undefined),
          updateItemChecked,
        },
      },
    });
    shoppingList.list[0].items[0].supabaseId = "db-row-a";

    clickCheckboxOfItemA(result);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    act(() => {
      jest.advanceTimersByTime(400);
    });

    expect(saveInProgressRef.current).toBe(0);
    jest.useRealTimers();
  });
});

describe("useShoppingListHandlers — Kontextmenü «Herkunft» (CHUCHIPIRAT-FV)", () => {
  /** postgrest-Wrapper eines fehlgeschlagenen fetch() auf iOS Safari. */
  const NETWORK_ERROR = {
    code: "",
    details: "@https://chuchipirat.ch/assets/index-CyeMH6l_.js:45:15443",
    hint: "",
    message: "TypeError: Load failed (api.chuchipirat.ch)",
  };

  /** Datenbank-Mock, dessen Rezept-Abfragen mit `error` fehlschlagen. */
  const failingRecipeDatabase = (error: unknown) => ({
    recipes: {getRecipe: jest.fn().mockRejectedValue(error)},
    recipeIngredients: {getIngredientsForRecipe: jest.fn().mockResolvedValue([])},
    recipePreparationSteps: {getStepsForRecipe: jest.fn().mockResolvedValue([])},
    recipeMaterials: {getMaterialsForRecipe: jest.fn().mockResolvedValue([])},
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest
      .spyOn(UsedRecipes, "defineSelectedRecipes")
      .mockReturnValue([{uid: "recipe-1"}] as never);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("fängt einen Netzfehler ab, zeigt ihn an und meldet ihn nicht", async () => {
    const {result, onDispatchError} = renderHandlers({
      database: failingRecipeDatabase(NETWORK_ERROR),
    });
    openContextMenu(result, "btn_0_item-a_kg");

    // Darf nicht rejecten — sonst UnhandledRejection im Browser
    await act(async () => {
      await expect(
        result.current.onContextMenuClick({
          currentTarget: {dataset: {action: Action.TRACE}},
        } as never),
      ).resolves.toBeUndefined();
    });

    expect(onDispatchError).toHaveBeenCalledWith(expect.any(Error));
    expect(onDispatchError.mock.calls[0][0].message).toContain("Load failed");
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("meldet einen echten Fehler beim Rezepte-Laden an Sentry", async () => {
    const {result, onDispatchError} = renderHandlers({
      database: failingRecipeDatabase({code: "42P01", message: "relation does not exist"}),
    });
    openContextMenu(result, "btn_0_item-a_kg");

    await act(async () => {
      await result.current.onContextMenuClick({
        currentTarget: {dataset: {action: Action.TRACE}},
      } as never);
    });

    expect(onDispatchError).toHaveBeenCalledTimes(1);
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });
});
