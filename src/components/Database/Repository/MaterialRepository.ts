/**
 * MaterialRepository — Repository für Materialien (Stammdaten).
 *
 * Greift auf die Tabelle `materials` zu und ersetzt die bisherigen
 * Firebase-Methoden in material.class.ts.
 *
 * @example
 * const materials = await repo.getAllMaterials();
 */
import {SupabaseClient} from "@supabase/supabase-js";
import {BaseRepository} from "./BaseRepository";
import {
  STORAGE_OBJECT_PROPERTY,
  StorageObjectProperty,
} from "../../Shared/sessionStorageHandler.class";
import {AuthUser} from "../../Session/authUser.class";
import {
  DeactivatedMaterial,
  Material,
  MaterialType,
} from "../../Material/material.types";
import {ItemDeactivationReason} from "../../Product/Matching/productMatching.types";
import {
  toDeactivation,
  toDeactivationColumns,
  toDeactivationOfDeactivated,
} from "./deactivationMapping";

/* =====================================================================
// Enum-Mapping: DB-String ↔ numerischer MaterialType
// =====================================================================
// Die DB speichert den Materialtyp als Postgres-ENUM ('none', 'consumable',
// 'usage'). Die App verwendet die numerischen Werte aus MaterialType
// (0/1/2). Das Mapping findet ausschliesslich im Repository statt,
// damit weder die UI noch material.class.ts geändert werden müssen.
// ===================================================================== */

/** Zuordnung DB-ENUM-String → numerischer MaterialType-Wert. */
const MATERIAL_TYPE_FROM_DB: Record<string, number> = {
  none: 0,
  consumable: 1,
  usage: 2,
};

/** Zuordnung numerischer MaterialType-Wert → DB-ENUM-String. */
const MATERIAL_TYPE_TO_DB: Record<number, string> = {
  0: "none",
  1: "consumable",
  2: "usage",
};

/* =====================================================================
// DB-Zeilenstruktur (snake_case, entspricht den Postgres-Spalten)
// ===================================================================== */
/**
 * Datenbank-Zeilentyp für die materials-Tabelle.
 *
 * @param id - Primärschlüssel (UUID als TEXT)
 * @param firebase_uid - Alte Firebase-UID für Migrationszuordnung
 * @param name - Name des Materials
 * @param type - Materialtyp als Postgres-ENUM ('none' | 'consumable' | 'usage')
 * @param usable - Ob das Material aktiv ist
 * @param created_at - Erstellungszeitpunkt
 * @param created_by - UID des Erstellers
 * @param updated_at - Zeitpunkt der letzten Änderung
 * @param updated_by - UID des letzten Bearbeiters
 */
export interface MaterialRow {
  [key: string]: unknown;
  id: string;
  firebase_uid: string | null;
  name: string;
  type: string;
  usable: boolean;
  qa_checked: boolean;
  qa_checked_at: string | null;
  deactivation_reason: ItemDeactivationReason | null;
  deactivation_note: string | null;
  replacement_material_id: string | null;
  created_at: string;
  created_by: string | null;
  updated_at: string;
  updated_by: string | null;
}

/**
 * Schmale Zeile für deaktivierte Materialien: nur die Spalten, die die
 * Namensprüfung und die Hinweise in den Listen brauchen. Ohne Index-Signatur,
 * damit vertippte Felder auffallen.
 */
type DeactivatedMaterialRow = {
  /** Primärschlüssel. */
  id: string;
  /** Name in Originalschreibweise. */
  name: string;
  /** Materialtyp als DB-ENUM-String. */
  type: string;
  /** Grund; dank Trigger nie leer bei deaktivierten Einträgen. */
  deactivation_reason: ItemDeactivationReason | null;
  /** Hinweistext oder `null`. */
  deactivation_note: string | null;
  /** Ersatz oder `null`. */
  replacement_material_id: string | null;
};

/** Spalten, die für deaktivierte Materialien geladen werden. */
const DEACTIVATED_MATERIAL_COLUMNS =
  "id, name, type, deactivation_reason, deactivation_note, replacement_material_id";

/* =====================================================================
// Domain-Modell (camelCase, wird in der App verwendet)
// ===================================================================== */
/**
 * Alias für das Material-Domain-Modell aus material.types.ts.
 * Wird für Abwärtskompatibilität beibehalten — neue Imports
 * sollten direkt `Material` aus material.types.ts verwenden.
 */
export type MaterialDomain = Material;

/* =====================================================================
// MaterialRepository
// ===================================================================== */
export class MaterialRepository extends BaseRepository<
  MaterialDomain,
  MaterialRow
