-- =============================================================================
-- Neue Funktionalität: Namen von Produkten und Materialien sind eindeutig
--
-- Eindeutig nach normalize_name(name): Gross-/Kleinschreibung, Umlaute,
-- Satzzeichen und Leerzeichen zählen nicht («Curry Mild» = «Curry, mild»).
-- Je Liste ein Index; ein Produkt und ein Material dürfen gleich heissen.
-- Deaktivierte Einträge zählen mit: Ihr Name soll beim Anlegen weiter auf den
-- deaktivierten Eintrag und seinen Ersatz führen, nicht auf einen zweiten.
--
-- Die Prüfung in der App sieht nur die Liste, die beim Laden aktuell war.
-- Legen zwei Köch:innen gleichzeitig «Zimt» an, verhindert erst der Index die
-- Dublette; die App zeigt dann «gibt es schon» statt eines Fehlers.
--
-- Bestehende Dubletten lassen den Index scheitern. Darum bricht die Migration
-- vorher mit der Liste ab; Admins führen die Einträge mit «Zusammenführen»
-- zusammen und spielen die Migration danach erneut ein.
-- =============================================================================

-- ── Vorprüfung: bestehende Dubletten auflisten ───────────────────────────────
DO $$
DECLARE
  collisions text;
BEGIN
  SELECT string_agg(item_type || ': ' || names, E'\n' ORDER BY item_type, names)
    INTO collisions
    FROM (
      SELECT 'Produkt' AS item_type,
             string_agg(name, ' | ' ORDER BY name) AS names
        FROM public.products
        GROUP BY public.normalize_name(name)
        HAVING COUNT(*) > 1
      UNION ALL
      SELECT 'Material', string_agg(name, ' | ' ORDER BY name)
        FROM public.materials
        GROUP BY public.normalize_name(name)
        HAVING COUNT(*) > 1
    ) duplicates;

  IF collisions IS NOT NULL THEN
    RAISE EXCEPTION 'Gleiche Namen zuerst zusammenführen:%', E'\n' || collisions;
  END IF;
END
$$;

-- ── Eindeutige Indizes ───────────────────────────────────────────────────────
-- Der Name des Index steht in der Fehlermeldung; die App erkennt daran den
-- Fall «gibt es schon» (SupabaseMessageHandler).
CREATE UNIQUE INDEX products_name_normalized_key
  ON public.products (public.normalize_name(name));

CREATE UNIQUE INDEX materials_name_normalized_key
  ON public.materials (public.normalize_name(name));
