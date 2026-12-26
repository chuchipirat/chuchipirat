-- =============================================================================
-- Grund, Hinweistext und Ersatz beim Deaktivieren von Produkten und Materialien
--
-- Ein deaktivierter Eintrag sagt künftig, warum er nicht mehr verwendet wird
-- (Marke, kein Produkt, Material, Kombination, anderes), optional mit einem
-- Hinweistext und einem Ersatz. Die Prüfung beim Anlegen und die Meldung beim
-- Speichern eines Rezepts nennen beides.
--
-- Ein Trigger hält die Felder stimmig, egal über welchen Weg `usable` geändert
-- wird: deaktiviert ohne Grund → «anderes», wieder aktiv → alles leer.
-- Bestehende deaktivierte Einträge erhalten «anderes».
-- =============================================================================

CREATE TYPE public.item_deactivation_reason AS ENUM (
  'brand', 'not_a_product', 'material', 'combination', 'other'
);

-- ── Spalten ──────────────────────────────────────────────────────────────────
ALTER TABLE public.products
  ADD COLUMN deactivation_reason public.item_deactivation_reason,
  ADD COLUMN deactivation_note text,
  ADD COLUMN replacement_product_id text,
  ADD CONSTRAINT products_replacement_product_id_fkey
    FOREIGN KEY (replacement_product_id) REFERENCES public.products (id) ON DELETE SET NULL;

ALTER TABLE public.materials
  ADD COLUMN deactivation_reason public.item_deactivation_reason,
  ADD COLUMN deactivation_note text,
  ADD COLUMN replacement_material_id text,
  ADD CONSTRAINT materials_replacement_material_id_fkey
    FOREIGN KEY (replacement_material_id) REFERENCES public.materials (id) ON DELETE SET NULL;

-- ── Felder stimmig halten ────────────────────────────────────────────────────
-- Zwei Funktionen statt einer: Die Ersatz-Spalte heisst je Tabelle anders.
CREATE FUNCTION public.normalize_product_deactivation() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
AS $$
BEGIN
  IF NEW.usable THEN
    NEW.deactivation_reason := NULL;
    NEW.deactivation_note := NULL;
    NEW.replacement_product_id := NULL;
  ELSIF NEW.deactivation_reason IS NULL THEN
    NEW.deactivation_reason := 'other';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.normalize_material_deactivation() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
AS $$
BEGIN
  IF NEW.usable THEN
    NEW.deactivation_reason := NULL;
    NEW.deactivation_note := NULL;
    NEW.replacement_material_id := NULL;
  ELSIF NEW.deactivation_reason IS NULL THEN
    NEW.deactivation_reason := 'other';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_products_normalize_deactivation
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.normalize_product_deactivation();

CREATE TRIGGER trg_materials_normalize_deactivation
  BEFORE INSERT OR UPDATE ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.normalize_material_deactivation();

-- ── Bestehende deaktivierte Einträge ─────────────────────────────────────────
UPDATE public.products SET deactivation_reason = 'other' WHERE NOT usable;
UPDATE public.materials SET deactivation_reason = 'other' WHERE NOT usable;

-- ── Prüfungen (nach der Übernahme, sonst schlügen sie bei alten Zeilen fehl) ──
ALTER TABLE public.products
  ADD CONSTRAINT products_deactivation_check CHECK (
    (usable AND deactivation_reason IS NULL AND deactivation_note IS NULL
      AND replacement_product_id IS NULL)
    OR (NOT usable AND deactivation_reason IS NOT NULL)
  ),
  ADD CONSTRAINT products_deactivation_note_check CHECK (
    deactivation_note IS NULL OR LENGTH(TRIM(deactivation_note)) BETWEEN 1 AND 300
  ),
  ADD CONSTRAINT products_replacement_not_self_check CHECK (
    replacement_product_id IS DISTINCT FROM id
  );

ALTER TABLE public.materials
  ADD CONSTRAINT materials_deactivation_check CHECK (
    (usable AND deactivation_reason IS NULL AND deactivation_note IS NULL
      AND replacement_material_id IS NULL)
    OR (NOT usable AND deactivation_reason IS NOT NULL)
  ),
  ADD CONSTRAINT materials_deactivation_note_check CHECK (
    deactivation_note IS NULL OR LENGTH(TRIM(deactivation_note)) BETWEEN 1 AND 300
  ),
  ADD CONSTRAINT materials_replacement_not_self_check CHECK (
    replacement_material_id IS DISTINCT FROM id
  );

-- ── Anlegen: schon deaktiviert nur durch Admins und Community Leader ─────────
-- Grund und Hinweistext sehen alle Köch:innen (Prüfung beim Anlegen, Meldung
-- beim Rezept). Anlegen dürfen alle Angemeldeten; ohne diese Einschränkung
-- könnte jede Person einen deaktivierten Eintrag mit eigenem Hinweistext
-- anlegen. Deaktivieren dürfen nur die, die auch ändern dürfen.
DROP POLICY IF EXISTS "products_insert" ON public.products;
CREATE POLICY "products_insert" ON public.products FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND (usable OR public.is_admin() OR public.is_community_leader())
  );

DROP POLICY IF EXISTS "materials_insert" ON public.materials;
CREATE POLICY "materials_insert" ON public.materials FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND (usable OR public.is_admin() OR public.is_community_leader())
  );
