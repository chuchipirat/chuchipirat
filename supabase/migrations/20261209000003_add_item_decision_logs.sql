-- =============================================================================
-- Historie der Admin-Entscheide über Produkte und Materialien
--
-- Jeder Entscheid (zusammenführen, umbenennen, deaktivieren, reaktivieren, QA
-- geprüft, als verschieden bestätigt) wird als Zeile festgehalten, die nie
-- geändert oder gelöscht wird. Grundlage für die Auswertung (Epic 7) und
-- spätere KI-Vorschläge.
--
-- Geschrieben wird nur von Triggern und den Merge-Funktionen (SECURITY
-- DEFINER); Clients haben kein Schreibrecht. So fehlt kein Entscheid, egal
-- über welchen Bildschirm er kam, und er entsteht in derselben Transaktion.
--
-- Die IDs haben keinen Fremdschlüssel: Die Zeile bleibt, auch wenn der
-- Eintrag gelöscht oder zusammengeführt wird. Namen und eine Momentaufnahme
-- der alten Zeile werden mitgeschrieben.
--
-- Zusammenführen schreibt jetzt zusätzlich den Namen der Quelle als Alias des
-- Ziels und hängt Aliasse und Ersatz-Verweise der Quelle um.
-- =============================================================================

CREATE TYPE public.item_decision_event AS ENUM (
  'merged', 'renamed', 'deactivated', 'reactivated', 'qa_checked', 'confirmed_different'
);

CREATE TABLE public.item_decision_logs (
  id text DEFAULT gen_random_uuid()::text NOT NULL,
  event public.item_decision_event NOT NULL,
  item_type public.item_creation_type NOT NULL,
  item_id text NOT NULL,
  item_name text NOT NULL,
  name_before text,
  name_after text,
  target_item_id text,
  target_name text,
  deactivation_reason public.item_deactivation_reason,
  deactivation_note text,
  replacement_item_id text,
  snapshot jsonb NOT NULL,
  created_at timestamptz DEFAULT NOW() NOT NULL,
  created_by uuid DEFAULT auth.uid(),
  CONSTRAINT item_decision_logs_pkey PRIMARY KEY (id),
  CONSTRAINT item_decision_logs_created_by_fkey FOREIGN KEY (created_by)
    REFERENCES auth.users (id) ON DELETE SET NULL,
  CONSTRAINT item_decision_logs_snapshot_check CHECK (jsonb_typeof(snapshot) = 'object')
);

CREATE INDEX idx_item_decision_logs_item ON public.item_decision_logs USING btree (item_type, item_id);
CREATE INDEX idx_item_decision_logs_created_at ON public.item_decision_logs USING btree (created_at DESC);

COMMENT ON TABLE public.item_decision_logs IS
  'Historie der Admin-Entscheide über Produkte und Materialien; nur Einfügen, durch Trigger und Merge-Funktionen';

-- ── Entscheide aus Änderungen an der Zeile ───────────────────────────────────
-- Eine Änderung kann mehrere Entscheide sein (umbenennen und deaktivieren).
-- `replacement` ist je Tabelle eine andere Spalte, darum als jsonb gelesen.
CREATE FUNCTION public.log_item_decisions() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
AS $$
DECLARE
  kind public.item_creation_type :=
    CASE TG_TABLE_NAME WHEN 'products' THEN 'product' ELSE 'material' END;
  old_row jsonb := to_jsonb(OLD);
  new_row jsonb := to_jsonb(NEW);
  replacement_column text :=
    CASE TG_TABLE_NAME WHEN 'products' THEN 'replacement_product_id' ELSE 'replacement_material_id' END;
BEGIN
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    INSERT INTO public.item_decision_logs
      (event, item_type, item_id, item_name, name_before, name_after, snapshot)
    VALUES ('renamed', kind, NEW.id, NEW.name, OLD.name, NEW.name, old_row);
  END IF;

  IF OLD.usable AND NOT NEW.usable THEN
    INSERT INTO public.item_decision_logs
      (event, item_type, item_id, item_name, deactivation_reason, deactivation_note,
       replacement_item_id, snapshot)
    VALUES ('deactivated', kind, NEW.id, NEW.name, NEW.deactivation_reason,
            NEW.deactivation_note, new_row ->> replacement_column, old_row);
  END IF;

  IF NOT OLD.usable AND NEW.usable THEN
    INSERT INTO public.item_decision_logs (event, item_type, item_id, item_name, snapshot)
    VALUES ('reactivated', kind, NEW.id, NEW.name, old_row);
  END IF;

  IF NOT OLD.qa_checked AND NEW.qa_checked THEN
    INSERT INTO public.item_decision_logs (event, item_type, item_id, item_name, snapshot)
    VALUES ('qa_checked', kind, NEW.id, NEW.name, old_row);
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_products_log_decisions
  AFTER UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.log_item_decisions();

CREATE TRIGGER trg_materials_log_decisions
  AFTER UPDATE ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.log_item_decisions();

