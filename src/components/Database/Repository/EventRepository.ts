/**
 * EventRepository — Repository für Events (Kopfdaten, Köche, Zeitscheiben).
 *
 * Verwaltet die Tabellen `events`, `event_cooks` und `event_dates`.
 * Ersetzt die Firebase-Methoden in event.class.ts.
 *
 * @example
 * const event = await repo.getEvent('abc-123');
 * const events = await repo.getAllEventsForUser();
 */
import {SupabaseClient} from "@supabase/supabase-js";
import {BaseRepository} from "./BaseRepository";
import {
  STORAGE_OBJECT_PROPERTY,
  StorageObjectProperty,
} from "../../Shared/sessionStorageHandler.class";
import {AuthUser} from "../../Session/authUser.class";
import {Event,Cook, EventDate} from "../../Event/Event/event.class";
import {parseLocalDate, formatLocalDate} from "../../../utils/dateUtils";
import {isUuid} from "../../../utils/uuid";
import {
  subscribeWithRetry,
  RealtimeConnectionStatus,
  RealtimeSubscriptionHandle,
} from "./realtimeSubscription";

/* =====================================================================
// DB-Zeilenstrukturen (snake_case, entspricht den Postgres-Spalten)
// ===================================================================== */

/**
 * Datenbank-Zeilentyp für die events-Tabelle.
 */
export interface EventRow {
  [key: string]: unknown;
  id: string;
  firebase_uid: string | null;
  name: string;
  motto: string;
  location: string;
  picture_src: string;
  created_at: string;
  created_by: string | null;
  updated_at: string;
  updated_by: string | null;
}

/**
 * Datenbank-Zeilentyp für die event_cooks-Tabelle.
 */
export interface EventCookRow {
  [key: string]: unknown;
  id: string;
  firebase_uid: string | null;
  event_id: string;
  user_id: string;
  created_at: string;
  created_by: string | null;
  updated_at: string;
  updated_by: string | null;
}

/**
 * Datenbank-Zeilentyp für die event_dates-Tabelle.
 */
export interface EventDateRow {
  [key: string]: unknown;
  id: string;
  firebase_uid: string | null;
  event_id: string;
  sort_order: number;
  date_from: string;
  date_to: string;
  created_at: string;
  created_by: string | null;
  updated_at: string;
  updated_by: string | null;
}

/* =====================================================================
// Domain-Modelle (camelCase, werden in der App verwendet)
// ===================================================================== */

/**
 * Koch/Teammitglied eines Events mit öffentlichen Profildaten.
 *
 * @param uid - Eindeutige ID des Cook-Eintrags (event_cooks.id)
 * @param userId - Supabase Auth UUID des Benutzers
 * @param displayName - Anzeigename des Kochs (aus users-Tabelle)
 * @param motto - Motto des Kochs (aus users-Tabelle)
 * @param pictureSrc - Profilbild-URL des Kochs (aus users-Tabelle)
 */
export interface EventCookDomain {
  uid: string;
  userId: string;
  displayName: string;
  motto: string;
  pictureSrc: string;
}

/**
 * Zeitscheibe eines Events (von–bis).
 *
 * @param uid - Eindeutige ID der Zeitscheibe
 * @param sortOrder - Reihenfolge der Zeitscheibe
 * @param dateFrom - Startdatum
 * @param dateTo - Enddatum
 */
export interface EventDateDomain {
  uid: string;
  sortOrder: number;
  dateFrom: Date;
  dateTo: Date;
}

/**
 * Domain-Modell für ein Event (Kopfdaten + Köche + Zeitscheiben).
 *
 * @param uid - Eindeutige ID (events.id)
 * @param name - Name des Events
 * @param motto - Motto des Events
 * @param location - Veranstaltungsort
 * @param pictureSrc - URL des Event-Bilds
 * @param cooks - Köche/Teammitglieder des Events
 * @param dates - Zeitscheiben des Events
 * @param createdAt - Erstellungszeitpunkt
 * @param createdBy - Auth-UUID des Erstellers (null bei Migration ohne JWT)
 * @param updatedAt - Zeitpunkt der letzten Änderung
 * @param updatedBy - Auth-UUID des letzten Bearbeiters
 */
