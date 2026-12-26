/**
 * Tests für diffNameRules: Entwurf gegen gespeicherten Stand → Schreibaufrufe.
 *
 * Neu ist, was im gespeicherten Stand keine gleiche uid hat; gelöscht, was
 * im Entwurf fehlt. Ein Wort wird nur geändert, wenn sich ein Feld wirklich
 * unterscheidet; ein geändertes Synonym ist löschen + einfügen. Aliasse
 * werden nie geändert, nur gelöscht oder eingefügt.
 */
import {countEntryChanges, diffNameRules} from "../diffNameRules";
import {NameRulesChanges, NameRulesDraft} from "../nameRules.types";
import {
  ALU_ALIAS,
  CANNELLE_ALIAS,
  COOP_WORD,
  GEMAHLEN_WORD,
  PHILADELPHIA_WORD,
  RUEEBLI_SYNONYM,
  SAVED_RULES,
  VEGAN_WORD,
  ZIBELE_SYNONYM,
} from "../__mocks__/nameRules.mock";
import {ProductNameWordDomain} from "../../../Database/Repository/ProductNameWordRepository";
import {
  ItemAliasSource,
  NameWordKind,
} from "../../Matching/productMatching.types";
import {ItemAliasDomain} from "../../../Database/Repository/ItemAliasRepository";

const NO_CHANGES: NameRulesChanges = {
  nameWordsToDelete: [],
  nameWordsToUpdate: [],
  nameWordsToInsert: [],
  synonymsToDelete: [],
  synonymsToInsert: [],
  aliasesToDelete: [],
  aliasesToInsert: [],
};

/** Neuer Alias im Entwurf, mit vorläufiger uid und noch ohne Datum. */
const philiAlias: ItemAliasDomain = {
  uid: "new-phili",
  itemType: "product",
  itemUid: "p-frischkaese",
  name: "Phili",
  source: ItemAliasSource.MANUAL,
  createdAt: "",
};

const gehacktWord: ProductNameWordDomain = {
  uid: "new-gehackt",
  word: "gehackt",
  kind: NameWordKind.DETAIL,
  property: null,
  genericTerm: null,
};

describe("diffNameRules", () => {
  test("unveränderter Entwurf ergibt keine Änderungen", () => {
    expect(diffNameRules(SAVED_RULES, structuredClone(SAVED_RULES))).toEqual(
      NO_CHANGES,
    );
  });

  test("ein neues Wort wird eingefügt", () => {
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      nameWords: [...SAVED_RULES.nameWords, gehacktWord],
    };

    expect(diffNameRules(SAVED_RULES, draft)).toEqual({
      ...NO_CHANGES,
      nameWordsToInsert: [gehacktWord],
    });
  });

  test("ein fehlendes Wort wird gelöscht (über seine uid)", () => {
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      nameWords: [VEGAN_WORD, PHILADELPHIA_WORD, GEMAHLEN_WORD],
    };

    expect(diffNameRules(SAVED_RULES, draft)).toEqual({
      ...NO_CHANGES,
      nameWordsToDelete: ["word-coop"],
    });
  });

  test.each([
    ["Wort", {word: "fein gemahlen"}],
    ["Art", {kind: NameWordKind.FILLER}],
  ])("ein geändertes Feld (%s) ergibt ein Update", (_label, change) => {
    const changedWord = {...GEMAHLEN_WORD, ...change};
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      nameWords: [VEGAN_WORD, PHILADELPHIA_WORD, COOP_WORD, changedWord],
    };

    expect(diffNameRules(SAVED_RULES, draft)).toEqual({
      ...NO_CHANGES,
      nameWordsToUpdate: [changedWord],
    });
  });

  test("nur der allgemeine Begriff geändert ergibt ebenfalls ein Update", () => {
    const changedWord = {...PHILADELPHIA_WORD, genericTerm: "Rahmfrischkäse"};
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      nameWords: [VEGAN_WORD, changedWord, COOP_WORD, GEMAHLEN_WORD],
    };

    expect(diffNameRules(SAVED_RULES, draft).nameWordsToUpdate).toEqual([
      changedWord,
    ]);
  });

  test("nur die Eigenschaft geändert ergibt ebenfalls ein Update", () => {
    const changedWord = {...VEGAN_WORD, property: null};
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      nameWords: [changedWord, PHILADELPHIA_WORD, COOP_WORD, GEMAHLEN_WORD],
    };

    expect(diffNameRules(SAVED_RULES, draft).nameWordsToUpdate).toEqual([
      changedWord,
    ]);
  });

  test("ein gleiches Wort als neues Objekt ist kein Update", () => {
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      nameWords: SAVED_RULES.nameWords.map((nameWord) => ({...nameWord})),
    };

    expect(diffNameRules(SAVED_RULES, draft).nameWordsToUpdate).toEqual([]);
  });

  test("Marke gelöscht und als Füllwort neu angelegt: löschen und einfügen", () => {
    const coopAsFiller: ProductNameWordDomain = {
      ...COOP_WORD,
      uid: "new-coop",
      kind: NameWordKind.FILLER,
    };
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      nameWords: [VEGAN_WORD, PHILADELPHIA_WORD, GEMAHLEN_WORD, coopAsFiller],
    };

    expect(diffNameRules(SAVED_RULES, draft)).toEqual({
      ...NO_CHANGES,
      nameWordsToDelete: ["word-coop"],
      nameWordsToInsert: [coopAsFiller],
    });
  });

  test("Synonyme: neu, gelöscht und geändert (löschen + einfügen)", () => {
    const changedRueebli = {...RUEEBLI_SYNONYM, nameB: "Möhren"};
    const peterli = {uid: "new-peterli", nameA: "Peterli", nameB: "Petersilie"};
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      synonyms: [changedRueebli, peterli],
    };

    expect(diffNameRules(SAVED_RULES, draft)).toEqual({
      ...NO_CHANGES,
      synonymsToDelete: ["synonym-rueebli", "synonym-zibele"],
      synonymsToInsert: [changedRueebli, peterli],
    });
  });

  test("ein gleiches Synonym als neues Objekt bleibt unverändert", () => {
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      synonyms: [{...RUEEBLI_SYNONYM}, {...ZIBELE_SYNONYM}],
    };

    expect(diffNameRules(SAVED_RULES, draft)).toEqual(NO_CHANGES);
  });

  test("Reihenfolge: Einfügen wie im Entwurf, Löschen wie im gespeicherten Stand", () => {
    const second = {...gehacktWord, uid: "new-2", word: "gewürfelt"};
    const draft: NameRulesDraft = {
      nameWords: [second, VEGAN_WORD, gehacktWord],
      synonyms: [],
      aliases: SAVED_RULES.aliases,
    };

    const changes = diffNameRules(SAVED_RULES, draft);

    expect(changes.nameWordsToInsert).toEqual([second, gehacktWord]);
    expect(changes.nameWordsToDelete).toEqual([
      "word-philadelphia",
      "word-coop",
      "word-gemahlen",
    ]);
    expect(changes.synonymsToDelete).toEqual([
      "synonym-rueebli",
      "synonym-zibele",
    ]);
  });

  test("verändert weder Entwurf noch gespeicherten Stand", () => {
    const saved = structuredClone(SAVED_RULES);
    const draft: NameRulesDraft = {
      nameWords: [gehacktWord],
      synonyms: [],
      aliases: [philiAlias],
    };
    const draftBefore = structuredClone(draft);

    diffNameRules(saved, draft);

    expect(saved).toStrictEqual(SAVED_RULES);
    expect(draft).toStrictEqual(draftBefore);
  });
});

