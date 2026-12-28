-- =============================================================================
-- Views sind nur lesbar
--
-- Die App und die Edge Functions lesen aus diesen Views und schreiben immer in
-- die Tabellen. 20260401000007_grants_indexes.sql gibt authenticated darum nur
-- SELECT. Über die Default-Privileges von Supabase kamen aber auch INSERT,
-- UPDATE und DELETE dazu. Diese Migration gleicht die Rechte der Absicht an.
--
-- service_role bleibt unverändert, anon hat seit
-- 20261226000001_revoke_anon_privileges.sql keine Rechte auf diese Views.
-- =============================================================================

REVOKE ALL ON
  public.donations_view,
  public.event_material_list_items_view,
  public.event_shopping_list_items_view,
  public.feeds_view,
  public.recipe_comments_view,
  public.recipe_ingredients_with_names,
  public.recipe_materials_with_names,
  public.request_comments_view,
  public.requests_view,
  public.user_profiles
FROM authenticated;

GRANT SELECT ON
  public.donations_view,
  public.event_material_list_items_view,
  public.event_shopping_list_items_view,
  public.feeds_view,
  public.recipe_comments_view,
  public.recipe_ingredients_with_names,
  public.recipe_materials_with_names,
  public.request_comments_view,
  public.requests_view,
  public.user_profiles
TO authenticated;
