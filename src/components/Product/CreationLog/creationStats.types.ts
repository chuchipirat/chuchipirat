/**
 * Typen der Auswertung des Anlegen-Protokolls, wie sie die DB-Funktionen
 * `get_item_creation_stats` und `get_item_log_sizes` liefern.
 */

import {NameHintKind} from "../Matching/nameHint.types";
import {CreationDecision, CreationItemType} from "./creationLog.types";

/**
 * Anzahl Vorgänge mit denselben Merkmalen. Die DB zählt, die App rechnet
 * daraus Kennzahlen und Tabellen.
 */
export type CreationStatsGroup = {
  /** Version der Prüfregeln. */
  rulesVersion: number;
  /** Produkt oder Material. */
  itemType: CreationItemType;
  /** `true` für Vorgänge auf den Admin-Seiten `/products` und `/materials`. */
  isAdminOrigin: boolean;
  /** Wie die Vorgänge endeten. */
  decision: CreationDecision;
  /** Arten der angezeigten Hinweise, je einmal und sortiert; leer ohne Hinweis. */
  hintKinds: NameHintKind[];
  /** Neu angelegt und später in einen anderen Eintrag zusammengeführt. */
  laterMerged: boolean;
  /** Neu angelegt und später gelöscht (nicht zusammengeführt). */
  laterDeleted: boolean;
  /** Anzahl Vorgänge in dieser Gruppe. */
  logCount: number;
};

/** Gruppe, wie sie im jsonb von `get_item_creation_stats` steht (snake_case). */
export type CreationStatsGroupRow = {
  rules_version: number;
  item_type: CreationItemType;
  is_admin_origin: boolean;
  decision: CreationDecision;
  hint_kinds: NameHintKind[];
  later_merged: boolean;
  later_deleted: boolean;
  log_count: number;
};

/** Die beiden Protokoll-Tabellen. */
export enum ItemLogTable {
  CREATION = "item_creation_logs",
  DECISION = "item_decision_logs",
}

/** Zeilen und Speicher einer Protokoll-Tabelle. */
export type ItemLogSize = {
  /** Tabelle. */
  table: ItemLogTable;
  /** Anzahl Zeilen. */
  rowCount: number;
  /** Speicher inklusive Indizes, in Bytes. */
  totalBytes: number;
};

/** Eintrag, wie er im jsonb von `get_item_log_sizes` steht (snake_case). */
export type ItemLogSizeRow = {
  table_name: ItemLogTable;
  row_count: number;
  total_bytes: number;
};
