-- =============================================================================
-- Neue Funktionalität: Wortliste und eindeutige Synonyme für den Abgleich von
-- Produkt- und Materialnamen
--
-- Die Abgleich-Logik der App braucht Wortlisten (Detail-Wörter wie «gemahlen»,
-- Eigenschaften wie «vegan», Marken, Kein-Produkt-Wörter, Füllwörter) und
-- Synonyme. Beides liegt hier in der DB, damit Admins und Community-Leader es
-- ohne Release pflegen können. Lesen dürfen alle Angemeldeten, weil der
-- Produkt-Dialog jeder Köchin die Listen braucht.
--
-- normalize_name() bringt einen Namen in die Vergleichsform der App (klein,
-- Umlaute ausgeschrieben, ohne Akzente und Satzzeichen). Die eindeutigen
-- Indizes laufen über diese Form: «Plant Based» und «plant-based» sind
-- dasselbe Wort, «Rüebli/Karotten» und «karotten/RÜEBLI» dasselbe Paar.
--
-- normalize_name() MUSS genau dasselbe liefern wie normalizeName() in
-- src/components/Product/Matching/normalizeName.ts, sonst behandelt der Index
-- zwei Namen anders als die App. Prüfen mit
-- supabase/scripts/check_normalize_name.mjs (dieselben Fälle wie in Jest).
-- Wer die Funktion später ändert, muss beide Indizes neu aufbauen (REINDEX)
-- und die Prüfung erneut laufen lassen.
--
-- Bestehende Synonyme werden vor dem neuen Index bereinigt: Paare, die nach
-- der Normalisierung doppelt sind, behalten nur die älteste Zeile; Paare mit
-- zweimal demselben Namen fallen weg. Bei der Gelegenheit bekommt
-- product_synonyms dieselben engen Rechte wie die neue Tabelle (kein TRUNCATE
-- für anon/authenticated, Einfügen nur unter eigener created_by).
-- =============================================================================

CREATE TYPE public.product_name_word_kind AS ENUM ('detail', 'property', 'brand', 'not_a_product', 'filler');

CREATE TYPE public.product_name_property AS ENUM ('vegan', 'vegetarian', 'lactose_free', 'gluten_free');

CREATE FUNCTION public.normalize_name(input text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
    SET search_path TO ''
AS $$
    SELECT
        trim(
            regexp_replace(
                regexp_replace(
                    normalize(
                        replace(
                            replace(
                                replace(
                                    replace(
                                        lower(
                                            normalize(input, NFC)
                                        ), 'ä', 'ae'
                                    ), 'ö', 'oe'
                                ), 'ü', 'ue'
                            ), 'ß', 'ss'
                        ), NFD
                    ), '[\u0300-\u036f]', '', 'g'
                ), '[^a-z0-9]+', ' ', 'g'
            )
        );
$$;

CREATE TABLE public.product_name_words (
    id text DEFAULT gen_random_uuid()::text NOT NULL,
    word text NOT NULL,
    kind public.product_name_word_kind NOT NULL,
    property public.product_name_property,
    generic_term text,
    created_at timestamptz DEFAULT now() NOT NULL,
    created_by uuid DEFAULT auth.uid(),
    updated_at timestamptz DEFAULT now() NOT NULL,
    updated_by uuid DEFAULT auth.uid(),

    CONSTRAINT product_name_words_pkey PRIMARY KEY (id),
    CONSTRAINT product_name_words_word_check CHECK (LENGTH(trim(word)) BETWEEN 1 AND 100 AND public.normalize_name(word) <> ''),
    CONSTRAINT product_name_words_property_check CHECK ((kind = 'property') = (property IS NOT NULL)),
    CONSTRAINT product_name_words_generic_term_check CHECK (generic_term IS NULL OR ( kind = 'brand' AND char_length(btrim(generic_term)) BETWEEN 1 AND 100 ) ),
    CONSTRAINT product_name_words_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT product_name_words_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users (id) ON DELETE SET NULL
);

ALTER TABLE public.product_name_words ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX product_name_words_normalized_word_key ON public.product_name_words (public.normalize_name(word));

CREATE TRIGGER trg_product_name_words_updated_at BEFORE UPDATE ON public.product_name_words
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER trg_product_name_words_updated_by BEFORE INSERT OR UPDATE ON public.product_name_words
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_by();

CREATE POLICY "product_name_words_select" ON public.product_name_words FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "product_name_words_insert" ON public.product_name_words FOR INSERT TO authenticated
  WITH CHECK ((created_by = (SELECT auth.uid())) AND (is_admin() OR is_community_leader()));

CREATE POLICY "product_name_words_update" ON public.product_name_words FOR UPDATE TO authenticated
  USING (is_admin() OR is_community_leader()) WITH CHECK (is_admin() OR is_community_leader());

CREATE POLICY "product_name_words_delete" ON public.product_name_words FOR DELETE TO authenticated
  USING (is_admin() OR is_community_leader());

REVOKE ALL ON public.product_name_words FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_name_words TO authenticated;

-- ── Synonyme: unabhängig von Reihenfolge und Schreibweise eindeutig ────────

-- Zuerst bereinigen, sonst scheitern CHECK und Index unten an bestehenden
-- Zeilen. Paare mit zweimal demselben Namen sagen nichts aus.
DELETE FROM public.product_synonyms
WHERE public.normalize_name(name_a) = public.normalize_name(name_b);

-- Von mehreren Zeilen für dasselbe Paar bleibt die älteste. Bei gleichem
-- Zeitpunkt entscheidet die id, damit genau eine Zeile übrig bleibt.
DELETE FROM public.product_synonyms AS synonym
USING public.product_synonyms AS older
WHERE
    least(public.normalize_name(synonym.name_a), public.normalize_name(synonym.name_b))
    = least(public.normalize_name(older.name_a), public.normalize_name(older.name_b))
    AND greatest(public.normalize_name(synonym.name_a), public.normalize_name(synonym.name_b))
    = greatest(public.normalize_name(older.name_a), public.normalize_name(older.name_b))
    AND (older.created_at, older.id) < (synonym.created_at, synonym.id);

-- Die alte Einschränkung hing an Reihenfolge und Schreibweise
ALTER TABLE public.product_synonyms DROP CONSTRAINT product_synonyms_name_a_name_b_key;

ALTER TABLE public.product_synonyms ADD CONSTRAINT product_synonyms_names_check CHECK (
    public.normalize_name(name_a) <> ''
    AND public.normalize_name(name_b) <> ''
    -- Gleiche Grenze wie bei der Wortliste
    AND char_length(btrim(name_a)) <= 100
    AND char_length(btrim(name_b)) <= 100
    AND public.normalize_name(name_a) <> public.normalize_name(name_b)
);

-- least/greatest sortieren die beiden Namen, damit «Rüebli/Karotten» und
-- «Karotten/Rüebli» denselben Schlüssel ergeben
CREATE UNIQUE INDEX product_synonyms_normalized_pair_key ON public.product_synonyms (
    least(public.normalize_name(name_a), public.normalize_name(name_b)),
    greatest(public.normalize_name(name_a), public.normalize_name(name_b))
);

-- Einfügen nur unter eigener created_by, wie bei der Wortliste
DROP POLICY "product_synonyms_insert" ON public.product_synonyms;
CREATE POLICY "product_synonyms_insert" ON public.product_synonyms FOR INSERT TO authenticated
  WITH CHECK ((created_by = (SELECT auth.uid())) AND (is_admin() OR is_community_leader()));

-- Kein TRUNCATE und kein Zugriff für anon mehr
REVOKE ALL ON public.product_synonyms FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_synonyms TO authenticated;
