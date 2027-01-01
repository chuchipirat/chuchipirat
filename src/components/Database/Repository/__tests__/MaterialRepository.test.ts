/**
 * Unit-Tests für MaterialRepository.
 *
 * Testet toRow/toDomain-Mapping sowie die Convenience-Methoden
 * getAllMaterials() (mit und ohne onlyUsable-Filter) und saveAllMaterials().
 */
import {
  MaterialRepository,
  MaterialDomain,
  MaterialRow,
} from "../MaterialRepository";
import {STORAGE_OBJECT_PROPERTY} from "../../../Shared/sessionStorageHandler.class";
import {createSupabaseMock} from "../__mocks__/supabaseMock";
import {AuthUser} from "../../../Session/authUser.class";
import {ItemDeactivationReason} from "../../../Product/Matching/productMatching.types";
import {MaterialType} from "../../../Material/material.types";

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
const testRow: MaterialRow = {
  id: "mat-uuid-001",
  firebase_uid: "fb-mat-001",
  name: "Pfanne",
  type: "usage",
  usable: true,
  created_at: "2026-01-01T00:00:00Z",
  created_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
  updated_at: "2026-01-01T00:00:00Z",
  updated_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
  qa_checked: false,
  qa_checked_at: null,
  deactivation_reason: null,
  deactivation_note: null,
  replacement_material_id: null,
};

const testRow2: MaterialRow = {
  id: "mat-uuid-002",
  firebase_uid: "fb-mat-002",
  name: "Müllsack",
  type: "consumable",
  usable: false,
  created_at: "2026-02-01T00:00:00Z",
  created_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
  updated_at: "2026-02-01T00:00:00Z",
  updated_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
  qa_checked: false,
  qa_checked_at: null,
  deactivation_reason: ItemDeactivationReason.NOT_A_PRODUCT,
  deactivation_note: null,
  replacement_material_id: "mat-uuid-001",
};

/** Deaktivierungs-Spalten des Müllsacks wie in `testRow2`. */
const BAG_DEACTIVATION_COLUMNS = {
  id: testRow2.id,
  name: testRow2.name,
  deactivation_reason: testRow2.deactivation_reason,
  deactivation_note: testRow2.deactivation_note,
  replacement_material_id: testRow2.replacement_material_id,
  type: testRow2.type,
};

const testDomain: MaterialDomain = {
  uid: "mat-uuid-001",
  name: "Pfanne",
  type: 2,
  usable: true,
  qaChecked: false,
  qaCheckedAt: null,
  deactivation: null,
};

const authUser = {uid: "auth-uuid-123"} as AuthUser;

