-- =============================================================================
-- Neue Funktionalität: Auswertung der Produkterkennung
--
-- Drei Funktionen über die beiden Protokolle aus Epic 1 und Epic 6:
--
--   - get_item_creation_stats(p_from): Anlegen-Vorgänge seit p_from (NULL =
--     alle), gezählt je Regelversion, Liste, Herkunft (Admin-Seite oder
--     übrige App), Entscheid, Hinweis-Arten, «später zusammengeführt» und
--     «später gelöscht».
--     Die App rechnet daraus Kennzahlen und Tabellen. Gezählt wird in der DB,
--     weil die Hinweise pro Zeile 1–2 kB jsonb sind; die App lädt so nur
--     wenige hundert Gruppen statt tausender Zeilen.
--   - get_item_log_sizes(): Zeilen und Speicher der beiden Protokolle (F7:
--     die Zeilen bleiben unbegrenzt, die Grösse soll sichtbar sein).
--   - anonymize_item_logs(p_cutoff): entfernt den Personenbezug (created_by)
--     älterer Zeilen beider Protokolle. Datenschutzerklärung 4.4 verspricht
--     das nach zwei Jahren; der Aufräum-Job ruft die Funktion wöchentlich auf.
--
-- Beide get-Funktionen liefern ein jsonb statt Zeilen: PostgREST gibt
-- höchstens 1000 Zeilen zurück, ein einzelner Wert ist davon nicht betroffen.
-- =============================================================================

-- ── Anlegen-Vorgänge zählen ──────────────────────────────────────────────────
-- SECURITY INVOKER: Die SELECT-Policy des Protokolls (nur Admins) gilt weiter.
-- Die ausdrückliche Prüfung macht aus «keine Zeilen» eine klare Ablehnung,
-- sonst sähe eine Person ohne Recht eine leere, scheinbar gültige Auswertung.
CREATE FUNCTION public.get_item_creation_stats(p_from timestamptz DEFAULT NULL)
  RETURNS jsonb
  LANGUAGE plpgsql STABLE
  SET search_path TO ''
AS $$
DECLARE
  result jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Nur Admins dürfen die Auswertung lesen'
      USING ERRCODE = '42501';
  END IF;

  WITH facts AS (
    SELECT
      log.rules_version,
      log.item_type,
      log.origin IN ('products_admin', 'materials_admin') AS is_admin_origin,
      log.decision,
      -- Jede Art einmal pro Vorgang, sortiert: gleiche Mengen bilden eine Gruppe
      ARRAY(
        SELECT DISTINCT hint ->> 'kind'
        FROM jsonb_array_elements(log.hints) AS hint
        ORDER BY 1
      ) AS hint_kinds,
      -- Neu angelegt und später in einen anderen Eintrag zusammengeführt: eine
      -- Dublette, die die Hinweise nicht verhindert haben. Verglichen wird über
      -- den Namen, weil die Ergebnis-ID beim Zusammenführen auf NULL fällt.
      (
        log.decision = 'created'
        AND EXISTS (
          SELECT 1
          FROM public.item_decision_logs decision_log
          WHERE decision_log.event = 'merged'
            AND decision_log.item_type = log.item_type
            AND decision_log.created_at > log.created_at
            AND public.normalize_name(decision_log.item_name)
              = public.normalize_name(log.result_name)
        )
      ) AS later_merged,
      -- Neu angelegt, und das Ergebnis gibt es nicht mehr: Beim Löschen (und
      -- beim Zusammenführen) setzt der Fremdschlüssel die ID auf NULL, der
      -- Name bleibt. Gelöscht heisst darum: weg, aber nicht zusammengeführt.
      (
        log.decision = 'created'
        AND num_nonnulls(log.result_product_id, log.result_material_id) = 0
      ) AS result_gone
    FROM public.item_creation_logs log
    WHERE p_from IS NULL OR log.created_at >= p_from
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(grouped) ORDER BY grouped.rules_version), '[]'::jsonb)
  INTO result
  FROM (
    SELECT rules_version, item_type, is_admin_origin, decision, hint_kinds,
           later_merged, result_gone AND NOT later_merged AS later_deleted,
           COUNT(*) AS log_count
    FROM facts
    GROUP BY rules_version, item_type, is_admin_origin, decision, hint_kinds,
             later_merged, later_deleted
  ) grouped;

  RETURN result;
END;
$$;

-- ── Grösse der Protokolle ────────────────────────────────────────────────────
-- SECURITY DEFINER, weil die Admin-Rolle die Grösse sonst nicht für beide
-- Tabellen lesen kann; die Prüfung auf Admin steht darum als erste Zeile.
CREATE FUNCTION public.get_item_log_sizes()
  RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path TO ''
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Nur Admins dürfen die Grösse der Protokolle lesen'
      USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_array(
    jsonb_build_object(
      'table_name', 'item_creation_logs',
      'row_count', (SELECT COUNT(*) FROM public.item_creation_logs),
      'total_bytes', pg_total_relation_size('public.item_creation_logs')
    ),
    jsonb_build_object(
      'table_name', 'item_decision_logs',
      'row_count', (SELECT COUNT(*) FROM public.item_decision_logs),
      'total_bytes', pg_total_relation_size('public.item_decision_logs')
    )
  );
END;
$$;

-- ── Personenbezug entfernen ──────────────────────────────────────────────────
-- Nur der Aufräum-Job (service_role) darf das: Die Protokolle sind sonst für
-- niemanden änderbar. Namen bleiben, sie sind kein Personendatum (F7).
CREATE FUNCTION public.anonymize_item_logs(p_cutoff timestamptz)
  RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO ''
AS $$
DECLARE
  creation_count integer;
  decision_count integer;
BEGIN
  UPDATE public.item_creation_logs
    SET created_by = NULL
    WHERE created_at < p_cutoff AND created_by IS NOT NULL;
  GET DIAGNOSTICS creation_count = ROW_COUNT;

  UPDATE public.item_decision_logs
    SET created_by = NULL
    WHERE created_at < p_cutoff AND created_by IS NOT NULL;
  GET DIAGNOSTICS decision_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'item_creation_logs', creation_count,
    'item_decision_logs', decision_count
  );
END;
$$;

-- ── Rechte ───────────────────────────────────────────────────────────────────
-- Funktionen sind in Postgres standardmässig für PUBLIC ausführbar
REVOKE ALL ON FUNCTION public.get_item_creation_stats(timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_item_log_sizes() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.anonymize_item_logs(timestamptz) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_item_creation_stats(timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_item_log_sizes() TO authenticated;
GRANT EXECUTE ON FUNCTION public.anonymize_item_logs(timestamptz) TO service_role;
