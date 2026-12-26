-- =============================================================================
-- save_event_dates: Zeitscheiben eines Anlasses in einer Transaktion ersetzen
--
-- Der Client löschte bisher alle Zeitscheiben und fügte die neuen in einer
-- zweiten Anfrage ein. Brach die Verbindung dazwischen ab, blieb ein Anlass
-- ohne Zeitscheibe zurück. Hier gelingt beides oder nichts.
--
-- Bewusst ohne SECURITY DEFINER: Die Policies von event_dates gelten weiter
-- (Küchenteam des Anlasses oder Admin). Für andere löscht das DELETE nichts,
-- und das INSERT scheitert an RLS.
-- =============================================================================

CREATE FUNCTION public.save_event_dates(p_event_id text, p_dates jsonb) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public'
AS $$
BEGIN
  IF p_dates IS NULL OR jsonb_array_length(p_dates) = 0 THEN
    RAISE EXCEPTION 'Mindestens eine Zeitscheibe muss angegeben werden.';
  END IF;

  -- Gleichzeitiges Speichern desselben Anlasses nacheinander ausführen. Sonst
  -- sähe keine Transaktion die neuen Zeilen der anderen, und beide Listen
  -- blieben stehen. Die Sperre endet mit der Transaktion.
  PERFORM pg_advisory_xact_lock(hashtext(p_event_id));

  DELETE FROM event_dates
    WHERE event_id = p_event_id;

  -- date_from <= date_to prüft der Constraint event_dates_check
  INSERT INTO event_dates (event_id, sort_order, date_from, date_to)
  SELECT
    p_event_id,
    (list_position - 1) * 10,
    (elem->>'date_from')::date,
    (elem->>'date_to')::date
  FROM jsonb_array_elements(p_dates) WITH ORDINALITY AS new_dates(elem, list_position);
END;
$$;

REVOKE ALL ON FUNCTION public.save_event_dates(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_event_dates(text, jsonb) TO authenticated, service_role;
