-- =============================================================================
-- Startwerte für die Wortliste und einige Schweizer Synonyme
--
-- Die Wörter stammen aus einer Auswertung der bestehenden Produkt- und
-- Materialnamen (Häufigkeit, Beispiele). Sie sind nur der Anfang: Admins und
-- Community-Leader ergänzen und ändern die Liste ohne Release in der App.
--
-- ON CONFLICT DO NOTHING greift über die eindeutigen Indizes auf den
-- normalisierten Namen. So läuft die Migration auch, wenn ein Wort oder
-- Synonym auf einer Umgebung schon von Hand erfasst wurde, und ein
-- bestehender Eintrag wird nie überschrieben.
--
-- Bewusst NICHT in der Liste:
--   - Marken, die selbst das Produkt sind (Farmer, Blevita, Ovomaltine …)
--   - «soja» und «Hafer» als Eigenschaft: sonst gelten «Sojasauce» oder
--     «Haferflocken» als vegane Variante eines anderen Produkts
--   - «ohne» als Füllwort: es ändert den Sinn («Oliven ohne Stein»)
--   - Grössen wie «klein»/«gross»: sie unterscheiden oft das Produkt
--   - Zubereitungen, die meist ein eigenes Produkt sind (getrocknet,
--     tiefgekühlt, frisch, geräuchert …)
-- =============================================================================

INSERT INTO public.product_name_words (word, kind, property, generic_term)
VALUES
-- Eigenschaften: rechtfertigen ein eigenes Produkt
('vegan', 'property', 'vegan', NULL),
('plant based', 'property', 'vegan', NULL),
-- Vegane Marken: der Abgleich mit «…, vegan» nützt mehr als ein Marken-Hinweis
('Planted', 'property', 'vegan', NULL),
('VLOVE', 'property', 'vegan', NULL),
('vegetarisch', 'property', 'vegetarian', NULL),
('Vegi', 'property', 'vegetarian', NULL),
('Veggie', 'property', 'vegetarian', NULL),
('laktosefrei', 'property', 'lactose_free', NULL),
('lactosefrei', 'property', 'lactose_free', NULL),
('ohne Laktose', 'property', 'lactose_free', NULL),
('glutenfrei', 'property', 'gluten_free', NULL),
('GF', 'property', 'gluten_free', NULL),
('ohne Gluten', 'property', 'gluten_free', NULL),
-- Zubereitung: gehört ins Rezept, im Laden ist es dasselbe Produkt
('gehackt', 'detail', NULL, NULL),
('gewürfelt', 'detail', NULL, NULL),
('geschnitten', 'detail', NULL, NULL),
('in Scheiben', 'detail', NULL, NULL),
('in Streifen', 'detail', NULL, NULL),
('gemahlen', 'detail', NULL, NULL),
('gerieben', 'detail', NULL, NULL),
-- Marken mit allgemeinem Begriff als Vorschlag
('Philadelphia', 'brand', NULL, 'Frischkäse'),
('Thomy', 'brand', NULL, 'Mayonnaise'),
('Haribo', 'brand', NULL, 'Gummibärli'),
('Messmer', 'brand', NULL, 'Tee'),
-- Marken und Läden ohne allgemeinen Begriff
('Garden Gourmet', 'brand', NULL, NULL),
('Micarna', 'brand', NULL, NULL),
('Vaya', 'brand', NULL, NULL),
('Migros', 'brand', NULL, NULL),
('Coop', 'brand', NULL, NULL),
-- Hinweise auf eine Notiz statt eines Produkts
('für', 'not_a_product', NULL, NULL),
('fur', 'not_a_product', NULL, NULL),
('Material', 'not_a_product', NULL, NULL),
('Reste', 'not_a_product', NULL, NULL),
('nicht einkaufen', 'not_a_product', NULL, NULL),
('Stuff', 'not_a_product', NULL, NULL),
-- Füllwörter: zählen beim Abgleich nicht
('und', 'filler', NULL, NULL),
('oder', 'filler', NULL, NULL),
('z.B.', 'filler', NULL, NULL),
('mit', 'filler', NULL, NULL),
('in', 'filler', NULL, NULL),
('im', 'filler', NULL, NULL),
('aus', 'filler', NULL, NULL),
('der', 'filler', NULL, NULL),
('dem', 'filler', NULL, NULL),
('zum', 'filler', NULL, NULL),
('von', 'filler', NULL, NULL),
('ca.', 'filler', NULL, NULL),
('etc.', 'filler', NULL, NULL),
('evtl.', 'filler', NULL, NULL),
('div.', 'filler', NULL, NULL),
('diverse', 'filler', NULL, NULL),
('verschiedene', 'filler', NULL, NULL),
('fertig', 'filler', NULL, NULL),
('fixfertig', 'filler', NULL, NULL)
ON CONFLICT DO NOTHING;

-- Schweizer und umgangssprachliche Namen für dieselbe Sache
INSERT INTO public.product_synonyms (name_a, name_b)
VALUES
('laktis', 'laktosefrei'),
('schoggi', 'Schokolade'),
('Peterli', 'Petersilie'),
('Zibele', 'Zwiebeln'),
('Härdöpfel', 'Kartoffeln'),
('Gonfi', 'Konfitüre'),
('Guetzli', 'Kekse')
ON CONFLICT DO NOTHING;
