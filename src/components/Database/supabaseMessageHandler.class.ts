import {
  SUPABASE_MESSAGES as TEXT_SUPABASE_MESSAGES,
  ERROR_SESSION_EXPIRED as TEXT_ERROR_SESSION_EXPIRED,
  ITEM_NAME_EXISTS as TEXT_ITEM_NAME_EXISTS,
  ITEM_IN_USE_TEXT as TEXT_ITEM_IN_USE_TEXT,
} from "../../constants/text";

/**
 * Übersetzt Fehlermeldungen von Supabase (Auth und Postgres/PostgREST) ins Deutsche.
 *
 * Supabase-Fehler werden anhand des `error.message` übersetzt,
 * da Supabase keine einheitlichen, stabilen Fehlercodes verwendet.
 * Unbekannte Meldungen werden unverändert zurückgegeben.
 */
/**
 * Muster für Supabase-Meldungen mit variablen Werten (z.B. Sekundenangabe).
 * Jeder Eintrag enthält ein Regex-Pattern und eine Übersetzungsfunktion,
 * die den extrahierten Wert in die deutsche Meldung einsetzt.
 */
const SUPABASE_MESSAGE_PATTERNS: {
  pattern: RegExp;
  translate: (match: RegExpMatchArray) => string;
}[] = [
  {
    pattern:
      /^For security purposes, you can only request this after (\d+) seconds?\.$/,
    translate: (match) =>
      `Aus Sicherheitsgründen kannst du dies erst nach ${match[1]} Sekunden erneut anfordern.`,
  },
  // Gleicher Name eines Produkts oder Materials beim Umbenennen oder
  // Umwandeln (eindeutiger Index auf normalize_name). Erkannt am Namen des
  // Index; andere eindeutige Indizes bleiben unübersetzt.
  {
    pattern:
      /^duplicate key value violates unique constraint "(products|materials)_name_normalized_key"$/,
    translate: (match) =>
      TEXT_ITEM_NAME_EXISTS(match[1] === "products" ? "product" : "material"),
  },
  // Postgres-Fehler bei Überlauf einer integer/smallint/bigint-Spalte, z.B.
  // 'value "99999999999" is out of range for type integer'. Tritt auf, wenn
  // clientseitige Validierung fehlt oder umgangen wird.
  {
    pattern:
      /^value "(-?\d+)" is out of range for type (integer|smallint|bigint)\.?$/,
    translate: () =>
      "Die eingegebene Zahl ist zu gross oder zu klein für dieses Feld. Bitte gib einen anderen Wert ein.",
  },
  // Produkt oder Material, das ein Rezept, ein Menüplan oder eine Liste noch
  // verwendet. Der Löschen-Dialog verhindert das schon; die DB-Meldung kommt
  // nur, wenn jemand den Eintrag inzwischen verwendet hat.
  {
    pattern:
      /^update or delete on table "(products|materials)" violates foreign key constraint "[^"]+" on table "[^"]+"\.?$/,
    translate: (match) =>
      TEXT_ITEM_IN_USE_TEXT(match[1] === "products" ? "product" : "material"),
  },
  // Postgres-Fehler beim Löschen eines Datensatzes, der noch per ON DELETE
  // RESTRICT referenziert wird, zum Beispiel 'update or delete on table
  // "recipes" violates foreign key constraint
  // "event_menue_recipes_recipe_id_fkey" on table "event_menue_recipes"'.
  // Produkte und Materialien fängt der
  // Eintrag oben ab; hier bleiben Rezepte, die ein Menüplan noch verwendet.
  {
    pattern:
      /^update or delete on table "[^"]+" violates foreign key constraint "[^"]+" on table "[^"]+"\.?$/,
    translate: () =>
      "Dieses Element kann nicht gelöscht werden, da es noch in einem Menüplan verwendet wird.",
  },
  // RLS-Verletzung ("new row violates row-level security policy for table
  // ...") in einer authentifizierten Client-App bedeutet praktisch immer:
  // Sitzung fehlt/abgelaufen (Policies prüfen nur auth.uid() IS NOT NULL).
  // Tabellenname ist variabel, daher Pattern statt exaktem Match.
  {
    pattern: /row-level security policy/i,
    translate: () => TEXT_ERROR_SESSION_EXPIRED,
  },
];

class SupabaseMessageHandler {
  /**
   * Übersetzt eine Supabase-Fehlermeldung ins Deutsche.
   * Prüft zuerst exakte Übereinstimmungen, dann Muster mit variablen Werten.
   * Gibt die originale Meldung zurück, falls keine Übersetzung existiert.
   *
   * @param error - Fehlerobjekt mit `message`
   * @returns Deutsche Fehlermeldung oder das englische Original
   * @example
   * SupabaseMessageHandler.translateMessage({message: "Invalid login credentials"})
   * // "Ungültige Anmeldedaten."
   */
  static translateMessage(error: {message: string}): string {
    // 1. Exakte Übereinstimmung
    const exact = TEXT_SUPABASE_MESSAGES[error.message];
    if (exact) return exact;

    // 2. Pattern-basierte Übersetzung (variable Werte)
    for (const {pattern, translate} of SUPABASE_MESSAGE_PATTERNS) {
      const match = error.message.match(pattern);
      if (match) return translate(match);
    }

    return error.message;
  }
}

export default SupabaseMessageHandler;
