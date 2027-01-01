/**
 * Unit-Tests für ProductNameWordRepository.ts.
 *
 * Schwerpunkte: Die Zeile spiegelt die Tabelle (auch NULL-Felder), id und
 * Audit-Spalten setzt die Datenbank, und jede Änderung trifft genau die
 * Zeile mit der ID des Eintrags.
 */
import {
  ProductNameWordDomain,
  ProductNameWordRepository,
  ProductNameWordRow,
} from "../ProductNameWordRepository";
import {
  NameProperty,
  NameWordKind,
} from "../../../Product/Matching/productMatching.types";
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

const brandRow: ProductNameWordRow = {
  id: "word-1",
  word: "Philadelphia",
  kind: NameWordKind.BRAND,
  property: null,
  generic_term: "Frischkäse",
  created_at: "2026-11-14T10:00:00Z",
  created_by: "user-1",
  updated_at: "2026-11-14T11:00:00Z",
  updated_by: "user-2",
};

const brandWord: ProductNameWordDomain = {
  uid: "word-1",
  word: "Philadelphia",
  kind: NameWordKind.BRAND,
  property: null,
  genericTerm: "Frischkäse",
};

const propertyRow: ProductNameWordRow = {
  id: "word-2",
  word: "glutenfrei",
  kind: NameWordKind.PROPERTY,
  property: NameProperty.GLUTEN_FREE,
  generic_term: null,
  created_at: "2026-11-14T10:00:00Z",
  created_by: null,
  updated_at: "2026-11-14T10:00:00Z",
  updated_by: null,
};

const propertyWord: ProductNameWordDomain = {
  uid: "word-2",
  word: "glutenfrei",
  kind: NameWordKind.PROPERTY,
  property: NameProperty.GLUTEN_FREE,
  genericTerm: null,
};

const fillerWord: ProductNameWordDomain = {
  uid: "word-3",
  word: "z.B.",
  kind: NameWordKind.FILLER,
  property: null,
  genericTerm: null,
};

