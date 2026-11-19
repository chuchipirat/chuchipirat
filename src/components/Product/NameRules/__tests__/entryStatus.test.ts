/**
 * Tests für getEntryStatus: Welche Einträge im Dialog «neu» oder «geändert»
 * heissen, abgeleitet aus denselben Änderungen, die gespeichert werden.
 */
import {EntryStatus, getEntryStatus} from "../entryStatus";
import {diffNameRules} from "../diffNameRules";
import {
  COOP_WORD,
  RUEEBLI_SYNONYM,
  SAVED_RULES,
  VEGAN_WORD,
  ZIBELE_SYNONYM,
} from "../__mocks__/nameRules.mock";
import {NameWordKind} from "../../Matching/productMatching.types";

const GEHACKT_WORD = {
  uid: "neu-gehackt",
  word: "gehackt",
  kind: NameWordKind.DETAIL,
  property: null,
  genericTerm: null,
};

const MOEHREN_SYNONYM = {
  uid: "neu-moehren",
  nameA: "Möhren",
  nameB: "Karotten",
};

/** Entwurf mit je einem neuen, geänderten und gelöschten Wort und Synonym. */
const DRAFT = {
  nameWords: [
    {...COOP_WORD, kind: NameWordKind.FILLER},
    SAVED_RULES.nameWords[1],
    SAVED_RULES.nameWords[3],
    GEHACKT_WORD,
  ],
  synonyms: [{...RUEEBLI_SYNONYM, nameB: "Rüebli rot"}, MOEHREN_SYNONYM],
};

const CHANGES = diffNameRules(SAVED_RULES, DRAFT);

describe("getEntryStatus", () => {
  test("ein neues Wort ist neu", () => {
    expect(getEntryStatus(GEHACKT_WORD.uid, CHANGES, SAVED_RULES)).toBe(
      EntryStatus.NEW,
    );
  });

  test("ein geändertes Wort ist geändert", () => {
    expect(getEntryStatus(COOP_WORD.uid, CHANGES, SAVED_RULES)).toBe(
      EntryStatus.CHANGED,
    );
  });

  test("ein neues Synonym ist neu", () => {
    expect(getEntryStatus(MOEHREN_SYNONYM.uid, CHANGES, SAVED_RULES)).toBe(
      EntryStatus.NEW,
    );
  });

  test("ein geändertes Synonym ist geändert, obwohl es neu eingefügt wird", () => {
    expect(getEntryStatus(RUEEBLI_SYNONYM.uid, CHANGES, SAVED_RULES)).toBe(
      EntryStatus.CHANGED,
    );
  });

  test("ein unverändertes Wort hat keine Markierung", () => {
    expect(
      getEntryStatus(SAVED_RULES.nameWords[1].uid, CHANGES, SAVED_RULES),
    ).toBeNull();
  });

  test("gelöschte Einträge haben keine Markierung, sie stehen nicht mehr in der Liste", () => {
    expect(getEntryStatus(VEGAN_WORD.uid, CHANGES, SAVED_RULES)).toBeNull();
    expect(getEntryStatus(ZIBELE_SYNONYM.uid, CHANGES, SAVED_RULES)).toBeNull();
  });

  test("ohne Änderungen hat kein Eintrag eine Markierung", () => {
    const noChanges = diffNameRules(SAVED_RULES, SAVED_RULES);

    expect(getEntryStatus(COOP_WORD.uid, noChanges, SAVED_RULES)).toBeNull();
    expect(
      getEntryStatus(RUEEBLI_SYNONYM.uid, noChanges, SAVED_RULES),
    ).toBeNull();
  });
});
