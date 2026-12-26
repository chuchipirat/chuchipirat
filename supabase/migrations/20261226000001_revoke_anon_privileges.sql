-- =============================================================================
-- Rechte-Bereinigung: anon darf nur noch global_settings und system_messages
-- lesen
--
-- Die Default-Privileges von Supabase geben anon und authenticated auf jede neue
-- Tabelle, View, Sequenz und Funktion im Schema public alle Rechte.
-- 20260401000007_grants_indexes.sql hat anon dort nie etwas entzogen.
--
-- Vor der Anmeldung braucht die App nur global_settings (Wartungsmodus) und
-- system_messages (Ankündigungen), beide über eine SELECT-Policy mit true.
-- Alles andere entzieht diese Migration anon, auch für künftige Objekte.
-- authenticated verliert TRUNCATE, REFERENCES und TRIGGER: TRUNCATE umgeht RLS,
-- und die App braucht keines der drei.
-- =============================================================================

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Künftige Objekte: Default-Privileges der beiden Eigentümer-Rollen
-- ─────────────────────────────────────────────────────────────────────────────

-- Funktionen erhalten EXECUTE zusätzlich über PUBLIC. Das ist ein globaler
-- Default von Postgres, den ein Eintrag pro Schema nicht entziehen kann. Ein
-- globaler Eintrag für supabase_admin träfe auch die Schemas extensions,
-- graphql und realtime, darum bleibt es hier beim Schema public: Neue
-- Funktionen brauchen weiterhin ein eigenes REVOKE … FROM PUBLIC, anon
-- (siehe database-and-supabase.md). authenticated und service_role behalten
-- ihre Einträge.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Bestehende Tabellen, Views und Sequenzen
-- ─────────────────────────────────────────────────────────────────────────────

-- ALL TABLES umfasst auch Views.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM authenticated;

GRANT SELECT ON public.global_settings TO anon;
GRANT SELECT ON public.system_messages TO anon;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Bestehende Funktionen
-- ─────────────────────────────────────────────────────────────────────────────

-- Jede Funktion hat einen eigenen Eintrag für authenticated und service_role,
-- darum verlieren diese nichts.
-- Trigger-Funktionen prüft Postgres beim Auslösen nicht auf EXECUTE.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;
