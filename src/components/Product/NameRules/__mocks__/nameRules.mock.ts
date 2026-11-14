/**
 * Testdaten für die Pflege von Wortliste und Synonymen: ein gespeicherter
 * Stand, aus dem die Tests ihre Entwürfe ableiten.
 */
import {ProductNameWordDomain} from "../../../Database/Repository/ProductNameWordRepository";
import {ProductSynonymDomain} from "../../../Database/Repository/ProductSynonymRepository";
import {NameProperty, NameWordKind} from "../../Matching/productMatching.types";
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

/** Stand, wie er aus der Datenbank geladen wurde. */
export const SAVED_RULES: NameRulesDraft = {
  nameWords: [VEGAN_WORD, PHILADELPHIA_WORD, COOP_WORD, GEMAHLEN_WORD],
  synonyms: [RUEEBLI_SYNONYM, ZIBELE_SYNONYM],
};
