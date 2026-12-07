/**
 * Gemeinsamer Helfer für Supabase-Realtime-Subscriptions mit automatischem
 * Reconnect.
 *
 * Ein `CHANNEL_ERROR` bzw. `TIMED_OUT` von Supabase Realtime tritt bei jedem
 * transienten WebSocket-Abbruch auf (Netz-Blip, Standby, Tab im Hintergrund,
 * Server-Neustart, Token-Refresh). Solche Abbrüche sind erwartbar und dürfen
 * nicht als Fehler gemeldet werden — stattdessen wird mit exponentiellem
 * Backoff neu verbunden. Scheitert der Reconnect `maxRetries` Mal, zeigt die
 * UI "failed", die Verbindung versucht es aber alle 60 Sekunden weiter. Erst
 * wenn sie länger als 5 Minuten unterbrochen bleibt, geht eine Meldung an
 * Sentry.
 *
 * Zusätzlich löst ein Tab-Wechsel zurück in den Vordergrund (`visibilitychange`)
 * oder ein wiederhergestelltes Netz (`online`) sofort einen frischen Reconnect
 * mit vollem Retry-Budget aus, sofern ein Verbindungsproblem vorliegt — sonst
 * bliebe die Verbindung nach einem längeren Hintergrund-/Standby-Fenster (in
 * dem der Backoff-Zyklus bereits erschöpft ist) bis zum manuellen Klick auf
 * "Erneut versuchen" tot, obwohl das Netz längst wieder da ist.
 */
import * as Sentry from "@sentry/react";
import {SupabaseClient} from "@supabase/supabase-js";
import {isTransientNetworkError, toError} from "../../../utils/errorUtils";

/** Basis-Verzögerung für den exponentiellen Backoff (1s). */
const BASE_DELAY_MS = 1000;
/**
 * Dauert ein Versuch länger, war die Seite eingefroren (iOS im Hintergrund,
 * Standby): Ein Timeout von Realtime dauert sonst etwa 10 Sekunden.
 */
const SUSPENSION_THRESHOLD_MS = 60 * 1000;
/** Obergrenze für die Backoff-Verzögerung (30s). */
const MAX_DELAY_MS = 30_000;
/** Standard-Anzahl an schnellen Reconnect-Versuchen vor dem Status "failed". */
const DEFAULT_MAX_RETRIES = 5;
/**
 * Abstand der langsamen Versuche nach den schnellen. Ohne sie bliebe die
 * Verbindung nach einem Serverausfall von mehr als ~30 Sekunden bei
 * sichtbarem Tab bis zum manuellen Klick tot (CHUCHIPIRAT-J7).
 */
const SLOW_RETRY_DELAY_MS = 60 * 1000;
/**
 * Erst eine so lange Unterbrechung gilt als echtes Problem. Kürzere Ausfälle
 * (Neustart des Servers, kurzer Netzaussetzer) heilen die langsamen
 * Versuche selbst.
 */
const REPORT_AFTER_MS = 5 * 60 * 1000;

/**
 * Beschreibt eine Tabelle im `public`-Schema, deren Änderungen den
 * `onChange`-Callback auslösen sollen.
 *
 * @param table - Tabellenname im `public`-Schema.
 * @param filter - PostgREST-Filterausdruck, z.B. `event_id=eq.<uuid>`.
 * @param event - Zu überwachende Änderungsart. Default: `*` (alle).
 */
export type RealtimeTableBinding = {
  table: string;
  filter: string;
  event?: "*" | "INSERT" | "UPDATE" | "DELETE";
};

/**
 * Verbindungsstatus einer Realtime-Subscription, für die UI gedacht.
 *
 * - `connected` — verbunden (oder noch nie ein Problem hatte, siehe unten).
 * - `reconnecting` — ein Verbindungsabbruch wird gerade automatisch behoben.
 * - `failed` — die schnellen Versuche sind ausgeschöpft. Die Verbindung
 *   versucht es alle 60 Sekunden weiter; ein manueller
 *   {@link RealtimeSubscriptionHandle.reconnect} startet sofort neu.
 *
 * `onStatusChange` wird bewusst NICHT beim ganz ersten erfolgreichen Connect
 * aufgerufen (kein UI-Flackern bei normalem Seitenaufruf) — erst ab dem
 * ersten tatsächlichen Problem, danach auch wieder bei Erholung.
 */
export type RealtimeConnectionStatus = "connected" | "reconnecting" | "failed";

/**
 * Rückgabewert von {@link subscribeWithRetry}.
 *
 * @param unsubscribe - Entfernt den aktiven Channel und bricht einen
 *   ausstehenden Reconnect-Timer ab.
 * @param reconnect - Bricht einen laufenden Retry-Zyklus ab und startet sofort
 *   neu, mit frischem Retry-Budget (z.B. für einen "Erneut versuchen"-Button).
 */
export type RealtimeSubscriptionHandle = {
  unsubscribe: () => void;
  reconnect: () => void;
};