export interface EventDomain {
  uid: string;
  name: string;
  motto: string;
  location: string;
  pictureSrc: string;
  cooks: EventCookDomain[];
  dates: EventDateDomain[];
  createdAt: Date;
  createdBy: string | null;
  updatedAt: Date;
  updatedBy: string | null;
}

/* =====================================================================
// EventRepository
// ===================================================================== */

/**
 * Repository für Events inklusive Köche und Zeitscheiben.
 *
 * Lädt `event_cooks` und `event_dates` immer zusammen mit dem Event
 * (keine lazy-loading). Für Echtzeit-Updates steht `subscribeToEvent()`
 * zur Verfügung.
 */
export class EventRepository extends BaseRepository<EventDomain, EventRow> {
  tableName = "events";

  constructor(client?: SupabaseClient) {
    super(client);
  }

  /* =====================================================================
  // Cache-Konfiguration — Events nicht cachen (Realtime)
  // ===================================================================== */
  /**
   * Gibt die Cache-Konfiguration zurück.
   * Events werden nicht gecacht, da sie via Realtime aktuell gehalten werden.
   */
  getCacheConfig(): StorageObjectProperty {
    return STORAGE_OBJECT_PROPERTY.EVENT;
  }

  /* =====================================================================
  // Domain → DB-Zeile Mapping
  // ===================================================================== */
  /**
   * Konvertiert ein EventDomain-Objekt in eine Postgres-Zeile.
   *
   * @param domain - Das Domain-Objekt (camelCase)
   * @returns Partielle DB-Zeile (snake_case)
   */
  toRow(domain: EventDomain): Partial<EventRow> {
    return {
      name: domain.name,
      motto: domain.motto,
      location: domain.location,
      picture_src: domain.pictureSrc ?? "",
    };
  }

  /* =====================================================================
  // DB-Zeile → Domain Mapping (nur Kopfdaten)
  // ===================================================================== */
  /**
   * Konvertiert eine Postgres-Zeile in ein EventDomain-Objekt (nur Kopfdaten).
   * Köche und Zeitscheiben werden NICHT in dieser Methode geladen.
   *
   * @param row - Die DB-Zeile (snake_case)
   * @returns Domain-Objekt ohne cooks/dates
   */
  toDomain(row: EventRow): EventDomain {
    return {
      uid: row.id,
      name: row.name,
      motto: row.motto,
      location: row.location,
      pictureSrc: row.picture_src,
      cooks: [],
      dates: [],
      createdAt: row.created_at ? new Date(row.created_at) : new Date(0),
      createdBy: row.created_by ?? null,
      updatedAt: row.updated_at ? new Date(row.updated_at) : new Date(0),
      updatedBy: row.updated_by ?? null,
    };
  }

  /* =====================================================================
  // Hilfsmethoden: Cook-Zeilen und Date-Zeilen konvertieren
  // ===================================================================== */
  /**
   * Konvertiert eine event_cooks-Zeile in ein EventCookDomain-Objekt.
   *
   * @param row - Die DB-Zeile
   * @returns EventCookDomain
   */
  private cookRowToDomain(row: EventCookRow): EventCookDomain {
    return {
      uid: row.id,
      userId: row.user_id,
      displayName: "",
      motto: "",
      pictureSrc: "",
    };
  }

  /**
   * Konvertiert eine Zeile aus get_event_cook_profiles() RPC in ein EventCookDomain.
   *
   * @param row - Die RPC-Ergebniszeile
   * @returns EventCookDomain mit Profildaten
   */
  private cookProfileRowToDomain(row: {
    id: string;
    user_id: string;
    display_name: string;
    motto: string;
    picture_src: string;
  }): EventCookDomain {
    return {
      uid: row.id,
      userId: row.user_id,
      displayName: row.display_name ?? "",
      motto: row.motto ?? "",
      pictureSrc: row.picture_src ?? "",
    };
  }

  /**
   * Konvertiert eine event_dates-Zeile in ein EventDateDomain-Objekt.
   *
   * @param row - Die DB-Zeile
   * @returns EventDateDomain
   */
  private dateRowToDomain(row: EventDateRow): EventDateDomain {
    return {
      uid: row.id,
      sortOrder: row.sort_order,
      dateFrom: parseLocalDate(row.date_from),
      dateTo: parseLocalDate(row.date_to),
    };
  }

