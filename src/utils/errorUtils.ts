/**
 * Hilfsfunktionen für die Fehlerbehandlung.
 *
 * Die Data-Access-Schicht (Supabase/PostgREST) wirft im Fehlerfall nicht immer
 * echte `Error`-Instanzen: Bei Netzwerkfehlern liefert `@supabase/postgrest-js`
 * ein einfaches Objekt der Form `{code, details, hint, message}` zurück, das
 * anschliessend unverändert weitergeworfen wird. Sentry kann solche Objekte
 * nicht sauber gruppieren ("Object captured as exception with keys ...").
 *
 * Diese Funktionen helfen, vorübergehende Netzfehler zu erkennen (und damit
 * aus dem Monitoring herauszuhalten) sowie beliebige geworfene Werte in echte
 * `Error`-Instanzen zu normalisieren.
 */
import * as Sentry from "@sentry/react";

/**
 * Nachrichten-Fragmente, die auf einen vorübergehenden Netzwerk-/Offline-Fehler
 * hindeuten. Bewusst case-insensitive und als Teilstring-Match, da Browser und
 * Fetch-Implementierungen unterschiedliche Wortlaute verwenden.
 */
const TRANSIENT_NETWORK_ERROR_PATTERNS: readonly RegExp[] = [
  /failed to fetch/i,
  /networkerror/i,
  /network request failed/i,
  /load failed/i,
  /err_network/i,
  /err_internet_disconnected/i,
  /err_connection/i,
  /the internet connection appears to be offline/i,
];

/**
 * Prüft, ob ein Wert objektartig ist (nicht `null`, kein Array, kein primitiver Typ).
 *
 * @param value - Der zu prüfende Wert.
 * @returns `true`, wenn der Wert ein Objekt mit String-Schlüsseln ist.
 */