/**
 * Parameter für {@link subscribeWithRetry}.
 *
 * @param client - Der Supabase-Client.
 * @param channelName - Eindeutiger Channel-Name; dient zugleich als Label in
 *   Breadcrumbs und Fehlermeldungen (z.B. `event:<uuid>`).
 * @param bindings - Tabellen, deren Änderungen `onChange` auslösen.
 * @param onChange - Wird bei jeder relevanten DB-Änderung aufgerufen (Daten neu
 *   laden). Darf synchron oder asynchron sein; Fehler landen in `onError`.
 * @param onError - Wird NUR bei einem Fehler in `onChange` aufgerufen (z.B.
 *   Reload nach Realtime-Event schlägt fehl). Ein Verbindungsverlust läuft
 *   stattdessen über `onStatusChange` — eine lange Unterbrechung meldet der
 *   Helfer selbst einmalig an Sentry, keine Doppelmeldung nötig.
 * @param onStatusChange - Optional: wird bei Statuswechseln aufgerufen (siehe
 *   {@link RealtimeConnectionStatus}) — zum Anzeigen eines
 *   Reconnect-Hinweises in der UI.
 * @param maxRetries - Anzahl schneller Reconnect-Versuche vor "failed". Default: 5.
 */
export type SubscribeWithRetryParams = {
  client: SupabaseClient;
  channelName: string;
  bindings: RealtimeTableBinding[];
  onChange: () => void | Promise<void>;
  onError: (error: Error) => void;
  onStatusChange?: (status: RealtimeConnectionStatus) => void;
  maxRetries?: number;
};

/**
 * Abonniert Realtime-Änderungen für die angegebenen Tabellen und verbindet bei
 * transienten Verbindungsabbrüchen automatisch mit exponentiellem Backoff neu.
 *
 * @param params - Siehe {@link SubscribeWithRetryParams}.
 * @returns {@link RealtimeSubscriptionHandle} mit `unsubscribe()` und `reconnect()`.
 * @example
 * const {unsubscribe, reconnect} = subscribeWithRetry({
 *   client,
 *   channelName: `event:${eventId}`,
 *   bindings: [{table: "events", filter: `id=eq.${eventId}`}],
 *   onChange: () => reloadEvent(),
 *   onError: (error) => Sentry.captureException(error),
 *   onStatusChange: (status) => setConnectionStatus(status),
 * });
 * // Später: unsubscribe(); oder bei Bedarf: reconnect();
 */
