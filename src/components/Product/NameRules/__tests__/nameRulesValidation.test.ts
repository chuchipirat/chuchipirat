/**
 * Tests für die Prüfung von Wörtern und Synonymen vor dem Speichern.
 *
 * Die Regeln entsprechen den CHECKs und eindeutigen Indizes der Datenbank;
 * Doppelte werden gegen den ganzen Entwurf geprüft, also auch gegen eben
 * hinzugefügte Einträge.
 */
import {
  findNameWordProblem,
  findSynonymProblem,
  withKind,
} from "../nameRulesValidation";
import {
  NameRulesDraft,
  NameWordProblem,
  SynonymProblem,
} from "../nameRules.types";
import {
  COOP_WORD,
  GEMAHLEN_WORD,
  PHILADELPHIA_WORD,
  RUEEBLI_SYNONYM,
  SAVED_RULES,
  VEGAN_WORD,
} from "../__mocks__/nameRules.mock";
import {ProductNameWordDomain} from "../../../Database/Repository/ProductNameWordRepository";
import {ProductSynonymDomain} from "../../../Database/Repository/ProductSynonymRepository";
import {NameProperty, NameWordKind} from "../../Matching/productMatching.types";

/** Ein neues Detail-Wort mit vorläufiger uid, wie es der Dialog anlegt. */
const newWord = (
  word: string,
  fields: Partial<ProductNameWordDomain> = {},
): ProductNameWordDomain => ({
  uid: "new-word",
  word,
  kind: NameWordKind.DETAIL,
  property: null,
  genericTerm: null,
  ...fields,
});

/** Ein neues Synonym mit vorläufiger uid. */
const newSynonym = (nameA: string, nameB: string): ProductSynonymDomain => ({
  uid: "new-synonym",
  nameA,
  nameB,
});

