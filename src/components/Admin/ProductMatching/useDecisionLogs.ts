/**
 * Lädt die Historie der Admin-Entscheide eines Zeitraums.
 */
import {useEffect, useState} from "react";

import {useDatabase} from "../../Database/DatabaseContext";
import {ItemDecisionLogDomain} from "../../Database/Repository/ItemDecisionLogRepository";
import {captureUnexpectedError} from "../../../utils/errorUtils";
import {StatisticsPeriod, toPeriodStart} from "./statisticsPeriod";

/** Höchstens so viele Entscheide; mehr liest am Handy niemand durch. */
export const DECISION_LOG_LIMIT = 200;

/** Rückgabe von `useDecisionLogs`. */
export type UseDecisionLogsReturn = {
  /** Entscheide, die neusten zuerst; leer bis geladen. */
  logs: ItemDecisionLogDomain[];
  /** `true`, wenn der Zeitraum mehr als `DECISION_LOG_LIMIT` Entscheide hat. */
  hasMore: boolean;
  /** `true`, solange geladen wird. */
  isLoading: boolean;
  /** `true`, wenn das letzte Laden scheiterte. */
  hasLoadError: boolean;
};

/**
 * Lädt die neusten Entscheide eines Zeitraums, bei jedem Wechsel neu. Wie bei
 * der Auswertung wird eine Antwort eines älteren Zeitraums verworfen.
 *
 * @param period Gewählter Zeitraum.
 * @returns Siehe `UseDecisionLogsReturn`.
 * @example
 * const history = useDecisionLogs(StatisticsPeriod.LAST_30_DAYS);
 */
export const useDecisionLogs = (
  period: StatisticsPeriod,
): UseDecisionLogsReturn => {
  const database = useDatabase();
  const [logs, setLogs] = useState<ItemDecisionLogDomain[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadError, setHasLoadError] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setHasLoadError(false);
    database.itemDecisionLogs
      .getDecisionLogs({
        from: toPeriodStart(period, new Date()),
        limit: DECISION_LOG_LIMIT,
      })
      .then((page) => {
        if (!isCurrent) return;
        setLogs(page.logs);
        setHasMore(page.hasMore);
      })
      .catch((error) => {
        if (!isCurrent) return;
        captureUnexpectedError(error, {context: "Historie laden"});
        setHasLoadError(true);
      })
      .finally(() => isCurrent && setIsLoading(false));
    return () => {
      isCurrent = false;
    };
  }, [database, period]);

  return {logs, hasMore, isLoading, hasLoadError};
};
