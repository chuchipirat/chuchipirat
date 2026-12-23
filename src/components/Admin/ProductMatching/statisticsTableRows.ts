/**
 * Zeilen der Tabellen «Je Hinweis» und «Je Regelversion» als fertige Texte.
 * Reine Funktionen, damit die Tabelle selbst nur anzeigt.
 */
import {
  DecisionCounts,
  HintKindSummary,
  RulesVersionSummary,
  shareOf,
} from "../../Product/CreationLog/summarizeCreationStats";
import {formatCount} from "../../../utils/numberUtils";
import {formatShare} from "./statisticsFormat";
import {
  RULE_TESTER_HINT_KIND as TEXT_RULE_TESTER_HINT_KIND,
  STATISTICS_COUNT_WITH_SHARE as TEXT_STATISTICS_COUNT_WITH_SHARE,
} from "../../../constants/text";

/** Eine Tabellenzeile: Schlüssel für React und Zellen in Spaltenreihenfolge. */
export type StatisticsTableRow = {
  key: string;
  cells: string[];
};

/**
 * Formatiert eine Anzahl mit ihrem Anteil an einer Grundlage.
 *
 * @param part Anzahl.
 * @param total Grundlage des Anteils.
 * @returns Zum Beispiel «7 (25 %)»; ohne Grundlage «0 (–)».
 * @example
 * formatCountWithShare(7, 28) // "7 (25 %)"
 */
export const formatCountWithShare = (part: number, total: number): string =>
  TEXT_STATISTICS_COUNT_WITH_SHARE(part, formatShare(shareOf(part, total)));

/**
 * Zellen nach dem Entscheid: angelegt, übernommen und abgebrochen als Anteil
 * der Vorgänge, zusammengeführt und gelöscht als Anteil der neu angelegten.
 *
 * @param counts Gezählte Vorgänge.
 * @returns Fünf Zellen.
 */
const decisionCells = (counts: DecisionCounts): string[] => [
  formatCountWithShare(counts.created, counts.total),
  formatCountWithShare(counts.suggestionTaken, counts.total),
  formatCountWithShare(counts.cancelled, counts.total),
  formatCountWithShare(counts.laterMerged, counts.created),
  formatCountWithShare(counts.laterDeleted, counts.created),
];

/**
 * Zeilen der Tabelle «Je Hinweis» in der Reihenfolge der Zusammenfassung.
 *
 * @param summaries `byHintKind` aus `summarizeCreationStats`.
 * @returns Je Hinweis-Art: Name, Vorgänge, dann die Entscheide.
 */
export const toHintKindRows = (
  summaries: HintKindSummary[],
): StatisticsTableRow[] =>
  summaries.map(({kind, counts}) => ({
    key: kind,
    cells: [
      TEXT_RULE_TESTER_HINT_KIND[kind],
      formatCount(counts.total),
      ...decisionCells(counts),
    ],
  }));

/**
 * Zeilen der Tabelle «Je Regelversion».
 *
 * Übernommen und abgebrochen beziehen sich auf die Vorgänge mit Hinweis
 * (ohne Hinweis gibt es nichts zu übernehmen); zusammengeführt und gelöscht
 * auf alle neu angelegten, denn Dubletten entstehen gerade dort, wo kein
 * Hinweis kam.
 *
 * @param summaries `byRulesVersion` aus `summarizeCreationStats`.
 * @returns Je Version: Nummer, Vorgänge, mit Hinweis, dann die Entscheide.
 */
export const toRulesVersionRows = (
  summaries: RulesVersionSummary[],
): StatisticsTableRow[] =>
  summaries.map(({rulesVersion, counts, withHints}) => ({
    key: String(rulesVersion),
    cells: [
      String(rulesVersion),
      formatCount(counts.total),
      formatCountWithShare(withHints.total, counts.total),
      formatCountWithShare(withHints.suggestionTaken, withHints.total),
      formatCountWithShare(withHints.cancelled, withHints.total),
      formatCountWithShare(counts.laterMerged, counts.created),
      formatCountWithShare(counts.laterDeleted, counts.created),
    ],
  }));