/* =====================================================================
// Tests
// ===================================================================== */
describe("MaterialRepository", () => {
  let repo: MaterialRepository;
  let supabaseMock: ReturnType<typeof createSupabaseMock>;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    repo = new MaterialRepository();
    (repo as any).client = supabaseMock.client;
  });

  /* ------------------------------------------
  // Grundlegende Properties
  // ------------------------------------------ */
  test("tableName ist 'materials'", () => {
    expect(repo.tableName).toBe("materials");
  });

  test("getCacheConfig() gibt MATERIALS zurück", () => {
    expect(repo.getCacheConfig()).toBe(STORAGE_OBJECT_PROPERTY.MATERIALS);
  });

  /* ------------------------------------------
  // toRow / toDomain
  // ------------------------------------------ */
  describe("toRow() / toDomain()", () => {
    test("toRow(): Domain → DB-Zeile (ohne id)", () => {
      const row = repo.toRow(testDomain);
      expect(row.name).toBe("Pfanne");
      // toRow() übersetzt den numerischen Typ in den DB-ENUM-String
      expect(row.type).toBe("usage");
      expect(row.usable).toBe(true);
      // id darf nicht mitgesendet werden
      expect(row.id).toBeUndefined();
    });

    test("toDomain(): DB-Zeile → Domain (mit uid)", () => {
      const domain = repo.toDomain(testRow);
      expect(domain.uid).toBe(testRow.id);
      expect(domain.name).toBe("Pfanne");
      expect(domain.type).toBe(2);
      expect(domain.usable).toBe(true);
    });

    test("Roundtrip: toRow → toDomain ergibt Ursprungswerte", () => {
      const row = repo.toRow(testDomain) as MaterialRow;
      row.id = testDomain.uid;
      row.firebase_uid = null;
      row.created_at = "2026-01-01T00:00:00Z";
      row.created_by = "";
      row.updated_at = "2026-01-01T00:00:00Z";
      row.updated_by = "";
      const domain = repo.toDomain(row);
      expect(domain).toEqual(testDomain);
    });
  });

  /* ------------------------------------------
  // getAllMaterials()
  // ------------------------------------------ */
  describe("getAllMaterials()", () => {
    test("Lädt alle Materialien ohne Filter (Standard)", async () => {
      const mockData = [testRow, testRow2];
      supabaseMock.queryMock.range = vi.fn().mockResolvedValue({
        data: mockData,
        error: null,
      });

      const result = await repo.getAllMaterials();

      expect(supabaseMock.client.from).toHaveBeenCalledWith("materials");
      expect(supabaseMock.queryMock.order).toHaveBeenCalledWith("name", {
        ascending: true,
      });
      // Erste Seite beginnt bei Zeile 0
      expect(supabaseMock.queryMock.range).toHaveBeenCalledWith(0, 999);
      // Ohne onlyUsable darf kein eq-Filter gesetzt werden
      expect(supabaseMock.queryMock.eq).not.toHaveBeenCalled();
      expect(result).toHaveLength(2);
      expect(result[0].uid).toBe(testRow.id);
    });

    test("Lädt nur aktive Materialien wenn onlyUsable=true", async () => {
      const mockData = [testRow];
      supabaseMock.queryMock.range = vi.fn().mockResolvedValue({
        data: mockData,
        error: null,
      });

      const result = await repo.getAllMaterials(true);

      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith("usable", true);
      expect(result).toHaveLength(1);
      expect(result[0].usable).toBe(true);
    });

    test("Gibt leeres Array zurück wenn keine Materialien vorhanden", async () => {
      supabaseMock.queryMock.range = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      const result = await repo.getAllMaterials();
      expect(result).toHaveLength(0);
    });

    test("Lädt eine zweite Seite nach, wenn die erste Seite voll ist", async () => {
      const fullPage: MaterialRow[] = Array.from(
        {length: 1000},
        (_, index) => ({
          ...testRow,
          id: `mat-uuid-${index}`,
        }),
      );
      const secondPage = [testRow2];

      supabaseMock.queryMock.range = vi
        .fn()
        .mockResolvedValueOnce({data: fullPage, error: null})
        .mockResolvedValueOnce({data: secondPage, error: null});

      const result = await repo.getAllMaterials();

      expect(supabaseMock.queryMock.range).toHaveBeenNthCalledWith(1, 0, 999);
      expect(supabaseMock.queryMock.range).toHaveBeenNthCalledWith(
        2,
        1000,
        1999,
      );
      expect(result).toHaveLength(1001);
    });
  });

  /* ------------------------------------------
  // getDeactivatedMaterials()
  // ------------------------------------------ */
  describe("Deaktivierung", () => {
    test("toDomain(): aktiv ohne, deaktiviert mit Deaktivierung", () => {
      expect(repo.toDomain(testRow).deactivation).toBeNull();
      expect(repo.toDomain(testRow2).deactivation).toEqual({
        reason: ItemDeactivationReason.NOT_A_PRODUCT,
        note: null,
        replacementUid: "mat-uuid-001",
      });
    });

    test("toRow(): ohne Angabe bleiben die Spalten weg", () => {
      const row = repo.toRow({...testDomain, deactivation: undefined});

      expect(row).not.toHaveProperty("deactivation_reason");
      expect(row).not.toHaveProperty("replacement_material_id");
    });

    test("toRow(): Deaktivierung in die Material-Spalte", () => {
      const row = repo.toRow({
        ...testDomain,
        usable: false,
        deactivation: {
          reason: ItemDeactivationReason.BRAND,
          note: "Marke",
          replacementUid: "mat-uuid-009",
        },
      });

      expect(row).toEqual(
        expect.objectContaining({
          deactivation_reason: "brand",
          deactivation_note: "Marke",
          replacement_material_id: "mat-uuid-009",
        }),
      );
      expect(row).not.toHaveProperty("replacement_product_id");
    });
  });

  describe("getDeactivatedMaterials()", () => {
    test("lädt ID, Name, Typ und Deaktivierung der deaktivierten Materialien, nach Name", async () => {
      supabaseMock.queryMock.range = vi.fn().mockResolvedValue({
        data: [BAG_DEACTIVATION_COLUMNS],
        error: null,
      });

      await repo.getDeactivatedMaterials();

      expect(supabaseMock.client.from).toHaveBeenCalledWith("materials");
      expect(supabaseMock.queryMock.select).toHaveBeenCalledWith(
        "id, name, type, deactivation_reason, deactivation_note, replacement_material_id",
      );
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith("usable", false);
      expect(supabaseMock.queryMock.order).toHaveBeenCalledWith("name", {
        ascending: true,
      });
      expect(supabaseMock.queryMock.range).toHaveBeenCalledWith(0, 999);
    });

    test("liefert uid, Name, Typ und Deaktivierung, sonst nichts", async () => {
      supabaseMock.queryMock.range = vi.fn().mockResolvedValue({
        data: [BAG_DEACTIVATION_COLUMNS],
        error: null,
      });

      const result = await repo.getDeactivatedMaterials();

      expect(result).toEqual([
        {
          uid: "mat-uuid-002",
          name: "Müllsack",
          type: MaterialType.consumable,
          deactivation: {
            reason: ItemDeactivationReason.NOT_A_PRODUCT,
            note: null,
            replacementUid: "mat-uuid-001",
          },
        },
      ]);
    });

    test("lädt eine zweite Seite nach, wenn die erste voll ist", async () => {
      const fullPage = Array.from({length: 1000}, (_, index) => ({
        id: `mat-uuid-${index}`,
        name: `Material ${index}`,
      }));
      supabaseMock.queryMock.range = vi
        .fn()
        .mockResolvedValueOnce({data: fullPage, error: null})
        .mockResolvedValueOnce({
          data: [{id: testRow2.id, name: testRow2.name}],
          error: null,
        });

      const result = await repo.getDeactivatedMaterials();

      expect(supabaseMock.queryMock.range).toHaveBeenNthCalledWith(1, 0, 999);
      expect(supabaseMock.queryMock.range).toHaveBeenNthCalledWith(
        2,
        1000,
        1999,
      );
      expect(result).toHaveLength(1001);
    });

    test("wirft den Fehler der Abfrage weiter", async () => {
      supabaseMock.queryMock.range = vi.fn().mockResolvedValue({
        data: null,
        error: {message: "Query failed"},
      });

      await expect(repo.getDeactivatedMaterials()).rejects.toEqual({
        message: "Query failed",
      });
    });
  });

  /* ------------------------------------------
  // saveAllMaterials()
  // ------------------------------------------ */
  describe("saveAllMaterials()", () => {
    test("Speichert alle Materialien per Batch-Upsert", async () => {
      // batchUpsert ruft upsert(rows).select() auf — select muss resolven
      supabaseMock.queryMock.select.mockResolvedValue({
        data: [testRow],
        error: null,
      });

      const materials: MaterialDomain[] = [testDomain];
      await repo.saveAllMaterials(materials, authUser);

      expect(supabaseMock.queryMock.upsert).toHaveBeenCalledTimes(1);
      const upsertArg = supabaseMock.queryMock.upsert.mock.calls[0][0];
      // batchUpsert sendet ein Array aller Zeilen
      expect(upsertArg).toHaveLength(1);
      expect(upsertArg[0].name).toBe("Pfanne");
      expect(upsertArg[0].id).toBe(testDomain.uid);
    });

    test("Sendet alle Materialien in einem einzelnen Batch-Upsert", async () => {
      supabaseMock.queryMock.select.mockResolvedValue({
        data: [testRow, testRow2],
        error: null,
      });

      const materials: MaterialDomain[] = [
        testDomain,
        {
          uid: "mat-uuid-002",
          name: "Müllsack",
          type: 1,
          usable: false,
          qaChecked: false,
          qaCheckedAt: null,
        },
      ];
      await repo.saveAllMaterials(materials, authUser);

      // Nur ein Aufruf mit allen Zeilen
      expect(supabaseMock.queryMock.upsert).toHaveBeenCalledTimes(1);
      const upsertArg = supabaseMock.queryMock.upsert.mock.calls[0][0];
      expect(upsertArg).toHaveLength(2);
    });
  });
});