  /* =====================================================================
  // Vollständiges Event laden (Kopfdaten + Köche + Zeitscheiben)
  // ===================================================================== */
  /**
   * Lädt ein einzelnes Event inklusive Köche und Zeitscheiben.
   *
   * @param eventId - Die ID des Events
   * @returns Das vollständige EventDomain oder null, falls nicht gefunden
   */
  async getEvent(eventId: string): Promise<EventDomain | null> {
    // Aus einem veralteten Link/Cache kann eine Firebase-UID durchsickern
    // (z.B. CHUCHIPIRAT-BF: /event/5btHRZmxzTAVJOWPXRmH). Eine ungültige ID
    // an .eq() würde Postgres "invalid input syntax for type uuid" (22P02)
    // werfen statt "nicht gefunden" zurückzugeben.
    if (!isUuid(eventId)) {
      return null;
    }

    // Event-Kopfdaten, Köche (mit Profil via RPC) und Zeitscheiben parallel laden
    const [eventResult, cooksResult, datesResult] = await Promise.all([
      this.client.from("events").select("*").eq("id", eventId).single(),
      this.client.rpc("get_event_cook_profiles", {p_event_id: eventId}),
      this.client.from("event_dates").select("*").eq("event_id", eventId).order("sort_order"),
    ]);

    if (eventResult.error) {
      if (eventResult.error.code === "PGRST116") return null;
      throw eventResult.error;
    }
    if (cooksResult.error) throw cooksResult.error;
    if (datesResult.error) throw datesResult.error;

    const eventDomain = this.toDomain(eventResult.data as EventRow);
    eventDomain.cooks = (cooksResult.data ?? []).map((row: any) =>
      this.cookProfileRowToDomain(row),
    );
    eventDomain.dates = ((datesResult.data ?? []) as EventDateRow[]).map((row) =>
      this.dateRowToDomain(row),
    );

    return eventDomain;
  }

  /* =====================================================================
  // Alle Events laden (Admin-Übersicht)
  // ===================================================================== */
  /**
   * Anzahl Zeilen pro Seite beim seitenweisen Laden der Event-Übersicht.
   * Entspricht dem PostgREST-Limit `db-max-rows` (siehe supabase/config.toml),
   * das pro Request serverseitig hart durchgesetzt wird.
   */
  private static readonly SHORT_PAGE_SIZE = 1000;

  /**
   * Lädt eine einzelne Seite der Event-Übersicht via Range-Pagination.
   *
   * @param from - Erste Zeilennummer der Seite (0-basiert)
   * @returns Zeilen dieser Seite (inkl. event_cooks/event_dates-JOINs)
   */
  private async fetchEventsShortPage(from: number) {
    const {data, error} = await this.client
      .from("events")
      .select("*, event_cooks(user_id), event_dates(id, sort_order, date_from, date_to)")
      .order("created_at", {ascending: false})
      .range(from, from + EventRepository.SHORT_PAGE_SIZE - 1);

    if (error) throw error;
    return data ?? [];
  }

  /**
   * Lädt alle Events mit Köche-Anzahl und Zeitscheiben (für die Admin-Übersicht).
   * RLS-geschützt: nur Admins sehen alle Events (via is_admin() Policy).
   *
   * Lädt seitenweise via `.range()`, da PostgREST pro Request maximal
   * `db-max-rows` Zeilen zurückgibt (aktuell 1000) — ohne Pagination würden
   * Events oberhalb dieser Grenze stillschweigend fehlen.
   *
   * @returns Array aller Events inkl. Köche-Anzahl und Zeitscheiben
   */
  async getAllEventsShort(): Promise<EventDomain[]> {
    const rows: Awaited<ReturnType<typeof this.fetchEventsShortPage>> = [];
    let from = 0;
    let page: typeof rows;

    do {
      page = await this.fetchEventsShortPage(from);
      rows.push(...page);
      from += EventRepository.SHORT_PAGE_SIZE;
    } while (page.length === EventRepository.SHORT_PAGE_SIZE);

    return rows.map((row) => {
      const event = this.toDomain(row as EventRow);
      // Köche: nur Anzahl relevant, userId wird für die Zählung gebraucht
      const cookRows = (row as any).event_cooks as EventCookRow[] | undefined;
      event.cooks = (cookRows ?? []).map((cookRow) => this.cookRowToDomain(cookRow));
      // Zeitscheiben laden
      const dateRows = (row as any).event_dates as EventDateRow[] | undefined;
      event.dates = (dateRows ?? []).map((dateRow) => this.dateRowToDomain(dateRow));
      return event;
    });
  }

