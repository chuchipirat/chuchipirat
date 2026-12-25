/**
 * Prüft, ob die SQL-Funktion `normalize_name()` für jeden Fall aus
 * `NORMALIZATION_CASES` dasselbe liefert wie `normalizeName` in TypeScript.
 *
 * Beide Seiten müssen gleich normalisieren, sonst behandelt ein eindeutiger
 * Index in der DB zwei Namen anders als die App. Vitest prüft die TS-Seite mit
 * derselben Liste; dieses Skript erzeugt die Prüfung für die SQL-Seite.
 *
 * Gibt ein SQL-Skript auf stdout aus. Es liest nur und bricht beim ersten
 * Unterschied mit einer Liste aller abweichenden Fälle ab; sonst steht am
 * Ende «normalize_name: alle N Fälle gleich».
 *
 * Braucht Node ≥ 22.18 (lädt die TS-Datei direkt, ohne Build).
 *
 * @example
 * # Gegen die lokale Test-DB, Migration schon angewendet
 * node supabase/scripts/check_normalize_name.mjs \
 *   | docker exec -i supabase-db-test psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q
 *
 * # Zusammen mit einer noch nicht angewendeten Migration, ohne sie zu behalten
 * { echo 'BEGIN;'; cat supabase/migrations/<datei>.sql; \
 *   node supabase/scripts/check_normalize_name.mjs; echo 'ROLLBACK;'; } \
 *   | docker exec -i supabase-db-test psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q
 */
import process from "node:process";
import {NORMALIZATION_CASES} from "../../src/components/Product/Matching/__mocks__/normalizationCases.mock.ts";

// Dollar-Quoting übernimmt Tabs, Zeilenumbrüche und kombinierende Zeichen
// unverändert; ein Fall darf das Trennzeichen darum selbst nicht enthalten.
const QUOTE_TAG = "$case$";

/**
 * Setzt einen Text als SQL-Literal in Dollar-Quoting.
 *
 * @param {string} text Text, genau so, wie er geprüft werden soll.
 * @returns {string} SQL-Literal, z.B. `$case$Rüebli$case$`.
 * @throws {Error} Wenn der Text das Trennzeichen enthält.
 * @example
 * toSqlLiteral("Zimt") // "$case$Zimt$case$"
 */
const toSqlLiteral = (text) => {
  if (text.includes(QUOTE_TAG)) {
    throw new Error(`Fall enthält ${QUOTE_TAG}: ${JSON.stringify(text)}`);
  }
  return `${QUOTE_TAG}${text}${QUOTE_TAG}`;
};

// Bricht psql beim ersten Fehler ab, schliesst es die Pipe, während hier noch
// geschrieben wird. Den Folgefehler EPIPE still übergehen, sonst verdeckt
// eine lange Node-Fehlermeldung das eigentliche «ERROR:» von psql.
process.stdout.on("error", (error) => {
  if (error.code !== "EPIPE") throw error;
});

const caseRows = NORMALIZATION_CASES.map(
  ([input, expected]) => `(${toSqlLiteral(input)}, ${toSqlLiteral(expected)})`,
).join(",\n    ");

process.stdout.write(`DO $check$
DECLARE
  mismatches text;
BEGIN
  SELECT string_agg(format('%L → %L, erwartet %L', input, public.normalize_name(input), expected), E'\\n')
    INTO mismatches
  FROM (VALUES
    ${caseRows}
  ) AS normalization_case (input, expected)
  WHERE public.normalize_name(input) IS DISTINCT FROM expected;

  IF mismatches IS NOT NULL THEN
    RAISE EXCEPTION E'normalize_name weicht von normalizeName ab:\\n%', mismatches;
  END IF;

  -- Ohne IMMUTABLE lässt Postgres die Funktion in keinem Index zu
  IF (SELECT provolatile FROM pg_proc WHERE oid = 'public.normalize_name(text)'::regprocedure) <> 'i' THEN
    RAISE EXCEPTION 'normalize_name ist nicht IMMUTABLE';
  END IF;

  IF public.normalize_name(NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'normalize_name(NULL) liefert nicht NULL (STRICT fehlt?)';
  END IF;

  RAISE NOTICE 'normalize_name: alle % Fälle gleich', ${NORMALIZATION_CASES.length};
END $check$;
`);
