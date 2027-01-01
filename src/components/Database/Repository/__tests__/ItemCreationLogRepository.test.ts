/**
 * Unit-Tests für ItemCreationLogRepository.ts.
 *
 * Schwerpunkt: Das Protokoll wird eingefügt, OHNE die Zeile zurückzulesen.
 * Nur Admins dürfen die Tabelle lesen; ein `insert().select()` würde für
 * alle anderen an der RLS scheitern.
 */
import {ItemCreationLogRepository} from "../ItemCreationLogRepository";
import {
  CreationDecision,
  CreationItemType,
  ItemCreationLogDomain,
  CreationOrigin,
  LEGACY_RULES_VERSION,
  ItemCreationLogRow,
} from "../../../Product/CreationLog/creationLog.types";
import {ItemLogTable} from "../../../Product/CreationLog/creationStats.types";
import {NameHintKind} from "../../../Product/Matching/nameHint.types";
import {STORAGE_OBJECT_PROPERTY} from "../../../Shared/sessionStorageHandler.class";
import {createSupabaseMock} from "../__mocks__/supabaseMock";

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

/* =====================================================================
// Test-Daten
// ===================================================================== */
const createdEntry: ItemCreationLogDomain = {
  itemType: CreationItemType.PRODUCT,
  origin: CreationOrigin.RECIPE,
  enteredName: "Tomatem",
  finalName: "Tomaten, gehackt",
  decision: CreationDecision.CREATED,
  hints: [
    {
      kind: NameHintKind.SIMILAR_PRODUCT,
      rule: null,
      score: null,
      word: null,
      suggestions: [{id: "product-1", name: "Tomaten", source: "product"}],
    },
  ],
  rulesVersion: LEGACY_RULES_VERSION,
  resultProductId: "product-2",
  resultMaterialId: null,
  resultName: "Tomaten, gehackt",
};

const cancelledMaterialEntry: ItemCreationLogDomain = {
  itemType: CreationItemType.MATERIAL,
  origin: CreationOrigin.MATERIAL_LIST,
  enteredName: "Alufolie",
  finalName: null,
  decision: CreationDecision.CANCELLED,
  hints: [],
  rulesVersion: LEGACY_RULES_VERSION,
  resultProductId: null,
  resultMaterialId: null,
  resultName: null,
};

const storedRow: ItemCreationLogRow = {
  id: "log-1",
  item_type: CreationItemType.PRODUCT,
  origin: CreationOrigin.RECIPE,
  entered_name: "Tomatem",
  final_name: "Tomaten, gehackt",
  decision: CreationDecision.CREATED,
  hints: createdEntry.hints,
  rules_version: 0,
  result_product_id: "product-2",
  result_material_id: null,
  result_name: "Tomaten, gehackt",
  created_at: "2026-11-07T10:00:00Z",
  created_by: "user-1",
};

