-- =============================================================================
-- Fix: Produkte und Materialien, die ein Rezept verwendet, lassen sich nicht
-- mehr löschen
--
-- Bisher setzte das Löschen die Zutat bzw. das Material im Rezept auf NULL
-- (ON DELETE SET NULL). Die Zeile blieb mit Menge und Einheit stehen, der Name
-- ging verloren, und das Rezept zeigte eine Zutat ohne Namen. Die Warnung im
-- Löschen-Dialog hat das nicht verhindert.
--
-- Neu RESTRICT, wie schon bei den Menüplänen. Zusammenführen, Umwandeln und
-- das Aufräumen unbenutzter Einträge verschieben bzw. prüfen die Verweise vor
-- dem Löschen und laufen weiter. Zeilen, die schon NULL sind, bleiben; die
-- Datenintegritätsseite zeigt sie.
-- =============================================================================

ALTER TABLE public.recipe_ingredients
DROP CONSTRAINT recipe_ingredients_product_id_fkey,
ADD CONSTRAINT recipe_ingredients_product_id_fkey
FOREIGN KEY (product_id) REFERENCES public.products (id) ON DELETE RESTRICT;

ALTER TABLE public.recipe_materials
DROP CONSTRAINT recipe_materials_id_fkey,
ADD CONSTRAINT recipe_materials_id_fkey
FOREIGN KEY (material_id) REFERENCES puclic.materials (id) ON DELETE RESTRICT;