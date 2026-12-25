/**
 * Unit-Tests für ItemAliasRepository: Aliasse von Produkten und Materialien.
 */
import {
  ItemAliasDomain,
  ItemAliasRepository,
  ItemAliasRow,
} from "../ItemAliasRepository";
import {createSupabaseMock} from "../__mocks__/supabaseMock";
import {AuthUser} from "../../../Session/authUser.class";
import {ItemAliasSource} from "../../../Product/Matching/productMatching.types";
import {STORAGE_OBJECT_PROPERTY} from "../../../Shared/sessionStorageHandler.class";

const authUser = {uid: "auth-uuid-123"} as AuthUser;

/** Produkt-Alias, wie ihn die DB liefert. */
const productAliasRow: ItemAliasRow = {
  id: "alias-1",
  item_type: "product",
  product_id: "p-frischkaese",
  material_id: null,
  name: "Philadelphia",
  name_normalized: "philadelphia",
  source: ItemAliasSource.MERGE,
  created_at: "2026-12-09T10:00:00Z",
  created_by: "auth-uuid-123",
};

/** Material-Alias, wie ihn die DB liefert. */
const materialAliasRow: ItemAliasRow = {
  ...productAliasRow,
  id: "alias-2",
  item_type: "material",
  product_id: null,
  material_id: "m-alufolie",
  name: "Alu",
  name_normalized: "alu",
  source: ItemAliasSource.MANUAL,
};

const productAlias: ItemAliasDomain = {
  uid: "alias-1",
  itemType: "product",
  itemUid: "p-frischkaese",
  name: "Philadelphia",
  source: ItemAliasSource.MERGE,
  createdAt: "2026-12-09T10:00:00Z",
};

describe("ItemAliasRepository", () => {
  let supabaseMock: ReturnType<typeof createSupabaseMock>;
  let repo: ItemAliasRepository;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    repo = new ItemAliasRepository(supabaseMock.client as never);
  });

  test("Tabelle item_aliases, kein Zwischenspeicher", () => {
    expect(repo.tableName).toBe("item_aliases");
    expect(repo.getCacheConfig()).toBe(STORAGE_OBJECT_PROPERTY.NONE);
  });

  describe("toDomain()", () => {
    test("Produkt-Alias: Ziel aus product_id", () => {
      expect(repo.toDomain(productAliasRow)).toEqual(productAlias);
    });

    test("Material-Alias: Ziel aus material_id", () => {
      expect(repo.toDomain(materialAliasRow)).toEqual(
        expect.objectContaining({itemType: "material", itemUid: "m-alufolie"}),
      );
    });
  });

  describe("toRow()", () => {
    test("Produkt-Alias: nur product_id, ohne normalisierte Form und ohne ID", () => {
      const row = repo.toRow(productAlias);

      expect(row).toEqual({
        item_type: "product",
        product_id: "p-frischkaese",
        material_id: null,
        name: "Philadelphia",
        source: "merge",
      });
    });

    test("Material-Alias: nur material_id", () => {
      expect(
        repo.toRow({...productAlias, itemType: "material", itemUid: "m-alu"}),
      ).toEqual(
        expect.objectContaining({product_id: null, material_id: "m-alu"}),
      );
    });
  });

  describe("getAllAliases()", () => {
    test("lädt alle Aliasse beider Listen, nach Name", async () => {
      supabaseMock.queryMock.order.mockResolvedValue({
        data: [materialAliasRow, productAliasRow],
        error: null,
      });

      const aliases = await repo.getAllAliases();

      expect(supabaseMock.client.from).toHaveBeenCalledWith("item_aliases");
      expect(supabaseMock.queryMock.order).toHaveBeenCalledWith("name", {
        ascending: true,
      });
      expect(aliases.map((alias) => alias.uid)).toEqual(["alias-2", "alias-1"]);
    });

    test("wirft den Fehler der Datenbank weiter", async () => {
      const databaseError = {code: "42501", message: "permission denied"};
      supabaseMock.queryMock.order.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(repo.getAllAliases()).rejects.toEqual(databaseError);
    });
  });

  describe("insertAlias()", () => {
    test("fügt den Alias ein und liefert ihn mit ID zurück", async () => {
      supabaseMock.queryMock.single.mockResolvedValue({
        data: productAliasRow,
        error: null,
      });

      const alias = await repo.insertAlias(
        {
          itemType: "product",
          itemUid: "p-frischkaese",
          name: "Philadelphia",
          source: ItemAliasSource.MERGE,
        },
        authUser,
      );

      expect(supabaseMock.queryMock.insert).toHaveBeenCalledWith({
        item_type: "product",
        product_id: "p-frischkaese",
        material_id: null,
        name: "Philadelphia",
        source: "merge",
      });
      expect(alias).toEqual(productAlias);
    });

    test("wirft die Ablehnung der DB weiter (z.B. gleich einem aktiven Namen)", async () => {
      const databaseError = {
        code: "23505",
        message: "Alias «Zimt» heisst gleich",
      };
      supabaseMock.queryMock.single.mockResolvedValue({
        data: null,
        error: databaseError,
      });

      await expect(
        repo.insertAlias(
          {
            itemType: "product",
            itemUid: "p-zimt",
            name: "Zimt",
            source: ItemAliasSource.MANUAL,
          },
          authUser,
        ),
      ).rejects.toEqual(databaseError);
    });
  });

  test("deleteAlias() löscht per ID", async () => {
    supabaseMock.queryMock.eq.mockResolvedValue({data: null, error: null});

    await repo.deleteAlias("alias-1");

    expect(supabaseMock.client.from).toHaveBeenCalledWith("item_aliases");
    expect(supabaseMock.queryMock.delete).toHaveBeenCalled();
    expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith("id", "alias-1");
  });
});
