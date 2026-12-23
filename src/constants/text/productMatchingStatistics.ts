/**
 * Texte der Admin-Seite «Produkterkennung»: Auswertung des Anlegen-Protokolls
 * und Historie der Admin-Entscheide.
 * Wortlaut nach `.claude/docs/ux-writing.md` (Admin-Bereich: neutral, knapp).
 */
import {StatisticsPeriod} from "../../components/Admin/ProductMatching/statisticsPeriod";
import {ItemLogTable} from "../../components/Product/CreationLog/creationStats.types";
import {formatCount} from "../../utils/numberUtils";

/* =====================================================================
// Seite und Kachel in /system
// ===================================================================== */
export const PRODUCT_MATCHING_STATISTICS = "Item-Matching";
export const PRODUCT_MATCHING_STATISTICS_DESCRIPTION =
  "Wirken die Hinweise beim Anlegen?";

/* =====================================================================
// Filter
// ===================================================================== */
export const STATISTICS_PERIOD_LABEL = "Zeitraum";
export const STATISTICS_PERIOD: Record<StatisticsPeriod, string> = {
  [StatisticsPeriod.LAST_30_DAYS]: "Letzte 30 Tage",
  [StatisticsPeriod.LAST_12_MONTHS]: "Letzte 12 Monate",
  [StatisticsPeriod.ALL]: "Alles",
};
export const STATISTICS_LIST_LABEL = "Liste";
export const STATISTICS_LIST_ALL = "Alle";
export const STATISTICS_LIST_PRODUCTS = "Produkte";
export const STATISTICS_LIST_MATERIALS = "Materialien";
export const STATISTICS_INCLUDE_ADMIN = "Admin-Seiten mitzählen";

/* =====================================================================
// Zustände
// ===================================================================== */
export const STATISTICS_EMPTY = "Im gewählten Zeitraum wurde nichts angelegt.";
export const STATISTICS_LOAD_ERROR =
  "Die Auswertung konnte nicht geladen werden.";

/* =====================================================================
// Kennzahlen
// ===================================================================== */
export const STATISTICS_TILE_LOGS = "Vorgänge";
export const STATISTICS_TILE_TAKEN = "Vorschlag übernommen";
export const STATISTICS_TILE_CANCELLED = "Abgebrochen";
export const STATISTICS_TILE_MERGED = "Später zusammengeführt";
export const STATISTICS_TILE_DELETED = "Später gelöscht";
export const STATISTICS_TILE_LOG_SIZE = "Protokolle";

/** Detail unter «Vorgänge». */
export const STATISTICS_WITH_HINTS = (count: number): string =>
  `${formatCount(count)} mit Hinweis`;

/** Detail unter einem Anteil der Vorgänge mit Hinweis. */
export const STATISTICS_OF_WITH_HINTS = (part: number, total: number): string =>
  `${formatCount(part)} von ${formatCount(total)} mit Hinweis`;

/** Detail unter «Später zusammengeführt» und «Später gelöscht». */
export const STATISTICS_OF_CREATED = (created: number): string =>
  `von ${formatCount(created)} neu angelegten`;

/** Name der Protokolle in der Kachel «Protokolle». */
export const STATISTICS_LOG_TABLE: Record<ItemLogTable, string> = {
  [ItemLogTable.CREATION]: "Anlegen",
  [ItemLogTable.DECISION]: "Historie",
};

/** Zeile je Protokoll in der Kachel «Protokolle». */
export const STATISTICS_LOG_SIZE_ROW = (
  table: string,
  rowCount: number,
  size: string,
): string => `${table}: ${formatCount(rowCount)} Zeilen, ${size}`;

/* =====================================================================
// Tabellen
// ===================================================================== */
export const STATISTICS_TABLE_HINT_KINDS = "Je Hinweis";
export const STATISTICS_TABLE_HINT_KINDS_EXPLANATION =
  "Ein Vorgang mit mehreren Hinweisen zählt bei jedem davon.";
export const STATISTICS_TABLE_RULES_VERSIONS = "Je Regelversion";
export const STATISTICS_TABLE_RULES_VERSIONS_EXPLANATION =
  "Version 0 ist die Prüfung vor der Produkterkennung. Mit jeder Änderung an den Regeln steigt die Version.";
export const STATISTICS_COLUMN_HINT_KIND = "Hinweis";
export const STATISTICS_COLUMN_RULES_VERSION = "Version";
export const STATISTICS_COLUMN_LOGS = "Vorgänge";
export const STATISTICS_COLUMN_WITH_HINTS = "Mit Hinweis";
export const STATISTICS_COLUMN_CREATED = "Angelegt";
export const STATISTICS_COLUMN_TAKEN = "Übernommen";
export const STATISTICS_COLUMN_CANCELLED = "Abgebrochen";
export const STATISTICS_COLUMN_MERGED = "Später zusammengeführt";
export const STATISTICS_COLUMN_DELETED = "Später gelöscht";

/** Zelle «Anzahl (Anteil)». */
export const STATISTICS_COUNT_WITH_SHARE = (
  count: number,
  share: string,
): string => `${formatCount(count)} (${share})`;

/* =====================================================================
// Diagramm
// ===================================================================== */
export const STATISTICS_CHART_TITLE = "Entscheid je Hinweis";
export const STATISTICS_CHART_EXPLANATION =
  "Anteil der Vorgänge mit diesem Hinweis. Die Anzahl steht in der Tabelle.";
export const STATISTICS_CHART_CREATED = "Trotzdem angelegt";
export const STATISTICS_CHART_TAKEN = "Vorschlag übernommen";
export const STATISTICS_CHART_CANCELLED = "Abgebrochen";