-- ── Als verschieden bestätigt ────────────────────────────────────────────────
CREATE FUNCTION public.log_duplicate_dismissal() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
AS $$
BEGIN
  INSERT INTO public.item_decision_logs
    (event, item_type, item_id, item_name, target_item_id, target_name, snapshot,
     created_at, created_by)
  SELECT 'confirmed_different', 'product', product_a.id, product_a.name,
         product_b.id, product_b.name, to_jsonb(product_a), NEW.created_at, NEW.created_by
  FROM public.products product_a, public.products product_b
  WHERE product_a.id = NEW.product_a_id AND product_b.id = NEW.product_b_id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_product_duplicate_dismissals_log
  AFTER INSERT ON public.product_duplicate_dismissals
  FOR EACH ROW EXECUTE FUNCTION public.log_duplicate_dismissal();

-- Bestehende Bestätigungen übernehmen (Issue)
INSERT INTO public.item_decision_logs
  (event, item_type, item_id, item_name, target_item_id, target_name, snapshot,
   created_at, created_by)
SELECT 'confirmed_different', 'product', product_a.id, product_a.name,
       product_b.id, product_b.name, to_jsonb(product_a), dismissal.created_at, dismissal.created_by
FROM public.product_duplicate_dismissals dismissal
JOIN public.products product_a ON product_a.id = dismissal.product_a_id
JOIN public.products product_b ON product_b.id = dismissal.product_b_id;