> {
  tableName = "materials";

  constructor(client?: SupabaseClient) {
    super(client);
  }

  /* =====================================================================
  // Domain → DB-Zeile Mapping
  // ===================================================================== */
  /**
   * Konvertiert ein MaterialDomain-Objekt in eine Postgres-Zeile.
   *
   * @param domain - Das Domain-Objekt (camelCase)
   * @returns Partielle DB-Zeile (snake_case)
   */
  toRow(domain: MaterialDomain): Partial<MaterialRow> {
    return {
      name: domain.name,
      // Numerischen Typ in DB-ENUM-String übersetzen (z.B. 1 → 'consumable')
      type: MATERIAL_TYPE_TO_DB[domain.type] ?? "none",
      usable: domain.usable,
      qa_checked: domain.qaChecked,
      qa_checked_at: domain.qaCheckedAt,
      ...toDeactivationColumns(domain.deactivation, "replacement_material_id"),
    };
  }

  /* =====================================================================
  // DB-Zeile → Domain Mapping
  // ===================================================================== */
  /**
   * Konvertiert eine Postgres-Zeile in ein MaterialDomain-Objekt.
   *
   * @param row - Die DB-Zeile (snake_case)
   * @returns Domain-Objekt (camelCase)
   */
  toDomain(row: MaterialRow): MaterialDomain {
    return {
      uid: row.id,
      name: row.name,
      // DB-ENUM-String in numerischen Typ übersetzen (z.B. 'consumable' → 1)
      type: (MATERIAL_TYPE_FROM_DB[row.type] ?? 0) as MaterialType,
      usable: row.usable,
      qaChecked: row.qa_checked,
      qaCheckedAt: row.qa_checked_at,
      deactivation: toDeactivation({
        deactivation_reason: row.deactivation_reason,
        deactivation_note: row.deactivation_note,
        replacement_uid: row.replacement_material_id,
      }),
    };
  }

  /* =====================================================================
  // Cache-Konfiguration
  // ===================================================================== */
  /**
   * Gibt die Cache-Konfiguration zurück.
   * Materialien werden 60 Minuten gecacht.
   */
  getCacheConfig(): StorageObjectProperty {
    return STORAGE_OBJECT_PROPERTY.MATERIALS;
  }

  /* =====================================================================
  // Convenience-Methoden
  // ===================================================================== */

  /**
   * Anzahl Zeilen pro Seite beim seitenweisen Laden aller Materialien.
   * Entspricht dem PostgREST-Limit `db-max-rows` (siehe supabase/config.toml),
   * das pro Request serverseitig hart durchgesetzt wird.
   */
  private static readonly PAGE_SIZE = 1000;

  /**
   * Lädt eine einzelne Seite von Materialien via Range-Pagination.
   *
   * @param onlyUsable - Nur aktive Materialien laden
   * @param from - Erste Zeilennummer der Seite (0-basiert)
   * @returns Zeilen dieser Seite
   */
  private async fetchMaterialsPage(
    onlyUsable: boolean,
    from: number,
  ): Promise<MaterialRow[]> {
    let query = this.client.from(this.tableName).select("*");

    if (onlyUsable) {
      query = query.eq("usable", true);
    }

    query = query
      .order("name", {ascending: true})
      .range(from, from + MaterialRepository.PAGE_SIZE - 1);

    const {data, error} = await query;
    if (error) throw error;

    return data as unknown as MaterialRow[];
  }

  /**
   * Lädt eine Seite deaktivierter Materialien, nur ID und Name.
   *
   * Zweite Sortierung nach ID, weil Deaktivierte oft gleich heissen (Dubletten):
   * Ohne eindeutige Reihenfolge könnte ein Eintrag an der Seitengrenze doppelt
   * kommen oder fehlen.
   *
   * @param from Erste Zeilennummer der Seite (0-basiert).
   * @returns Zeilen dieser Seite; leer, wenn keine mehr kommen.
   * @throws {PostgrestError} Wenn die Abfrage fehlschlägt.
   */
  private async fetchDeactivatedMaterialsPage(
    from: number,
  ): Promise<DeactivatedMaterialRow[]> {
    const query = this.client
      .from(this.tableName)
      .select(DEACTIVATED_MATERIAL_COLUMNS)
      .eq("usable", false)
      .order("name", {ascending: true})
      .order("id", {ascending: true})
      .range(from, from + MaterialRepository.PAGE_SIZE - 1);

    const {data, error} = await query;
    if (error) throw error;

    return (data ?? []) as DeactivatedMaterialRow[];
  }

  /**
   * Lädt alle Materialien, optional nur die aktiven.
   *
   * Lädt seitenweise via `.range()`, da PostgREST pro Request maximal
   * `db-max-rows` Zeilen zurückgibt (aktuell 1000) — ohne Pagination würden
   * Materialien oberhalb dieser Grenze stillschweigend fehlen.
   *
   * @param onlyUsable - Wenn true, werden nur aktive Materialien geladen
   * @returns Array aller Materialien, sortiert nach Name aufsteigend
   */
  async getAllMaterials(onlyUsable = false): Promise<MaterialDomain[]> {
    const rows: MaterialRow[] = [];
    let from = 0;
    let page: MaterialRow[];

    do {
      page = await this.fetchMaterialsPage(onlyUsable, from);
      rows.push(...page);
      from += MaterialRepository.PAGE_SIZE;
    } while (page.length === MaterialRepository.PAGE_SIZE);

    return rows.map((row) => this.toDomain(row));
  }

  /**
   * Lädt alle deaktivierten Materialien mit ID, Name und Grund, für die Namensprüfung
   * beim Anlegen: Auch ein deaktivierter Name blockiert.
   *
   * Lädt seitenweise wie `getAllMaterials`, weil PostgREST pro Anfrage höchstens
   * `db-max-rows` Zeilen liefert; ohne Seiten würden Einträge stillschweigend
   * fehlen.
   *
   * @returns Deaktivierte Materialien mit Typ und Deaktivierung, sortiert nach Name.
   * @throws {PostgrestError} Wenn eine Seite nicht geladen werden kann.
   * @example
   * const deactivated = await database.materials.getDeactivatedMaterials();
   * // [{uid: "m-folie-alt", name: "Folie alt", type: MaterialType.consumable,
   * //   deactivation: {reason: "brand", note: null, replacementUid: "m-folie"}}]
   */
  async getDeactivatedMaterials(): Promise<DeactivatedMaterial[]> {
    const rows: DeactivatedMaterialRow[] = [];
    let from = 0;
    let page: DeactivatedMaterialRow[];

    do {
      page = await this.fetchDeactivatedMaterialsPage(from);
      rows.push(...page);
      from += MaterialRepository.PAGE_SIZE;
    } while (page.length === MaterialRepository.PAGE_SIZE);

    return rows.map((materialRow) => ({
      uid: materialRow.id,
      name: materialRow.name,
      type: (MATERIAL_TYPE_FROM_DB[materialRow.type] ?? 0) as MaterialType,
      deactivation: toDeactivationOfDeactivated(
        materialRow.deactivation_reason,
        materialRow.deactivation_note,
        materialRow.replacement_material_id,
      ),
    }));
  }

  /**
   * Legt ein neues Material in der Datenbank an.
   * Die uid wird von Postgres generiert und im zurückgegebenen Objekt gesetzt.
   *
   * @param material - Das Domain-Objekt ohne uid (wird von Postgres vergeben)
   * @param authUser - Der angemeldete Benutzer (für Audit-Zwecke)
   * @returns Das eingefügte Domain-Objekt mit generierter uid
   */
  async insertMaterial(
    material: Omit<MaterialDomain, "uid">,
    authUser: AuthUser,
  ): Promise<MaterialDomain> {
    const {value} = await this.insert({
      value: {...material, uid: ""} as MaterialDomain,
      authUser,
    });
    return value;
  }

  /**
   * Aktualisiert ein einzelnes Material in der Datenbank.
   *
   * @param material - Das aktualisierte Domain-Objekt
   * @param authUser - Der angemeldete Benutzer (für Audit-Zwecke)
   * @returns Das aktualisierte Domain-Objekt nach DB-Roundtrip
   */
  async updateMaterial(
    material: MaterialDomain,
    authUser: AuthUser,
  ): Promise<MaterialDomain> {
    return this.update({id: material.uid, value: material, authUser});
  }

  /**
   * Löscht ein Material aus der Datenbank.
   *
   * @param materialId - UID des zu löschenden Materials
   */
  async deleteMaterial(materialId: string): Promise<void> {
    await this.remove(materialId);
  }

  /**
   * Speichert alle Materialien per Upsert.
   *
   * @param materials - Array der zu speichernden Materialien
   * @param _authUser - Der angemeldete Benutzer (für Audit-Zwecke, wird von DB-Triggern gesetzt)
   */
  async saveAllMaterials(
    materials: MaterialDomain[],
    _authUser: AuthUser,
  ): Promise<void> {
    await this.batchUpsert(materials, (m) => m.uid);
  }
}
