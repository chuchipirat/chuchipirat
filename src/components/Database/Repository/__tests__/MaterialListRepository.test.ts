/**
 * Unit-Tests für MaterialListRepository.
 *
 * Testet alle öffentlichen Methoden: getListsForEvent, getListItems,
 * createList, saveListItems, updateListHeader, updateItemChecked,
 * updateItem, insertItem, deleteList, subscribeToLists,
 * subscribeToListItems.
 */
import {
  MaterialListRepository,
  MaterialListHeaderRow,
  MaterialListHeaderDomain,
  MaterialListItemViewRow,
  MaterialListItemInsertRow,
} from "../MaterialListRepository";
import {createSupabaseMock} from "../__mocks__/supabaseMock";
import * as Sentry from "@sentry/react";

// SessionStorageHandler mocken, damit Caching die Tests nicht beeinflusst
vi.mock("../../../Shared/sessionStorageHandler.class", async () => {
  const actual = await vi.importActual<
    typeof import("../../../Shared/sessionStorageHandler.class")
  >("../../../Shared/sessionStorageHandler.class");
  return {
    ...actual,
    SessionStorageHandler: {
      getDocument: vi.fn().mockReturnValue(null),
      upsertDocument: vi.fn(),
      deleteDocument: vi.fn(),
      updateDocumentField: vi.fn(),
      incrementFieldValue: vi.fn(),
    },
  };
});

vi.mock("@sentry/react", () => ({
  captureException: vi.fn(),
  addBreadcrumb: vi.fn(),
}));

/* =====================================================================
// Test-Daten
// ===================================================================== */

const EVENT_ID = "event-001";

const testHeaderRow1: MaterialListHeaderRow = {
  id: "list-001",
  event_id: EVENT_ID,
  name: "Samstag Material",
  selected_menues: ["menue-001", "menue-002"],
  selected_meals: ["meal-001"],
  has_manually_added_items: false,
  firebase_uid: null,
  created_at: "2026-03-01T00:00:00Z",
  created_by: null,
  updated_at: "2026-03-01T12:00:00Z",
  updated_by: null,
};

const testHeaderRow2: MaterialListHeaderRow = {
  id: "list-002",
  event_id: EVENT_ID,
  name: "Sonntag Material",
  selected_menues: ["menue-003"],
  selected_meals: ["meal-002"],
  has_manually_added_items: true,
  firebase_uid: null,
  created_at: "2026-03-02T00:00:00Z",
  created_by: null,
  updated_at: "2026-03-02T12:00:00Z",
  updated_by: null,
};

const testItemViewRow1: MaterialListItemViewRow = {
  id: "item-001",
  list_id: "list-001",
  material_id: "mat-001",
  free_text_name: null,
  quantity: 5,
  checked: false,
  edit_source: "generated",
  sort_order: 0,
  assigned_cook_id: "cook-001",
  assigned_cook_name: null,
  created_at: "2026-03-01T00:00:00Z",
  created_by: null,
  updated_at: "2026-03-01T00:00:00Z",
  updated_by: null,
  item_name: "Pfanne gross",
  resolved_cook_name: "Max Muster",
  assigned_cook_user_id: "user-001",
};

const testItemViewRow2: MaterialListItemViewRow = {
  id: "item-002",
  list_id: "list-001",
  material_id: null,
  free_text_name: "Holzkohle",
  quantity: 2,
  checked: true,
  edit_source: "manual_add",
  sort_order: 1,
  assigned_cook_id: null,
  assigned_cook_name: "Gast-Koch",
  created_at: "2026-03-01T00:00:00Z",
  created_by: null,
  updated_at: "2026-03-01T00:00:00Z",
  updated_by: null,
  item_name: "Holzkohle",
  resolved_cook_name: null,
  assigned_cook_user_id: null,
};

const testInsertItem: MaterialListItemInsertRow = {
  id: "row-001",
  list_id: "list-001",
  material_id: "mat-001",
  quantity: 3,
  edit_source: "generated",
  sort_order: 0,
};

/* =====================================================================
// Tests
// ===================================================================== */