export function subscribeWithRetry({
  client,
  channelName,
  bindings,
  onChange,
  onError,
  onStatusChange,
  maxRetries = DEFAULT_MAX_RETRIES,
}: SubscribeWithRetryParams): RealtimeSubscriptionHandle {
  let retryCount = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  // Beginn des aktuellen Versuchs, um eine eingefrorene Seite zu erkennen
  let attemptStartedAt = Date.now();
  let activeChannel: ReturnType<typeof client.channel> | null = null;
  let cancelled = false;
  // Nur gesetzt, nachdem onStatusChange mindestens einmal mit "reconnecting"
  // oder "failed" aufgerufen wurde — steuert, ob ein SUBSCRIBED als
  // "Erholung" gilt (dann onStatusChange("connected")) oder als stiller
  // Normalfall (dann keine Meldung, kein UI-Flackern).
  let lastReportedStatus: RealtimeConnectionStatus | null = null;
  // Beginn der aktuellen Unterbrechung und ob sie schon gemeldet wurde
  let outageStartedAt: number | null = null;
  let outageReported = false;

  /**
   * Meldet einen Fehler aus `onChange`. Vorübergehende Netzfehler (z.B. während
   * eines Reconnect-Fensters) werden verschluckt — das nächste erfolgreiche
   * Realtime-Event lädt die Daten ohnehin erneut. Alle übrigen Werte werden in
   * eine echte `Error`-Instanz normalisiert (Supabase wirft rohe Objekte, deren
   * `String()` sonst als "[object Object]" in Sentry landet).
   */
  const reportChangeError = (error: unknown) => {
    if (isTransientNetworkError(error)) return;
    onError(toError(error));
  };

  /** Ruft onChange auf und leitet synchrone wie asynchrone Fehler weiter. */
  const handleChange = () => {
    try {
      const result = onChange();
      if (result instanceof Promise) {
        result.catch(reportChangeError);
      }
    } catch (error) {
      reportChangeError(error);
    }
  };

  /**
   * Meldet eine Unterbrechung von mehr als `REPORT_AFTER_MS` einmalig an
   * Sentry (nicht über `onError`, das ist ausschliesslich für
   * onChange-Fehler reserviert; sonst würde jede Aufrufstelle das ein
   * zweites Mal melden).
   *
   * Ist der Tab im Hintergrund oder der Browser offline, ist das Scheitern
   * erwartbar (Standby, gedrosselter Tab, Funkloch) und heilt sich über die
   * `visibilitychange`-/`online`-Listener selbst — dann keine Meldung
   * (CHUCHIPIRAT-GV).
   */
  const reportLongOutage = () => {
    const visibilityState = document.visibilityState;
    const isOnline = navigator.onLine;
    if (visibilityState === "hidden" || isOnline === false) return;
    if (outageReported || outageStartedAt === null) return;
    const outageDurationMs = Date.now() - outageStartedAt;
    if (outageDurationMs < REPORT_AFTER_MS) return;

    outageReported = true;
    Sentry.captureException(
      new Error(
        `Realtime-Verbindung für ${channelName} seit über 5 Minuten unterbrochen`,
      ),
      {extra: {channelName, outageDurationMs, visibilityState, isOnline}},
    );
  };

  /**
   * Baut den Channel auf und abonniert ihn. Bei `CHANNEL_ERROR`/`TIMED_OUT`
   * wird der Channel entfernt und nach Backoff-Verzögerung erneut aufgebaut.
   */
  const connect = () => {
    if (cancelled) return;
    attemptStartedAt = Date.now();

    let channel = client.channel(channelName);
    for (const binding of bindings) {
      channel = channel.on(
        "postgres_changes",
        {
          event: binding.event ?? "*",
          schema: "public",
          table: binding.table,
          filter: binding.filter,
        },
        handleChange,
      );
    }

    channel.subscribe((status, err) => {
      if (cancelled) return;

      if (status === "SUBSCRIBED") {
        // Erfolgreich verbunden — Retry-Zähler zurücksetzen. Nur als
        // "Erholung" an die UI melden, wenn zuvor tatsächlich ein Problem
        // gemeldet wurde — der ganz normale erste Connect bleibt still.
        retryCount = 0;
        outageStartedAt = null;
        outageReported = false;
        if (lastReportedStatus !== null) {
          lastReportedStatus = null;
          onStatusChange?.("connected");
        }
        return;
      }

      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        Sentry.addBreadcrumb({
          category: "realtime",
          message: `${channelName} ${status} (Versuch ${retryCount + 1}/${maxRetries})`,
          level: "warning",
          data: {channelName, status, error: err?.message},
        });

        client.removeChannel(channel);
        activeChannel = null;
        outageStartedAt ??= Date.now();

        // Seite war eingefroren: Die Fehlversuche sagen nichts über den Server.
        // Das Retry-Budget neu beginnen, sonst bliebe die Verbindung tot,
        // wenn iOS beim Aufwachen kein visibilitychange auslöst.
        if (Date.now() - attemptStartedAt > SUSPENSION_THRESHOLD_MS) {
          retryCount = 0;
          lastReportedStatus = "reconnecting";
          onStatusChange?.("reconnecting");
          connect();
          return;
        }

        if (retryCount >= maxRetries) {
          reportLongOutage();
          if (lastReportedStatus !== "failed") {
            lastReportedStatus = "failed";
            onStatusChange?.("failed");
          }
          retryTimer = setTimeout(connect, SLOW_RETRY_DELAY_MS);
          return;
        }

        lastReportedStatus = "reconnecting";
        onStatusChange?.("reconnecting");

        // Exponentieller Backoff: 1s, 2s, 4s, 8s, 16s (gedeckelt bei 30s).
        const delay = Math.min(
          BASE_DELAY_MS * Math.pow(2, retryCount),
          MAX_DELAY_MS,
        );
        retryCount++;
        retryTimer = setTimeout(connect, delay);
      }
    });

    activeChannel = channel;
  };

  connect();

  const forceReconnect = () => {
    if (cancelled) return;

    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (activeChannel) {
      client.removeChannel(activeChannel);
      activeChannel = null;
    }

    // Sofortige, optimistische Rückmeldung — der eigentliche Connect
    // braucht noch einen Moment. Frisches Budget heisst auch: neue
    // Unterbrechung, die Zeit im Hintergrund zählt nicht mit.
    retryCount = 0;
    outageStartedAt = null;
    outageReported = false;
    lastReportedStatus = "reconnecting";
    onStatusChange?.("reconnecting");
    connect();
  };

  /**
   * Ein Tab im Hintergrund (App-Wechsel, Minimieren) oder ein Laptop im
   * Standby lässt die WebSocket-Verbindung abbrechen — der Backoff-Zyklus
   * läuft währenddessen ungebremst (oder komplett gedrosselt) weiter und ist
   * oft schon erschöpft ("failed"), bevor die Seite wieder sichtbar wird.
   * Ohne diesen Listener bliebe die Verbindung dann bis zum manuellen Klick
   * auf "Erneut versuchen" tot, obwohl das Netz längst wieder da ist —
   * genau das erzeugt CHUCHIPIRAT-GV. Nur auslösen, wenn tatsächlich ein
   * Problem vorliegt (lastReportedStatus !== null), damit ein normaler
   * Tab-Wechsel bei bestehender Verbindung keinen unnötigen Reconnect auslöst.
   */
  const onVisible = () => {
    if (document.visibilityState === "visible" && lastReportedStatus !== null) {
      forceReconnect();
    }
  };
  const onOnline = () => {
    if (lastReportedStatus !== null) {
      forceReconnect();
    }
  };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onOnline);

  return {
    unsubscribe: () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (activeChannel) {
        client.removeChannel(activeChannel);
        activeChannel = null;
      }
    },
    reconnect: forceReconnect,
  };
}
