/**
 * Unit-Tests für RecipePreparationStepRepository.
 *
 * Testet toRow/toDomain-Mapping für Zubereitungsschritte ('preparation_step')
 * und Abschnitts-Trennzeilen ('section') sowie die Convenience-Methoden
 * getStepsForRecipe() und saveAllForRecipe().
 */
import {
  RecipePreparationStepRepository,
  RecipePreparationStepDomain,
  RecipePreparationStepRow,
} from "../RecipePreparationStepRepository";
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
const testRow: RecipePreparationStepRow = {
  id: "step-uuid-001",
  firebase_uid: null,
  recipe_id: "recipe-uuid-001",
  sort_order: 0,
  pos_type: "preparation_step",
  step: "Zwiebeln schälen und würfeln.",
  section_name: "",
  created_at: "2026-01-01T00:00:00Z",
  created_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
  updated_at: "2026-01-01T00:00:00Z",
  updated_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
};

const testSectionRow: RecipePreparationStepRow = {
  ...testRow,
  id: "step-uuid-002",
  pos_type: "section",
  step: "",
  section_name: "Sosse zubereiten",
};

const testDomain: RecipePreparationStepDomain = {
  uid: "step-uuid-001",
  recipeId: "recipe-uuid-001",
  sortOrder: 0,
  posType: "preparation_step",
  step: "Zwiebeln schälen und würfeln.",
  sectionName: "",
};

const testSectionDomain: RecipePreparationStepDomain = {
  uid: "step-uuid-002",
  recipeId: "recipe-uuid-001",
  sortOrder: 1,
  posType: "section",
  step: "",
  sectionName: "Sosse zubereiten",
};

const authUser = {uid: "auth-uuid-123"} as AuthUser;