describe("diffNameRules: Aliasse", () => {
  test("ein neuer Alias wird eingefügt", () => {
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      aliases: [...SAVED_RULES.aliases, philiAlias],
    };

    expect(diffNameRules(SAVED_RULES, draft)).toEqual({
      ...NO_CHANGES,
      aliasesToInsert: [philiAlias],
    });
  });

  test("ein fehlender Alias wird gelöscht (über seine uid)", () => {
    const draft: NameRulesDraft = {...SAVED_RULES, aliases: [ALU_ALIAS]};

    expect(diffNameRules(SAVED_RULES, draft)).toEqual({
      ...NO_CHANGES,
      aliasesToDelete: [CANNELLE_ALIAS.uid],
    });
  });

  test("ein kopierter, unveränderter Alias ist keine Änderung", () => {
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      aliases: SAVED_RULES.aliases.map((alias) => ({...alias})),
    };

    expect(diffNameRules(SAVED_RULES, draft)).toEqual(NO_CHANGES);
  });

  test("gelöscht und mit gleichem Namen neu angelegt: löschen und einfügen", () => {
    const newCannelle = {...CANNELLE_ALIAS, uid: "new-cannelle", createdAt: ""};
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      aliases: [ALU_ALIAS, newCannelle],
    };

    const changes = diffNameRules(SAVED_RULES, draft);

    expect(changes.aliasesToDelete).toEqual([CANNELLE_ALIAS.uid]);
    expect(changes.aliasesToInsert).toEqual([newCannelle]);
  });

  test("Reihenfolge: Einfügen wie im Entwurf, Löschen wie im gespeicherten Stand", () => {
    const second = {...philiAlias, uid: "new-2", name: "Frischi"};
    const draft: NameRulesDraft = {
      ...SAVED_RULES,
      aliases: [second, philiAlias],
    };

    const changes = diffNameRules(SAVED_RULES, draft);

    expect(changes.aliasesToInsert).toEqual([second, philiAlias]);
    expect(changes.aliasesToDelete).toEqual([
      CANNELLE_ALIAS.uid,
      ALU_ALIAS.uid,
    ]);
  });
});

describe("countEntryChanges", () => {
  test("ein geändertes Synonym zählt einmal, obwohl es gelöscht und eingefügt wird", () => {
    const draft = {
      ...SAVED_RULES,
      synonyms: SAVED_RULES.synonyms.map((synonym) =>
        synonym.uid === RUEEBLI_SYNONYM.uid
          ? {...synonym, nameB: "Möhren"}
          : synonym,
      ),
    };

    const changes = diffNameRules(SAVED_RULES, draft);

    expect(changes.synonymsToDelete).toHaveLength(1);
    expect(changes.synonymsToInsert).toHaveLength(1);
    expect(countEntryChanges(changes)).toBe(1);
  });

  test("zählt neue, geänderte und gelöschte Wörter und Synonyme zusammen", () => {
    const draft = {
      nameWords: SAVED_RULES.nameWords.slice(1),
      synonyms: [
        ...SAVED_RULES.synonyms,
        {uid: "neu-apfel", nameA: "Apfel", nameB: "Öpfel"},
      ],
      aliases: SAVED_RULES.aliases,
    };

    expect(countEntryChanges(diffNameRules(SAVED_RULES, draft))).toBe(2);
  });

  test("zählt neue und gelöschte Aliasse je einmal", () => {
    const draft = {...SAVED_RULES, aliases: [ALU_ALIAS, philiAlias]};

    expect(countEntryChanges(diffNameRules(SAVED_RULES, draft))).toBe(2);
  });
});
