-- =============================================================================
-- Aufräumen: alte Ähnlichkeitssuche und ungenutzte Einzahl der Produkte
--
--   - find_similar_products(): Trigramm-Vergleich aller Produktpaare. Die
--     Duplikat-Suche läuft seit der Produkterkennung im Frontend
--     (findDuplicatePairs), die App ruft die Funktion nicht mehr auf.
--   - idx_products_name_trgm: Trigramm-Index auf den Produktnamen, nur für
--     diese Funktion angelegt. Die Erweiterung pg_trgm bleibt, die
--     Rezeptsuche braucht sie.
--   - products.name_singular: wird nicht gepflegt, der Dialog kopierte nur den
--     Namen hinein. Ein- und Mehrzahl erkennt die Wortstamm-Regel der
--     Produkterkennung für jedes Wort, eine Spalte könnte das nur für ganze
--     Namen.
-- =============================================================================

DROP FUNCTION public.find_similar_products(double precision);

DROP INDEX public.idx_products_name_trgm;

ALTER TABLE public.products DROP COLUMN name_singular;
