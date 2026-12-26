/**
 * Unit-Tests für ProductSynonymRepository.ts.
 *
 * Schwerpunkte: Mapping der beiden Namen, Sortierung nach dem ersten Namen,
 * id und Audit-Spalten setzt die Datenbank, Löschen trifft genau ein Paar.
 */
import {
  ProductSynonymDomain,
  ProductSynonymRepository,
  ProductSynonymRow,
} from "../ProductSynonymRepository";
import {STORAGE_OBJECT_PROPERTY} from "../../../Shared/sessionStorageHandler.class";
import {SupabaseClient} from "@supabase/supabase-js";
import {AuthUser} from "../../../Session/authUser.class";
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
const authUser = {uid: "auth-uuid-123"} as AuthUser;

const carrotRow: ProductSynonymRow = {
  id: "synonym-1",
  name_a: "Rüebli",
  name_b: "Karotten",
  created_at: "2026-11-14T10:00:00Z",
  created_by: "user-1",
  updated_at: "2026-11-14T11:00:00Z",
  updated_by: null,
};

const carrotSynonym: ProductSynonymDomain = {
  uid: "synonym-1",
  nameA: "Rüebli",
  nameB: "Karotten",
};

const onionRow: ProductSynonymRow = {
  id: "synonym-2",
  name_a: "Zibele",
  name_b: "Zwiebeln",
  created_at: "2026-11-14T10:00:00Z",
  created_by: null,
  updated_at: "2026-11-14T10:00:00Z",
  updated_by: null,
};

/* =====================================================================
// Tests
// ===================================================================== */
describe("ProductSynonymRepository", () => {
  let repo: ProductSynonymRepository;
  let supabaseMock: ReturnType<typeof createSupabaseMock>;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    // Der Konstruktor nimmt den Client entgegen, darum kein Zugriff auf
    // das geschützte Feld nötig
    repo = new ProductSynonymRepository(
      supabaseMock.client as unknown as SupabaseClient,
    );
  });

  test("tableName ist 'product_synonyms'", () => {
    expect(repo.tableName).toBe("product_synonyms");
  });

  test("Synonyme werden nicht gecacht", () => {
    expect(repo.getCacheConfig()).toBe(STORAGE_OBJECT_PROPERTY.NONE);
  });

  /* ------------------------------------------
  // toRow / toDomain
  // ------------------------------------------ */
  describe("toRow()", () => {
    test("mappt beide Namen auf ihre Spalten, ohne id und Audit-Spalten", () => {
      expect(repo.toRow(carrotSynonym)).toEqual({
        name_a: "Rüebli",
        name_b: "Karotten",
      });
    });
  });

  describe("toDomain()", () => {
    test("id wird uid, Audit-Spalten fallen weg", () => {
      expect(repo.toDomain(carrotRow)).toEqual(carrotSynonym);
    });
  });

  /* ------------------------------------------
  // getAllSynonyms()
  // ------------------------------------------ */
  describe("getAllSynonyms()", () => {
    test("lädt alle Paare, sortiert nach der Spalte name_a", async () => {
      supabaseMock.queryMock.order.mockResolvedValue({
        data: [carrotRow, onionRow],
        error: null,
      });

      const result = await repo.getAllSynonyms();

      expect(supabaseMock.client.from).toHaveBeenCalledWith("product_synonyms");
      expect(supabaseMock.queryMock.order).toHaveBeenCalledWith("name_a", {
        ascending: true,
      });
      expect(result).toEqual([
        carrotSynonym,
        {uid: "synonym-2", nameA: "Zibele", nameB: "Zwiebeln"},
      ]);
    });

    test("wirft den Fehler der Datenbank weiter", async () => {
      const databaseError = {code: "42501", message: "permission denied"};
      supabaseMock.queryMock.order.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(repo.getAllSynonyms()).rejects.toEqual(databaseError);
    });
  });

  /* ------------------------------------------
  // insertSynonym()
  // ------------------------------------------ */
  describe("insertSynonym()", () => {
    test("fügt das Paar ohne id ein und liefert den gespeicherten Eintrag", async () => {
      supabaseMock.queryMock.single.mockResolvedValue({
        data: carrotRow,
        error: null,
      });

      const result = await repo.insertSynonym(
        {nameA: "Rüebli", nameB: "Karotten"},
        authUser,
      );

      expect(supabaseMock.queryMock.insert).toHaveBeenCalledWith({
        name_a: "Rüebli",
        name_b: "Karotten",
      });
      expect(result).toEqual(carrotSynonym);
    });

    test("wirft den Fehler der Datenbank weiter (z.B. umgekehrtes Paar gibt es schon)", async () => {
      const databaseError = {code: "23505", message: "duplicate key value"};
      supabaseMock.queryMock.single.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(
        repo.insertSynonym({nameA: "Karotten", nameB: "Rüebli"}, authUser),
      ).rejects.toEqual(databaseError);
    });
  });

  /* ------------------------------------------
  // deleteSynonym()
  // ------------------------------------------ */
  describe("deleteSynonym()", () => {
    test("löscht genau das Paar mit der ID", async () => {
      supabaseMock.queryMock.eq.mockResolvedValue({data: null, error: null});

      await repo.deleteSynonym("synonym-1");

      expect(supabaseMock.client.from).toHaveBeenCalledWith("product_synonyms");
      expect(supabaseMock.queryMock.delete).toHaveBeenCalledTimes(1);
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith("id", "synonym-1");
    });

    test("wirft den Fehler der Datenbank weiter", async () => {
      const databaseError = {code: "42501", message: "permission denied"};
      supabaseMock.queryMock.eq.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(repo.deleteSynonym("synonym-1")).rejects.toEqual(
        databaseError,
      );
    });
  });
});
