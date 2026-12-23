/**
 * Lädt die gezählten Anlegen-Vorgänge eines Zeitraums und die Grösse der
 * Protokolle für die Seite «Produkterkennung».
 */
import {useEffect, useState} from "react";

import {useDatabase} from "../../Database/DatabaseContext";
import {
  CreationStatsGroup,
  ItemLogSize,
} from "../../Product/CreationLog/creationStats.types";
import {captureUnexpectedError} from "../../../utils/errorUtils";
import {StatisticsPeriod, toPeriodStart} from "./statisticsPeriod";

/** Rückgabe von `useCreationStatistics`. */
export type UseCreationStatisticsReturn = {
  /** Gruppen gleicher Vorgänge im Zeitraum; leer bis geladen. */
  groups: CreationStatsGroup[];
  /** Grösse beider Protokolle; leer bis geladen. */
  sizes: ItemLogSize[];
  /** `true`, solange geladen wird. */
  isLoading: boolean;
  /** `true`, wenn das letzte Laden scheiterte. */
  hasLoadError: boolean;
};

/**
 * Lädt Auswertung und Grösse parallel, bei jedem Wechsel des Zeitraums neu.
 *
 * Kommt die Antwort eines älteren Zeitraums später als die des neuen, wird
 * sie verworfen. Filter nach Liste und Herkunft brauchen kein neues Laden,
 * sie rechnet die Seite aus den Gruppen.
 *
 * @param period Gewählter Zeitraum.
 * @returns Siehe `UseCreationStatisticsReturn`.
 * @example
 * const statistics = useCreationStatistics(StatisticsPeriod.LAST_12_MONTHS);
 */
export const useCreationStatistics = (
  period: StatisticsPeriod,
): UseCreationStatisticsReturn => {
  const database = useDatabase();
  const [groups, setGroups] = useState<CreationStatsGroup[]>([]);
  const [sizes, setSizes] = useState<ItemLogSize[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadError, setHasLoadError] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setHasLoadError(false);
    Promise.all([
      database.itemCreationLogs.getCreationStats(
        toPeriodStart(period, new Date()),
      ),
      database.itemCreationLogs.getLogSizes(),
    ])
      .then(([loadedGroups, loadedSizes]) => {
        if (!isCurrent) return;
        setGroups(loadedGroups);
        setSizes(loadedSizes);
      })
      .catch((error) => {
        if (!isCurrent) return;
        captureUnexpectedError(error, {context: "Auswertung laden"});
        setHasLoadError(true);
      })
      .finally(() => isCurrent && setIsLoading(false));
    return () => {
      isCurrent = false;
    };
  }, [database, period]);

  return {groups, sizes, isLoading, hasLoadError};
};