/* =====================================================================
// findNameWordProblem
// ===================================================================== */
describe("findNameWordProblem", () => {
  test("ein neues, gültiges Wort hat kein Problem", () => {
    expect(findNameWordProblem(newWord("gehackt"), SAVED_RULES)).toBeNull();
  });

  test.each(["", "   ", "!!"])(
    "«%s» ist leer, auch wenn nur Satzzeichen übrig bleiben",
    (word) => {
      expect(findNameWordProblem(newWord(word), SAVED_RULES)).toBe(
        NameWordProblem.EMPTY,
      );
    },
  );

  test("101 Zeichen sind zu lang, 100 nicht", () => {
    expect(findNameWordProblem(newWord("a".repeat(101)), SAVED_RULES)).toBe(
      NameWordProblem.TOO_LONG,
    );
    expect(
      findNameWordProblem(newWord("a".repeat(100)), SAVED_RULES),
    ).toBeNull();
  });

  test("Leerraum am Rand zählt nicht zur Länge (wie in der Datenbank)", () => {
    expect(
      findNameWordProblem(newWord(` ${"a".repeat(100)} `), SAVED_RULES),
    ).toBeNull();
  });

  test("eine Eigenschaft ohne gewählte Eigenschaft ist unvollständig", () => {
    const word = newWord("laktosefrei", {kind: NameWordKind.PROPERTY});

    expect(findNameWordProblem(word, SAVED_RULES)).toBe(
      NameWordProblem.PROPERTY_MISSING,
    );
  });

  test("ein leerer allgemeiner Begriff bei einer Marke ist ungültig", () => {
    const word = newWord("Thomy", {
      kind: NameWordKind.BRAND,
      genericTerm: "  ",
    });

    expect(findNameWordProblem(word, SAVED_RULES)).toBe(
      NameWordProblem.GENERIC_TERM_EMPTY,
    );
  });

  test("ein allgemeiner Begriff mit 101 Zeichen ist zu lang, 100 nicht", () => {
    const tooLong = newWord("Thomy", {
      kind: NameWordKind.BRAND,
      genericTerm: "b".repeat(101),
    });
    const maximal = newWord("Thomy", {
      kind: NameWordKind.BRAND,
      genericTerm: "b".repeat(100),
    });

    expect(findNameWordProblem(tooLong, SAVED_RULES)).toBe(
      NameWordProblem.GENERIC_TERM_TOO_LONG,
    );
    expect(findNameWordProblem(maximal, SAVED_RULES)).toBeNull();
  });

  test("dasselbe Wort in anderer Schreibweise ist doppelt", () => {
    expect(findNameWordProblem(newWord("Gemahlen!"), SAVED_RULES)).toBe(
      NameWordProblem.DUPLICATE,
    );
  });

  test("ein Wort ist auch mit anderer Art doppelt (ein Wort, eine Bedeutung)", () => {
    const veganAsFiller = newWord("VEGAN", {kind: NameWordKind.FILLER});

    expect(findNameWordProblem(veganAsFiller, SAVED_RULES)).toBe(
      NameWordProblem.DUPLICATE,
    );
  });

  test("auch ein eben hinzugefügtes, noch nicht gespeichertes Wort zählt", () => {
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      nameWords: [...SAVED_RULES.nameWords, newWord("gehackt")],
    };
    const secondNewWord = newWord("Gehackt", {uid: "new-word-2"});

    expect(findNameWordProblem(secondNewWord, draft)).toBe(
      NameWordProblem.DUPLICATE,
    );
  });

  test("beim Bearbeiten ist ein Wort nicht doppelt zu sich selbst", () => {
    expect(findNameWordProblem(VEGAN_WORD, SAVED_RULES)).toBeNull();
    expect(
      findNameWordProblem({...VEGAN_WORD, word: "Vegan "}, SAVED_RULES),
    ).toBeNull();
  });

  test("bei mehreren Problemen kommt das erste in fester Reihenfolge", () => {
    // leer vor fehlender Eigenschaft
    expect(
      findNameWordProblem(
        newWord("", {kind: NameWordKind.PROPERTY}),
        SAVED_RULES,
      ),
    ).toBe(NameWordProblem.EMPTY);
    // zu lang vor fehlender Eigenschaft
    expect(
      findNameWordProblem(
        newWord("a".repeat(101), {kind: NameWordKind.PROPERTY}),
        SAVED_RULES,
      ),
    ).toBe(NameWordProblem.TOO_LONG);
    // fehlende Eigenschaft vor doppelt
    expect(
      findNameWordProblem(
        newWord("vegan", {kind: NameWordKind.PROPERTY}),
        SAVED_RULES,
      ),
    ).toBe(NameWordProblem.PROPERTY_MISSING);
    // Begriff vor doppelt
    expect(
      findNameWordProblem(
        newWord("Coop", {kind: NameWordKind.BRAND, genericTerm: ""}),
        SAVED_RULES,
      ),
    ).toBe(NameWordProblem.GENERIC_TERM_EMPTY);
  });
});

