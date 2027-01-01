/**
 * Unit-Tests für ItemDecisionLogRepository: Historie der Admin-Entscheide,
 * nur lesen, die neusten zuerst, ohne Momentaufnahme.
 */
import {
  ItemDecisionLogDomain,
  ItemDecisionLogRepository,
  ItemDecisionLogRow,
} from "../ItemDecisionLogRepository";
import {createSupabaseMock} from "../__mocks__/supabaseMock";
import {
  ItemDeactivationReason,
  ItemDecisionEvent,
} from "../../../Product/Matching/productMatching.types";
import {STORAGE_OBJECT_PROPERTY} from "../../../Shared/sessionStorageHandler.class";

/** Deaktivierung, wie sie die DB liefert. */
const deactivatedRow: ItemDecisionLogRow = {
  id: "log-1",
  event: ItemDecisionEvent.DEACTIVATED,
  item_type: "product",
  item_id: "p-philadelphia",
  item_name: "Philadelphia",
  name_before: null,
  name_after: null,
  target_item_id: null,
  target_name: null,
  deactivation_reason: ItemDeactivationReason.BRAND,
  deactivation_note: "Bitte Frischkäse verwenden",
  replacement_item_id: "p-frischkaese",
  created_at: "2026-12-10T09:00:00Z",
};

const deactivated: ItemDecisionLogDomain = {
  uid: "log-1",
  event: ItemDecisionEvent.DEACTIVATED,
  itemType: "product",
  itemUid: "p-philadelphia",
  itemName: "Philadelphia",
  nameBefore: null,
  nameAfter: null,
  targetItemUid: null,
  targetName: null,
  deactivationReason: ItemDeactivationReason.BRAND,
  deactivationNote: "Bitte Frischkäse verwenden",
  replacementItemUid: "p-frischkaese",
  createdAt: "2026-12-10T09:00:00Z",
};

/** Zusammenführung: Quelle → Ziel. */
const mergedRow: ItemDecisionLogRow = {
  ...deactivatedRow,
  id: "log-2",
  event: ItemDecisionEvent.MERGED,
  item_type: "material",
  item_id: "m-alu",
  item_name: "Alu",
  target_item_id: "m-alufolie",
  target_name: "Alufolie",
  deactivation_reason: null,
  deactivation_note: null,
  replacement_item_id: null,
};

describe("ItemDecisionLogRepository", () => {
  let supabaseMock: ReturnType<typeof createSupabaseMock>;
  let repo: ItemDecisionLogRepository;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    repo = new ItemDecisionLogRepository(supabaseMock.client as never);
  });

  /** Lässt die Abfrage mit diesen Zeilen enden (letztes Glied ist `limit`). */
  const resolveRows = (rows: ItemDecisionLogRow[]) =>
    supabaseMock.queryMock.limit.mockResolvedValueOnce({
      data: rows,
      error: null,
    });

  test("Tabelle item_decision_logs, kein Zwischenspeicher", () => {
    expect(repo.tableName).toBe("item_decision_logs");
    expect(repo.getCacheConfig()).toBe(STORAGE_OBJECT_PROPERTY.NONE);
  });

  test("toRow wirft: die App schreibt die Historie nie", () => {
    expect(() => repo.toRow()).toThrow();
  });

  describe("toDomain()", () => {
    test("Deaktivierung mit Grund, Hinweis und Ersatz", () => {
      expect(repo.toDomain(deactivatedRow)).toEqual(deactivated);
    });

    test("Zusammenführung mit Ziel", () => {
      expect(repo.toDomain(mergedRow)).toEqual(
        expect.objectContaining({
          event: ItemDecisionEvent.MERGED,
          itemType: "material",
          targetItemUid: "m-alufolie",
          targetName: "Alufolie",
        }),
      );
    });
  });

  describe("getDecisionLogs()", () => {
    test("liest aus item_decision_logs, die neusten zuerst", async () => {
      resolveRows([]);

      await repo.getDecisionLogs({from: null, limit: 200});

      expect(supabaseMock.client.from).toHaveBeenCalledWith(
        "item_decision_logs",
      );
      expect(supabaseMock.queryMock.order).toHaveBeenCalledWith("created_at", {
        ascending: false,
      });
    });

    test("liest weder Momentaufnahme noch Person", async () => {
      resolveRows([]);

      await repo.getDecisionLogs({from: null, limit: 200});

      const columns: string = supabaseMock.queryMock.select.mock.calls[0][0];
      expect(columns).toContain("deactivation_reason");
      expect(columns).not.toContain("snapshot");
      expect(columns).not.toContain("created_by");
      expect(columns).not.toBe("*");
    });

    test("mit Startzeitpunkt nur Entscheide ab dann", async () => {
      resolveRows([]);

      await repo.getDecisionLogs({
        from: new Date("2026-11-01T00:00:00Z"),
        limit: 200,
      });

      expect(supabaseMock.queryMock.gte).toHaveBeenCalledWith(
        "created_at",
        "2026-11-01T00:00:00.000Z",
      );
    });

    test("ohne Startzeitpunkt kein Filter", async () => {
      resolveRows([]);

      await repo.getDecisionLogs({from: null, limit: 200});

      expect(supabaseMock.queryMock.gte).not.toHaveBeenCalled();
    });

    test("fragt einen mehr ab als die Höchstzahl, um weitere zu erkennen", async () => {
      resolveRows([]);

      await repo.getDecisionLogs({from: null, limit: 2});

      expect(supabaseMock.queryMock.limit).toHaveBeenCalledWith(3);
    });

    test("mehr Zeilen als die Höchstzahl: gekürzt, hasMore", async () => {
      resolveRows([deactivatedRow, mergedRow, {...mergedRow, id: "log-3"}]);

      const page = await repo.getDecisionLogs({from: null, limit: 2});

      expect(page.logs.map((log) => log.uid)).toEqual(["log-1", "log-2"]);
      expect(page.hasMore).toBe(true);
    });

    test("genau die Höchstzahl: alle, ohne hasMore", async () => {
      resolveRows([deactivatedRow, mergedRow]);

      const page = await repo.getDecisionLogs({from: null, limit: 2});

      expect(page.logs).toEqual([deactivated, expect.anything()]);
      expect(page.hasMore).toBe(false);
    });

    test("ohne Daten eine leere Seite", async () => {
      supabaseMock.queryMock.limit.mockResolvedValueOnce({
        data: null,
        error: null,
      });

      await expect(
        repo.getDecisionLogs({from: null, limit: 200}),
      ).resolves.toEqual({logs: [], hasMore: false});
    });

    test("wirft den Fehler der Datenbank weiter", async () => {
      const databaseError = {code: "42501", message: "permission denied"};
      supabaseMock.queryMock.limit.mockResolvedValueOnce({
        data: null,
        error: databaseError,
      });

      await expect(
        repo.getDecisionLogs({from: null, limit: 200}),
      ).rejects.toEqual(databaseError);
    });
  });
});