  /* =====================================================================
  // Alle Events des angemeldeten Benutzers laden
  // ===================================================================== */
  /**
   * Lädt alle Events, bei denen ein Benutzer als Koch eingetragen ist.
   * Ohne Parameter wird der angemeldete Benutzer verwendet. Mit userId
   * können Admins die Anlässe eines beliebigen Benutzers laden (RLS
   * steuert den Zugriff via is_admin() Policy).
   *
   * @param userId - Optionale Supabase Auth UUID. Falls nicht angegeben,
   *                 wird die ID des angemeldeten Benutzers verwendet.
   * @returns Array aller Events des Benutzers inkl. Zeitscheiben
   */
  async getAllEventsForUser(userId?: string): Promise<EventDomain[]> {
    // Falls keine userId übergeben, die des aktuell angemeldeten Benutzers verwenden
    const effectiveUserId = userId
      ?? (await this.client.auth.getUser()).data.user?.id
      ?? "";

    // auth.getUser() kann kurz nach dem Login (Token-Refresh noch nicht
    // abgeschlossen) transient keinen User liefern; ausserdem kann aus einem
    // veralteten Cache eine Firebase-UID durchsickern. Beides würde eine
    // ungültige ID an .eq() geben und Postgres wirft "invalid input syntax
    // for type uuid" (22P02) statt ein leeres Ergebnis zurückzugeben.
    if (!isUuid(effectiveUserId)) {
      return [];
    }

    const {data, error} = await this.client
      .from("events")
      .select("*, event_cooks!inner(user_id), event_dates(id, sort_order, date_from, date_to)")
      .eq("event_cooks.user_id", effectiveUserId)
      .order("name");

    if (error) throw error;

    return (data ?? []).map((row) => {
      const event = this.toDomain(row as EventRow);
      const dateRows = (row as any).event_dates as EventDateRow[] | undefined;
      event.dates = (dateRows ?? []).map((dateRow) => this.dateRowToDomain(dateRow));
      return event;
    });
  }

  /* =====================================================================
  // Event erstellen
  // ===================================================================== */
  /**
   * Erstellt ein neues Event und gibt das vollständige Domain-Objekt zurück.
   * Fügt keine Köche oder Zeitscheiben ein — dies geschieht via addCook() / saveDates().
   *
   * @param eventData - Die Event-Daten (uid wird ignoriert)
   * @param authUser - Der angemeldete Benutzer (für Audit-Zwecke)
   * @returns Das neu erstellte EventDomain mit generierter uid
   */
  async createEvent(
    eventData: Omit<EventDomain, "uid" | "cooks" | "dates" | "createdAt" | "createdBy" | "updatedAt" | "updatedBy">,
    authUser: AuthUser,
  ): Promise<EventDomain> {
    const {value} = await this.insert({
      value: {
        ...eventData,
        uid: "",
        cooks: [],
        dates: [],
        createdAt: new Date(),
        createdBy: null,
        updatedAt: new Date(),
        updatedBy: null,
      },
      authUser,
    });
    return value;
  }

  /* =====================================================================
  // Event aktualisieren
  // ===================================================================== */
  /**
   * Aktualisiert die Kopfdaten eines Events (name, motto, location, pictureSrc).
   * Köche und Zeitscheiben werden separat verwaltet.
   *
   * @param eventData - Das aktualisierte Event
   * @param authUser - Der angemeldete Benutzer (für Audit-Zwecke)
   * @returns Das aktualisierte EventDomain
   */
  async updateEvent(
    eventData: EventDomain,
    authUser: AuthUser,
  ): Promise<EventDomain> {
    return this.update({id: eventData.uid, value: eventData, authUser});
  }

