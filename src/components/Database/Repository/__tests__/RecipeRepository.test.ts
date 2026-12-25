/**
 * Unit-Tests für RecipeRepository.
 *
 * Testet toRow/toDomain-Mapping (inklusive Enum-Übersetzungen für diet,
 * allergens und menuTypes) sowie die Convenience-Methoden getRecipe(),
 * getAllPublicRecipes(), insertRecipe(), deleteRecipe() und die
 * Admin-Suchmethoden searchByName(), searchByRecipeId(), searchByCreatorId(),
 * searchByCreatorIds().
 */
import {RecipeRepository, RecipeDomain, RecipeRow} from "../RecipeRepository";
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
const testRow: RecipeRow = {
  id: "recipe-uuid-001",
  firebase_uid: "fb-recipe-001",
  name: "Spaghetti Bolognese",
  portions: 4,
  source: "Oma's Kochbuch",
  time_preparation: 20,
  time_rest: 0,
  time_cooking: 45,
  picture_src: "https://example.com/img.jpg",
  note: "Mit viel Liebe",
  tags: ["pasta", "italian"],
  menu_types: ["main_course"],
  diet: "meat",
  allergens: ["gluten"],
  outdoor_kitchen_suitable: false,
  usable: true,
  avg_rating: 4.5,
  no_ratings: 10,
  no_comments: 3,
  recipe_type: "public",
  variant_note: null,
  variant_name: null,
  variant_event_uid: null,
  original_recipe_uid: null,
  original_recipe_type: null,
  original_recipe_creator_uid: null,
  created_at: "2026-01-01T00:00:00Z",
  created_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
  updated_at: "2026-01-01T00:00:00Z",
  updated_by: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
};

const testDomain: RecipeDomain = {
  uid: "recipe-uuid-001",
  name: "Spaghetti Bolognese",
  portions: 4,
  source: "Oma's Kochbuch",
  times: {preparation: 20, rest: 0, cooking: 45},
  pictureSrc: "https://example.com/img.jpg",
  note: "Mit viel Liebe",
  tags: ["pasta", "italian"],
  menuTypes: [1], // main_course → 1
  dietProperties: {
    diet: 1, // meat → 1
    allergens: [2], // gluten → 2
  },
  outdoorKitchenSuitable: false,
  usable: true,
  avgRating: 4.5,
  noRatings: 10,
  recipeType: "public",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  createdBy: "45e3ab65-7c56-4f0d-8a39-6db543c43dd7",
};

const authUser = {uid: "auth-uuid-123"} as AuthUser;