-- ── Zusammenführen: Historie, Alias, Verweise ────────────────────────────────
CREATE OR REPLACE FUNCTION public.merge_products(source_product_id text, target_product_id text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
AS $$
DECLARE
  affected_recipe_ingredients   INTEGER := 0;
  affected_shopping_list_items  INTEGER := 0;
  affected_menue_products       INTEGER := 0;
  affected_unit_conversions     INTEGER := 0;
  source_row public.products%ROWTYPE;
  target_row public.products%ROWTYPE;
  alias_created BOOLEAN := FALSE;
BEGIN
  -- Admins und Community Leader dürfen Produkte zusammenführen
  IF NOT (public.is_admin() OR public.is_community_leader()) THEN
    RAISE EXCEPTION 'Nur Administratoren oder Community Leader dürfen Produkte zusammenführen.';
  END IF;

  IF source_product_id IS NULL OR target_product_id IS NULL THEN
    RAISE EXCEPTION 'source_product_id und target_product_id dürfen nicht NULL sein';
  END IF;
  IF source_product_id = target_product_id THEN
    RAISE EXCEPTION 'Quell- und Zielprodukt dürfen nicht identisch sein';
  END IF;
  SELECT * INTO source_row FROM public.products WHERE id = source_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quellprodukt (%) existiert nicht', source_product_id;
  END IF;
  SELECT * INTO target_row FROM public.products WHERE id = target_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Zielprodukt (%) existiert nicht', target_product_id;
  END IF;

  INSERT INTO public.item_decision_logs
    (event, item_type, item_id, item_name, target_item_id, target_name, snapshot)
  VALUES ('merged', 'product', source_row.id, source_row.name, target_row.id,
          target_row.name, to_jsonb(source_row));

  UPDATE public.recipe_ingredients
    SET product_id = target_product_id
    WHERE product_id = source_product_id;
  GET DIAGNOSTICS affected_recipe_ingredients = ROW_COUNT;

  UPDATE public.event_shopping_list_items
    SET product_id = target_product_id
    WHERE product_id = source_product_id;
  GET DIAGNOSTICS affected_shopping_list_items = ROW_COUNT;

  UPDATE public.event_menue_products
    SET product_id = target_product_id
    WHERE product_id = source_product_id;
  GET DIAGNOSTICS affected_menue_products = ROW_COUNT;

  UPDATE public.unit_conversion_products
    SET product_id = target_product_id
    WHERE product_id = source_product_id;
  GET DIAGNOSTICS affected_unit_conversions = ROW_COUNT;

  -- Aliasse der Quelle gehören jetzt zum Ziel (sonst löschte sie die Kaskade)
  UPDATE public.item_aliases
    SET product_id = target_product_id
    WHERE product_id = source_product_id;

  -- Wer die Quelle als Ersatz nannte, nennt jetzt das Ziel; das Ziel nie sich selbst
  UPDATE public.products
    SET replacement_product_id = CASE WHEN id = target_product_id THEN NULL ELSE target_product_id END
    WHERE replacement_product_id = source_product_id;

  DELETE FROM public.products WHERE id = source_product_id;

  -- Name der Quelle als Alias des Ziels, ausser er ist gleich dem Zielnamen,
  -- einem aktiven Namen oder schon ein Alias. Erst nach dem Löschen, sonst
  -- kollidierte er mit der (noch aktiven) Quelle selbst.
  IF public.normalize_name(source_row.name) <> public.normalize_name(target_row.name)
     AND NOT EXISTS (
       SELECT 1 FROM public.products
       WHERE usable AND public.normalize_name(name) = public.normalize_name(source_row.name))
     AND NOT EXISTS (
       SELECT 1 FROM public.item_aliases
       WHERE item_type = 'product' AND name_normalized = public.normalize_name(source_row.name)) THEN
    INSERT INTO public.item_aliases (item_type, product_id, name, source)
    VALUES ('product', target_product_id, source_row.name, 'merge');
    alias_created := TRUE;
  END IF;

  RETURN jsonb_build_object(
    'recipe_ingredients',   affected_recipe_ingredients,
    'shopping_list_items',  affected_shopping_list_items,
    'menue_products',       affected_menue_products,
    'unit_conversions',     affected_unit_conversions,
    'alias_created',        alias_created
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.merge_materials(source_material_id text, target_material_id text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
AS $$
DECLARE
  affected_recipe_materials       INTEGER := 0;
  affected_material_list_items    INTEGER := 0;
  affected_menue_materials        INTEGER := 0;
  affected_shopping_list_items    INTEGER := 0;
  source_row public.materials%ROWTYPE;
  target_row public.materials%ROWTYPE;
  alias_created BOOLEAN := FALSE;
BEGIN
  -- Admins und Community Leader dürfen Materialien zusammenführen
  IF NOT (public.is_admin() OR public.is_community_leader()) THEN
    RAISE EXCEPTION 'Nur Administratoren oder Community Leader dürfen Materialien zusammenführen.';
  END IF;

  IF source_material_id IS NULL OR target_material_id IS NULL THEN
    RAISE EXCEPTION 'source_material_id und target_material_id dürfen nicht NULL sein';
  END IF;
  IF source_material_id = target_material_id THEN
    RAISE EXCEPTION 'Quell- und Zielmaterial dürfen nicht identisch sein';
  END IF;
  SELECT * INTO source_row FROM public.materials WHERE id = source_material_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quellmaterial (%) existiert nicht', source_material_id;
  END IF;
  SELECT * INTO target_row FROM public.materials WHERE id = target_material_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Zielmaterial (%) existiert nicht', target_material_id;
  END IF;

  INSERT INTO public.item_decision_logs
    (event, item_type, item_id, item_name, target_item_id, target_name, snapshot)
  VALUES ('merged', 'material', source_row.id, source_row.name, target_row.id,
          target_row.name, to_jsonb(source_row));

  UPDATE public.recipe_materials
    SET material_id = target_material_id
    WHERE material_id = source_material_id;
  GET DIAGNOSTICS affected_recipe_materials = ROW_COUNT;

  UPDATE public.event_material_list_items
    SET material_id = target_material_id
    WHERE material_id = source_material_id;
  GET DIAGNOSTICS affected_material_list_items = ROW_COUNT;

  UPDATE public.event_menue_materials
    SET material_id = target_material_id
    WHERE material_id = source_material_id;
  GET DIAGNOSTICS affected_menue_materials = ROW_COUNT;

  UPDATE public.event_shopping_list_items
    SET material_id = target_material_id
    WHERE material_id = source_material_id;
  GET DIAGNOSTICS affected_shopping_list_items = ROW_COUNT;

  UPDATE public.item_aliases
    SET material_id = target_material_id
    WHERE material_id = source_material_id;

  UPDATE public.materials
    SET replacement_material_id = CASE WHEN id = target_material_id THEN NULL ELSE target_material_id END
    WHERE replacement_material_id = source_material_id;

  DELETE FROM public.materials WHERE id = source_material_id;

  IF public.normalize_name(source_row.name) <> public.normalize_name(target_row.name)
     AND NOT EXISTS (
       SELECT 1 FROM public.materials
       WHERE usable AND public.normalize_name(name) = public.normalize_name(source_row.name))
     AND NOT EXISTS (
       SELECT 1 FROM public.item_aliases
       WHERE item_type = 'material' AND name_normalized = public.normalize_name(source_row.name)) THEN
    INSERT INTO public.item_aliases (item_type, material_id, name, source)
    VALUES ('material', target_material_id, source_row.name, 'merge');
    alias_created := TRUE;
  END IF;

  RETURN jsonb_build_object(
    'recipe_materials',       affected_recipe_materials,
    'material_list_items',    affected_material_list_items,
    'menue_materials',        affected_menue_materials,
    'shopping_list_items',    affected_shopping_list_items,
    'alias_created',          alias_created
  );
END;
$$;

-- ── RLS und Rechte ───────────────────────────────────────────────────────────
ALTER TABLE public.item_decision_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "item_decision_logs_select" ON public.item_decision_logs FOR SELECT TO authenticated
  USING (public.is_admin() OR public.is_community_leader());

-- Nur lesen: Schreiben ausschliesslich über die SECURITY-DEFINER-Funktionen oben
REVOKE ALL ON public.item_decision_logs FROM anon, authenticated;
GRANT SELECT ON public.item_decision_logs TO authenticated;