  /* =====================================================================
  // Event löschen
  // ===================================================================== */
  /**
   * Löscht ein Event und alle zugehörigen Kind-Datensätze (via CASCADE).
   *
   * @param eventId - Die ID des zu löschenden Events
   */
  async deleteEvent(eventId: string): Promise<void> {
    return this.remove(eventId);
  }

  /* =====================================================================
  // Koch hinzufügen
  // ===================================================================== */
  /**
   * Fügt einen Benutzer als Koch zu einem Event hinzu.
   *
   * @param eventId - Die ID des Events
   * @param userId - Die Supabase Auth UUID des neuen Kochs
   * @param authUser - Der angemeldete Benutzer (für Audit-Zwecke)
   * @returns Der neu erstellte EventCookDomain-Eintrag
   */
  async addCook(
    eventId: string,
    userId: string,
    _authUser: AuthUser,
  ): Promise<EventCookDomain> {
    const {data, error} = await this.client
      .from("event_cooks")
      .insert({event_id: eventId, user_id: userId})
      .select()
      .single();

    if (error) throw error;
    return this.cookRowToDomain(data as EventCookRow);
  }

  /* =====================================================================
  // Koch entfernen
  // ===================================================================== */
  /**
   * Entfernt einen Koch-Eintrag anhand der Cook-ID (event_cooks.id).
   *
   * @param cookId - Die ID des event_cooks-Eintrags
   */
  async removeCook(cookId: string): Promise<void> {
    const {error} = await this.client.from("event_cooks").delete().eq("id", cookId);
    if (error) throw error;
  }

  /* =====================================================================
  // Zeitscheiben speichern (via RPC)
  // ===================================================================== */
  /**
   * Ersetzt alle Zeitscheiben eines Events durch die übergebene Liste.
   *
   * Löschen und Einfügen laufen in der RPC-Funktion `save_event_dates` in einer
   * Transaktion: Scheitert das Speichern, bleiben die bisherigen Zeitscheiben
   * erhalten. Die Reihenfolge der Liste bestimmt `sort_order`; eine leere Liste
   * lehnt die Datenbank ab.
   *
   * @param eventId - Die ID des Events
   * @param dates - Die neuen Zeitscheiben, mindestens eine
   * @param _authUser - Der angemeldete Benutzer (ungenutzt, die Datenbank kennt ihn)
   * @throws PostgrestError bei Datenbankfehlern, leerer Liste oder fehlender Berechtigung.
   *
   * @example
   * await repo.saveDates("evt-1", [
   *   {sortOrder: 0, dateFrom: parseLocalDate("2027-07-10"), dateTo: parseLocalDate("2027-07-17")},
   * ], authUser);
   */
  async saveDates(
    eventId: string,
    dates: Omit<EventDateDomain, "uid">[],
    _authUser: AuthUser,
  ): Promise<void> {
    const {error} = await this.client.rpc("save_event_dates", {
      p_event_id: eventId,
      p_dates: dates.map((dateEntry) => ({
        date_from: formatLocalDate(dateEntry.dateFrom),
        date_to: formatLocalDate(dateEntry.dateTo),
      })),
    });
    if (error) throw error;
  }

  /* =====================================================================
  // Event kopieren (via RPC)
  // ===================================================================== */
  /**
   * Kopiert ein Event atomar via die serverseitige RPC-Funktion `copy_event`.
   *
   * Erstellt eine vollständige Kopie inkl. Menüplan, Gruppenconfig und
   * optional Kochcrew und Rezeptvarianten.
   *
   * @param sourceEventId ID des Quell-Events.
   * @param newEvent Kopfdaten und Zeitscheiben für das neue Event.
   * @param options Optionen (Kochcrew übernehmen, Varianten kopieren).
   * @returns Die ID des neu erstellten Events.
   * @throws PostgrestError bei Datenbankfehlern oder fehlender Berechtigung.
   *
   * @example
   * const newId = await repo.copyEvent("abc-123", {
   *   name: "Kopie von Sommerlager",
   *   motto: "",
   *   location: "",
   *   dates: [{ date_from: "2026-08-01", date_to: "2026-08-05" }],
   * }, { copy_cooks: false, copy_variants: false });
   */
  async copyEvent(
    sourceEventId: string,
    newEvent: {
      name: string;
      motto: string;
      location: string;
      dates: {date_from: string; date_to: string}[];
    },
    options: {
      copy_cooks: boolean;
      copy_variants: boolean;
    },
  ): Promise<string> {
    const {data, error} = await this.client.rpc("copy_event", {
      p_source_event_id: sourceEventId,
      p_new_event: newEvent,
      p_options: options,
    });
    if (error) throw error;
    return data as string;
  }

