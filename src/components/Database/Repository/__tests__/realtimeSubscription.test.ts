/**
 * Unit-Tests für subscribeWithRetry (realtimeSubscription.ts).
 *
 * Deckt das Reconnect-/Backoff-Verhalten ab, das bisher in den einzelnen
 * Repositories dupliziert war.
 */
import * as Sentry from "@sentry/react";
import {subscribeWithRetry} from "../realtimeSubscription";

jest.mock("@sentry/react", () => ({
  addBreadcrumb: jest.fn(),
  captureException: jest.fn(),
}));

/* =====================================================================
// Test-Doubles
// ===================================================================== */

type MockChannel = {
  on: jest.Mock;
  subscribe: jest.Mock;
};

/** Erzeugt einen chainbaren Channel-Mock (on/subscribe geben `this` zurück). */
const createMockChannel = (): MockChannel => {
  const channel: MockChannel = {
    on: jest.fn(() => channel),
    subscribe: jest.fn(() => channel),
  };
  return channel;
};

/** Erzeugt einen Supabase-Client-Mock, der bei jedem channel() einen neuen Mock liefert. */
const createClientMock = () => {
  const channels: MockChannel[] = [];
  const client = {
    channel: jest.fn(() => {
      const channel = createMockChannel();
      channels.push(channel);
      return channel;
    }),
    removeChannel: jest.fn(),
  };
  return {client, channels};
};

/** Liest den zuletzt registrierten subscribe-Status-Callback aus. */
const lastStatusCallback = (channels: MockChannel[]) => {
  const channel = channels[channels.length - 1];
  return channel.subscribe.mock.calls[0][0] as (
    status: string,
    err?: Error,
  ) => void;
};

const baseParams = (client: unknown) => ({
  client: client as never,
  channelName: "event:evt-1",
  bindings: [
    {table: "events", filter: "id=eq.evt-1"},
    {table: "event_cooks", filter: "event_id=eq.evt-1"},
  ],
  onChange: jest.fn(),
  onError: jest.fn(),
});

/**
 * Setzt Sichtbarkeit und Online-Status der Seite (in jsdom beide
 * konfigurierbar).
 */
const setPageState = ({
  visibility,
  online,
}: {
  visibility: "visible" | "hidden";
  online: boolean;
}) => {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: visibility,
  });
  Object.defineProperty(window.navigator, "onLine", {
    configurable: true,
    get: () => online,
  });
};

/** Lässt alle Retries fehlschlagen, bis das Budget erschöpft ist. */
const exhaustRetries = (channels: MockChannel[]) => {
  for (const delay of [1000, 2000, 4000, 8000, 16000]) {
    lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
    jest.advanceTimersByTime(delay);
  }
  lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
};

beforeEach(() => {
  jest.clearAllMocks();
  setPageState({visibility: "visible", online: true});
});

/* =====================================================================
// Tests
// ===================================================================== */