/* =====================================================================
// Tests
// ===================================================================== */
describe("RecipeRepository", () => {
  let repo: RecipeRepository;
  let supabaseMock: ReturnType<typeof createSupabaseMock>;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    repo = new RecipeRepository();
    (repo as any).client = supabaseMock.client;
  });

  /* ------------------------------------------
  // Grundlegende Properties
  // ------------------------------------------ */
  test("tableName ist 'recipes'", () => {
    expect(repo.tableName).toBe("recipes");
  });

  test("getCacheConfig() gibt RECIPE zurück", () => {
    expect(repo.getCacheConfig()).toBe(STORAGE_OBJECT_PROPERTY.RECIPE);
  });

  /* ------------------------------------------
  // toRow / toDomain
  // ------------------------------------------ */
  describe("toRow() / toDomain()", () => {
    test("toRow(): Domain → DB-Zeile mit korrekten Enum-Übersetzungen", () => {
      const row = repo.toRow(testDomain);
      expect(row.name).toBe("Spaghetti Bolognese");
      expect(row.portions).toBe(4);
      expect(row.tags).toEqual(["pasta", "italian"]);
      // diet-Enum: 1 (meat) → 'meat'
      expect(row.diet).toBe("meat");
      // allergens-Enum: [2] (gluten) → ['gluten']
      expect(row.allergens).toEqual(["gluten"]);
      // menu_types-Enum: [1] (main_course) → ['main_course']
      expect(row.menu_types).toEqual(["main_course"]);
      expect(row.recipe_type).toBe("public");
      expect(row.outdoor_kitchen_suitable).toBe(false);
      expect(row.time_preparation).toBe(20);
      expect(row.time_rest).toBe(0);
      expect(row.time_cooking).toBe(45);
      // no_comments wird nicht im toRow() gesetzt — wird vom DB-Trigger gepflegt
      expect((row as any).no_comments).toBeUndefined();
      // id darf nicht mitgesendet werden
      expect(row.id).toBeUndefined();
    });

    test("toRow(): akzeptiert Zeitwerte als String (Editier-Formular liefert event.target.value ungewandelt)", () => {
      // Regression: das Formular setzt times.* über einen generischen
      // String-Change-Handler, wodurch der State trotz number-Typisierung
      // Strings enthalten kann. Number.isFinite("20") ist false und hätte
      // die Werte früher stillschweigend auf 0 zurückgesetzt.
      const domainWithStringTimes = {
        ...testDomain,
        times: {
          preparation: "20" as unknown as number,
          rest: "0" as unknown as number,
          cooking: "45" as unknown as number,
        },
      };
      const row = repo.toRow(domainWithStringTimes);
      expect(row.time_preparation).toBe(20);
      expect(row.time_rest).toBe(0);
      expect(row.time_cooking).toBe(45);
    });

    test("toRow(): fällt bei fehlendem times-Objekt auf 0 zurück", () => {
      const domainWithoutTimes = {
        ...testDomain,
        times: undefined as unknown as RecipeDomain["times"],
      };
      const row = repo.toRow(domainWithoutTimes);
      expect(row.time_preparation).toBe(0);
      expect(row.time_rest).toBe(0);
      expect(row.time_cooking).toBe(0);
    });

    test("toDomain(): DB-Zeile → Domain mit korrekten numerischen Enum-Werten", () => {
      const domain = repo.toDomain(testRow);
      expect(domain.uid).toBe(testRow.id);
      expect(domain.name).toBe("Spaghetti Bolognese");
      expect(domain.tags).toEqual(["pasta", "italian"]);
      // diet: 'meat' → 1
      expect(domain.dietProperties.diet).toBe(1);
      // allergens: ['gluten'] → [2]
      expect(domain.dietProperties.allergens).toEqual([2]);
      // menuTypes: ['main_course'] → [1]
      expect(domain.menuTypes).toEqual([1]);
      expect(domain.recipeType).toBe("public");
      expect(domain.times.preparation).toBe(20);
      expect(domain.avgRating).toBe(4.5);
      expect(domain.noComments).toBe(3);
    });
  });

  /* ------------------------------------------
  // getRecipe()
  // ------------------------------------------ */
  describe("getRecipe()", () => {
    test("Lädt ein einzelnes Rezept anhand der ID", async () => {
      supabaseMock.queryMock.single.mockResolvedValue({
        data: testRow,
        error: null,
      });

      const result = await repo.getRecipe("recipe-uuid-001");

      expect(supabaseMock.client.from).toHaveBeenCalledWith("recipes");
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "id",
        "recipe-uuid-001",
      );
      expect(result).not.toBeNull();
      expect(result!.name).toBe("Spaghetti Bolognese");
    });

    test("Gibt null zurück wenn Rezept nicht gefunden", async () => {
      supabaseMock.queryMock.single.mockResolvedValue({
        data: null,
        error: {code: "PGRST116", message: "No rows found"},
      });

      const result = await repo.getRecipe("nonexistent-uuid");

      expect(result).toBeNull();
    });
  });

  /* ------------------------------------------
  // getRecipesByIds()
  // ------------------------------------------ */
  describe("getRecipesByIds()", () => {
    test("Lädt mehrere Rezepte mit einer einzigen id-IN-Abfrage (CHUCHIPIRAT-H9)", async () => {
      const secondRow: RecipeRow = {
        ...testRow,
        id: "recipe-uuid-002",
        name: "Risotto",
      };
      supabaseMock.queryMock.in = vi
        .fn()
        .mockResolvedValue({data: [testRow, secondRow], error: null});

      const result = await repo.getRecipesByIds([
        "recipe-uuid-001",
        "recipe-uuid-002",
      ]);

      // Genau eine Anfrage statt einer pro ID
      expect(supabaseMock.client.from).toHaveBeenCalledTimes(1);
      expect(supabaseMock.queryMock.in).toHaveBeenCalledWith("id", [
        "recipe-uuid-001",
        "recipe-uuid-002",
      ]);
      expect(result.size).toBe(2);
      expect(result.get("recipe-uuid-001")?.name).toBe("Spaghetti Bolognese");
      expect(result.get("recipe-uuid-002")?.name).toBe("Risotto");
    });

    test("dedupliziert IDs vor der Abfrage", async () => {
      supabaseMock.queryMock.in = vi
        .fn()
        .mockResolvedValue({data: [testRow], error: null});

      await repo.getRecipesByIds([
        "recipe-uuid-001",
        "recipe-uuid-001",
        "recipe-uuid-001",
      ]);

      expect(supabaseMock.queryMock.in).toHaveBeenCalledWith("id", [
        "recipe-uuid-001",
      ]);
    });

    test("stellt keine Anfrage bei leerem Array", async () => {
      const result = await repo.getRecipesByIds([]);

      expect(supabaseMock.client.from).not.toHaveBeenCalled();
      expect(result.size).toBe(0);
    });

    test("IDs ohne Treffer fehlen in der Map, statt zu crashen", async () => {
      supabaseMock.queryMock.in = vi
        .fn()
        .mockResolvedValue({data: [testRow], error: null});

      const result = await repo.getRecipesByIds([
        "recipe-uuid-001",
        "recipe-uuid-geloescht",
      ]);

      expect(result.size).toBe(1);
      expect(result.has("recipe-uuid-geloescht")).toBe(false);
    });
  });

  /* ------------------------------------------
  // getContentChangeDates()
  // ------------------------------------------ */
  describe("getContentChangeDates()", () => {
    test("liefert pro Rezept den Zeitpunkt der letzten inhaltlichen Änderung", async () => {
      supabaseMock.queryMock.in = vi.fn().mockResolvedValue({
        data: [
          {
            id: "recipe-uuid-001",
            content_updated_at: "2026-11-09T17:20:00+00:00",
          },
          {
            id: "recipe-uuid-002",
            content_updated_at: "1970-01-01T00:00:00+00:00",
          },
        ],
        error: null,
      });

      const result = await repo.getContentChangeDates([
        "recipe-uuid-001",
        "recipe-uuid-002",
        "recipe-uuid-001",
      ]);

      // Eine Anfrage, nur die zwei benötigten Spalten, IDs dedupliziert
      expect(supabaseMock.client.from).toHaveBeenCalledTimes(1);
      expect(supabaseMock.queryMock.select).toHaveBeenCalledWith(
        "id, content_updated_at",
      );
      expect(supabaseMock.queryMock.in).toHaveBeenCalledWith("id", [
        "recipe-uuid-001",
        "recipe-uuid-002",
      ]);
      expect(result.get("recipe-uuid-001")).toEqual(
        new Date("2026-11-09T17:20:00Z"),
      );
      expect(result.get("recipe-uuid-002")).toEqual(new Date(0));
    });

    test("fragt bei jedem Aufruf neu ab, statt den Rezept-Cache zu nutzen", async () => {
      supabaseMock.queryMock.in = vi
        .fn()
        .mockResolvedValue({data: [], error: null});

      await repo.getContentChangeDates(["recipe-uuid-001"]);
      await repo.getContentChangeDates(["recipe-uuid-001"]);

      expect(supabaseMock.client.from).toHaveBeenCalledTimes(2);
    });

    test("stellt keine Anfrage bei leerem Array", async () => {
      const result = await repo.getContentChangeDates([]);

      expect(supabaseMock.client.from).not.toHaveBeenCalled();
      expect(result.size).toBe(0);
    });

    test("wirft den Supabase-Fehler weiter", async () => {
      const dbError = {code: "42501", message: "permission denied"};
      supabaseMock.queryMock.in = vi
        .fn()
        .mockResolvedValue({data: null, error: dbError});

      await expect(
        repo.getContentChangeDates(["recipe-uuid-001"]),
      ).rejects.toBe(dbError);
    });
  });

  /* ------------------------------------------
  // getAllPublicRecipes()
  // ------------------------------------------ */
  describe("getAllPublicRecipes()", () => {
    test("Lädt alle öffentlichen Rezepte sortiert nach Name", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [testRow],
        error: null,
      });

      const result = await repo.getAllPublicRecipes();

      expect(supabaseMock.client.from).toHaveBeenCalledWith("recipes");
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "recipe_type",
        "public",
      );
      expect(supabaseMock.queryMock.order).toHaveBeenCalledWith("name", {
        ascending: true,
      });
      expect(result).toHaveLength(1);
      expect(result[0].recipeType).toBe("public");
    });

    test("Gibt leeres Array zurück wenn keine öffentlichen Rezepte vorhanden", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      const result = await repo.getAllPublicRecipes();
      expect(result).toHaveLength(0);
    });
  });

  /* ------------------------------------------
  // insertRecipe()
  // ------------------------------------------ */
  describe("insertRecipe()", () => {
    test("Fügt ein neues Rezept ein und gibt das Domain-Objekt zurück", async () => {
      supabaseMock.queryMock.single.mockResolvedValue({
        data: testRow,
        error: null,
      });

      // uid wird beim Insert weggelassen (von Postgres vergeben)
      const {uid: _uid, ...recipeWithoutUid} = testDomain;
      const result = await repo.insertRecipe(recipeWithoutUid, authUser);

      expect(supabaseMock.queryMock.insert).toHaveBeenCalled();
      expect(result.uid).toBe(testRow.id);
      expect(result.name).toBe("Spaghetti Bolognese");
    });
  });

  /* ------------------------------------------
  // deleteRecipe()
  // ------------------------------------------ */
  describe("deleteRecipe()", () => {
    test("Löscht ein Rezept via delete_recipe RPC", async () => {
      supabaseMock.client.rpc = vi.fn().mockResolvedValue({
        data: null,
        error: null,
      });

      await repo.deleteRecipe("recipe-uuid-001");

      expect(supabaseMock.client.rpc).toHaveBeenCalledWith("delete_recipe", {
        p_recipe_id: "recipe-uuid-001",
      });
    });

    test("Wirft Fehler bei DB-Error", async () => {
      const dbError = {message: "RPC failed", code: "42000"};
      supabaseMock.client.rpc = vi.fn().mockResolvedValue({
        data: null,
        error: dbError,
      });

      await expect(repo.deleteRecipe("recipe-uuid-001")).rejects.toEqual(
        dbError,
      );
    });
  });

  /* ------------------------------------------
  // searchByName() — Admin-Suchmethode
  // ------------------------------------------ */

  /** Kurze Hilfsdaten für Short-Domain-Tests */
  const shortRow = {
    id: "short-uuid-001",
    name: "Gemüsesuppe",
    source: "",
    picture_src: "",
    tags: [],
    menu_types: ["main_course"],
    diet: "vegan",
    allergens: [],
    outdoor_kitchen_suitable: false,
    avg_rating: 0,
    no_ratings: 0,
    no_comments: 5,
    recipe_type: "public",
    variant_name: null,
    created_at: "2026-01-01T00:00:00Z",
    created_by: "creator-uuid-111",
  };

  describe("searchByName()", () => {
    test("Ruft ilike mit eingebettetem Suchbegriff auf und gibt Array zurück", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [shortRow],
        error: null,
      });

      const results = await repo.searchByName("Gemüse");

      expect(supabaseMock.queryMock.ilike).toHaveBeenCalledWith(
        "name",
        "%Gemüse%",
      );
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe("Gemüsesuppe");
      expect(results[0].noComments).toBe(5);
    });

    test("Wendet typeFilter=public an (eq recipe_type=public)", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [shortRow],
        error: null,
      });

      await repo.searchByName("Gemüse", "public");

      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "recipe_type",
        "public",
      );
    });

    test("Gibt leeres Array zurück wenn keine Treffer", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      const results = await repo.searchByName("XYZ_NICHT_VORHANDEN");
      expect(results).toHaveLength(0);
    });
  });

  /* ------------------------------------------
  // searchByRecipeId() — Admin-Suchmethode
  // ------------------------------------------ */
  describe("searchByRecipeId()", () => {
    test("Ruft eq('id', id) auf und gibt Array zurück", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [shortRow],
        error: null,
      });

      const results = await repo.searchByRecipeId("short-uuid-001");

      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "id",
        "short-uuid-001",
      );
      expect(results).toHaveLength(1);
    });

    test("Gibt leeres Array zurück wenn Rezept nicht gefunden", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      const results = await repo.searchByRecipeId("nonexistent-uuid");
      expect(results).toHaveLength(0);
    });
  });

  /* ------------------------------------------
  // searchByCreatorId() — Admin-Suchmethode
  // ------------------------------------------ */
  describe("searchByCreatorId()", () => {
    test("Ruft eq('created_by', uid) auf und gibt Array zurück", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [shortRow],
        error: null,
      });

      const results = await repo.searchByCreatorId("creator-uuid-111");

      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "created_by",
        "creator-uuid-111",
      );
      expect(results).toHaveLength(1);
    });

    test("Wendet typeFilter=private an (eq recipe_type=private)", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      await repo.searchByCreatorId("creator-uuid-111", "private");

      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "recipe_type",
        "private",
      );
    });
  });

  /* ------------------------------------------
  // searchByCreatorIds() — Admin-Suchmethode
  // ------------------------------------------ */
  describe("searchByCreatorIds()", () => {
    test("Ruft in('created_by', uids) auf und gibt Array zurück", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [shortRow],
        error: null,
      });

      const results = await repo.searchByCreatorIds([
        "creator-uuid-111",
        "creator-uuid-222",
      ]);

      expect(supabaseMock.queryMock.in).toHaveBeenCalledWith("created_by", [
        "creator-uuid-111",
        "creator-uuid-222",
      ]);
      expect(results).toHaveLength(1);
    });

    test("Gibt leeres Array zurück ohne Suche wenn uids leer", async () => {
      const results = await repo.searchByCreatorIds([]);

      expect(results).toHaveLength(0);
      // Kein DB-Aufruf
      expect(supabaseMock.client.from).not.toHaveBeenCalled();
    });
  });

  /* ------------------------------------------
  // findRecipeCountsByCreator()
  // ------------------------------------------ */
  describe("findRecipeCountsByCreator()", () => {
    test("Zählt öffentliche und private Rezepte per COUNT-Query", async () => {
      // Zwei parallele COUNT-Queries: select("*", {count, head}).eq().eq()
      // Jede Query braucht ein eigenes Mock, da sie parallel laufen
      const publicMock = createQueryMock();
      publicMock.eq = vi
        .fn()
        .mockReturnValueOnce(publicMock) // eq("created_by", ...)
        .mockResolvedValueOnce({count: 2, error: null}); // eq("recipe_type", "public")

      const privateMock = createQueryMock();
      privateMock.eq = vi
        .fn()
        .mockReturnValueOnce(privateMock) // eq("created_by", ...)
        .mockResolvedValueOnce({count: 1, error: null}); // eq("recipe_type", "private")

      supabaseMock.client.from
        .mockReturnValueOnce(publicMock)
        .mockReturnValueOnce(privateMock);

      const result = await repo.findRecipeCountsByCreator("auth-uuid-1");

      expect(publicMock.select).toHaveBeenCalledWith("*", {
        count: "exact",
        head: true,
      });
      expect(privateMock.select).toHaveBeenCalledWith("*", {
        count: "exact",
        head: true,
      });
      expect(result.noRecipesPublic).toBe(2);
      expect(result.noRecipesPrivate).toBe(1);
    });

    test("Gibt {0, 0} zurück wenn keine Rezepte vorhanden", async () => {
      const publicMock = createQueryMock();
      publicMock.eq = vi
        .fn()
        .mockReturnValueOnce(publicMock)
        .mockResolvedValueOnce({count: 0, error: null});

      const privateMock = createQueryMock();
      privateMock.eq = vi
        .fn()
        .mockReturnValueOnce(privateMock)
        .mockResolvedValueOnce({count: 0, error: null});

      supabaseMock.client.from
        .mockReturnValueOnce(publicMock)
        .mockReturnValueOnce(privateMock);

      const result = await repo.findRecipeCountsByCreator(
        "auth-uuid-no-recipes",
      );

      expect(result.noRecipesPublic).toBe(0);
      expect(result.noRecipesPrivate).toBe(0);
    });

    test("Wirft Fehler bei DB-Error", async () => {
      const dbError = {message: "Query failed", code: "42000"};

      const publicMock = createQueryMock();
      publicMock.eq = vi
        .fn()
        .mockReturnValueOnce(publicMock)
        .mockResolvedValueOnce({count: null, error: dbError});

      const privateMock = createQueryMock();
      privateMock.eq = vi
        .fn()
        .mockReturnValueOnce(privateMock)
        .mockResolvedValueOnce({count: 0, error: null});

      supabaseMock.client.from
        .mockReturnValueOnce(publicMock)
        .mockReturnValueOnce(privateMock);

      await expect(
        repo.findRecipeCountsByCreator("auth-uuid-1"),
      ).rejects.toEqual(dbError);
    });
  });

  /* ------------------------------------------
  // getVariantShortsForEvent()
  // ------------------------------------------ */
  describe("getVariantShortsForEvent()", () => {
    const variantShortRow = {
      id: "variant-uuid-001",
      name: "Spaghetti Variante",
      source: "",
      picture_src: "",
      tags: [],
      menu_types: ["main_course"],
      diet: "meat",
      allergens: [],
      outdoor_kitchen_suitable: false,
      avg_rating: 0,
      no_ratings: 0,
      no_comments: 0,
      recipe_type: "variant",
      variant_name: "Event-Variante",
      created_at: "2026-03-01T00:00:00Z",
      created_by: "auth-uuid-123",
    };

    test("Filtert nach recipe_type=variant und variant_event_uid", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [variantShortRow],
        error: null,
      });

      const result = await repo.getVariantShortsForEvent("event-uuid-001");

      expect(supabaseMock.client.from).toHaveBeenCalledWith("recipes");
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "recipe_type",
        "variant",
      );
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "variant_event_uid",
        "event-uuid-001",
      );
      expect(result).toHaveLength(1);
      expect(result[0].uid).toBe("variant-uuid-001");
      expect(result[0].recipeType).toBe("variant");
      expect(result[0].variantName).toBe("Event-Variante");
    });

    test("Gibt leeres Array zurück wenn keine Varianten vorhanden", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      const result = await repo.getVariantShortsForEvent("event-uuid-002");
      expect(result).toHaveLength(0);
    });

    test("Wirft Fehler bei DB-Error", async () => {
      const dbError = {message: "Query failed", code: "42000"};
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: null,
        error: dbError,
      });

      await expect(
        repo.getVariantShortsForEvent("event-uuid-001"),
      ).rejects.toEqual(dbError);
    });
  });

  /* ------------------------------------------
  // listRecipeShorts() — seitenweise Rezeptliste (RPC)
  // ------------------------------------------ */
  describe("listRecipeShorts()", () => {
    /** Zeile, wie sie `list_recipe_shorts` liefert (snake_case). */
    const createListRow = (
      index: number,
      extra: Record<string, unknown> = {},
    ) => ({
      id: `recipe-${String(index).padStart(3, "0")}`,
      name: `Rezept ${String(index).padStart(3, "0")}`,
      source: "",
      picture_src: "",
      tags: [],
      menu_types: ["main_course"],
      diet: "vegan",
      allergens: ["gluten"],
      outdoor_kitchen_suitable: true,
      avg_rating: 4.5,
      no_ratings: 3,
      no_comments: 1,
      recipe_type: "public",
      variant_name: null,
      created_at: "2026-03-01T00:00:00Z",
      created_by: "auth-uuid-123",
      total_count: null,
      ...extra,
    });

    const mockRpcResult = (rows: unknown[] | null, error: unknown = null) => {
      supabaseMock.client.rpc = vi.fn().mockResolvedValue({data: rows, error});
    };

    test("ruft die RPC mit Standardwerten auf", async () => {
      mockRpcResult([]);
      await repo.listRecipeShorts({});
      expect(supabaseMock.client.rpc).toHaveBeenCalledWith(
        "list_recipe_shorts",
        {p_scope: "all", p_limit: 24},
      );
    });

    test("übersetzt Filter und Suche in RPC-Parameter", async () => {
      mockRpcResult([]);
      await repo.listRecipeShorts({
        searchText: "  hornli  ",
        diet: 3,
        excludedAllergens: [1, 2],
        menuTypes: [1, 4],
        outdoorKitchen: true,
        scope: "public",
        onlyMine: true,
        eventUid: "event-1",
        limit: 10,
        after: {name: "Rezept 010", uid: "recipe-010"},
      });
      expect(supabaseMock.client.rpc).toHaveBeenCalledWith(
        "list_recipe_shorts",
        {
          p_scope: "public",
          p_limit: 10,
          p_search: "hornli",
          p_diet: "vegan",
          p_exclude_allergens: ["lactose", "gluten"],
          p_menu_types: ["main_course", "dessert"],
          p_outdoor: true,
          p_only_mine: true,
          p_event_id: "event-1",
          p_after_name: "Rezept 010",
          p_after_id: "recipe-010",
        },
      );
    });

    test("lässt leere Filter weg (leerer Suchtext, kein Outdoor)", async () => {
      mockRpcResult([]);
      await repo.listRecipeShorts({
        searchText: "   ",
        excludedAllergens: [],
        menuTypes: [],
        outdoorKitchen: false,
        onlyMine: false,
      });
      expect(supabaseMock.client.rpc).toHaveBeenCalledWith(
        "list_recipe_shorts",
        {p_scope: "all", p_limit: 24},
      );
    });

    test("bildet Zeilen auf RecipeShortDomain ab", async () => {
      mockRpcResult([createListRow(1)]);
      const page = await repo.listRecipeShorts({});
      expect(page.recipes).toHaveLength(1);
      expect(page.recipes[0]).toMatchObject({
        uid: "recipe-001",
        name: "Rezept 001",
        menuTypes: [1],
        dietProperties: {diet: 3, allergens: [2]},
        avgRating: 4.5,
        recipeType: "public",
      });
    });

    test("genau limit Zeilen: keine weitere Seite", async () => {
      const rows = Array.from({length: 24}, (_, index) =>
        createListRow(index + 1),
      );
      mockRpcResult(rows);
      const page = await repo.listRecipeShorts({});
      expect(page.recipes).toHaveLength(24);
      expect(page.hasMore).toBe(false);
      expect(page.nextCursor).toBeNull();
    });

    test("limit + 1 Zeilen: weitere Seite, die Zusatzzeile wird abgeschnitten", async () => {
      const rows = Array.from({length: 25}, (_, index) =>
        createListRow(index + 1),
      );
      mockRpcResult(rows);
      const page = await repo.listRecipeShorts({});
      expect(page.recipes).toHaveLength(24);
      expect(page.hasMore).toBe(true);
      // Cursor = letztes ANGEZEIGTES Rezept, nicht die Zusatzzeile
      expect(page.nextCursor).toEqual({name: "Rezept 024", uid: "recipe-024"});
    });

    test("Gesamtzahl steht nur auf der ersten Seite", async () => {
      mockRpcResult([createListRow(1, {total_count: "57"})]);
      const firstPage = await repo.listRecipeShorts({});
      expect(firstPage.total).toBe(57);

      mockRpcResult([createListRow(2, {total_count: "57"})]);
      const laterPage = await repo.listRecipeShorts({
        after: {name: "Rezept 001", uid: "recipe-001"},
      });
      expect(laterPage.total).toBeNull();
    });

    test("leeres Ergebnis (data null)", async () => {
      mockRpcResult(null);
      const page = await repo.listRecipeShorts({});
      expect(page).toEqual({
        recipes: [],
        hasMore: false,
        nextCursor: null,
        total: null,
      });
    });

    test("reicht ein Abbruch-Signal an die Anfrage weiter", async () => {
      const result = {data: [], error: null};
      const abortSignal = vi.fn().mockResolvedValue(result);
      supabaseMock.client.rpc = vi.fn().mockReturnValue({abortSignal});
      const controller = new AbortController();
      await repo.listRecipeShorts({}, controller.signal);
      expect(abortSignal).toHaveBeenCalledWith(controller.signal);
    });

    test("propagiert einen RPC-Fehler", async () => {
      mockRpcResult(null, {message: "boom"});
      await expect(repo.listRecipeShorts({})).rejects.toEqual({
        message: "boom",
      });
    });
  });

  /* ------------------------------------------
  // getPublicRecipeNames() — schlanke Namensliste
  // ------------------------------------------ */
  describe("getPublicRecipeNames()", () => {
    test("liest nur id und name der öffentlichen Rezepte", async () => {
      supabaseMock.queryMock.range = vi.fn().mockResolvedValue({
        data: [
          {id: "r1", name: "Apfelmus"},
          {id: "r2", name: "Birchermüesli"},
        ],
        error: null,
      });
      const names = await repo.getPublicRecipeNames();
      expect(supabaseMock.queryMock.select).toHaveBeenCalledWith("id, name");
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "recipe_type",
        "public",
      );
      expect(names).toEqual([
        {uid: "r1", name: "Apfelmus"},
        {uid: "r2", name: "Birchermüesli"},
      ]);
    });

    test("lädt weitere Seiten, solange eine Seite voll ist (1000 Zeilen)", async () => {
      const fullPage = Array.from({length: 1000}, (_, index) => ({
        id: `r${index}`,
        name: `Rezept ${index}`,
      }));
      supabaseMock.queryMock.range = vi
        .fn()
        .mockResolvedValueOnce({data: fullPage, error: null})
        .mockResolvedValueOnce({
          data: [{id: "last", name: "Letztes"}],
          error: null,
        });
      const names = await repo.getPublicRecipeNames();
      expect(names).toHaveLength(1001);
      expect(supabaseMock.queryMock.range).toHaveBeenNthCalledWith(1, 0, 999);
      expect(supabaseMock.queryMock.range).toHaveBeenNthCalledWith(
        2,
        1000,
        1999,
      );
    });

    test("propagiert einen Fehler", async () => {
      supabaseMock.queryMock.range = vi
        .fn()
        .mockResolvedValue({data: null, error: {message: "boom"}});
      await expect(repo.getPublicRecipeNames()).rejects.toEqual({
        message: "boom",
      });
    });
  });
});