function isRecordLike(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Extrahiert alle für die Fehlerklassifikation relevanten Textfragmente aus
 * einem geworfenen Wert.
 *
 * Bei `Error`-Instanzen wird `message` verwendet. Bei objektartigen Werten
 * (z.B. Supabase-Fehlerobjekten) zusätzlich `details`, da der eigentliche
 * `TypeError`-Text dort abgelegt wird.
 *
 * @param error - Der geworfene Wert.
 * @returns Zusammengeführter Text zur Mustererkennung (ggf. leerer String).
 */
function extractErrorText(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (isRecordLike(error)) {
    const parts: string[] = [];
    if (typeof error.message === "string") parts.push(error.message);
    if (typeof error.details === "string") parts.push(error.details);
    return parts.join(" ");
  }
  return "";
}

/**
 * Erkennt vorübergehende Netzwerk-/Offline-Fehler.
 *
 * Solche Fehler entstehen typischerweise, wenn ein Mobilgerät im Lager kurz
 * die Verbindung verliert. Sie sind erwartbar, nicht behebbar und sollen daher
 * **nicht** an Sentry gemeldet werden (Rausch-Vermeidung).
 *
 * @param error - Der geworfene Wert (Error, Supabase-Fehlerobjekt, String, ...).
 * @returns `true`, wenn es sich um einen vorübergehenden Netzfehler handelt.
 * @example
 * try {
 *   await repo.getSettings();
 * } catch (error) {
 *   if (isTransientNetworkError(error)) return; // still schlucken
 *   Sentry.captureException(toError(error));
 * }
 */
export function isTransientNetworkError(error: unknown): boolean {
  // Gerät explizit offline → jeder Fehler in diesem Fenster ist vorübergehend.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }

  const text = extractErrorText(error);
  if (!text) return false;

  return TRANSIENT_NETWORK_ERROR_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Erkennt eine Postgres-RLS-Verletzung (`42501` / "row-level security policy").
 *
 * In einer authentifizierten Client-App bedeutet das in der Praxis, dass die
 * Supabase-Sitzung fehlt oder abgelaufen ist — die betroffenen INSERT-Policies
 * (z.B. `events_insert`) prüfen lediglich `auth.uid() IS NOT NULL`. Solche
 * Fehler sind ein Nutzer-Hinweis ("bitte neu anmelden"), kein Code-Bug.
 *
 * @param error - Der geworfene Wert.
 * @returns `true`, wenn es sich um eine RLS-/Berechtigungs-Verletzung handelt.
 */
export function isRlsViolationError(error: unknown): boolean {
  if (isRecordLike(error) && error.code === "42501") return true;
  return /row-level security policy/i.test(extractErrorText(error));
}

/**
 * Erkennt einen abgelaufenen Supabase-JWT (`PGRST301` / "JWT expired") oder
 * einen, der laut PostgREST «in der Zukunft» ausgestellt wurde
 * ("JWT issued at future").
 *
 * Tritt auf, wenn ein API-Aufruf mit einem bereits abgelaufenen Access-Token
 * ausgeführt wird — z.B. nach längerer Inaktivität (Laptop im Standby, Tab im
 * Hintergrund) kurz bevor der `auth-js`-Client automatisch neu auffrischt.
 * «Issued at future» trifft den ersten Aufruf direkt nach dem Auffrischen beim
 * Seitenaufruf; die Serverzeit ist synchron, der nächste Aufruf klappt.
 * Erwartetes, selbstheilendes Verhalten (der nächste Aufruf nutzt ein
 * aufgefrischtes Token) — kein Code-Bug, daher kein Sentry-Report.
 *
 * @param error - Der geworfene Wert.
 * @returns `true`, wenn es sich um einen abgelaufenen JWT handelt.
 */
export function isJwtExpiredError(error: unknown): boolean {
  if (isRecordLike(error) && error.code === "PGRST301") return true;
  return /jwt expired|jwt issued at future/i.test(extractErrorText(error));
}

/**
 * Erkennt falsche Anmeldedaten (Supabase `invalid_credentials` /
 * "Invalid login credentials"). Ein Eingabefehler der Person, kein Bug: wird
 * angezeigt, aber nicht an Sentry gemeldet.
 *
 * @param error - Der geworfene Wert.
 * @returns `true` bei falscher E-Mail-Adresse oder falschem Passwort.
 * @example
 * isInvalidCredentialsError(new Error("Invalid login credentials")) // true
 */
export function isInvalidCredentialsError(error: unknown): boolean {
  if (isRecordLike(error) && error.code === "invalid_credentials") return true;
  return /invalid login credentials/i.test(extractErrorText(error));
}

/**
 * Erkennt den Supabase-Auth-Fehler, wenn sich jemand mit einer Adresse
 * registriert, für die schon ein Account besteht.
 *
 * Das ist eine Nutzereingabe, kein Code-Bug: Die Registrierung zeigt dafür
 * die übersetzte Meldung (siehe `mappings.ts`), Sentry braucht ihn nicht.
 *
 * @param error - Der geworfene Wert.
 * @returns `true`, wenn die Adresse bereits registriert ist.
 * @example
 * isUserAlreadyRegisteredError({code: "user_already_exists"}) // true
 */
export function isUserAlreadyRegisteredError(error: unknown): boolean {
  if (isRecordLike(error) && error.code === "user_already_exists") return true;
  return /user already registered/i.test(extractErrorText(error));
}

/**
 * Nachrichten-Fragmente eines fehlgeschlagenen dynamischen Chunk-Imports
 * (`import()` von `React.lazy`). Jeder Browser formuliert das anders.
 */
export const CHUNK_LOAD_ERROR_PATTERNS: readonly RegExp[] = [
  /importing a module script failed/i, // Safari
  /failed to fetch dynamically imported module/i, // Chrome/Edge
  /error loading dynamically imported module/i, // Firefox
];

/**
 * Erkennt einen fehlgeschlagenen dynamischen Chunk-Import (`React.lazy`).
 *
 * Tritt typischerweise auf, wenn ein Tab nach einem neuen Deployment offen
 * bleibt: Der alte, im Browser geladene `index.html` verweist noch auf
 * JS-Chunk-Dateien mit Content-Hash, die auf dem Server durch das neue
 * Deployment bereits ersetzt/gelöscht wurden. Ein einmaliges Neuladen der
 * Seite holt die aktuelle Version — kein Code-Bug, daher kein Sentry-Report.
 *
 * @param error - Der geworfene Wert.
 * @returns `true`, wenn es sich um einen fehlgeschlagenen Chunk-Import handelt.
 */
export function isChunkLoadError(error: unknown): boolean {
  const text = extractErrorText(error);
  if (!text) return false;
  return CHUNK_LOAD_ERROR_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Erkennt eine Postgres-FK-Verletzung (`23503`) — z.B. der Versuch, ein
 * Produkt/Material/Rezept zu löschen, das noch per `ON DELETE RESTRICT` in
 * einem Menüplan referenziert wird. Die Where-Used-Prüfung vor dem Löschen
 * warnt zwar bereits, verhindert die Aktion aber nicht — die DB-Constraint
 * ist die eigentliche Absicherung. Erwartetes, vom Datenmodell korrekt
 * verhindertes Verhalten (Nutzer-Hinweis via
 * {@link SupabaseMessageHandler.translateMessage}), kein Code-Bug.
 *
 * @param error - Der geworfene Wert.
 * @returns `true`, wenn es sich um eine FK-Verletzung handelt.
 */
export function isForeignKeyViolationError(error: unknown): boolean {
  if (isRecordLike(error) && error.code === "23503") return true;
  return /violates foreign key constraint/i.test(extractErrorText(error));
}

/**
 * Erkennt die Verletzung eines bestimmten Fremdschlüssels.
 *
 * Beim gemeinsamen Arbeiten löscht eine Köch*in manchmal einen Datensatz
 * (Budget, Liste), während eine andere noch etwas dafür speichert. Die
 * Datenbank lehnt das mit 23503 auf genau diesem Fremdschlüssel ab. Der
 * Name grenzt den erwartbaren Fall von anderen, echten FK-Fehlern ab.
 *
 * @param error - Der geworfene Wert.
 * @param constraintName - Name des Fremdschlüssels, zum Beispiel
 *   `event_expenses_budget_id_fkey`.
 * @returns `true`, wenn genau dieser Fremdschlüssel verletzt wurde.
 * @example
 * isForeignKeyViolationOn(error, "event_expenses_budget_id_fkey") // true
 */
export function isForeignKeyViolationOn(
  error: unknown,
  constraintName: string,
): boolean {
  return (
    isForeignKeyViolationError(error) &&
    extractErrorText(error).includes(constraintName)
  );
}

/**
 * Erkennt eine Verletzung eines eindeutigen Index (Postgres `23505`), zum
 * Beispiel einen Produktnamen, den es schon gibt.
 *
 * Bei Namen von Produkten und Materialien erwartetes Verhalten: Zwei Personen
 * legen gleichzeitig denselben Namen an, die DB nimmt nur den ersten. Ein
 * Nutzer-Hinweis, kein Code-Bug, darum nicht an Sentry melden.
 *
 * @param error - Der geworfene Wert.
 * @returns `true`, wenn der Fehler eine Verletzung der Eindeutigkeit ist.
 * @example
 * isUniqueViolationError({code: "23505", message: "duplicate key …"}) // true
 */
export function isUniqueViolationError(error: unknown): boolean {
  if (isRecordLike(error) && error.code === "23505") return true;
  return /duplicate key value violates unique constraint/i.test(
    extractErrorText(error),
  );
}

/**
 * Erkennt Fehler, die daher rühren, dass ein DB-Aufruf ohne gültige
 * Supabase-Sitzung ausgeführt wurde:
 * - `42501` — „permission denied for … / row-level security policy" (fehlender
 *   GRANT bzw. RLS-Verletzung, weil die Rolle `anon` statt `authenticated` ist)
 * - `PGRST301` — abgelaufener JWT
 *
 * Typisch, wenn ein `[authUser]`-abhängiger Hintergrund-Fetch feuert, während
 * die Sitzung gerade wegfällt (Sign-out, abgelaufener Cache auf `/signin`).
 * Erwartetes, selbstheilendes Verhalten — dem Nutzer ggf. als Hinweis zeigen,
 * aber nicht an Sentry melden.
 *
 * @param error - Der geworfene Wert.
 * @returns `true`, wenn der Fehler eine fehlende/abgelaufene Sitzung ist.
 */
export function isMissingSessionError(error: unknown): boolean {
  return isRlsViolationError(error) || isJwtExpiredError(error);
}

/**
 * Normalisiert einen beliebigen geworfenen Wert in eine echte `Error`-Instanz.
 *
 * `Error`-Instanzen werden unverändert zurückgegeben. Objektartige Werte (z.B.
 * Supabase-Fehlerobjekte) werden in einen `Error` verpackt, dessen `message`
 * übernommen wird; das Originalobjekt bleibt über `cause` erhalten (nützlich für
 * `code`/`hint`/`details` im Sentry-Kontext). Enthält das Objekt einen nicht
 * leeren `code`, wird `name` auf `"SupabaseError"` gesetzt, damit Sentry sinnvoll
 * gruppiert.
 *
 * @param value - Der zu normalisierende Wert.
 * @returns Eine `Error`-Instanz.
 * @example
 * toError({code: "23505", message: "duplicate key"}) // Error: duplicate key (name: "SupabaseError")
 * toError("kaputt") // Error: kaputt
 */
export function toError(value: unknown): Error {
  if (value instanceof Error) return value;

  if (isRecordLike(value)) {
    const message =
      typeof value.message === "string" && value.message
        ? value.message
        : "Unbekannter Fehler (Objekt ohne message)";
    const error = new Error(message, {cause: value});
    if (typeof value.code === "string" && value.code) {
      error.name = "SupabaseError";
    }
    return error;
  }

  if (typeof value === "string" && value) return new Error(value);

  return new Error("Unbekannter Fehler");
}

/**
 * Meldet einen Fehler an Sentry — ausser vorübergehenden Netzfehlern und
 * fehlenden/abgelaufenen Sitzungen, die erwartbar sind und sich selbst heilen.
 *
 * Fasst das an vielen Stellen wiederholte Muster
 * `if (!isTransientNetworkError(e) && !isMissingSessionError(e)) Sentry.captureException(...)`
 * zusammen und normalisiert den Wert via {@link toError}, damit Sentry
 * Supabase-Fehlerobjekte sinnvoll gruppiert.
 *
 * @param error - Der geworfene Wert.
 * @param extra - Optionaler Zusatzkontext für das Sentry-Event.
 * @example
 * .catch((error) =>
 *   captureUnexpectedError(error, {context: "Kommentare laden fehlgeschlagen"}),
 * );
 */
export function captureUnexpectedError(
  error: unknown,
  extra?: Record<string, unknown>,
): void {
  if (isTransientNetworkError(error) || isMissingSessionError(error)) return;
  Sentry.captureException(toError(error), extra ? {extra} : undefined);
}

/**
 * Felder eines Supabase-/PostgREST-Fehlers, die Zeileninhalte enthalten können
 * (z.B. `details: "Failing row contains (…, <IBAN>, …)"` bei verletztem CHECK
 * oder `"Key (email)=(…) already exists."` bei verletztem UNIQUE).
 */
const ROW_DATA_ERROR_FIELDS = ["details", "hint"] as const;

/** Ersatzwert für entfernte Felder — zeigt in Sentry, dass etwas da war. */
const REDACTED = "[entfernt]";

/**
 * Entfernt Zeileninhalte aus einem als einfaches Objekt geworfenen
 * Supabase-Fehler, bevor das Event an Sentry geht.
 *
 * Die Repositories werfen den PostgREST-Fehler unverändert weiter (kein
 * `Error`, sondern `{code, details, hint, message}`). Sentry hängt solche
 * Objekte vollständig als `extra.__serialized__` ans Event — inklusive
 * `details`, das bei Constraint-Verletzungen die ganze Zeile enthält.
 * `code` und `message` bleiben erhalten, sie reichen zum Debuggen.
 *
 * @param event - Das Sentry-Event (wird direkt angepasst).
 * @returns Dasselbe Event ohne Zeileninhalte.
 * @example
 * Sentry.init({beforeSend: redactSupabaseErrorDetails});
 */
export function redactSupabaseErrorDetails<
  T extends {extra?: Record<string, unknown>},
>(event: T): T {
  const serialized = event.extra?.__serialized__;
  if (!isRecordLike(serialized)) return event;

  ROW_DATA_ERROR_FIELDS.forEach((field) => {
    if (serialized[field]) serialized[field] = REDACTED;
  });
  return event;
}