  /* =====================================================================
  // Echtzeit-Abonnement für ein Event
  // ===================================================================== */
  /**
   * Abonniert Echtzeit-Änderungen an einem Event (Kopfdaten, Köche, Zeitscheiben).
   * Bei jeder Änderung an einer der drei Tabellen wird onData mit dem
   * vollständigen EventDomain aufgerufen.
   *
   * @param eventId - Die ID des Events
   * @param onData - Callback bei Datenänderung
   * @param onError - Callback bei Fehler in onData/Reload
   * @param onStatusChange - Optionaler Callback bei Verbindungsstatus-Wechseln
   * @returns {@link RealtimeSubscriptionHandle} mit `unsubscribe()`/`reconnect()`
   */
  subscribeToEvent(
    eventId: string,
    onData: (eventData: EventDomain) => void,
    onError: (error: Error) => void,
    onStatusChange?: (status: RealtimeConnectionStatus) => void,
  ): RealtimeSubscriptionHandle {
    // Ein einziger Channel für alle 3 Event-Tabellen — spart Realtime-Connections
    return subscribeWithRetry({
      client: this.client,
      channelName: `event:${eventId}`,
      bindings: [
        {table: "events", filter: `id=eq.${eventId}`},
        {table: "event_cooks", filter: `event_id=eq.${eventId}`},
        {table: "event_dates", filter: `event_id=eq.${eventId}`},
      ],
      onChange: async () => {
        const updated = await this.getEvent(eventId);
        if (updated) onData(updated);
      },
      onError,
      onStatusChange,
    });
  }

  /* =====================================================================
  // UI-ready Methoden — konvertieren Domain ↔ Event-Klasse direkt
  // ===================================================================== */

  /**
   * Konvertiert ein EventDomain in eine Event-Klasseninstanz (UI-Format).
   *
   * Köche werden nur mit der userId gemappt — die öffentlichen Profildaten
   * müssen separat geladen werden. Enthält eine leere Datumszeile am Ende
   * für die UI-Bearbeitung.
   *
   * @param domain - Das EventDomain-Objekt
   * @returns Eine befüllte Event-Instanz
   */
  eventDomainToUi(domain: EventDomain): Event {
    const event = new Event();

    event.uid = domain.uid;
    event.name = domain.name;
    event.motto = domain.motto;
    event.location = domain.location;
    event.pictureSrc = domain.pictureSrc;

    // Köche: Profildaten werden via get_event_cook_profiles() geladen
    event.cooks = domain.cooks.map(
      (cookDomain: EventCookDomain): Cook => ({
        uid: cookDomain.userId,
        displayName: cookDomain.displayName,
        motto: cookDomain.motto,
        pictureSrc: cookDomain.pictureSrc,
      }),
    );

    // Zeitscheiben: sortOrder wird als index * 10 gespeichert
    event.dates = domain.dates.map(
      (dateDomain: EventDateDomain): EventDate => ({
        uid: dateDomain.uid,
        pos: dateDomain.sortOrder / 10,
        from: dateDomain.dateFrom,
        to: dateDomain.dateTo,
      }),
    );

    // Leere Datumszeile anhängen (UI braucht immer eine neue Zeile zum Bearbeiten)
    const emptyDate = Event.createDateEntry();
    emptyDate.pos = event.dates.length + 1;
    event.dates.push(emptyDate);

    // Audit-Felder
    event.created = {
      date: domain.createdAt,
      fromUid: domain.createdBy ?? "",
      fromDisplayName: "",
    };
    event.lastChange = {
      date: domain.updatedAt,
      fromUid: domain.updatedBy ?? "",
      fromDisplayName: "",
    };

    // Berechtigte Benutzer aus den Köchen extrahieren
    event.authUsers = domain.cooks.map((c) => c.userId);

    // maxDate aus den Zeitscheiben berechnen
    if (event.dates.length > 0) {
      event.maxDate = event.dates.reduce((maxDate, currentDate) => {
        return currentDate.to > maxDate.to ? currentDate : maxDate;
      }, event.dates[0]).to;
      event.maxDate = new Date(event.maxDate.getTime());
      event.maxDate.setHours(0, 0, 0, 0);
    }

    // Anzahl Tage berechnen
    event.numberOfDays = Event.defineEventDuration(event.dates);

    return event;
  }

