-- =============================================================================
-- Fix: Produkte und Materialien, die ein Rezept oder eine Liste verwendet,
-- lassen sich nicht mehr löschen
--
-- Bisher setzte das Löschen die Zutat bzw. das Material im Rezept auf NULL
-- (ON DELETE SET NULL). Die Zeile blieb mit Menge und Einheit stehen, der Name
-- ging verloren, und das Rezept zeigte eine Zutat ohne Namen. Die Warnung im
-- Löschen-Dialog hat das nicht verhindert.
--
-- Bei den Einkaufs- und Materiallisten der Anlässe scheiterte das Löschen
-- schon bisher: SET NULL verletzt dort den Check «Produkt, Material oder
-- freier Text». Die Meldung war aber unverständlich; mit RESTRICT kommt der
-- Fremdschlüsselfehler, den die App als «wird noch verwendet» übersetzt.
--
-- Neu RESTRICT, wie schon bei den Menüplänen. Zusammenführen und Umwandeln
-- verschieben die Verweise vor dem Löschen und laufen weiter. Das Aufräumen
-- unbenutzter Materialien prüft neu auch die Einkaufslisten (Materialien
-- können dort stehen); bisher brach es dort am Check ab. Rezeptzeilen, die
-- schon NULL sind, bleiben; die Datenintegritätsseite zeigt sie.
-- =============================================================================

ALTER TABLE public.recipe_ingredients
DROP CONSTRAINT recipe_ingredients_product_id_fkey,
ADD CONSTRAINT recipe_ingredients_product_id_fkey
FOREIGN KEY (product_id) REFERENCES public.products (id) ON DELETE RESTRICT;

ALTER TABLE public.recipe_materials
DROP CONSTRAINT recipe_materials_material_id_fkey,
ADD CONSTRAINT recipe_materials_material_id_fkey
FOREIGN KEY (material_id) REFERENCES public.materials (id) ON DELETE RESTRICT;

ALTER TABLE public.event_shopping_list_items
DROP CONSTRAINT event_shopping_list_items_product_id_fkey,
ADD CONSTRAINT event_shopping_list_items_product_id_fkey
FOREIGN KEY (product_id) REFERENCES public.products (id) ON DELETE RESTRICT,
DROP CONSTRAINT event_shopping_list_items_material_id_fkey,
ADD CONSTRAINT event_shopping_list_items_material_id_fkey
FOREIGN KEY (material_id) REFERENCES public.materials (id) ON DELETE RESTRICT;

ALTER TABLE public.event_material_list_items
DROP CONSTRAINT event_material_list_items_material_id_fkey,
ADD CONSTRAINT event_material_list_items_material_id_fkey
FOREIGN KEY (material_id) REFERENCES public.materials (id) ON DELETE RESTRICT;

-- Aufräumen: Materialien auf einer Einkaufsliste gelten als verwendet.
-- CREATE OR REPLACE behält die Rechte (nur Admins über is_admin()).
CREATE OR REPLACE FUNCTION public.cleanup_unused_materials(material_ids text [])
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Nur Administratoren dürfen diese Funktion ausführen.';
  END IF;

  DELETE FROM public.materials m
  WHERE m.id = ANY(material_ids)
    AND NOT EXISTS (SELECT 1 FROM public.recipe_materials rm WHERE rm.material_id = m.id)
    AND NOT EXISTS (SELECT 1 FROM public.event_material_list_items mi WHERE mi.material_id = m.id)
    AND NOT EXISTS (SELECT 1 FROM public.event_shopping_list_items si WHERE si.material_id = m.id)
    AND NOT EXISTS (SELECT 1 FROM public.event_menue_materials mm WHERE mm.material_id = m.id);

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;
