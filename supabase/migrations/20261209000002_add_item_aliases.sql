-- =============================================================================
-- Aliasse: frühere oder andere Namen eines Produkts bzw. Materials
--
-- Entstehen beim Zusammenführen (Name der Quelle), beim Umbenennen (alter
-- Name, wenn der Admin ihn behält) oder von Hand. Die Prüfung beim Anlegen und
-- das Dropdown führen über einen Alias zum richtigen Eintrag.
--
-- Ein Alias ist nach Normalisierung eindeutig pro Liste und nie gleich dem
-- Namen eines aktiven Eintrags derselben Liste: Ein Trigger lehnt solche
-- Aliasse ab, ein zweiter löscht einen Alias, sobald ein aktiver Eintrag so
-- heisst (neu angelegt, umbenannt oder wieder aktiviert).
--
-- Lesen dürfen alle Angemeldeten (die Prüfung braucht die Aliasse), schreiben
-- Admins und Community Leader. Ändern gibt es nicht: löschen und neu anlegen.
-- =============================================================================

CREATE TYPE public.item_alias_source AS ENUM ('merge', 'rename', 'manual');

CREATE TABLE public.item_aliases (
  id text DEFAULT gen_random_uuid()::text NOT NULL,
  item_type public.item_creation_type NOT NULL,
  product_id text,
  material_id text,
  name text NOT NULL,
  name_normalized text GENERATED ALWAYS AS (public.normalize_name(name)) STORED,
  source public.item_alias_source NOT NULL,
  created_at timestamptz DEFAULT NOW() NOT NULL,
  created_by uuid DEFAULT auth.uid(),
  CONSTRAINT item_aliases_pkey PRIMARY KEY (id),
  CONSTRAINT item_aliases_product_id_fkey FOREIGN KEY (product_id)
    REFERENCES public.products (id) ON DELETE CASCADE,
  CONSTRAINT item_aliases_material_id_fkey FOREIGN KEY (material_id)
    REFERENCES public.materials (id) ON DELETE CASCADE,
  CONSTRAINT item_aliases_created_by_fkey FOREIGN KEY (created_by)
    REFERENCES auth.users (id) ON DELETE SET NULL,
  CONSTRAINT item_aliases_name_check CHECK (LENGTH(TRIM(name)) BETWEEN 1 AND 200),
  -- Genau ein Ziel, passend zur Liste
  CONSTRAINT item_aliases_target_check CHECK (
    (item_type = 'product' AND product_id IS NOT NULL AND material_id IS NULL)
    OR (item_type = 'material' AND material_id IS NOT NULL AND product_id IS NULL)
  ),
  CONSTRAINT item_aliases_name_unique UNIQUE (item_type, name_normalized)
);

CREATE INDEX idx_item_aliases_product_id ON public.item_aliases USING btree (product_id);
CREATE INDEX idx_item_aliases_material_id ON public.item_aliases USING btree (material_id);

COMMENT ON TABLE public.item_aliases IS
  'Frühere oder andere Namen von Produkten und Materialien (aus Zusammenführen, Umbenennen oder von Hand)';

-- ── Kein Alias gleich einem aktiven Namen ────────────────────────────────────
-- Die generierte Spalte ist im BEFORE-Trigger noch nicht berechnet, darum
-- normalisiert die Funktion selbst. SECURITY DEFINER, damit die Prüfung auch
-- Einträge sieht, die RLS der Person verbergen würde.
CREATE FUNCTION public.check_item_alias_collision() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
AS $$
DECLARE
  normalized text := public.normalize_name(NEW.name);
BEGIN
  IF NEW.item_type = 'product' AND EXISTS (
    SELECT 1 FROM public.products
    WHERE usable AND public.normalize_name(name) = normalized
  ) THEN
    RAISE EXCEPTION 'Alias «%» heisst gleich wie ein aktives Produkt', NEW.name
      USING ERRCODE = 'unique_violation';
  END IF;

  IF NEW.item_type = 'material' AND EXISTS (
    SELECT 1 FROM public.materials
    WHERE usable AND public.normalize_name(name) = normalized
  ) THEN
    RAISE EXCEPTION 'Alias «%» heisst gleich wie ein aktives Material', NEW.name
      USING ERRCODE = 'unique_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_item_aliases_check_collision
  BEFORE INSERT ON public.item_aliases
  FOR EACH ROW EXECUTE FUNCTION public.check_item_alias_collision();

-- ── Aktiver Name verdrängt einen gleichnamigen Alias ─────────────────────────
-- SECURITY DEFINER: Produkte legen alle Angemeldeten an, Aliasse löschen dürfen
-- nur Admins; ohne Definer bliebe der Alias bei normalen Personen stehen.
CREATE FUNCTION public.remove_aliases_named_like_product() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
AS $$
BEGIN
  IF NEW.usable THEN
    DELETE FROM public.item_aliases
    WHERE item_type = 'product' AND name_normalized = public.normalize_name(NEW.name);
  END IF;
  RETURN NULL;
END;
$$;

CREATE FUNCTION public.remove_aliases_named_like_material() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
AS $$
BEGIN
  IF NEW.usable THEN
    DELETE FROM public.item_aliases
    WHERE item_type = 'material' AND name_normalized = public.normalize_name(NEW.name);
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_products_remove_aliases
  AFTER INSERT OR UPDATE OF name, usable ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.remove_aliases_named_like_product();

CREATE TRIGGER trg_materials_remove_aliases
  AFTER INSERT OR UPDATE OF name, usable ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.remove_aliases_named_like_material();

-- ── RLS und Rechte ───────────────────────────────────────────────────────────
ALTER TABLE public.item_aliases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "item_aliases_select" ON public.item_aliases FOR SELECT TO authenticated
  USING (TRUE);
CREATE POLICY "item_aliases_insert" ON public.item_aliases FOR INSERT TO authenticated
  WITH CHECK (
    (public.is_admin() OR public.is_community_leader())
    AND created_by = (SELECT auth.uid())
  );
CREATE POLICY "item_aliases_delete" ON public.item_aliases FOR DELETE TO authenticated
  USING (public.is_admin() OR public.is_community_leader());

REVOKE ALL ON public.item_aliases FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.item_aliases TO authenticated;
