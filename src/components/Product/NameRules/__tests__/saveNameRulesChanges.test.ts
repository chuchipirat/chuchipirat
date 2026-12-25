/**
 * Tests für saveNameRulesChanges: Die Änderungen des Entwurfs werden der Reihe
 * nach geschrieben, ein Fehler bricht den Rest nicht ab, und jeder gescheiterte
 * Eintrag kommt mit Namen und Grund zurück.
 *
 * Die Datenbank ist ein Mock-Objekt; alle Aufrufe landen in einem gemeinsamen
 * Protokoll, damit die Reihenfolge über beide Repositories prüfbar ist.
 */
import * as Sentry from "@sentry/react";
import {saveNameRulesChanges} from "../saveNameRulesChanges";
import {NameRulesChanges, NameRulesSaveFailureReason} from "../nameRules.types";
import {
  ALU_ALIAS,
  CANNELLE_ALIAS,
  COOP_WORD,
  GEMAHLEN_WORD,
  RUEEBLI_SYNONYM,
  SAVED_RULES,
  VEGAN_WORD,
  ZIBELE_SYNONYM,
} from "../__mocks__/nameRules.mock";
import {
  ItemAliasSource,
  NameWordKind,
} from "../../Matching/productMatching.types";
import {DatabaseService} from "../../../Database/DatabaseService";
import {AuthUser} from "../../../Session/authUser.class";

jest.mock("@sentry/react", () => ({captureException: jest.fn()}));

/* =====================================================================
// Mock-Datenbank
// ===================================================================== */
/** Alle Schreibaufrufe in der Reihenfolge, in der sie kamen. */
let callLog: string[] = [];

const mockDeleteNameWord = jest.fn();
const mockUpdateNameWord = jest.fn();
const mockInsertNameWord = jest.fn();
const mockDeleteSynonym = jest.fn();
const mockInsertSynonym = jest.fn();
const mockDeleteAlias = jest.fn();
const mockInsertAlias = jest.fn();

const database = {
  productNameWords: {
    deleteNameWord: mockDeleteNameWord,
    updateNameWord: mockUpdateNameWord,
    insertNameWord: mockInsertNameWord,
  },
  productSynonyms: {
    deleteSynonym: mockDeleteSynonym,
    insertSynonym: mockInsertSynonym,
  },
  itemAliases: {
    deleteAlias: mockDeleteAlias,
    insertAlias: mockInsertAlias,
  },
} as unknown as DatabaseService;

const authUser = {uid: "user-admin"} as AuthUser;

/** Fehlerobjekte, wie PostgREST sie wirft (kein `Error`). */
const UNIQUE_VIOLATION = {code: "23505", message: "duplicate key value"};
const RLS_VIOLATION = {
  code: "42501",
  message: "new row violates row-level security policy",
};
const UNEXPECTED_ERROR = {code: "23514", message: "violates check constraint"};
const NETWORK_ERROR = new TypeError("Failed to fetch");

/** Keine Änderungen; Tests überschreiben nur die Listen, die sie brauchen. */
const NO_CHANGES: NameRulesChanges = {
  nameWordsToDelete: [],
  nameWordsToUpdate: [],
  nameWordsToInsert: [],
  synonymsToDelete: [],
  synonymsToInsert: [],
  aliasesToDelete: [],
  aliasesToInsert: [],
};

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

/** Neuer Alias im Entwurf: vorläufige uid, noch ohne Datum. */
const PHILI_ALIAS = {
  uid: "neu-phili",
  itemType: "product" as const,
  itemUid: "p-frischkaese",
  name: "Phili",
  source: ItemAliasSource.MANUAL,
  createdAt: "",
};

/** Speichert mit dem gespeicherten Stand aus den Testdaten. */
const save = (changes: Partial<NameRulesChanges>) =>
  saveNameRulesChanges({
    changes: {...NO_CHANGES, ...changes},
    saved: SAVED_RULES,
    database,
    authUser,
  });

beforeEach(() => {
  jest.clearAllMocks();
  callLog = [];
  mockDeleteNameWord.mockImplementation(async (uid: string) => {
    callLog.push(`deleteNameWord:${uid}`);
  });
  mockUpdateNameWord.mockImplementation(async (nameWord) => {
    callLog.push(`updateNameWord:${nameWord.word}`);
    return nameWord;
  });
  mockInsertNameWord.mockImplementation(async (nameWord) => {
    callLog.push(`insertNameWord:${nameWord.word}`);
    return {...nameWord, uid: "db-id"};
  });
  mockDeleteSynonym.mockImplementation(async (uid: string) => {
    callLog.push(`deleteSynonym:${uid}`);
  });
  mockInsertSynonym.mockImplementation(async (synonym) => {
    callLog.push(`insertSynonym:${synonym.nameA}`);
    return {...synonym, uid: "db-id"};
  });
  mockDeleteAlias.mockImplementation(async (uid: string) => {
    callLog.push(`deleteAlias:${uid}`);
  });
  mockInsertAlias.mockImplementation(async (alias) => {
    callLog.push(`insertAlias:${alias.name}`);
    return {...alias, uid: "db-id", createdAt: "2026-12-14T10:00:00Z"};
  });
});