/* =====================================================================
// findSynonymProblem
// ===================================================================== */
describe("findSynonymProblem", () => {
  test.each([
    ["links", "a".repeat(101), "Karotten"],
    ["rechts", "Karotten", "a".repeat(101)],
  ])("101 Zeichen %s sind zu lang", (_side, nameA, nameB) => {
    expect(findSynonymProblem(newSynonym(nameA, nameB), SAVED_RULES)).toBe(
      SynonymProblem.TOO_LONG,
    );
  });

  test("100 Zeichen pro Seite sind erlaubt, Leerzeichen am Rand zählen nicht", () => {
    expect(
      findSynonymProblem(
        newSynonym(` ${"a".repeat(100)} `, "Karotten"),
        SAVED_RULES,
      ),
    ).toBeNull();
  });

  test("ein neues, gültiges Paar hat kein Problem", () => {
    expect(
      findSynonymProblem(newSynonym("Peterli", "Petersilie"), SAVED_RULES),
    ).toBeNull();
  });

  test.each([
    ["", "Karotten"],
    ["Zimt", "!!"],
  ])("«%s» / «%s»: eine Seite ist leer", (nameA, nameB) => {
    expect(findSynonymProblem(newSynonym(nameA, nameB), SAVED_RULES)).toBe(
      SynonymProblem.EMPTY,
    );
  });

  test("zweimal derselbe Name in anderer Schreibweise ist kein Synonym", () => {
    expect(findSynonymProblem(newSynonym("Zimt", "ZIMT"), SAVED_RULES)).toBe(
      SynonymProblem.SAME_NAME,
    );
  });

  test("dasselbe Paar ist doppelt, auch umgekehrt und anders geschrieben", () => {
    expect(
      findSynonymProblem(newSynonym("Rüebli", "Karotten"), SAVED_RULES),
    ).toBe(SynonymProblem.DUPLICATE);
    expect(
      findSynonymProblem(newSynonym("karotten", "RÜEBLI"), SAVED_RULES),
    ).toBe(SynonymProblem.DUPLICATE);
  });

  test("ein Paar mit nur einem gleichen Namen ist nicht doppelt", () => {
    expect(
      findSynonymProblem(newSynonym("Rüebli", "Möhren"), SAVED_RULES),
    ).toBeNull();
  });

  test("beim Bearbeiten ist ein Paar nicht doppelt zu sich selbst", () => {
    expect(findSynonymProblem(RUEEBLI_SYNONYM, SAVED_RULES)).toBeNull();
  });

  test("leer kommt vor «derselbe Name»", () => {
    expect(findSynonymProblem(newSynonym("!!", ""), SAVED_RULES)).toBe(
      SynonymProblem.EMPTY,
    );
  });
});

/* =====================================================================
// withKind
// ===================================================================== */
describe("withKind", () => {
  test("Eigenschaft → Detail: die Eigenschaft fällt weg", () => {
    expect(withKind(VEGAN_WORD, NameWordKind.DETAIL)).toStrictEqual({
      ...VEGAN_WORD,
      kind: NameWordKind.DETAIL,
      property: null,
    });
  });

  test("Marke → Füllwort: der allgemeine Begriff fällt weg", () => {
    expect(withKind(PHILADELPHIA_WORD, NameWordKind.FILLER)).toStrictEqual({
      ...PHILADELPHIA_WORD,
      kind: NameWordKind.FILLER,
      genericTerm: null,
    });
  });

  test("Marke → Marke behält den Begriff, Eigenschaft → Eigenschaft die Eigenschaft", () => {
    expect(withKind(PHILADELPHIA_WORD, NameWordKind.BRAND)).toStrictEqual(
      PHILADELPHIA_WORD,
    );
    expect(withKind(VEGAN_WORD, NameWordKind.PROPERTY)).toStrictEqual(
      VEGAN_WORD,
    );
  });

  test("Detail → Eigenschaft: noch keine Eigenschaft gewählt", () => {
    const changed = withKind(GEMAHLEN_WORD, NameWordKind.PROPERTY);

    expect(changed.kind).toBe(NameWordKind.PROPERTY);
    expect(changed.property).toBeNull();
    expect(findNameWordProblem(changed, SAVED_RULES)).toBe(
      NameWordProblem.PROPERTY_MISSING,
    );
  });

  test("liefert ein neues Objekt und lässt das Original unverändert", () => {
    const before = structuredClone(COOP_WORD);

    const changed = withKind(COOP_WORD, NameWordKind.FILLER);

    expect(changed).not.toBe(COOP_WORD);
    expect(COOP_WORD).toStrictEqual(before);
  });

  test("eine Eigenschaft bleibt nicht stehen, wenn die Art wechselt und zurück", () => {
    const backAndForth = withKind(
      withKind(VEGAN_WORD, NameWordKind.FILLER),
      NameWordKind.PROPERTY,
    );

    expect(backAndForth.property).toBeNull();
    expect(backAndForth.property).not.toBe(NameProperty.VEGAN);
  });
});
