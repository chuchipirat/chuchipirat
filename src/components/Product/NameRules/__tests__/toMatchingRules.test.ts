/**
 * Tests für toMatchingRules: Der Entwurf wird zur Eingabe der Abgleich-Logik.
 *
 * `toStrictEqual`, weil `toEqual` ein Feld mit `undefined` und ein fehlendes
 * Feld gleich behandelt; hier zählt, dass leere Felder ganz fehlen.
 */
import {toMatchingRules} from "../toMatchingRules";
import {
  COOP_WORD,
  PHILADELPHIA_WORD,
  SAVED_RULES,
  VEGAN_WORD,
} from "../__mocks__/nameRules.mock";
import {NameProperty, NameWordKind} from "../../Matching/productMatching.types";

describe("toMatchingRules", () => {
  test("übernimmt jedes Wort ohne uid, leere Felder fehlen ganz", () => {
    const rules = toMatchingRules(SAVED_RULES);

    expect(rules.nameWords).toStrictEqual([
      {
        word: "vegan",
        kind: NameWordKind.PROPERTY,
        property: NameProperty.VEGAN,
      },
      {
        word: "Philadelphia",
        kind: NameWordKind.BRAND,
        genericTerm: "Frischkäse",
      },
      {word: "Coop", kind: NameWordKind.BRAND},
      {word: "gemahlen", kind: NameWordKind.DETAIL},
    ]);
  });

  test("ein null-Feld wird weggelassen, nicht als null weitergegeben", () => {
    const [coop] = toMatchingRules({
      nameWords: [COOP_WORD],
      synonyms: [],
    }).nameWords;

    expect("property" in coop).toBe(false);
    expect("genericTerm" in coop).toBe(false);
  });

  test("übernimmt die Synonyme als Namenspaar ohne uid", () => {
    expect(toMatchingRules(SAVED_RULES).synonyms).toStrictEqual([
      {nameA: "Rüebli", nameB: "Karotten"},
      {nameA: "Zibele", nameB: "Zwiebeln"},
    ]);
  });

  test("ein leerer Entwurf ergibt leere Listen", () => {
    expect(toMatchingRules({nameWords: [], synonyms: []})).toStrictEqual({
      nameWords: [],
      synonyms: [],
    });
  });

  test("verändert den Entwurf nicht", () => {
    const draft = {
      nameWords: [VEGAN_WORD, PHILADELPHIA_WORD],
      synonyms: [...SAVED_RULES.synonyms],
    };
    const before = structuredClone(draft);

    toMatchingRules(draft);

    expect(draft).toStrictEqual(before);
  });
});
