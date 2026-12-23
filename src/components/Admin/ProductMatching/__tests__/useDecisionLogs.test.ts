/**
 * Tests für useDecisionLogs: lädt die neusten Entscheide des Zeitraums, neu
 * bei jedem Zeitraum, und verwirft veraltete Antworten.
 */
import {act, renderHook, waitFor} from "@testing-library/react";

import {
  DecisionLogPage,
  ItemDecisionLogDomain,
} from "../../../Database/Repository/ItemDecisionLogRepository";
import {ItemDecisionEvent} from "../../../Product/Matching/productMatching.types";

const mockGetDecisionLogs = jest.fn();
// Stabile Instanz wie im echten Context
const mockDatabase = {itemDecisionLogs: {getDecisionLogs: mockGetDecisionLogs}};
jest.mock("../../../Database/DatabaseContext", () => ({
  useDatabase: () => mockDatabase,
}));

const mockCaptureException = jest.fn();
jest.mock("@sentry/react", () => ({
  captureException: (...args: unknown[]) => mockCaptureException(...args),
}));

import {DECISION_LOG_LIMIT, useDecisionLogs} from "../useDecisionLogs";
import {StatisticsPeriod} from "../statisticsPeriod";

const LOG: ItemDecisionLogDomain = {
  uid: "log-1",
  event: ItemDecisionEvent.QA_CHECKED,
  itemType: "product",
  itemUid: "p-rahm",
  itemName: "Rahm",
  nameBefore: null,
  nameAfter: null,
  targetItemUid: null,
  targetName: null,
  deactivationReason: null,
  deactivationNote: null,
  replacementItemUid: null,
  createdAt: "2026-12-15T12:00:00Z",
};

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
  mockGetDecisionLogs.mockResolvedValue({logs: [LOG], hasMore: true});
});

describe("useDecisionLogs", () => {
  test("höchstens 200 Entscheide ab Beginn des Zeitraums", async () => {
    const {result} = renderHook(() =>
      useDecisionLogs(StatisticsPeriod.LAST_30_DAYS),
    );

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(DECISION_LOG_LIMIT).toBe(200);
    const [query] = mockGetDecisionLogs.mock.calls[0];
    expect(query.limit).toBe(200);
    expect(query.from).toBeInstanceOf(Date);
    expect(query.from.getHours()).toBe(0);
    expect(result.current.logs).toEqual([LOG]);
    expect(result.current.hasMore).toBe(true);
  });

  test("«Alles» lädt ohne Beginn", async () => {
    const {result} = renderHook(() => useDecisionLogs(StatisticsPeriod.ALL));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockGetDecisionLogs).toHaveBeenCalledWith({from: null, limit: 200});
  });

  test("ein neuer Zeitraum lädt neu", async () => {
    const {result, rerender} = renderHook(
      ({period}) => useDecisionLogs(period),
      {initialProps: {period: StatisticsPeriod.LAST_30_DAYS}},
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    rerender({period: StatisticsPeriod.ALL});

    await waitFor(() => expect(mockGetDecisionLogs).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  test("eine spätere Antwort des alten Zeitraums überschreibt nichts", async () => {
    const slowOld = deferred<DecisionLogPage>();
    const newLog = {...LOG, uid: "log-neu"};
    mockGetDecisionLogs
      .mockReturnValueOnce(slowOld.promise)
      .mockResolvedValueOnce({logs: [newLog], hasMore: false});
    const {result, rerender} = renderHook(
      ({period}) => useDecisionLogs(period),
      {initialProps: {period: StatisticsPeriod.LAST_30_DAYS}},
    );

    rerender({period: StatisticsPeriod.ALL});
    await waitFor(() => expect(result.current.logs).toEqual([newLog]));
    await act(async () => slowOld.resolve({logs: [LOG], hasMore: true}));

    expect(result.current.logs).toEqual([newLog]);
    expect(result.current.hasMore).toBe(false);
  });

  test("ein Ladefehler setzt hasLoadError und geht an Sentry", async () => {
    mockGetDecisionLogs.mockRejectedValueOnce(new Error("kaputt"));

    const {result} = renderHook(() => useDecisionLogs(StatisticsPeriod.ALL));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.hasLoadError).toBe(true);
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });
});