/* =====================================================================
// Reihenfolge und Aufrufe
// ===================================================================== */
describe("saveNameRulesChanges: Aufrufe", () => {
  test("schreibt in der Reihenfolge Wörter löschen, ändern, einfügen, Synonyme löschen, einfügen, Aliasse löschen, einfügen", async () => {
    await save({
      aliasesToInsert: [PHILI_ALIAS],
      aliasesToDelete: [ALU_ALIAS.uid],
      synonymsToInsert: [MOEHREN_SYNONYM],
      synonymsToDelete: [ZIBELE_SYNONYM.uid],
      nameWordsToInsert: [GEHACKT_WORD],
      nameWordsToUpdate: [{...COOP_WORD, kind: NameWordKind.FILLER}],
      nameWordsToDelete: [VEGAN_WORD.uid],
    });

    expect(callLog).toStrictEqual([
      "deleteNameWord:word-vegan",
      "updateNameWord:Coop",
      "insertNameWord:gehackt",
      "deleteSynonym:synonym-zibele",
      "insertSynonym:Möhren",
      "deleteAlias:alias-alu",
      "insertAlias:Phili",
    ]);
  });

  test("ein gelöschter Alias ist weg, bevor derselbe Name neu eingefügt wird", async () => {
    await save({
      aliasesToInsert: [{...CANNELLE_ALIAS, uid: "neu-cannelle"}],
      aliasesToDelete: [CANNELLE_ALIAS.uid],
    });

    expect(callLog).toStrictEqual([
      "deleteAlias:alias-cannelle",
      "insertAlias:Cannelle",
    ]);
  });

  test("fügt einen Alias ohne vorläufige uid und ohne Datum ein", async () => {
    await save({aliasesToInsert: [PHILI_ALIAS]});

    expect(mockInsertAlias).toHaveBeenCalledWith(
      {
        itemType: "product",
        itemUid: "p-frischkaese",
        name: "Phili",
        source: ItemAliasSource.MANUAL,
      },
      authUser,
    );
  });

  test("ein gelöschtes Wort ist weg, bevor dasselbe Wort neu eingefügt wird", async () => {
    // Der eindeutige Index liesse das Einfügen sonst scheitern
    await save({
      nameWordsToInsert: [{...GEMAHLEN_WORD, uid: "neu-gemahlen"}],
      nameWordsToDelete: [GEMAHLEN_WORD.uid],
    });

    expect(callLog).toStrictEqual([
      "deleteNameWord:word-gemahlen",
      "insertNameWord:gemahlen",
    ]);
  });

  test("schreibt mehrere Einträge einer Gruppe in der Reihenfolge der Liste", async () => {
    await save({nameWordsToDelete: [VEGAN_WORD.uid, COOP_WORD.uid]});

    expect(callLog).toStrictEqual([
      "deleteNameWord:word-vegan",
      "deleteNameWord:word-coop",
    ]);
  });

  test("ohne Änderungen kein Aufruf und keine Fehler", async () => {
    const failures = await save({});

    expect(callLog).toStrictEqual([]);
    expect(failures).toStrictEqual([]);
  });

  test("fügt neue Einträge ohne vorläufige uid ein, die Datenbank vergibt sie", async () => {
    await save({
      nameWordsToInsert: [GEHACKT_WORD],
      synonymsToInsert: [MOEHREN_SYNONYM],
    });

    expect(mockInsertNameWord).toHaveBeenCalledWith(
      {
        word: "gehackt",
        kind: NameWordKind.DETAIL,
        property: null,
        genericTerm: null,
      },
      authUser,
    );
    expect(mockInsertSynonym).toHaveBeenCalledWith(
      {nameA: "Möhren", nameB: "Karotten"},
      authUser,
    );
  });

  test("ändert ein Wort mit seiner gespeicherten uid", async () => {
    const changedCoop = {...COOP_WORD, kind: NameWordKind.FILLER};

    await save({nameWordsToUpdate: [changedCoop]});

    expect(mockUpdateNameWord).toHaveBeenCalledWith(changedCoop, authUser);
  });
});

