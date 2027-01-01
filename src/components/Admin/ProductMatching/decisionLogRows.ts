/**
 * Zeilen der Historie als fertige Texte.
 */
import {ItemDecisionLogDomain} from "../../Database/Repository/ItemDecisionLogRepository";
import {ItemDecisionEvent} from "../../Product/Matching/productMatching.types";
import {formatDisplayDate} from "../../../utils/dateUtils";
import {StatisticsTableRow} from "./statisticsTableRows";
import {
  DEACTIVATION_REASON_LABEL as TEXT_DEACTIVATION_REASON_LABEL,
  DECISION_LOG_DEACTIVATED_WITH_NOTE as TEXT_DECISION_LOG_DEACTIVATED_WITH_NOTE,
  DECISION_LOG_DIFFERENT_FROM as TEXT_DECISION_LOG_DIFFERENT_FROM,
  DECISION_LOG_EVENT as TEXT_DECISION_LOG_EVENT,
  DECISION_LOG_LIST_MATERIAL as TEXT_DECISION_LOG_LIST_MATERIAL,
  DECISION_LOG_LIST_PRODUCT as TEXT_DECISION_LOG_LIST_PRODUCT,
  DECISION_LOG_MERGED_INTO as TEXT_DECISION_LOG_MERGED_INTO,
  DECISION_LOG_RENAMED as TEXT_DECISION_LOG_RENAMED,
} from "../../../constants/text";

/**
 * Details zum Deaktivieren: Grund, mit Hinweistext falls vorhanden.
 *
 * @param log Entscheid «deaktiviert».
 * @returns Zum Beispiel «Marke: Bitte Rahm verwenden»; leer ohne Grund.
 */
const describeDeactivation = (log: ItemDecisionLogDomain): string => {
  if (!log.deactivationReason) return "";
  const reason = TEXT_DEACTIVATION_REASON_LABEL[log.deactivationReason];
  return log.deactivationNote
    ? TEXT_DECISION_LOG_DEACTIVATED_WITH_NOTE(reason, log.deactivationNote)
    : reason;
};

/**
 * Beschreibt, was zum Entscheid gehört: Ziel, alter und neuer Name oder Grund.
 *
 * Fehlt ein Name in der Zeile, bleibt die Zelle leer statt «null» zu zeigen.
 *
 * @param log Ein Entscheid.
 * @returns Text für die Spalte «Details»; leer, wo es nichts zu sagen gibt.
 * @example
 * describeDecision({...log, event: ItemDecisionEvent.MERGED, targetName: "Rahm"})
 * // "In «Rahm»"
 */
export const describeDecision = (log: ItemDecisionLogDomain): string => {
  switch (log.event) {
    case ItemDecisionEvent.MERGED:
      return log.targetName
        ? TEXT_DECISION_LOG_MERGED_INTO(log.targetName)
        : "";
    case ItemDecisionEvent.RENAMED:
      return log.nameBefore && log.nameAfter
        ? TEXT_DECISION_LOG_RENAMED(log.nameBefore, log.nameAfter)
        : "";
    case ItemDecisionEvent.DEACTIVATED:
      return describeDeactivation(log);
    case ItemDecisionEvent.CONFIRMED_DIFFERENT:
      return log.targetName
        ? TEXT_DECISION_LOG_DIFFERENT_FROM(log.targetName)
        : "";
    default:
      return "";
  }
};

/**
 * Zeilen der Historie: Datum, Entscheid, Liste, Eintrag, Details.
 *
 * @param logs Entscheide, die neusten zuerst.
 * @returns Eine Zeile je Entscheid, in gleicher Reihenfolge.
 */
export const toDecisionLogRows = (
  logs: ItemDecisionLogDomain[],
): StatisticsTableRow[] =>
  logs.map((log) => ({
    key: log.uid,
    cells: [
      // `created_at` ist timestamptz: Das ISO-Datum mit Zeitzone ist eindeutig
      formatDisplayDate(new Date(log.createdAt)),
      TEXT_DECISION_LOG_EVENT[log.event],
      log.itemType === "product"
        ? TEXT_DECISION_LOG_LIST_PRODUCT
        : TEXT_DECISION_LOG_LIST_MATERIAL,
      log.itemName,
      describeDecision(log),
    ],
  }));