  /**
   * Konvertiert eine Event-Klasseninstanz in ein EventDomain für die DB.
   *
   * Köche und Zeitscheiben werden als leere Arrays gesetzt, da diese über
   * separate Repository-Methoden (addCook/removeCook, saveDates) verwaltet werden.
   *
   * @param event - Die Event-Klasseninstanz
   * @returns Ein EventDomain für das Repository
   */
  eventUiToDomain(event: Event): EventDomain {
    return {
      uid: event.uid,
      name: event.name,
      motto: event.motto,
      location: event.location,
      pictureSrc: event.pictureSrc,
      cooks: [],
      dates: [],
      createdAt: event.created.date,
      createdBy: event.created.fromUid || null,
      updatedAt: event.lastChange.date,
      updatedBy: event.lastChange.fromUid || null,
    };
  }

  /**
   * Konvertiert Event-Zeitscheiben in das Domain-Format für saveDates().
   *
   * Filtert leere Datumszeilen heraus und konvertiert die Position
   * in sortOrder (pos × 10).
   *
   * @param dates - Array der Event-Zeitscheiben aus der Klassenstruktur
   * @returns Array der Domain-Zeitscheiben ohne uid
   */
  eventDatesToDateDomains(dates: EventDate[]): Omit<EventDateDomain, "uid">[] {
    return Event.deleteEmptyDates(dates).map((date) => ({
      sortOrder: date.pos * 10,
      dateFrom: date.from,
      dateTo: date.to,
    }));
  }
}

/* =====================================================================
// Hilfsfunktion: spätestes Enddatum eines Events ermitteln
// ===================================================================== */
/**
 * Ermittelt das späteste Enddatum (dateTo) aller Zeitscheiben eines Events.
 * Wird verwendet, um Events in «bevorstehend» und «vergangen» aufzuteilen.
 *
 * @param event - Das Event mit Zeitscheiben
 * @returns Das späteste dateTo oder new Date(0), falls keine Zeitscheiben vorhanden
 *
 * @example
 * const max = getMaxDate(event);
 * if (max > new Date()) { /* zukünftig *\/ }
 */
export function getMaxDate(event: EventDomain): Date {
  if (event.dates.length === 0) return new Date(0);
  return event.dates.reduce(
    (max, d) => (d.dateTo > max ? d.dateTo : max),
    event.dates[0].dateTo,
  );
}

/**
 * Ermittelt die früheste noch bevorstehende Zeitscheibe eines Events.
 *
 * Ein Event kann mehrere Zeitscheiben haben (z.B. zwei Lagerwochenenden mit
 * einer Pause dazwischen). Bereits vollständig abgelaufene Zeitscheiben
 * (dateTo < referenceDate) werden zuerst herausgefiltert, bevor die früheste
 * verbleibende Zeitscheibe bestimmt wird — so wird eine bereits
 * vorbeigegangene erste Zeitscheibe nicht fälschlich zurückgegeben, wenn
 * eine spätere Zeitscheibe noch bevorsteht.
 *
 * @example
 * // Zeitscheibe A: 01.–03.03. (bereits vorbei), Zeitscheibe B: 15.–17.03. (bevorstehend)
 * // referenceDate = 10.03. → gibt Zeitscheibe B zurück, nicht A.
 *
 * @param event - Das Event mit Zeitscheiben
 * @param referenceDate - Referenzdatum für "bevorstehend" (Default: jetzt)
 * @returns Die früheste noch bevorstehende Zeitscheibe, oder null falls keine Zeitscheiben vorhanden
 */