/* =====================================================================
// Fehler
// ===================================================================== */
describe("saveNameRulesChanges: Fehler", () => {
  test("ein Fehler mittendrin bricht die übrigen Aufrufe nicht ab", async () => {
    mockDeleteNameWord.mockRejectedValueOnce(UNEXPECTED_ERROR);

    await save({
      nameWordsToDelete: [VEGAN_WORD.uid, COOP_WORD.uid],
      nameWordsToInsert: [GEHACKT_WORD],
      synonymsToDelete: [ZIBELE_SYNONYM.uid],
      synonymsToInsert: [MOEHREN_SYNONYM],
    });

    expect(callLog).toStrictEqual([
      "deleteNameWord:word-coop",
      "insertNameWord:gehackt",
      "deleteSynonym:synonym-zibele",
      "insertSynonym:Möhren",
    ]);
  });

  test("ohne Fehler ist die Liste der gescheiterten Einträge leer", async () => {
    const failures = await save({
      nameWordsToInsert: [GEHACKT_WORD],
      synonymsToInsert: [MOEHREN_SYNONYM],
    });

    expect(failures).toStrictEqual([]);
  });

  test("ein Alias, den es schon gibt oder der wie ein aktiver Eintrag heisst (23505), gilt als vorhanden", async () => {
    // Die DB meldet beides mit demselben Code (eindeutiger Index, Kollisions-Trigger)
    mockInsertAlias.mockRejectedValueOnce(UNIQUE_VIOLATION);

    const failures = await save({aliasesToInsert: [PHILI_ALIAS]});

    expect(failures).toStrictEqual([
      {label: "Phili", reason: NameRulesSaveFailureReason.ALREADY_EXISTS},
    ]);
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test.each([
    [UNIQUE_VIOLATION, NameRulesSaveFailureReason.ALREADY_EXISTS],
    [RLS_VIOLATION, NameRulesSaveFailureReason.NOT_ALLOWED],
    [UNEXPECTED_ERROR, NameRulesSaveFailureReason.UNEXPECTED],
    [NETWORK_ERROR, NameRulesSaveFailureReason.UNEXPECTED],
  ])("Fehler %o ergibt den Grund %s", async (error, reason) => {
    mockInsertNameWord.mockRejectedValueOnce(error);

    const failures = await save({nameWordsToInsert: [GEHACKT_WORD]});

    expect(failures).toStrictEqual([{label: "gehackt", reason}]);
  });

  test("bereits vorhanden und keine Berechtigung gehen nicht an Sentry", async () => {
    mockInsertNameWord.mockRejectedValueOnce(UNIQUE_VIOLATION);
    mockInsertSynonym.mockRejectedValueOnce(RLS_VIOLATION);

    await save({
      nameWordsToInsert: [GEHACKT_WORD],
      synonymsToInsert: [MOEHREN_SYNONYM],
    });

    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("ein unerwarteter Fehler geht an Sentry, einmal pro Aufruf", async () => {
    mockUpdateNameWord.mockRejectedValueOnce(UNEXPECTED_ERROR);

    await save({nameWordsToUpdate: [{...COOP_WORD, word: "Coop Naturaplan"}]});

    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });

  test("ein Netzfehler zählt als unerwartet, geht aber nicht an Sentry", async () => {
    mockDeleteSynonym.mockRejectedValueOnce(NETWORK_ERROR);

    await save({synonymsToDelete: [RUEEBLI_SYNONYM.uid]});

    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});

/* =====================================================================
// Namen der gescheiterten Einträge
// ===================================================================== */
describe("saveNameRulesChanges: Namen", () => {
  beforeEach(() => {
    const reject = () => Promise.reject(UNIQUE_VIOLATION);
    mockDeleteNameWord.mockImplementation(reject);
    mockUpdateNameWord.mockImplementation(reject);
    mockInsertNameWord.mockImplementation(reject);
    mockDeleteSynonym.mockImplementation(reject);
    mockInsertSynonym.mockImplementation(reject);
    mockDeleteAlias.mockImplementation(reject);
    mockInsertAlias.mockImplementation(reject);
  });

  test("ein Alias heisst wie er geschrieben ist, beim Löschen wie gespeichert", async () => {
    const failures = await save({
      aliasesToDelete: [ALU_ALIAS.uid],
      aliasesToInsert: [PHILI_ALIAS],
    });

    expect(failures.map((failure) => failure.label)).toStrictEqual([
      "Alu",
      "Phili",
    ]);
  });

  test("ein gelöschtes Wort heisst wie im gespeicherten Stand", async () => {
    const failures = await save({nameWordsToDelete: [VEGAN_WORD.uid]});

    expect(failures.map((failure) => failure.label)).toStrictEqual(["vegan"]);
  });

  test("ein geändertes Wort heisst wie im Entwurf", async () => {
    const failures = await save({
      nameWordsToUpdate: [{...COOP_WORD, word: "Coop Naturaplan"}],
    });

    expect(failures.map((failure) => failure.label)).toStrictEqual([
      "Coop Naturaplan",
    ]);
  });

  test("ein Synonym heisst «Name A ↔ Name B», beim Löschen wie gespeichert", async () => {
    const failures = await save({
      synonymsToDelete: [RUEEBLI_SYNONYM.uid],
      synonymsToInsert: [MOEHREN_SYNONYM],
    });

    expect(failures.map((failure) => failure.label)).toStrictEqual([
      "Rüebli ↔ Karotten",
      "Möhren ↔ Karotten",
    ]);
  });

  test("gescheiterte Einträge kommen in der Reihenfolge der Aufrufe zurück", async () => {
    const failures = await save({
      synonymsToInsert: [MOEHREN_SYNONYM],
      nameWordsToInsert: [GEHACKT_WORD],
      nameWordsToDelete: [COOP_WORD.uid],
    });

    expect(failures.map((failure) => failure.label)).toStrictEqual([
      "Coop",
      "gehackt",
      "Möhren ↔ Karotten",
    ]);
  });
});
