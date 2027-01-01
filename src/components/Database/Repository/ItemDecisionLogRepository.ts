/**
 * Repository für die Historie der Admin-Entscheide (`item_decision_logs`).
 *
 * Nur lesen: Geschrieben wird ausschliesslich durch Trigger und die
 * Merge-Funktionen der DB. Lesen dürfen Admins und Community Leader.
 *
 * @example
 * const {logs, hasMore} = await database.itemDecisionLogs.getDecisionLogs({from: null, limit: 200});
 */
import {SupabaseClient} from "@supabase/supabase-js";

import {
  ItemDeactivationReason,
  ItemDecisionEvent,
  MatchSource,
} from "../../Product/Matching/productMatching.types";
import {BaseRepository} from "./BaseRepository";
import {
  STORAGE_OBJECT_PROPERTY,
  StorageObjectProperty,
} from "../../Shared/sessionStorageHandler.class";

/** Ein Admin-Entscheid in der App. */
export type ItemDecisionLogDomain = {
  /** ID der Zeile. */
  uid: string;
  /** Was entschieden wurde. */
  event: ItemDecisionEvent;
  /** Liste des Eintrags. */
  itemType: MatchSource;
  /** ID des Eintrags; kann es nicht mehr geben (zusammengeführt, gelöscht). */
  itemUid: string;
  /** Name des Eintrags zum Zeitpunkt des Entscheids. */
  itemName: string;
  /** Alter Name, nur beim Umbenennen. */
  nameBefore: string | null;
  /** Neuer Name, nur beim Umbenennen. */
  nameAfter: string | null;
  /** Ziel beim Zusammenführen bzw. anderes Produkt bei «als verschieden bestätigt». */
  targetItemUid: string | null;
  /** Name des Ziels zum Zeitpunkt des Entscheids. */
  targetName: string | null;
  /** Grund, nur beim Deaktivieren. */
  deactivationReason: ItemDeactivationReason | null;
  /** Hinweistext, nur beim Deaktivieren. */
  deactivationNote: string | null;
  /** Ersatz, nur beim Deaktivieren. */
  replacementItemUid: string | null;
  /** Zeitpunkt des Entscheids (ISO). */
  createdAt: string;
};

/** Zeile der Tabelle `item_decision_logs`, ohne Momentaufnahme und Person. */
export type ItemDecisionLogRow = {
  id: string;
  event: ItemDecisionEvent;
  item_type: MatchSource;
  item_id: string;
  item_name: string;
  name_before: string | null;
  name_after: string | null;
  target_item_id: string | null;
  target_name: string | null;
  deactivation_reason: ItemDeactivationReason | null;
  deactivation_note: string | null;
  replacement_item_id: string | null;
  created_at: string;
};

/** Eingaben von `getDecisionLogs`. */
export type DecisionLogQuery = {
  /** Erster Zeitpunkt; `null` für alle Entscheide. */
  from: Date | null;
  /** Höchstens so viele Entscheide, die neusten zuerst. */
  limit: number;
};

/** Ergebnis von `getDecisionLogs`. */
export type DecisionLogPage = {
  /** Entscheide, die neusten zuerst. */
  logs: ItemDecisionLogDomain[];
  /** `true`, wenn es im Zeitraum mehr Entscheide gibt als `limit`. */
  hasMore: boolean;
};

/**
 * Gelesene Spalten. Ohne `snapshot` (ganze alte Zeile als jsonb, für die
 * Anzeige zu gross) und ohne `created_by` (die Seite nennt keine Personen).
 */
const LIST_COLUMNS =
  "id, event, item_type, item_id, item_name, name_before, name_after, " +
  "target_item_id, target_name, deactivation_reason, deactivation_note, " +
  "replacement_item_id, created_at";

export class ItemDecisionLogRepository extends BaseRepository<
  ItemDecisionLogDomain,
  ItemDecisionLogRow
> {
  tableName = "item_decision_logs";

  constructor(client?: SupabaseClient) {
    super(client);
  }

  /**
   * Die Historie ist nur lesbar; die App schreibt nie Zeilen.
   *
   * @throws {Error} Immer.
   */
  toRow(): Partial<ItemDecisionLogRow> {
    throw new Error("item_decision_logs ist nur lesbar");
  }

  /**
   * Wandelt eine Zeile in einen Entscheid um.
   *
   * @param row Zeile mit den Spalten aus `LIST_COLUMNS`.
   * @returns Entscheid (camelCase).
   */
  toDomain(row: ItemDecisionLogRow): ItemDecisionLogDomain {
    return {
      uid: row.id,
      event: row.event,
      itemType: row.item_type,
      itemUid: row.item_id,
      itemName: row.item_name,
      nameBefore: row.name_before,
      nameAfter: row.name_after,
      targetItemUid: row.target_item_id,
      targetName: row.target_name,
      deactivationReason: row.deactivation_reason,
      deactivationNote: row.deactivation_note,
      replacementItemUid: row.replacement_item_id,
      createdAt: row.created_at,
    };
  }

  /**
   * Die Historie wird nie gecacht.
   *
   * @returns `STORAGE_OBJECT_PROPERTY.NONE`.
   */
  getCacheConfig(): StorageObjectProperty {
    return STORAGE_OBJECT_PROPERTY.NONE;
  }

  /**
   * Lädt die neusten Entscheide eines Zeitraums.
   *
   * Fragt einen Entscheid mehr ab als `limit`, um ohne zweite Abfrage zu
   * wissen, ob es weitere gibt.
   *
   * @param query Zeitraum und Höchstzahl.
   * @returns Entscheide und ob es mehr gibt.
   * @throws {PostgrestError} Wenn die DB ablehnt.
   * @example
   * await repo.getDecisionLogs({from: new Date("2026-01-01T00:00:00"), limit: 200});
   */
  async getDecisionLogs({
    from,
    limit,
  }: DecisionLogQuery): Promise<DecisionLogPage> {
    let query = this.client
      .from(this.tableName)
      .select(LIST_COLUMNS)
      .order("created_at", {ascending: false});
    if (from) {
      query = query.gte("created_at", from.toISOString());
    }
    const {data, error} = await query.limit(limit + 1);
    if (error) throw error;

    const rows = (data ?? []) as unknown as ItemDecisionLogRow[];
    return {
      logs: rows.slice(0, limit).map((row) => this.toDomain(row)),
      hasMore: rows.length > limit,
    };
  }
}