/* =====================================================================
// Tests
// ===================================================================== */
describe("RecipePreparationStepRepository", () => {
  let repo: RecipePreparationStepRepository;
  let supabaseMock: ReturnType<typeof createSupabaseMock>;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    repo = new RecipePreparationStepRepository();
    (repo as any).client = supabaseMock.client;
  });

  /* ------------------------------------------
  // Grundlegende Properties
  // ------------------------------------------ */
  test("tableName ist 'recipe_preparation_steps'", () => {
    expect(repo.tableName).toBe("recipe_preparation_steps");
  });

  test("getCacheConfig() gibt RECIPE_PREPARATION_STEP zurück", () => {
    expect(repo.getCacheConfig()).toBe(
      STORAGE_OBJECT_PROPERTY.RECIPE_PREPARATION_STEP,
    );
  });

  /* ------------------------------------------
  // toRow / toDomain
  // ------------------------------------------ */
  describe("toRow() / toDomain()", () => {
    test("toRow(): Zubereitungsschritt → DB-Zeile", () => {
      const row = repo.toRow(testDomain);
      expect(row.step).toBe("Zwiebeln schälen und würfeln.");
      expect(row.pos_type).toBe("preparation_step");
      expect(row.recipe_id).toBe("recipe-uuid-001");
      expect(row.sort_order).toBe(0);
      // id darf nicht mitgesendet werden
      expect(row.id).toBeUndefined();
    });

    test("toRow(): Abschnitt → DB-Zeile (section)", () => {
      const row = repo.toRow(testSectionDomain);
      expect(row.pos_type).toBe("section");
      expect(row.section_name).toBe("Sosse zubereiten");
      expect(row.step).toBe("");
    });

    test("toDomain(): DB-Zeile → Domain (preparation_step)", () => {
      const domain = repo.toDomain(testRow);
      expect(domain.uid).toBe(testRow.id);
      expect(domain.step).toBe("Zwiebeln schälen und würfeln.");
      expect(domain.posType).toBe("preparation_step");
      expect(domain.recipeId).toBe("recipe-uuid-001");
    });

    test("toDomain(): Abschnitts-Zeile → Domain (section)", () => {
      const domain = repo.toDomain(testSectionRow);
      expect(domain.uid).toBe(testSectionRow.id);
      expect(domain.posType).toBe("section");
      expect(domain.sectionName).toBe("Sosse zubereiten");
      expect(domain.step).toBe("");
    });
  });

  /* ------------------------------------------
  // getStepsForRecipe()
  // ------------------------------------------ */
  describe("getStepsForRecipe()", () => {
    test("Lädt Zubereitungsschritte sortiert nach sort_order", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [testRow, testSectionRow],
        error: null,
      });

      const result = await repo.getStepsForRecipe("recipe-uuid-001");

      expect(supabaseMock.client.from).toHaveBeenCalledWith(
        "recipe_preparation_steps",
      );
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "recipe_id",
        "recipe-uuid-001",
      );
      expect(supabaseMock.queryMock.order).toHaveBeenCalledWith("sort_order", {
        ascending: true,
      });
      expect(result).toHaveLength(2);
      expect(result[0].posType).toBe("preparation_step");
      expect(result[1].posType).toBe("section");
    });

    test("Gibt leeres Array zurück wenn keine Schritte vorhanden", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      const result = await repo.getStepsForRecipe("recipe-uuid-001");
      expect(result).toHaveLength(0);
    });
  });

  /* ------------------------------------------
  // saveAllForRecipe()
  // ------------------------------------------ */
  describe("saveAllForRecipe()", () => {
    test("Ruft batchUpsert auf und gibt neu geladene Daten zurück", async () => {
      // saveAllForRecipe ruft from() 3× auf:
      // 1. getStepsForRecipe (Tabelle) — Bestehende laden
      // 2. batchUpsert (Tabelle) — upsert().select()
      // 3. getStepsForRecipe (Tabelle) — Reload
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
        .mockReturnValueOnce(loadMock1) // 1. getStepsForRecipe
        .mockReturnValueOnce(upsertMock) // 2. batchUpsert
        .mockReturnValueOnce(loadMock2); // 3. getStepsForRecipe (Reload)

      const result = await repo.saveAllForRecipe(
        "recipe-uuid-001",
        [testDomain],
        authUser,
      );

      expect(upsertMock.upsert).toHaveBeenCalledTimes(1);
      const upsertArg = upsertMock.upsert.mock.calls[0][0];
      expect(upsertArg).toHaveLength(1);
      expect(upsertArg[0].recipe_id).toBe("recipe-uuid-001");
      expect(upsertArg[0].pos_type).toBe("preparation_step");
      // Gibt die neu geladenen Domain-Objekte zurück
      expect(result).toHaveLength(1);
      expect(result[0].uid).toBe(testRow.id);
    });

    test("Löscht entfernte Schritte per batchRemove und upserted neue", async () => {
      // saveAllForRecipe ruft from() 4× auf:
      // 1. getStepsForRecipe (Tabelle) — Bestehende laden
      // 2. batchRemove (Tabelle) — delete().in()
      // 3. batchUpsert (Tabelle) — upsert().select()
      // 4. getStepsForRecipe (Tabelle) — Reload
      const loadMock1 = createQueryMock();
      loadMock1.order = vi.fn().mockResolvedValue({
        data: [{...testRow, id: "step-uuid-old"}],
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
        .mockReturnValueOnce(loadMock1) // 1. getStepsForRecipe
        .mockReturnValueOnce(deleteMock) // 2. batchRemove
        .mockReturnValueOnce(upsertMock) // 3. batchUpsert
        .mockReturnValueOnce(loadMock2); // 4. getStepsForRecipe (Reload)

      const result = await repo.saveAllForRecipe(
        "recipe-uuid-001",
        [testDomain],
        authUser,
      );

      // batchRemove: delete().in() für den entfernten Schritt
      expect(deleteMock.delete).toHaveBeenCalled();
      expect(deleteMock.in).toHaveBeenCalledWith("id", ["step-uuid-old"]);
      // batchUpsert: ein Aufruf mit allen Zeilen
      expect(upsertMock.upsert).toHaveBeenCalledTimes(1);
      expect(result).toHaveLength(1);
    });
  });
});
