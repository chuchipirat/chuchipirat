/**
 * Testdaten für die Pflege von Wortliste und Synonymen: ein gespeicherter
 * Stand, aus dem die Tests ihre Entwürfe ableiten.
 */
import {ProductNameWordDomain} from "../../../Database/Repository/ProductNameWordRepository";
import {ProductSynonymDomain} from "../../../Database/Repository/ProductSynonymRepository";
import {ItemAliasDomain} from "../../../Database/Repository/ItemAliasRepository";
import {
  ItemAliasSource,
  NameProperty,
  NameWordKind,
} from "../../Matching/productMatching.types";
import {NameRulesDraft} from "../nameRules.types";

export const VEGAN_WORD: ProductNameWordDomain = {
  uid: "word-vegan",
  word: "vegan",
  kind: NameWordKind.PROPERTY,
  property: NameProperty.VEGAN,
  genericTerm: null,
};

export const PHILADELPHIA_WORD: ProductNameWordDomain = {
  uid: "word-philadelphia",
  word: "Philadelphia",
  kind: NameWordKind.BRAND,
  property: null,
  genericTerm: "Frischkäse",
};

export const COOP_WORD: ProductNameWordDomain = {
  uid: "word-coop",
  word: "Coop",
  kind: NameWordKind.BRAND,
  property: null,
  genericTerm: null,
};

export const GEMAHLEN_WORD: ProductNameWordDomain = {
  uid: "word-gemahlen",
  word: "gemahlen",
  kind: NameWordKind.DETAIL,
  property: null,
  genericTerm: null,
};

export const RUEEBLI_SYNONYM: ProductSynonymDomain = {
  uid: "synonym-rueebli",
  nameA: "Rüebli",
  nameB: "Karotten",
};

export const ZIBELE_SYNONYM: ProductSynonymDomain = {
  uid: "synonym-zibele",
  nameA: "Zibele",
  nameB: "Zwiebeln",
};

export const CANNELLE_ALIAS: ItemAliasDomain = {
  uid: "alias-cannelle",
  itemType: "product",
  itemUid: "p-zimt",
  name: "Cannelle",
  source: ItemAliasSource.MANUAL,
  createdAt: "2026-12-01T10:00:00Z",
};

export const ALU_ALIAS: ItemAliasDomain = {
  uid: "alias-alu",
  itemType: "material",
  itemUid: "m-alufolie",
  name: "Alu",
  source: ItemAliasSource.MERGE,
  createdAt: "2026-12-02T10:00:00Z",
};

/** Stand, wie er aus der Datenbank geladen wurde. */
export const SAVED_RULES: NameRulesDraft = {
  nameWords: [VEGAN_WORD, PHILADELPHIA_WORD, COOP_WORD, GEMAHLEN_WORD],
  synonyms: [RUEEBLI_SYNONYM, ZIBELE_SYNONYM],
  aliases: [CANNELLE_ALIAS, ALU_ALIAS],
};