export function getNearestUpcomingDateSlice(
  event: EventDomain,
  referenceDate: Date = new Date(),
): EventDateDomain | null {
  // Auf Tagesbeginn normalisieren: dateFrom/dateTo sind als Mitternacht
  // geparst — ein Vergleich mit der vollen aktuellen Uhrzeit würde eine
  // heute endende Zeitscheibe bereits kurz nach Mitternacht als "vorbei"
  // einstufen.
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);

  const upcoming = event.dates.filter((d) => d.dateTo >= today);
  const source = upcoming.length > 0 ? upcoming : event.dates;
  if (source.length === 0) return null;
  return source.reduce(
    (min, d) => (d.dateFrom < min.dateFrom ? d : min),
    source[0],
  );
}

/**
 * Ermittelt das früheste noch bevorstehende Startdatum (dateFrom) eines Events.
 * Dünner Wrapper um {@link getNearestUpcomingDateSlice}.
 *
 * @param event - Das Event mit Zeitscheiben
 * @param referenceDate - Referenzdatum für "bevorstehend" (Default: jetzt)
 * @returns Das früheste noch bevorstehende dateFrom, oder null falls keine Zeitscheiben vorhanden
 */
export function getNearestUpcomingStartDate(
  event: EventDomain,
  referenceDate: Date = new Date(),
): Date | null {
  return getNearestUpcomingDateSlice(event, referenceDate)?.dateFrom ?? null;
}

/**
 * Lebenszyklus-Status eines Events relativ zu "heute".
 *
 * - "upcoming": heute liegt vor oder zwischen den Zeitscheiben des Events.
 * - "ongoing": heute liegt innerhalb einer Zeitscheibe des Events.
 */
export type EventLifecycleStatus = "upcoming" | "ongoing";

/**
 * Ermittelt, ob "heute" innerhalb einer der Zeitscheiben eines Events liegt.
 *
 * Ein Event mit mehreren Zeitscheiben (z.B. zwei Lagerwochenenden mit Pause
 * dazwischen) gilt nur als "ongoing", wenn heute in EINER der Scheiben liegt
 * — in der Pause dazwischen gilt es weiterhin als "upcoming" (Countdown zur
 * nächsten Scheibe), nicht als "ongoing".
 *
 * @param event - Das Event mit Zeitscheiben.
 * @param today - Referenzdatum (Default: jetzt).
 * @returns "ongoing" wenn heute in einer Zeitscheibe liegt, sonst "upcoming".
 * @example
 * getEventLifecycleStatus(event) // "ongoing" wenn das Lager heute läuft
 */
export function getEventLifecycleStatus(
  event: EventDomain,
  today: Date = new Date(),
): EventLifecycleStatus {
  // Auf Tagesbeginn normalisieren — siehe getNearestUpcomingDateSlice().
  const referenceDay = new Date(today);
  referenceDay.setHours(0, 0, 0, 0);

  const isOngoing = event.dates.some(
    (d) => d.dateFrom <= referenceDay && referenceDay <= d.dateTo,
  );
  return isOngoing ? "ongoing" : "upcoming";
}

/**
 * Liefert die aktuell laufende Zeitscheibe eines Events, falls "heute"
 * innerhalb einer Zeitscheibe liegt.
 *
 * @param event - Das Event mit Zeitscheiben.
 * @param today - Referenzdatum (Default: jetzt).
 * @returns Die laufende Zeitscheibe, oder null falls keine Zeitscheibe heute läuft.
 */
export function getActiveDateSlice(
  event: EventDomain,
  today: Date = new Date(),
): EventDateDomain | null {
  // Auf Tagesbeginn normalisieren — siehe getNearestUpcomingDateSlice().
  const referenceDay = new Date(today);
  referenceDay.setHours(0, 0, 0, 0);

  return (
    event.dates.find(
      (d) => d.dateFrom <= referenceDay && referenceDay <= d.dateTo,
    ) ?? null
  );
}
