/**
 * Unit-Tests für RecipeMaterialRepository.
 *
 * Testet toRow/toDomain-Mapping für Materialpositionen sowie die
 * Convenience-Methoden getMaterialsForRecipe() und saveAllForRecipe().
 */
import {
  RecipeMaterialRepository,
  RecipeMaterialDomain,
  RecipeMaterialRow,
} from "../RecipeMaterialRepository";
import {STORAGE_OBJECT_PROPERTY} from "../../../Shared/sessionStorageHandler.class";
import {createSupabaseMock, createQueryMock} from "../__mocks__/supabaseMock";
import {AuthUser} from "../../../Session/authUser.class";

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
const testRow: RecipeMaterialRow = {
  id: "mat-uuid-001",
  firebase_uid: null,
  recipe_id: "recipe-uuid-001",
  sort_order: 0,
  material_id: "material-uuid-001",
  quantity: 2,
  material_name: "Backblech",
  created_at: "2026-01-01T00:00:00Z",
  created_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
  updated_at: "2026-01-01T00:00:00Z",
  updated_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
};

const testRow2: RecipeMaterialRow = {
  ...testRow,
  id: "mat-uuid-002",
  sort_order: 1,
  material_id: "material-uuid-002",
  quantity: 5,
};

const testDomain: RecipeMaterialDomain = {
  uid: "mat-uuid-001",
  recipeId: "recipe-uuid-001",
  sortOrder: 0,
  materialId: "material-uuid-001",
  quantity: 2,
  materialName: "Backblech",
};

const authUser = {uid: "auth-uuid-123"} as AuthUser;

