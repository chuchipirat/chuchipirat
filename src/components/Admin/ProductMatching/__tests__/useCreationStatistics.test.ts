/**
 * Tests für useCreationStatistics: lädt Auswertung und Grösse parallel, neu bei
 * jedem Zeitraum, und verwirft veraltete Antworten.
 */
import {act, renderHook, waitFor} from "@testing-library/react";

import {
  CreationStatsGroup,
  ItemLogSize,
  ItemLogTable,
} from "../../../Product/CreationLog/creationStats.types";
import {
  CreationDecision,
  CreationItemType,
} from "../../../Product/CreationLog/creationLog.types";

const mockGetCreationStats = jest.fn();
const mockGetLogSizes = jest.fn();
// Stabile Instanz wie im echten Context
const mockDatabase = {
  itemCreationLogs: {
    getCreationStats: mockGetCreationStats,
    getLogSizes: mockGetLogSizes,
  },
};
jest.mock("../../../Database/DatabaseContext", () => ({
  useDatabase: () => mockDatabase,
}));

const mockCaptureException = jest.fn();
jest.mock("@sentry/react", () => ({
  captureException: (...args: unknown[]) => mockCaptureException(...args),
}));

import {useCreationStatistics} from "../useCreationStatistics";
import {StatisticsPeriod} from "../statisticsPeriod";

const GROUP: CreationStatsGroup = {
  rulesVersion: 1,
  itemType: CreationItemType.PRODUCT,
  isAdminOrigin: false,
  decision: CreationDecision.CREATED,
  hintKinds: [],
  laterMerged: false,
  laterDeleted: false,
  logCount: 3,
};
const SIZES: ItemLogSize[] = [
  {table: ItemLogTable.CREATION, rowCount: 3, totalBytes: 8192},
  {table: ItemLogTable.DECISION, rowCount: 0, totalBytes: 4096},
];

/** Promise, das der Test selbst auflöst. */
const deferred = <Value>() => {
  let resolve: (value: Value) => void = () => undefined;
  const promise = new Promise<Value>((resolver) => {
    resolve = resolver;
  });
  return {promise, resolve};
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGetCreationStats.mockResolvedValue([GROUP]);
  mockGetLogSizes.mockResolvedValue(SIZES);
});

describe("useCreationStatistics", () => {
  test("lädt Auswertung ab Beginn des Zeitraums und die Grösse", async () => {
    const {result} = renderHook(() =>
      useCreationStatistics(StatisticsPeriod.LAST_30_DAYS),
    );

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.groups).toEqual([GROUP]);
    expect(result.current.sizes).toEqual(SIZES);
    expect(result.current.hasLoadError).toBe(false);
    const [from] = mockGetCreationStats.mock.calls[0];
    expect(from).toBeInstanceOf(Date);
    // Tagesbeginn, nicht die aktuelle Uhrzeit
    expect(from.getHours()).toBe(0);
    expect(from.getMinutes()).toBe(0);
  });

  test("«Alles» lädt ohne Beginn", async () => {
    const {result} = renderHook(() =>
      useCreationStatistics(StatisticsPeriod.ALL),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockGetCreationStats).toHaveBeenCalledWith(null);
  });

  test("ein neuer Zeitraum lädt neu, ein neuer Render nicht", async () => {
    const {result, rerender} = renderHook(
      ({period}) => useCreationStatistics(period),
      {initialProps: {period: StatisticsPeriod.LAST_30_DAYS}},
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    rerender({period: StatisticsPeriod.LAST_30_DAYS});
    expect(mockGetCreationStats).toHaveBeenCalledTimes(1);

    rerender({period: StatisticsPeriod.ALL});
    await waitFor(() => expect(mockGetCreationStats).toHaveBeenCalledTimes(2));
    expect(mockGetCreationStats).toHaveBeenLastCalledWith(null);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  test("eine spätere Antwort des alten Zeitraums überschreibt nichts", async () => {
    const slowOld = deferred<CreationStatsGroup[]>();
    const newGroup = {...GROUP, logCount: 99};
    mockGetCreationStats
      .mockReturnValueOnce(slowOld.promise)
      .mockResolvedValueOnce([newGroup]);
    const {result, rerender} = renderHook(
      ({period}) => useCreationStatistics(period),
      {initialProps: {period: StatisticsPeriod.LAST_30_DAYS}},
    );

    rerender({period: StatisticsPeriod.ALL});
    await waitFor(() => expect(result.current.groups).toEqual([newGroup]));
    await act(async () => slowOld.resolve([GROUP]));

    expect(result.current.groups).toEqual([newGroup]);
  });

  test("ein Ladefehler setzt hasLoadError und geht an Sentry", async () => {
    mockGetLogSizes.mockRejectedValueOnce(new Error("kaputt"));

    const {result} = renderHook(() =>
      useCreationStatistics(StatisticsPeriod.ALL),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.hasLoadError).toBe(true);
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });

  test("nach einem Fehler setzt ein neuer Zeitraum den Fehler zurück", async () => {
    mockGetCreationStats.mockRejectedValueOnce(new Error("kaputt"));
    const {result, rerender} = renderHook(
      ({period}) => useCreationStatistics(period),
      {initialProps: {period: StatisticsPeriod.LAST_30_DAYS}},
    );
    await waitFor(() => expect(result.current.hasLoadError).toBe(true));

    rerender({period: StatisticsPeriod.ALL});

    await waitFor(() => expect(result.current.groups).toEqual([GROUP]));
    expect(result.current.hasLoadError).toBe(false);
  });
});
