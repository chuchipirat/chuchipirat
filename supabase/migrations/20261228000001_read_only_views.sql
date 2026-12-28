-- =============================================================================
-- Views sind nur lesbar
--
-- Die App und die Edge Functions lesen aus diesen Views und schreiben immer in
-- die Tabellen. 20260401000007_grants_indexes.sql gibt authenticated darum nur
-- SELECT. Über die Default-Privileges von Supabase kamen aber auch INSERT,
-- UPDATE und DELETE dazu. Diese Migration gleicht die Rechte der Absicht an.
--
-- anon verliert alle Rechte auf die Views: Vor der Anmeldung braucht die App
-- keine davon. service_role bleibt unverändert. Die Migration hängt von keiner
-- anderen ab und darf darum vor früher datierten laufen.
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
FROM anon, authenticated;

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