/* =====================================================================
// Tests
// ===================================================================== */
describe("RecipeMaterialRepository", () => {
  let repo: RecipeMaterialRepository;
  let supabaseMock: ReturnType<typeof createSupabaseMock>;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    repo = new RecipeMaterialRepository();
    (repo as any).client = supabaseMock.client;
  });

  /* ------------------------------------------
  // Grundlegende Properties
  // ------------------------------------------ */
  test("tableName ist 'recipe_materials'", () => {
    expect(repo.tableName).toBe("recipe_materials");
  });

  test("getCacheConfig() gibt RECIPE_MATERIAL zurück", () => {
    expect(repo.getCacheConfig()).toBe(STORAGE_OBJECT_PROPERTY.RECIPE_MATERIAL);
  });

  /* ------------------------------------------
  // toRow / toDomain
  // ------------------------------------------ */
  describe("toRow() / toDomain()", () => {
    test("toRow(): Domain → DB-Zeile", () => {
      const row = repo.toRow(testDomain);
      expect(row.recipe_id).toBe("recipe-uuid-001");
      expect(row.sort_order).toBe(0);
      expect(row.material_id).toBe("material-uuid-001");
      expect(row.quantity).toBe(2);
      // id darf nicht mitgesendet werden
      expect(row.id).toBeUndefined();
    });

    test("toRow(): materialId null ergibt null in DB-Zeile", () => {
      const domain: RecipeMaterialDomain = {
        ...testDomain,
        materialId: null,
      };
      const row = repo.toRow(domain);
      expect(row.material_id).toBeNull();
    });

    test("toDomain(): DB-Zeile → Domain", () => {
      const domain = repo.toDomain(testRow);
      expect(domain.uid).toBe(testRow.id);
      expect(domain.recipeId).toBe("recipe-uuid-001");
      expect(domain.materialId).toBe("material-uuid-001");
      expect(domain.sortOrder).toBe(0);
      expect(domain.quantity).toBe(2);
      expect(domain.materialName).toBe("Backblech");
    });
  });

  /* ------------------------------------------
  // getMaterialsForRecipe()
  // ------------------------------------------ */
  describe("getMaterialsForRecipe()", () => {
    test("Lädt Materialpositionen sortiert nach sort_order", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [testRow, testRow2],
        error: null,
      });

      const result = await repo.getMaterialsForRecipe("recipe-uuid-001");

      // Liest von der View statt der Basistabelle
      expect(supabaseMock.client.from).toHaveBeenCalledWith(
        "recipe_materials_with_names",
      );
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "recipe_id",
        "recipe-uuid-001",
      );
      expect(supabaseMock.queryMock.order).toHaveBeenCalledWith("sort_order", {
        ascending: true,
      });
      expect(result).toHaveLength(2);
      expect(result[0].uid).toBe(testRow.id);
      expect(result[1].quantity).toBe(5);
    });

    test("Gibt leeres Array zurück wenn keine Materialpositionen vorhanden", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      const result = await repo.getMaterialsForRecipe("recipe-uuid-001");
      expect(result).toHaveLength(0);
    });
  });

  /* ------------------------------------------
  // saveAllForRecipe()
  // ------------------------------------------ */
  describe("saveAllForRecipe()", () => {
    test("Ruft batchUpsert auf und gibt neu geladene Daten zurück", async () => {
      // saveAllForRecipe ruft from() 3× auf:
      // 1. getMaterialsForRecipe (View) — Bestehende laden
      // 2. batchUpsert (Tabelle) — upsert().select()
      // 3. getMaterialsForRecipe (View) — Reload
      const loadMock1 = createQueryMock();
      loadMock1.order = vi.fn().mockResolvedValue({data: [], error: null});

      const upsertMock = createQueryMock();
      upsertMock.select = vi.fn().mockResolvedValue({
        data: [testRow],
        error: null,
      });

      const loadMock2 = createQueryMock();
      loadMock2.order = vi
        .fn()
        .mockResolvedValue({data: [testRow], error: null});

      supabaseMock.client.from
        .mockReturnValueOnce(loadMock1) // 1. getMaterialsForRecipe
        .mockReturnValueOnce(upsertMock) // 2. batchUpsert
        .mockReturnValueOnce(loadMock2); // 3. getMaterialsForRecipe (Reload)

      const result = await repo.saveAllForRecipe(
        "recipe-uuid-001",
        [testDomain],
        authUser,
      );

      expect(upsertMock.upsert).toHaveBeenCalledTimes(1);
      const upsertArg = upsertMock.upsert.mock.calls[0][0];
      expect(upsertArg).toHaveLength(1);
      expect(upsertArg[0].recipe_id).toBe("recipe-uuid-001");
      expect(upsertArg[0].material_id).toBe("material-uuid-001");
      expect(upsertArg[0].id).toBe(testDomain.uid);
      // Gibt die neu geladenen Domain-Objekte zurück
      expect(result).toHaveLength(1);
      expect(result[0].uid).toBe(testRow.id);
    });

    test("Löscht entfernte Materialpositionen per batchRemove und upserted neue", async () => {
      // saveAllForRecipe ruft from() 4× auf:
      // 1. getMaterialsForRecipe (View) — Bestehende laden
      // 2. batchRemove (Tabelle) — delete().in()
      // 3. batchUpsert (Tabelle) — upsert().select()
      // 4. getMaterialsForRecipe (View) — Reload
      const loadMock1 = createQueryMock();
      loadMock1.order = vi.fn().mockResolvedValue({
        data: [{...testRow, id: "mat-uuid-old"}],
        error: null,
      });

      const deleteMock = createQueryMock();
      deleteMock.in = vi.fn().mockResolvedValue({error: null});

      const upsertMock = createQueryMock();
      upsertMock.select = vi.fn().mockResolvedValue({
        data: [testRow],
        error: null,
      });

      const loadMock2 = createQueryMock();
      loadMock2.order = vi
        .fn()
        .mockResolvedValue({data: [testRow], error: null});

      supabaseMock.client.from
        .mockReturnValueOnce(loadMock1) // 1. getMaterialsForRecipe
        .mockReturnValueOnce(deleteMock) // 2. batchRemove
        .mockReturnValueOnce(upsertMock) // 3. batchUpsert
        .mockReturnValueOnce(loadMock2); // 4. getMaterialsForRecipe (Reload)

      const result = await repo.saveAllForRecipe(
        "recipe-uuid-001",
        [testDomain],
        authUser,
      );

      // batchRemove: delete().in() für die entfernte Position
      expect(deleteMock.delete).toHaveBeenCalled();
      expect(deleteMock.in).toHaveBeenCalledWith("id", ["mat-uuid-old"]);
      // batchUpsert: ein Aufruf mit allen Zeilen
      expect(upsertMock.upsert).toHaveBeenCalledTimes(1);
      expect(result).toHaveLength(1);
    });
  });
});
