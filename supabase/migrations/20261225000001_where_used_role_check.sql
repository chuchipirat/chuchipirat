-- =============================================================================
-- Fix: where_used nur für Admins und Community Leader
--
-- where_used(item_id, item_type) ist SECURITY DEFINER und für alle Angemeldeten
-- ausführbar, prüfte aber keine Rolle. Wer die API direkt aufrief, erhielt zu
-- jedem Produkt, Material oder Rezept die Namen privater Rezepte und Varianten
-- anderer Personen sowie Namen und IDs fremder Anlässe und Einkaufslisten.
--
-- Die App ruft die Funktion nur auf Seiten für Admins und Community Leader auf
-- (Produkte, Materialien, Zusammenführen, Verfolgungsnachweis); für sie ändert
-- sich nichts. Der Rumpf ist unverändert aus 20260401000003_functions.sql
-- übernommen, neu ist nur die Rollenprüfung am Anfang. CREATE OR REPLACE
-- behält die bestehenden Rechte (EXECUTE für authenticated).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.where_used(item_id text, item_type text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
AS $$
DECLARE
  results JSONB := '[]'::JSONB;
BEGIN
  -- Die Fundstellen nennen private Rezepte und fremde Anlässe, die RLS sonst
  -- verbirgt. SECURITY DEFINER umgeht RLS, darum prüft die Funktion die Rolle
  -- selbst (gleiche Rollen wie die Seiten, die sie aufrufen).
  IF NOT (public.is_admin() OR public.is_community_leader()) THEN
    RAISE EXCEPTION 'Nur Administratoren oder Community Leader dürfen den Verfolgungsnachweis abfragen.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF item_id IS NULL OR item_type IS NULL THEN
    RAISE EXCEPTION 'item_id und item_type dürfen nicht NULL sein';
  END IF;

  IF item_type = 'product' THEN
    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'recipe_ingredients',
      'column_name', 'product_id',
      'record_id',   ri.id,
      'parent_id',   ri.recipe_id,
      'parent_type', 'recipe',
      'context',     r.name
    )), '[]'::JSONB)
    INTO results
    FROM public.recipe_ingredients ri
    JOIN public.recipes r ON r.id = ri.recipe_id
    WHERE ri.product_id = item_id;

    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'event_shopping_list_items',
      'column_name', 'product_id',
      'record_id',   si.id,
      'parent_id',   e.id,
      'parent_type', 'event',
      'context',     e.name,
      'list_id',     sl.id
    )), '[]'::JSONB)
    INTO results
    FROM public.event_shopping_list_items si
    JOIN public.event_shopping_lists sl ON sl.id = si.list_id
    JOIN public.events e ON e.id = sl.event_id
    WHERE si.product_id = item_id;

    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'event_menue_products',
      'column_name', 'product_id',
      'record_id',   mp.id,
      'parent_id',   e.id,
      'parent_type', 'event',
      'context',     e.name
    )), '[]'::JSONB)
    INTO results
    FROM public.event_menue_products mp
    JOIN public.event_menues m ON m.id = mp.menue_id
    JOIN public.event_meals em ON em.id = m.meal_id
    JOIN public.events e ON e.id = em.event_id
    WHERE mp.product_id = item_id;

    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'unit_conversion_products',
      'column_name', 'product_id',
      'record_id',   uc.id,
      'parent_id',   uc.product_id,
      'parent_type', 'product',
      'context',     'Einheitenumrechnung'
    )), '[]'::JSONB)
    INTO results
    FROM public.unit_conversion_products uc
    WHERE uc.product_id = item_id;

  ELSIF item_type = 'material' THEN
    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'recipe_materials',
      'column_name', 'material_id',
      'record_id',   rm.id,
      'parent_id',   rm.recipe_id,
      'parent_type', 'recipe',
      'context',     r.name
    )), '[]'::JSONB)
    INTO results
    FROM public.recipe_materials rm
    JOIN public.recipes r ON r.id = rm.recipe_id
    WHERE rm.material_id = item_id;

    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'event_material_list_items',
      'column_name', 'material_id',
      'record_id',   mi.id,
      'parent_id',   e.id,
      'parent_type', 'event',
      'context',     e.name
    )), '[]'::JSONB)
    INTO results
    FROM public.event_material_list_items mi
    JOIN public.event_material_lists ml ON ml.id = mi.list_id
    JOIN public.events e ON e.id = ml.event_id
    WHERE mi.material_id = item_id;

    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'event_menue_materials',
      'column_name', 'material_id',
      'record_id',   mm.id,
      'parent_id',   e.id,
      'parent_type', 'event',
      'context',     e.name
    )), '[]'::JSONB)
    INTO results
    FROM public.event_menue_materials mm
    JOIN public.event_menues m ON m.id = mm.menue_id
    JOIN public.event_meals em ON em.id = m.meal_id
    JOIN public.events e ON e.id = em.event_id
    WHERE mm.material_id = item_id;

    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'event_shopping_list_items',
      'column_name', 'material_id',
      'record_id',   si.id,
      'parent_id',   e.id,
      'parent_type', 'event',
      'context',     e.name,
      'list_id',     sl.id
    )), '[]'::JSONB)
    INTO results
    FROM public.event_shopping_list_items si
    JOIN public.event_shopping_lists sl ON sl.id = si.list_id
    JOIN public.events e ON e.id = sl.event_id
    WHERE si.material_id = item_id;

  ELSIF item_type = 'recipe' THEN
    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'event_menue_recipes',
      'column_name', 'recipe_id',
      'record_id',   mr.id,
      'parent_id',   e.id,
      'parent_type', 'event',
      'context',     e.name
    )), '[]'::JSONB)
    INTO results
    FROM public.event_menue_recipes mr
    JOIN public.event_menues m ON m.id = mr.menue_id
    JOIN public.event_meals em ON em.id = m.meal_id
    JOIN public.events e ON e.id = em.event_id
    WHERE mr.recipe_id = item_id;

    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'recipe_variants',
      'column_name', 'original_recipe_uid',
      'record_id',   rv.id,
      'parent_id',   rv.id,
      'parent_type', 'recipe',
      'context',     COALESCE(rv.variant_name, rv.name)
    )), '[]'::JSONB)
    INTO results
    FROM public.recipes rv
    WHERE rv.original_recipe_uid = item_id;

    SELECT results || COALESCE(jsonb_agg(jsonb_build_object(
      'table_name',  'recipe_original',
      'column_name', 'id',
      'record_id',   orig.id,
      'parent_id',   orig.id,
      'parent_type', 'recipe',
      'context',     orig.name
    )), '[]'::JSONB)
    INTO results
    FROM public.recipes searched
    JOIN public.recipes orig ON orig.id = searched.original_recipe_uid
    WHERE searched.id = item_id
      AND searched.original_recipe_uid IS NOT NULL;

  ELSE
    RAISE EXCEPTION 'Ungültiger item_type: %. Erlaubt: product, material, recipe', item_type;
  END IF;

  RETURN results;
END;
$$;