/* =====================================================================
// Tests
// ===================================================================== */
describe("ItemCreationLogRepository", () => {
  let repo: ItemCreationLogRepository;
  let supabaseMock: ReturnType<typeof createSupabaseMock>;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    repo = new ItemCreationLogRepository();
    (repo as any).client = supabaseMock.client;
  });

  /* ------------------------------------------
  // Grundlegende Properties
  // ------------------------------------------ */
  test("tableName ist 'item_creation_logs'", () => {
    expect(repo.tableName).toBe("item_creation_logs");
  });

  test("Protokollzeilen werden nie gecacht", () => {
    expect(repo.getCacheConfig()).toBe(STORAGE_OBJECT_PROPERTY.NONE);
  });

  /* ------------------------------------------
  // toRow / toDomain
  // ------------------------------------------ */
  describe("toRow()", () => {
    test("mappt jedes Feld auf die snake_case-Spalte", () => {
      expect(repo.toRow(createdEntry)).toEqual({
        item_type: "product",
        origin: "recipe",
        entered_name: "Tomatem",
        final_name: "Tomaten, gehackt",
        decision: "created",
        hints: createdEntry.hints,
        rules_version: 0,
        result_product_id: "product-2",
        result_material_id: null,
        result_name: "Tomaten, gehackt",
      });
    });

    test("schickt null-Werte explizit mit statt sie wegzulassen", () => {
      const row = repo.toRow(cancelledMaterialEntry);
      expect(row.final_name).toBeNull();
      expect(row.result_product_id).toBeNull();
      expect(row.result_material_id).toBeNull();
      expect(row.result_name).toBeNull();
      expect(row.hints).toEqual([]);
    });

    test("setzt weder id noch Audit-Spalten (macht die Datenbank)", () => {
      const row = repo.toRow(createdEntry);
      expect("id" in row).toBe(false);
      expect("created_at" in row).toBe(false);
      expect("created_by" in row).toBe(false);
    });
  });

  describe("toDomain()", () => {
    test("liefert den Eintrag ohne id und Audit-Spalten", () => {
      expect(repo.toDomain(storedRow)).toEqual(createdEntry);
    });
  });

  /* ------------------------------------------
  // logCreation()
  // ------------------------------------------ */
  describe("logCreation()", () => {
    test("fügt genau eine Zeile in item_creation_logs ein", async () => {
      supabaseMock.queryMock.insert = vi
        .fn()
        .mockResolvedValue({data: null, error: null});

      await repo.logCreation(createdEntry);

      expect(supabaseMock.client.from).toHaveBeenCalledWith(
        "item_creation_logs",
      );
      expect(supabaseMock.queryMock.insert).toHaveBeenCalledTimes(1);
      expect(supabaseMock.queryMock.insert).toHaveBeenCalledWith(
        repo.toRow(createdEntry),
      );
    });

    test("liest die eingefügte Zeile nicht zurück (RLS: lesen nur Admins)", async () => {
      supabaseMock.queryMock.insert = vi
        .fn()
        .mockResolvedValue({data: null, error: null});

      await repo.logCreation(createdEntry);

      expect(supabaseMock.queryMock.select).not.toHaveBeenCalled();
      expect(supabaseMock.queryMock.single).not.toHaveBeenCalled();
    });

    test("gibt nichts zurück", async () => {
      supabaseMock.queryMock.insert = vi
        .fn()
        .mockResolvedValue({data: null, error: null});

      await expect(repo.logCreation(createdEntry)).resolves.toBeUndefined();
    });

    test("wirft den Fehler der Datenbank weiter", async () => {
      const databaseError = {
        code: "23514",
        message: "violates check constraint",
      };
      supabaseMock.queryMock.insert = vi
        .fn()
        .mockResolvedValue({data: null, error: databaseError});

      await expect(repo.logCreation(createdEntry)).rejects.toEqual(
        databaseError,
      );
    });
  });

  /* ------------------------------------------
  // Auswertung (nur Admins)
  // ------------------------------------------ */
  describe("getCreationStats()", () => {
    const groupRow = {
      rules_version: 1,
      item_type: CreationItemType.PRODUCT,
      is_admin_origin: false,
      decision: CreationDecision.CANCELLED,
      hint_kinds: [NameHintKind.BRAND, NameHintKind.SIMILAR_PRODUCT],
      later_merged: false,
      later_deleted: false,
      log_count: 2,
    };

    test("ruft get_item_creation_stats mit dem Startzeitpunkt als ISO-Text auf", async () => {
      supabaseMock.client.rpc.mockResolvedValue({data: [], error: null});
      const from = new Date("2026-11-01T00:00:00Z");

      await repo.getCreationStats(from);

      expect(supabaseMock.client.rpc).toHaveBeenCalledWith(
        "get_item_creation_stats",
        {p_from: "2026-11-01T00:00:00.000Z"},
      );
    });

    test("ohne Startzeitpunkt alle Vorgänge (p_from null)", async () => {
      supabaseMock.client.rpc.mockResolvedValue({data: [], error: null});

      await repo.getCreationStats(null);

      expect(supabaseMock.client.rpc).toHaveBeenCalledWith(
        "get_item_creation_stats",
        {p_from: null},
      );
    });

    test("wandelt jede Gruppe in camelCase um", async () => {
      supabaseMock.client.rpc.mockResolvedValue({
        data: [
          groupRow,
          {...groupRow, later_merged: true, log_count: 1},
          {...groupRow, later_deleted: true, log_count: 3},
        ],
        error: null,
      });

      const groups = await repo.getCreationStats(null);

      expect(groups).toEqual([
        {
          rulesVersion: 1,
          itemType: CreationItemType.PRODUCT,
          isAdminOrigin: false,
          decision: CreationDecision.CANCELLED,
          hintKinds: [NameHintKind.BRAND, NameHintKind.SIMILAR_PRODUCT],
          laterMerged: false,
          laterDeleted: false,
          logCount: 2,
        },
        expect.objectContaining({laterMerged: true, logCount: 1}),
        expect.objectContaining({laterDeleted: true, logCount: 3}),
      ]);
    });

    test("ohne Daten eine leere Liste", async () => {
      supabaseMock.client.rpc.mockResolvedValue({data: null, error: null});

      await expect(repo.getCreationStats(null)).resolves.toEqual([]);
    });

    test("wirft den Fehler der Datenbank weiter (z.B. ohne Admin-Recht)", async () => {
      const databaseError = {code: "42501", message: "Nur Admins"};
      supabaseMock.client.rpc.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(repo.getCreationStats(null)).rejects.toEqual(databaseError);
    });
  });

  describe("getLogSizes()", () => {
    test("ruft get_item_log_sizes auf und wandelt die Einträge um", async () => {
      supabaseMock.client.rpc.mockResolvedValue({
        data: [
          {
            table_name: "item_creation_logs",
            row_count: 1200,
            total_bytes: 2_500_000,
          },
          {
            table_name: "item_decision_logs",
            row_count: 80,
            total_bytes: 64_000,
          },
        ],
        error: null,
      });

      const sizes = await repo.getLogSizes();

      expect(supabaseMock.client.rpc).toHaveBeenCalledWith(
        "get_item_log_sizes",
      );
      expect(sizes).toEqual([
        {table: ItemLogTable.CREATION, rowCount: 1200, totalBytes: 2_500_000},
        {table: ItemLogTable.DECISION, rowCount: 80, totalBytes: 64_000},
      ]);
    });

    test("wirft den Fehler der Datenbank weiter", async () => {
      const databaseError = {code: "42501", message: "Nur Admins"};
      supabaseMock.client.rpc.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(repo.getLogSizes()).rejects.toEqual(databaseError);
    });
  });
});
