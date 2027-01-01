/**
 * Repository für Aliasse von Produkten und Materialien (`item_aliases`).
 *
 * Ein Alias ist ein früherer oder anderer Name, der zum richtigen Eintrag
 * führt. Er entsteht beim Zusammenführen (DB-Funktion), beim Umbenennen oder
 * von Hand. Ändern gibt es nicht: löschen und neu anlegen.
 *
 * @example
 * const aliases = await database.itemAliases.getAllAliases();
 */

import {SupabaseClient} from "@supabase/supabase-js";
import {
  ItemAliasSource,
  MatchSource,
} from "../../Product/Matching/productMatching.types";
import {BaseRepository} from "./BaseRepository";
import {
  STORAGE_OBJECT_PROPERTY,
  StorageObjectProperty,
} from "../../Shared/sessionStorageHandler.class";
import {AuthUser} from "../../Session/authUser.class";

/** Alias in der App. */
export type ItemAliasDomain = {
  /** ID der Zeile. */
  uid: string;
  /** Liste des Ziels. */
  itemType: MatchSource;
  /** ID des Produkts bzw. Materials, zu dem der Alias führt. */
  itemUid: string;
  /** Alias in Originalschreibweise. */
  name: string;
  /** Woher der Alias stammt. */
  source: ItemAliasSource;
  /** Zeitpunkt des Anlegens (ISO). */
  createdAt: string;
};

/** Zeile der Tabelle `item_aliases`, ohne Index-Signatur. */
export type ItemAliasRow = {
  id: string;
  item_type: MatchSource;
  product_id: string | null;
  material_id: string | null;
  name: string;
  name_normalized: string;
  source: ItemAliasSource;
  created_at: string;
  created_by: string | null;
};

/** Was zum Anlegen eines Alias nötig ist. */
export type NewItemAlias = Pick<
  ItemAliasDomain,
  "itemType" | "itemUid" | "name" | "source"
>;

export class ItemAliasRepository extends BaseRepository<
  ItemAliasDomain,
  ItemAliasRow
> {
  tableName = "item_aliases";

  constructor(client?: SupabaseClient) {
    super(client);
  }

  /**
   * Domain → Zeile. Die normalisierte Form rechnet die DB selbst (generierte
   * Spalte), Anlegezeit und Person setzt sie per Default.
   *
   * @param domain Alias.
   * @returns Zeile mit genau einer Ziel-ID.
   */
  toRow(domain: ItemAliasDomain): Partial<ItemAliasRow> {
    return {
      item_type: domain.itemType,
      product_id: domain.itemType === "product" ? domain.itemUid : null,
      material_id: domain.itemType === "material" ? domain.itemUid : null,
      name: domain.name,
      source: domain.source,
    };
  }

  /**
   * Zeile → Domain.
   *
   * @param row Zeile aus `item_aliases`.
   * @returns Alias mit der ID des Ziels aus der passenden Spalte.
   */
  toDomain(row: ItemAliasRow): ItemAliasDomain {
    return {
      uid: row.id,
      itemType: row.item_type,
      itemUid:
        (row.item_type === "product" ? row.product_id : row.material_id) ?? "",
      name: row.name,
      source: row.source,
      createdAt: row.created_at,
    };
  }

  /**
   * Aliasse ändern mehrere Admins gleichzeitig; nicht zwischenspeichern.
   *
   * @returns Keine Cache-Konfiguration.
   */
  getCacheConfig(): StorageObjectProperty {
    return STORAGE_OBJECT_PROPERTY.NONE;
  }

  /**
   * Lädt alle Aliasse beider Listen, nach Name.
   *
   * @returns Aliasse; leer, wenn es keine gibt.
   * @throws {PostgrestError} Wenn die Abfrage fehlschlägt.
   * @example
   * await repo.getAllAliases() // [{name: "Philadelphia", itemUid: "p-frischkaese", …}]
   */
  async getAllAliases(): Promise<ItemAliasDomain[]> {
    return this.findMany({orderBy: {field: "name", direction: "asc"}});
  }

  /**
   * Legt einen Alias an.
   *
   * @param alias Liste, Ziel, Name und Herkunft.
   * @param authUser Angemeldete Person (die DB setzt `created_by` selbst).
   * @returns Gespeicherter Alias mit ID.
   * @throws {PostgrestError} `23505`, wenn der Alias schon existiert oder gleich
   * einem aktiven Namen ist; `42501` ohne Recht.
   * @example
   * await repo.insertAlias({itemType: "product", itemUid: "p-zimt", name: "Zimt, gemahlen", source: ItemAliasSource.RENAME}, authUser)
   */
  async insertAlias(
    alias: NewItemAlias,
    authUser: AuthUser,
  ): Promise<ItemAliasDomain> {
    const {value} = await this.insert({
      value: {...alias, uid: "", createdAt: ""},
      authUser,
    });
    return value;
  }

  /**
   * Löscht einen Alias.
   *
   * @param aliasUid ID des Alias.
   * @throws {PostgrestError} Wenn das Löschen fehlschlägt.
   */
  async deleteAlias(aliasUid: string): Promise<void> {
    return this.remove(aliasUid);
  }
}
