-- =============================================================================
-- Anonymisieren entfernt die Person auch aus dem Schnappschuss
-- =============================================================================
-- `item_decision_logs.snapshot` enthält die ganze alte Zeile des Produkts oder
-- Materials, also auch `created_by` und `updated_by`. Bisher leerte
-- `anonymize_item_logs` nur die Spalte `created_by`; über den Schnappschuss
-- blieb nach zwei Jahren erkennbar, wer den Eintrag angelegt oder zuletzt
-- geändert hatte (Datenschutzerklärung, Abschnitt 4.4).
--
-- Beim Schreiben bleibt der Schnappschuss vollständig: Wer innert zwei Jahren
-- einen Eintrag von Hand wiederherstellt, braucht die ganze Zeile.
--
-- CREATE OR REPLACE behält die Rechte (nur service_role darf ausführen).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.anonymize_item_logs(p_cutoff timestamptz)
  RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO ''
AS $$
DECLARE
  creation_count integer;
  decision_count integer;
BEGIN
  -- Zweite Sicherung neben den Rechten: Ein Aufruf über die API muss vom
  -- Aufräum-Job kommen, auch falls eine spätere Migration die Rechte ausweitet.
  -- Ohne JWT (direkte DB-Verbindung) gibt es keine Rolle zu prüfen.
  IF COALESCE(auth.role(), 'service_role') <> 'service_role' THEN
    RAISE EXCEPTION 'Nur der Aufräum-Job darf Protokolle anonymisieren'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  UPDATE public.item_creation_logs
    SET created_by = NULL
    WHERE created_at < p_cutoff AND created_by IS NOT NULL;
  GET DIAGNOSTICS creation_count = ROW_COUNT;

  -- Auch schon anonymisierte Zeilen: Ihr Schnappschuss kann die Person noch
  -- enthalten (anonymisiert vor dieser Migration)
  UPDATE public.item_decision_logs
    SET
      created_by = NULL,
      snapshot = snapshot - 'created_by' - 'updated_by'
    WHERE
      created_at < p_cutoff
      AND (created_by IS NOT NULL OR snapshot ?| ARRAY['created_by', 'updated_by']);
  GET DIAGNOSTICS decision_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'item_creation_logs', creation_count,
    'item_decision_logs', decision_count
  );
END;
$$;
