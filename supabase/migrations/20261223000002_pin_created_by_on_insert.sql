-- =============================================================================
-- Fix: created_by lässt sich beim Anlegen nicht mehr frei wählen
--
-- Die Spalte hat den Default auth.uid(), aber die INSERT-Policies prüften sie
-- nicht. Wer created_by mitschickte, konnte eine fremde Person eintragen: einen
-- Kommentar unter ihrem Namen schreiben, ihr ein Rezept unterschieben oder in
-- der Auswertung der Produkterkennung als Urheber*in erscheinen lassen.
--
-- Neu muss created_by beim Einfügen die eigene ID sein. Die App schickt die
-- Spalte nie mit, der Default greift, für sie ändert sich nichts.
-- SECURITY-DEFINER-Funktionen (Umwandeln, Zusammenführen) und der
-- service_role-Schlüssel (Edge Functions) umgehen RLS und bleiben frei.
--
-- Bewusst nicht angepasst: die Tabellen eines Anlasses (Listen, Budget,
-- Ausgaben, Gruppen). Dort schreiben nur Köch*innen desselben Anlasses, und
-- created_by ist nur Protokoll. Bei feeds bleibt user_uid frei, weil ein Feed
-- auch eine andere Person nennen darf (siehe 20260720000001).
-- =============================================================================

ALTER POLICY "events_insert" ON public.events
WITH CHECK (created_by = (SELECT auth.uid()));

ALTER POLICY "recipes_insert" ON public.recipes
WITH CHECK (created_by = (SELECT auth.uid()));

ALTER POLICY "products_insert" ON public.products
WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (usable OR public.is_admin() OR public.is_community_leader())
);

ALTER POLICY "materials_insert" ON public.materials
WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (usable OR public.is_admin() OR public.is_community_leader())
);

ALTER POLICY "product_duplicate_dismissals_insert"
ON public.product_duplicate_dismissals
WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (public.is_admin() OR public.is_community_leader())
);

ALTER POLICY "recipe_comments_insert" ON public.recipe_comments
WITH CHECK (
    created_by = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.recipes AS recipe
        WHERE
            recipe.id = recipe_comments.recipe_id
            AND recipe.recipe_type = 'public'::public.recipe_type
    )
);

ALTER POLICY "request_comments_insert" ON public.request_comments
WITH CHECK (
    created_by = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.requests AS request
        WHERE
            request.id = request_comments.request_id
            AND (
                request.author_uid = (SELECT auth.uid())
                OR public.is_community_leader()
            )
    )
);

ALTER POLICY "feeds_insert" ON public.feeds
WITH CHECK (created_by = (SELECT auth.uid()));