describe("MaterialListRepository", () => {
  let repo: MaterialListRepository;
  let client: ReturnType<typeof createSupabaseMock>["client"];
  let queryMock: ReturnType<typeof createSupabaseMock>["queryMock"];

  beforeEach(() => {
    vi.clearAllMocks();
    ({client, queryMock} = createSupabaseMock());
    repo = new MaterialListRepository();
    (repo as any).client = client;
  });

  /* =====================================================================
  // getListsForEvent
  // ===================================================================== */
  describe("getListsForEvent", () => {
    it("should return mapped domain objects from header rows", async () => {
      queryMock.order.mockResolvedValue({
        data: [testHeaderRow1, testHeaderRow2],
        error: null,
      });

      const result = await repo.getListsForEvent(EVENT_ID);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: "list-001",
        eventId: EVENT_ID,
        name: "Samstag Material",
        selectedMenues: ["menue-001", "menue-002"],
        selectedMeals: ["meal-001"],
        hasManuallyAddedItems: false,
        updatedAt: new Date("2026-03-01T12:00:00Z"),
      });
      expect(result[1]).toEqual({
        id: "list-002",
        eventId: EVENT_ID,
        name: "Sonntag Material",
        selectedMenues: ["menue-003"],
        selectedMeals: ["meal-002"],
        hasManuallyAddedItems: true,
        updatedAt: new Date("2026-03-02T12:00:00Z"),
      });

      expect(client.from).toHaveBeenCalledWith("event_material_lists");
    });

    it("should return empty array when no lists exist", async () => {
      queryMock.order.mockResolvedValue({data: [], error: null});

      const result = await repo.getListsForEvent(EVENT_ID);

      expect(result).toEqual([]);
    });

    it("should throw on database error", async () => {
      queryMock.order.mockResolvedValue({
        data: null,
        error: {message: "DB error", code: "42P01"},
      });

      await expect(repo.getListsForEvent(EVENT_ID)).rejects.toEqual({
        message: "DB error",
        code: "42P01",
      });
      expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    });

    // Regression CHUCHIPIRAT-HS: postgrest-js verpackt einen fehlgeschlagenen
    // fetch() (Safari: "Load failed") in ein Fehlerobjekt — genau diese Form
    // kam in Sentry an.
    it("should rethrow but not report a transient network error", async () => {
      const networkError = {
        code: "",
        details: "@https://chuchipirat.ch/assets/index-CyeMH6l_.js:45:15443",
        hint: "",
        message: "TypeError: Load failed (api.chuchipirat.ch)",
      };
      queryMock.order.mockResolvedValue({data: null, error: networkError});

      await expect(repo.getListsForEvent(EVENT_ID)).rejects.toEqual(
        networkError,
      );
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });

    it("should rethrow but not report an expired session", async () => {
      queryMock.order.mockResolvedValue({
        data: null,
        error: {code: "PGRST301", message: "JWT expired"},
      });

      await expect(repo.getListsForEvent(EVENT_ID)).rejects.toBeTruthy();
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });
  });

  /* =====================================================================
  // getListItems
  // ===================================================================== */
  describe("getListItems", () => {
    it("should return mapped domain objects from VIEW rows", async () => {
      queryMock.order.mockResolvedValue({
        data: [testItemViewRow1, testItemViewRow2],
        error: null,
      });

      const result = await repo.getListItems("list-001");

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: "item-001",
        listId: "list-001",
        materialId: "mat-001",
        freeTextName: null,
        quantity: 5,
        checked: false,
        editSource: "generated",
        sortOrder: 0,
        itemName: "Pfanne gross",
        assignedCookId: "cook-001",
        assignedCookName: null,
        resolvedCookName: "Max Muster",
        assignedCookUserId: "user-001",
      });

      expect(client.from).toHaveBeenCalledWith(
        "event_material_list_items_view",
      );
    });

    it("should return empty array when no items exist", async () => {
      queryMock.order.mockResolvedValue({data: [], error: null});

      const result = await repo.getListItems("list-001");

      expect(result).toEqual([]);
    });

    it("should throw on database error", async () => {
      queryMock.order.mockResolvedValue({
        data: null,
        error: {message: "View error"},
      });

      await expect(repo.getListItems("list-001")).rejects.toEqual({
        message: "View error",
      });
    });
  });

  /* =====================================================================
  // createList
  // ===================================================================== */
  describe("createList", () => {
    it("should insert header and items, return created header domain", async () => {
      // single() für den Header-Insert
      queryMock.single.mockResolvedValue({
        data: testHeaderRow1,
        error: null,
      });
      // insert() für die Items — zweiter from()-Aufruf
      const itemQueryMock = {
        insert: vi.fn().mockResolvedValue({data: null, error: null}),
      };
      client.from
        .mockReturnValueOnce(queryMock) // event_material_lists
        .mockReturnValueOnce(itemQueryMock); // event_material_list_items

      const header: Omit<
        MaterialListHeaderDomain,
        "id" | "eventId" | "updatedAt"
      > = {
        name: "Samstag Material",
        selectedMenues: ["menue-001", "menue-002"],
        selectedMeals: ["meal-001"],
        hasManuallyAddedItems: false,
      };

      const result = await repo.createList(EVENT_ID, header, [testInsertItem]);

      expect(result).toEqual({
        id: "list-001",
        eventId: EVENT_ID,
        name: "Samstag Material",
        selectedMenues: ["menue-001", "menue-002"],
        selectedMeals: ["meal-001"],
        hasManuallyAddedItems: false,
        updatedAt: new Date("2026-03-01T12:00:00Z"),
      });

      expect(queryMock.insert).toHaveBeenCalledWith({
        event_id: EVENT_ID,
        name: "Samstag Material",
        selected_menues: ["menue-001", "menue-002"],
        selected_meals: ["meal-001"],
        has_manually_added_items: false,
      });
    });

    it("should skip item insert when items array is empty", async () => {
      queryMock.single.mockResolvedValue({
        data: testHeaderRow1,
        error: null,
      });

      const header: Omit<
        MaterialListHeaderDomain,
        "id" | "eventId" | "updatedAt"
      > = {
        name: "Samstag Material",
        selectedMenues: [],
        selectedMeals: [],
        hasManuallyAddedItems: false,
      };

      await repo.createList(EVENT_ID, header, []);

      // Nur ein from()-Aufruf (Header), kein zweiter für Items
      expect(client.from).toHaveBeenCalledTimes(1);
    });

    it("should throw on header insert error", async () => {
      queryMock.single.mockResolvedValue({
        data: null,
        error: {message: "Insert failed"},
      });

      const header: Omit<
        MaterialListHeaderDomain,
        "id" | "eventId" | "updatedAt"
      > = {
        name: "Test",
        selectedMenues: [],
        selectedMeals: [],
        hasManuallyAddedItems: false,
      };

      await expect(repo.createList(EVENT_ID, header, [])).rejects.toEqual({
        message: "Insert failed",
      });
    });
  });

  /* =====================================================================
  // saveListItems
  // ===================================================================== */
  describe("saveListItems", () => {
    it("ruft die Diff-RPC save_material_list_items mit list-id, items und knownIds", async () => {
      await repo.saveListItems(
        "list-001",
        [testInsertItem],
        ["row-001", "row-002"],
      );

      expect(client.rpc).toHaveBeenCalledTimes(1);
      expect(client.rpc).toHaveBeenCalledWith("save_material_list_items", {
        p_list_id: "list-001",
        p_items: [
          {
            id: "row-001",
            material_id: "mat-001",
            quantity: 3,
            edit_source: "generated",
            sort_order: 0,
          },
        ],
        p_known_ids: ["row-001", "row-002"],
      });
      // list_id wird serverseitig gesetzt und ist nicht im Payload
      const [, args] = client.rpc.mock.calls[0];
      expect(args.p_items[0]).not.toHaveProperty("list_id");
      expect(client.from).not.toHaveBeenCalled();
    });

    it("schickt bei leerer Liste ein leeres Items-Array", async () => {
      await repo.saveListItems("list-001", [], ["row-001"]);

      expect(client.rpc).toHaveBeenCalledWith("save_material_list_items", {
        p_list_id: "list-001",
        p_items: [],
        p_known_ids: ["row-001"],
      });
    });

    it("wirft, wenn die RPC scheitert", async () => {
      client.rpc.mockResolvedValueOnce({
        data: null,
        error: {message: "RLS violation"},
      });

      await expect(
        repo.saveListItems("list-001", [testInsertItem], []),
      ).rejects.toEqual({message: "RLS violation"});
    });
  });

  /* =====================================================================
  // updateListHeader
  // ===================================================================== */
  describe("updateListHeader", () => {
    it("should update partial header fields", async () => {
      queryMock.eq.mockResolvedValue({data: null, error: null});

      await repo.updateListHeader("list-001", {
        name: "Neuer Name",
        has_manually_added_items: true,
      });

      expect(client.from).toHaveBeenCalledWith("event_material_lists");
      expect(queryMock.update).toHaveBeenCalledWith({
        name: "Neuer Name",
        has_manually_added_items: true,
      });
      expect(queryMock.eq).toHaveBeenCalledWith("id", "list-001");
    });

    it("should throw on error", async () => {
      queryMock.eq.mockResolvedValue({
        data: null,
        error: {message: "Not found"},
      });

      await expect(
        repo.updateListHeader("list-999", {name: "X"}),
      ).rejects.toEqual({message: "Not found"});
    });
  });

  /* =====================================================================
  // updateItemChecked
  // ===================================================================== */
  describe("updateItemChecked", () => {
    it("should update the checked status of a single item", async () => {
      queryMock.eq.mockResolvedValue({data: null, error: null});

      await repo.updateItemChecked("item-001", true);

      expect(client.from).toHaveBeenCalledWith("event_material_list_items");
      expect(queryMock.update).toHaveBeenCalledWith({checked: true});
      expect(queryMock.eq).toHaveBeenCalledWith("id", "item-001");
    });

    it("should throw on error", async () => {
      queryMock.eq.mockResolvedValue({
        data: null,
        error: {message: "Update failed"},
      });

      await expect(repo.updateItemChecked("item-001", false)).rejects.toEqual({
        message: "Update failed",
      });
    });
  });

  /* =====================================================================
  // updateItem
  // ===================================================================== */
  describe("updateItem", () => {
    it("should update partial item fields including cook fields", async () => {
      queryMock.eq.mockResolvedValue({data: null, error: null});

      await repo.updateItem("item-001", {
        quantity: 10,
        assigned_cook_id: "cook-002",
        assigned_cook_name: null,
        edit_source: "manual_edit",
      });

      expect(client.from).toHaveBeenCalledWith("event_material_list_items");
      expect(queryMock.update).toHaveBeenCalledWith({
        quantity: 10,
        assigned_cook_id: "cook-002",
        assigned_cook_name: null,
        edit_source: "manual_edit",
      });
      expect(queryMock.eq).toHaveBeenCalledWith("id", "item-001");
    });

    it("should throw on error", async () => {
      queryMock.eq.mockResolvedValue({
        data: null,
        error: {message: "Update failed"},
      });

      await expect(repo.updateItem("item-001", {quantity: 5})).rejects.toEqual({
        message: "Update failed",
      });
    });
  });

  /* =====================================================================
  // insertItem
  // ===================================================================== */
  describe("insertItem", () => {
    it("should insert a single item with list_id", async () => {
      queryMock.insert.mockResolvedValue({data: null, error: null});

      await repo.insertItem("list-001", testInsertItem);

      expect(client.from).toHaveBeenCalledWith("event_material_list_items");
      expect(queryMock.insert).toHaveBeenCalledWith({
        ...testInsertItem,
        list_id: "list-001",
      });
    });

    it("should throw on error", async () => {
      queryMock.insert.mockResolvedValue({
        data: null,
        error: {message: "Insert failed"},
      });

      await expect(repo.insertItem("list-001", testInsertItem)).rejects.toEqual(
        {message: "Insert failed"},
      );
    });
  });

  /* =====================================================================
  // deleteList
  // ===================================================================== */
  describe("deleteList", () => {
    it("should delete a list by id", async () => {
      queryMock.eq.mockResolvedValue({data: null, error: null});

      await repo.deleteList("list-001");

      expect(client.from).toHaveBeenCalledWith("event_material_lists");
      expect(queryMock.delete).toHaveBeenCalled();
      expect(queryMock.eq).toHaveBeenCalledWith("id", "list-001");
    });

    it("should throw on error", async () => {
      queryMock.eq.mockResolvedValue({
        data: null,
        error: {message: "Delete failed"},
      });

      await expect(repo.deleteList("list-001")).rejects.toEqual({
        message: "Delete failed",
      });
    });
  });

  /* =====================================================================
  // subscribeToLists
  // ===================================================================== */
  describe("subscribeToLists", () => {
    it("should create channel and return unsubscribe function", () => {
      const onData = vi.fn();
      const onError = vi.fn();
      const mockChannel = {
        on: vi.fn().mockReturnThis(),
        subscribe: vi.fn().mockReturnThis(),
      };
      client.channel.mockReturnValue(mockChannel);

      const {unsubscribe} = repo.subscribeToLists(EVENT_ID, onData, onError);

      expect(client.channel).toHaveBeenCalledWith(`materiallists:${EVENT_ID}`);
      expect(mockChannel.on).toHaveBeenCalledWith(
        "postgres_changes",
        expect.objectContaining({
          event: "*",
          schema: "public",
          table: "event_material_lists",
          filter: `event_id=eq.${EVENT_ID}`,
        }),
        expect.any(Function),
      );
      expect(typeof unsubscribe).toBe("function");

      // Unsubscribe aufrufen
      unsubscribe();
      expect(client.removeChannel).toHaveBeenCalled();
    });

    it("sollte nach CHANNEL_ERROR automatisch einen neuen Channel aufbauen (Reconnect)", () => {
      vi.useFakeTimers();
      try {
        const onData = vi.fn();
        const onError = vi.fn();

        const createMockChannel = () => ({
          on: vi.fn().mockReturnThis(),
          subscribe: vi.fn().mockReturnThis(),
        });
        const channels: ReturnType<typeof createMockChannel>[] = [];
        client.channel.mockImplementation(() => {
          const channel = createMockChannel();
          channels.push(channel);
          return channel;
        });

        repo.subscribeToLists(EVENT_ID, onData, onError);
        expect(channels).toHaveLength(1);

        // Erster Channel meldet CHANNEL_ERROR
        const firstSubscribeCallback = channels[0].subscribe.mock.calls[0][0];
        firstSubscribeCallback("CHANNEL_ERROR", new Error("boom"));

        // Alter Channel wird entfernt, noch kein neuer Channel vor Ablauf des Backoffs
        expect(client.removeChannel).toHaveBeenCalledWith(channels[0]);
        expect(channels).toHaveLength(1);

        // Nach dem Backoff (1s) wird tatsächlich neu verbunden
        vi.advanceTimersByTime(1000);
        expect(channels).toHaveLength(2);
        expect(client.channel).toHaveBeenLastCalledWith(
          `materiallists:${EVENT_ID}`,
        );

        // Zweiter Channel verbindet erfolgreich — kein onError aufgerufen
        const secondSubscribeCallback = channels[1].subscribe.mock.calls[0][0];
        secondSubscribeCallback("SUBSCRIBED", undefined);
        expect(onError).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it("sollte onStatusChange('failed') erst nach Ausschöpfen aller Retries aufrufen (nicht onError)", () => {
      vi.useFakeTimers();
      try {
        const onData = vi.fn();
        const onError = vi.fn();
        const onStatusChange = vi.fn();

        const createMockChannel = () => ({
          on: vi.fn().mockReturnThis(),
          subscribe: vi.fn().mockReturnThis(),
        });
        const channels: ReturnType<typeof createMockChannel>[] = [];
        client.channel.mockImplementation(() => {
          const channel = createMockChannel();
          channels.push(channel);
          return channel;
        });

        repo.subscribeToLists(EVENT_ID, onData, onError, onStatusChange);

        // 5 Fehlversuche mit wachsendem Backoff durchspielen (1s,2s,4s,8s,16s) —
        // jeder Fehlversuch plant einen neuen Channel (insgesamt 6 Channels:
        // der ursprüngliche + 5 Retries)
        const delays = [1000, 2000, 4000, 8000, 16000];
        for (const delay of delays) {
          const lastChannel = channels[channels.length - 1];
          const subscribeCallback = lastChannel.subscribe.mock.calls[0][0];
          subscribeCallback("CHANNEL_ERROR", new Error("boom"));
          vi.advanceTimersByTime(delay);
        }

        // 6. Fehlversuch (auf dem letzten der 5 Retry-Channels) — retryCount
        // hat MAX_RETRIES erreicht, kein weiterer Retry mehr geplant
        const finalChannel = channels[channels.length - 1];
        const finalSubscribeCallback = finalChannel.subscribe.mock.calls[0][0];
        finalSubscribeCallback("CHANNEL_ERROR", new Error("boom"));

        expect(channels).toHaveLength(6);
        // onError ist ausschliesslich für Fehler aus onData/Reload reserviert —
        // ein dauerhafter Verbindungsverlust läuft über onStatusChange.
        expect(onError).not.toHaveBeenCalled();
        expect(onStatusChange).toHaveBeenLastCalledWith("failed");
      } finally {
        vi.useRealTimers();
      }
    });
  });

  /* =====================================================================
  // subscribeToListItems
  // ===================================================================== */
  describe("subscribeToListItems", () => {
    it("should create channel for items and return unsubscribe function", () => {
      const onData = vi.fn();
      const onError = vi.fn();
      const mockChannel = {
        on: vi.fn().mockReturnThis(),
        subscribe: vi.fn().mockReturnThis(),
      };
      client.channel.mockReturnValue(mockChannel);

      const {unsubscribe} = repo.subscribeToListItems(
        "list-001",
        onData,
        onError,
      );

      expect(client.channel).toHaveBeenCalledWith(`materiallistitems:list-001`);
      expect(mockChannel.on).toHaveBeenCalledWith(
        "postgres_changes",
        expect.objectContaining({
          event: "*",
          schema: "public",
          table: "event_material_list_items",
          filter: `list_id=eq.list-001`,
        }),
        expect.any(Function),
      );
      expect(typeof unsubscribe).toBe("function");

      // Unsubscribe aufrufen
      unsubscribe();
      expect(client.removeChannel).toHaveBeenCalled();
    });
  });
});