/* =====================================================================
// Tests
// ===================================================================== */
describe("ProductNameWordRepository", () => {
  let repo: ProductNameWordRepository;
  let supabaseMock: ReturnType<typeof createSupabaseMock>;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    // Der Konstruktor nimmt den Client entgegen, darum kein Zugriff auf
    // das geschützte Feld nötig
    repo = new ProductNameWordRepository(
      supabaseMock.client as unknown as SupabaseClient,
    );
  });

  /* ------------------------------------------
  // Grundlegende Properties
  // ------------------------------------------ */
  test("tableName ist 'product_name_words'", () => {
    expect(repo.tableName).toBe("product_name_words");
  });

  test("die Wortliste wird nicht gecacht (mehrere Admins pflegen sie)", () => {
    expect(repo.getCacheConfig()).toBe(STORAGE_OBJECT_PROPERTY.NONE);
  });

  /* ------------------------------------------
  // toRow / toDomain
  // ------------------------------------------ */
  describe("toRow()", () => {
    test("mappt jedes Feld auf seine snake_case-Spalte", () => {
      expect(repo.toRow(brandWord)).toEqual({
        word: "Philadelphia",
        kind: "brand",
        property: null,
        generic_term: "Frischkäse",
      });
    });

    test("schickt die Eigenschaft und leere Felder explizit als null mit", () => {
      expect(repo.toRow(propertyWord)).toEqual({
        word: "glutenfrei",
        kind: "property",
        property: "gluten_free",
        generic_term: null,
      });
    });

    test("setzt weder id noch Audit-Spalten (macht die Datenbank)", () => {
      const row = repo.toRow(brandWord);
      expect("id" in row).toBe(false);
      expect("created_at" in row).toBe(false);
      expect("created_by" in row).toBe(false);
      expect("updated_at" in row).toBe(false);
      expect("updated_by" in row).toBe(false);
    });
  });

  describe("toDomain()", () => {
    test("Marke: id wird uid, Audit-Spalten fallen weg", () => {
      expect(repo.toDomain(brandRow)).toEqual(brandWord);
    });

    test("Eigenschaft: leere Felder bleiben null wie in der Tabelle", () => {
      const domain = repo.toDomain(propertyRow);
      expect(domain).toEqual(propertyWord);
      expect(domain.genericTerm).toBeNull();
    });
  });

  /* ------------------------------------------
  // getAllNameWords()
  // ------------------------------------------ */
  describe("getAllNameWords()", () => {
    test("lädt alle Wörter, sortiert nach der Spalte word", async () => {
      supabaseMock.queryMock.order.mockResolvedValue({
        data: [propertyRow, brandRow],
        error: null,
      });

      const result = await repo.getAllNameWords();

      expect(supabaseMock.client.from).toHaveBeenCalledWith(
        "product_name_words",
      );
      expect(supabaseMock.queryMock.order).toHaveBeenCalledWith("word", {
        ascending: true,
      });
      expect(result).toEqual([propertyWord, brandWord]);
    });

    test("wirft den Fehler der Datenbank weiter", async () => {
      const databaseError = {code: "42501", message: "permission denied"};
      supabaseMock.queryMock.order.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(repo.getAllNameWords()).rejects.toEqual(databaseError);
    });
  });

  /* ------------------------------------------
  // insertNameWord()
  // ------------------------------------------ */
  describe("insertNameWord()", () => {
    const newWord: Omit<ProductNameWordDomain, "uid"> = {
      word: "Philadelphia",
      kind: NameWordKind.BRAND,
      property: null,
      genericTerm: "Frischkäse",
    };

    test("fügt die Zeile ohne id ein und liefert den gespeicherten Eintrag", async () => {
      supabaseMock.queryMock.single.mockResolvedValue({
        data: brandRow,
        error: null,
      });

      const result = await repo.insertNameWord(newWord, authUser);

      expect(supabaseMock.client.from).toHaveBeenCalledWith(
        "product_name_words",
      );
      expect(supabaseMock.queryMock.insert).toHaveBeenCalledWith({
        word: "Philadelphia",
        kind: "brand",
        property: null,
        generic_term: "Frischkäse",
      });
      expect(result).toEqual(brandWord);
    });

    test("wirft den Fehler der Datenbank weiter (z.B. Wort gibt es schon)", async () => {
      const databaseError = {code: "23505", message: "duplicate key value"};
      supabaseMock.queryMock.single.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(repo.insertNameWord(newWord, authUser)).rejects.toEqual(
        databaseError,
      );
    });
  });

  /* ------------------------------------------
  // updateNameWord()
  // ------------------------------------------ */
  describe("updateNameWord()", () => {
    test("ändert genau die Zeile mit der ID des Eintrags", async () => {
      const changedWord: ProductNameWordDomain = {
        ...fillerWord,
        kind: NameWordKind.NOT_A_PRODUCT,
      };
      supabaseMock.queryMock.single.mockResolvedValue({
        data: {
          ...brandRow,
          id: "word-3",
          word: "z.B.",
          kind: NameWordKind.NOT_A_PRODUCT,
          generic_term: null,
        },
        error: null,
      });

      const result = await repo.updateNameWord(changedWord, authUser);

      expect(supabaseMock.client.from).toHaveBeenCalledWith(
        "product_name_words",
      );
      expect(supabaseMock.queryMock.update).toHaveBeenCalledWith({
        word: "z.B.",
        kind: "not_a_product",
        property: null,
        generic_term: null,
      });
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith("id", "word-3");
      expect(result).toEqual(changedWord);
    });

    test("wirft den Fehler der Datenbank weiter", async () => {
      const databaseError = {
        code: "23514",
        message: "violates check constraint",
      };
      supabaseMock.queryMock.single.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(repo.updateNameWord(fillerWord, authUser)).rejects.toEqual(
        databaseError,
      );
    });
  });

  /* ------------------------------------------
  // deleteNameWord()
  // ------------------------------------------ */
  describe("deleteNameWord()", () => {
    test("löscht genau die Zeile mit der ID", async () => {
      supabaseMock.queryMock.eq.mockResolvedValue({data: null, error: null});

      await repo.deleteNameWord("word-3");

      expect(supabaseMock.client.from).toHaveBeenCalledWith(
        "product_name_words",
      );
      expect(supabaseMock.queryMock.delete).toHaveBeenCalledTimes(1);
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith("id", "word-3");
    });

    test("wirft den Fehler der Datenbank weiter", async () => {
      const databaseError = {code: "42501", message: "permission denied"};
      supabaseMock.queryMock.eq.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(repo.deleteNameWord("word-3")).rejects.toEqual(
        databaseError,
      );
    });
  });
});