describe("subscribeWithRetry", () => {
  test("erstellt den Channel mit Namen und registriert jede Binding", () => {
    const {client, channels} = createClientMock();
    const params = baseParams(client);

    subscribeWithRetry(params);

    expect(client.channel).toHaveBeenCalledWith("event:evt-1");
    expect(channels[0].on).toHaveBeenCalledTimes(2);
    expect(channels[0].on).toHaveBeenNthCalledWith(
      1,
      "postgres_changes",
      {event: "*", schema: "public", table: "events", filter: "id=eq.evt-1"},
      expect.any(Function),
    );
    expect(channels[0].on).toHaveBeenNthCalledWith(
      2,
      "postgres_changes",
      expect.objectContaining({table: "event_cooks"}),
      expect.any(Function),
    );
  });

  test("ruft onChange bei einer Datenänderung auf", () => {
    const {client, channels} = createClientMock();
    const params = baseParams(client);

    subscribeWithRetry(params);
    const changeHandler = channels[0].on.mock.calls[0][2] as () => void;
    changeHandler();

    expect(params.onChange).toHaveBeenCalledTimes(1);
  });

  test("leitet einen synchronen Fehler aus onChange an onError", () => {
    const {client, channels} = createClientMock();
    const params = {
      ...baseParams(client),
      onChange: jest.fn(() => {
        throw new Error("boom sync");
      }),
    };

    subscribeWithRetry(params);
    (channels[0].on.mock.calls[0][2] as () => void)();

    expect(params.onError).toHaveBeenCalledWith(expect.any(Error));
    expect(params.onError.mock.calls[0][0].message).toBe("boom sync");
  });

  test("leitet ein rejectetes Promise aus onChange an onError", async () => {
    const {client, channels} = createClientMock();
    const params = {
      ...baseParams(client),
      onChange: jest.fn(() => Promise.reject(new Error("boom async"))),
    };

    subscribeWithRetry(params);
    (channels[0].on.mock.calls[0][2] as () => void)();
    await Promise.resolve();

    expect(params.onError).toHaveBeenCalledWith(expect.any(Error));
    expect(params.onError.mock.calls[0][0].message).toBe("boom async");
  });

  test("normalisiert ein rohes Supabase-Fehlerobjekt aus onChange zu einer Error-Instanz", async () => {
    const {client, channels} = createClientMock();
    const supabaseError = {
      code: "42501",
      details: null,
      hint: null,
      message: "permission denied for view event_shopping_list_items_view",
    };
    const params = {
      ...baseParams(client),
      onChange: jest.fn(() => Promise.reject(supabaseError)),
    };

    subscribeWithRetry(params);
    (channels[0].on.mock.calls[0][2] as () => void)();
    await Promise.resolve();

    expect(params.onError).toHaveBeenCalledTimes(1);
    const reported = params.onError.mock.calls[0][0];
    expect(reported).toBeInstanceOf(Error);
    expect(reported.message).toBe(
      "permission denied for view event_shopping_list_items_view",
    );
  });

  test("verschluckt einen vorübergehenden Netzfehler aus onChange", async () => {
    const {client, channels} = createClientMock();
    const params = {
      ...baseParams(client),
      onChange: jest.fn(() =>
        Promise.reject({
          code: "",
          details: "TypeError: Failed to fetch",
          hint: "",
          message: "TypeError: Failed to fetch (api.chuchipirat.ch)",
        }),
      ),
    };

    subscribeWithRetry(params);
    (channels[0].on.mock.calls[0][2] as () => void)();
    await Promise.resolve();

    expect(params.onError).not.toHaveBeenCalled();
  });

  test("meldet bei SUBSCRIBED keinen Fehler", () => {
    const {client, channels} = createClientMock();
    const params = baseParams(client);

    subscribeWithRetry(params);
    lastStatusCallback(channels)("SUBSCRIBED");

    expect(params.onError).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  describe("Backoff-Reconnect", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test("verbindet nach CHANNEL_ERROR mit exponentiellem Backoff neu", () => {
      const {client, channels} = createClientMock();
      const params = baseParams(client);

      subscribeWithRetry(params);
      expect(channels).toHaveLength(1);

      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      expect(client.removeChannel).toHaveBeenCalledWith(channels[0]);
      expect(Sentry.addBreadcrumb).toHaveBeenCalledWith(
        expect.objectContaining({
          category: "realtime",
          message: "event:evt-1 CHANNEL_ERROR (Versuch 1/5)",
        }),
      );
      expect(channels).toHaveLength(1);

      jest.advanceTimersByTime(1000);
      expect(channels).toHaveLength(2);

      // Zweiter Fehlversuch — Backoff jetzt 2s
      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      jest.advanceTimersByTime(1999);
      expect(channels).toHaveLength(2);
      jest.advanceTimersByTime(1);
      expect(channels).toHaveLength(3);
    });

    // CHUCHIPIRAT-J7 (2.0.8): Sichtbarer Tab, Browser online, der Server ist
    // aber länger als die ~30 s der schnellen Versuche nicht erreichbar. Früher
    // gab die Verbindung dann endgültig auf und meldete sofort an Sentry.
    test("nach den schnellen Versuchen: Status 'failed', keine Meldung, onError bleibt aus", () => {
      const {client, channels} = createClientMock();
      const params = baseParams(client);
      const onStatusChange = jest.fn();
      subscribeWithRetry({...params, onStatusChange});

      exhaustRetries(channels);

      expect(channels).toHaveLength(6);
      expect(onStatusChange).toHaveBeenLastCalledWith("failed");
      expect(Sentry.captureException).not.toHaveBeenCalled();
      // onError ist ausschliesslich für onChange-Fehler reserviert
      expect(params.onError).not.toHaveBeenCalled();
    });

    test("versucht nach den schnellen Versuchen alle 60 s weiter", () => {
      const {client, channels} = createClientMock();
      subscribeWithRetry(baseParams(client));
      exhaustRetries(channels);

      jest.advanceTimersByTime(59_999);
      expect(channels).toHaveLength(6);
      jest.advanceTimersByTime(1);
      expect(channels).toHaveLength(7);

      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      jest.advanceTimersByTime(60_000);
      expect(channels).toHaveLength(8);
    });

    test("erholt sich über den langsamen Versuch ohne Meldung", () => {
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();
      subscribeWithRetry({...baseParams(client), onStatusChange});
      exhaustRetries(channels);

      jest.advanceTimersByTime(60_000);
      lastStatusCallback(channels)("SUBSCRIBED");

      expect(onStatusChange).toHaveBeenLastCalledWith("connected");
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });

    test("meldet einmalig, wenn die Verbindung länger als 5 Minuten unterbrochen bleibt", () => {
      const {client, channels} = createClientMock();
      subscribeWithRetry(baseParams(client));
      exhaustRetries(channels);

      // Langsame Versuche scheitern weiter, bis die 5 Minuten voll sind
      for (let attempt = 0; attempt < 5; attempt++) {
        jest.advanceTimersByTime(60_000);
        lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      }

      expect(Sentry.captureException).toHaveBeenCalledTimes(1);
      expect(Sentry.captureException).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Realtime-Verbindung für event:evt-1 seit über 5 Minuten unterbrochen",
        }),
        {
          extra: expect.objectContaining({
            channelName: "event:evt-1",
            visibilityState: "visible",
            isOnline: true,
          }),
        },
      );

      // Weitere Fehlversuche derselben Unterbrechung melden nicht erneut
      jest.advanceTimersByTime(60_000);
      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    });

    test("Unsubscribe beendet auch die langsamen Versuche", () => {
      const {client, channels} = createClientMock();
      const {unsubscribe} = subscribeWithRetry(baseParams(client));
      exhaustRetries(channels);

      unsubscribe();
      jest.advanceTimersByTime(10 * 60_000);

      expect(channels).toHaveLength(6);
    });

    test("onStatusChange('reconnecting') bei jedem Fehlversuch vor dem Limit", () => {
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();

      subscribeWithRetry({...baseParams(client), onStatusChange});

      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));

      expect(onStatusChange).toHaveBeenCalledWith("reconnecting");
      expect(onStatusChange).not.toHaveBeenCalledWith("failed");
      expect(onStatusChange).not.toHaveBeenCalledWith("connected");
    });

    test("onStatusChange wird beim allerersten erfolgreichen Connect NICHT aufgerufen", () => {
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();

      subscribeWithRetry({...baseParams(client), onStatusChange});
      lastStatusCallback(channels)("SUBSCRIBED");

      expect(onStatusChange).not.toHaveBeenCalled();
    });

    test("onStatusChange('connected') nach Erholung von einem vorherigen Fehler", () => {
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();

      subscribeWithRetry({...baseParams(client), onStatusChange});
      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      jest.advanceTimersByTime(1000);
      lastStatusCallback(channels)("SUBSCRIBED");

      expect(onStatusChange.mock.calls.map((call) => call[0])).toEqual([
        "reconnecting",
        "connected",
      ]);
    });

    test("reconnect() meldet sofort 'reconnecting', baut neu auf und bekommt frisches Retry-Budget", () => {
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();

      const {reconnect} = subscribeWithRetry({
        ...baseParams(client),
        onStatusChange,
      });

      // In den "failed"-Zustand bringen
      const delays = [1000, 2000, 4000, 8000, 16000];
      for (const delay of delays) {
        lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
        jest.advanceTimersByTime(delay);
      }
      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      expect(onStatusChange).toHaveBeenLastCalledWith("failed");
      const channelsBeforeRetry = channels.length;

      // Manueller Retry
      reconnect();
      expect(onStatusChange).toHaveBeenLastCalledWith("reconnecting");
      expect(channels).toHaveLength(channelsBeforeRetry + 1);

      // Erfolgreich verbunden — Erholung wird gemeldet
      lastStatusCallback(channels)("SUBSCRIBED");
      expect(onStatusChange).toHaveBeenLastCalledWith("connected");

      // Frisches Budget: 5 weitere Fehlversuche nötig, bevor wieder "failed"
      for (const delay of delays) {
        lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
        jest.advanceTimersByTime(delay);
      }
      expect(onStatusChange).toHaveBeenLastCalledWith("reconnecting");
      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      expect(onStatusChange).toHaveBeenLastCalledWith("failed");
    });

    test("Unsubscribe räumt Channel und ausstehenden Retry-Timer auf", () => {
      const {client, channels} = createClientMock();
      const {unsubscribe} = subscribeWithRetry(baseParams(client));

      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      unsubscribe();

      jest.advanceTimersByTime(60_000);
      expect(channels).toHaveLength(1); // kein Reconnect nach Unsubscribe
    });

    test("ignoriert Status-Callbacks nach dem Unsubscribe", () => {
      const {client, channels} = createClientMock();
      const params = baseParams(client);
      const {unsubscribe} = subscribeWithRetry(params);

      unsubscribe();
      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      jest.advanceTimersByTime(60_000);

      expect(params.onError).not.toHaveBeenCalled();
      expect(channels).toHaveLength(1);
    });
  });

  /**
   * Regression CHUCHIPIRAT-GV: nach einem längeren Hintergrund-/Standby-
   * Fenster ist der Backoff-Zyklus oft schon erschöpft ("failed"), bevor der
   * Tab wieder sichtbar wird bzw. das Netz zurückkommt — ohne automatischen
   * Reconnect bliebe die Verbindung bis zum manuellen Klick auf "Erneut
   * versuchen" tot.
   */
  // Regression CHUCHIPIRAT-GV: Ein Tab im Hintergrund / Laptop im Standby
  // erschöpft das Retry-Budget routinemässig; seit 6a49566 heilt sich das
  // selbst, wurde aber trotzdem gemeldet.
  describe("Meldung bei erschöpftem Retry-Budget", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test("meldet nicht, wenn der Tab im Hintergrund ist — Status trotzdem 'failed'", () => {
      setPageState({visibility: "hidden", online: true});
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();
      subscribeWithRetry({...baseParams(client), onStatusChange});

      exhaustRetries(channels);

      expect(Sentry.captureException).not.toHaveBeenCalled();
      expect(onStatusChange).toHaveBeenLastCalledWith("failed");
    });

    test("meldet nicht, wenn der Browser offline ist", () => {
      setPageState({visibility: "visible", online: false});
      const {client, channels} = createClientMock();
      subscribeWithRetry(baseParams(client));

      exhaustRetries(channels);

      expect(Sentry.captureException).not.toHaveBeenCalled();
    });

    test("erholt sich nach stillem Scheitern, sobald der Tab wieder sichtbar wird", () => {
      setPageState({visibility: "hidden", online: true});
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();
      subscribeWithRetry({...baseParams(client), onStatusChange});
      exhaustRetries(channels);

      setPageState({visibility: "visible", online: true});
      document.dispatchEvent(new Event("visibilitychange"));
      lastStatusCallback(channels)("SUBSCRIBED");

      expect(onStatusChange).toHaveBeenLastCalledWith("connected");
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });
  });

  describe("Automatischer Reconnect bei Tab-Wechsel/Online", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const setVisibility = (state: "visible" | "hidden") => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: state,
      });
    };

    test("reconnected sofort, wenn der Tab nach einem CHANNEL_ERROR wieder sichtbar wird", () => {
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();
      subscribeWithRetry({...baseParams(client), onStatusChange});

      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      expect(channels).toHaveLength(1); // Backoff-Timer läuft noch (1s)

      setVisibility("visible");
      document.dispatchEvent(new Event("visibilitychange"));

      expect(channels).toHaveLength(2);
      expect(onStatusChange).toHaveBeenLastCalledWith("reconnecting");
    });

    test("reconnected sofort aus dem 'failed'-Zustand, wenn der Tab wieder sichtbar wird", () => {
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();
      subscribeWithRetry({...baseParams(client), onStatusChange});

      const delays = [1000, 2000, 4000, 8000, 16000];
      for (const delay of delays) {
        lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
        jest.advanceTimersByTime(delay);
      }
      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      expect(onStatusChange).toHaveBeenLastCalledWith("failed");
      const channelsBeforeVisible = channels.length;

      setVisibility("visible");
      document.dispatchEvent(new Event("visibilitychange"));

      expect(channels).toHaveLength(channelsBeforeVisible + 1);
      expect(onStatusChange).toHaveBeenLastCalledWith("reconnecting");
    });

    test("löst KEINEN Reconnect aus, wenn der Tab sichtbar wird, aber alles verbunden ist", () => {
      const {client, channels} = createClientMock();
      subscribeWithRetry(baseParams(client));
      lastStatusCallback(channels)("SUBSCRIBED");

      setVisibility("visible");
      document.dispatchEvent(new Event("visibilitychange"));

      expect(channels).toHaveLength(1);
    });

    test("ignoriert visibilitychange, wenn der Tab in den Hintergrund wechselt", () => {
      const {client, channels} = createClientMock();
      subscribeWithRetry(baseParams(client));

      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      setVisibility("hidden");
      document.dispatchEvent(new Event("visibilitychange"));

      expect(channels).toHaveLength(1);
    });

    test("reconnected sofort bei einem 'online'-Event nach einem CHANNEL_ERROR", () => {
      const {client, channels} = createClientMock();
      const onStatusChange = jest.fn();
      subscribeWithRetry({...baseParams(client), onStatusChange});

      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      window.dispatchEvent(new Event("online"));

      expect(channels).toHaveLength(2);
      expect(onStatusChange).toHaveBeenLastCalledWith("reconnecting");
    });

    test("Unsubscribe entfernt die visibilitychange-/online-Listener", () => {
      const {client, channels} = createClientMock();
      const {unsubscribe} = subscribeWithRetry(baseParams(client));

      lastStatusCallback(channels)("CHANNEL_ERROR", new Error("net"));
      unsubscribe();

      setVisibility("visible");
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("online"));

      expect(channels).toHaveLength(1);
    });
  });
});
