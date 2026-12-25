/**
 * Tests für useNameRulesEditor: lädt Wortliste, Synonyme und Aliasse, sammelt
 * Änderungen in einem Entwurf und speichert sie.
 *
 * Das Speichern selbst ist gemockt (eigene Tests in
 * saveNameRulesChanges.test.ts); hier zählt, was der Hook damit macht.
 */
import {act, renderHook, waitFor} from "@testing-library/react";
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
import {NameRulesSaveFailureReason} from "../nameRules.types";
import {
  ItemAliasSource,
  NameWordKind,
} from "../../Matching/productMatching.types";
import {AnalyticsEvent} from "../../../Analytics/analyticsEvents";

const mockGetAllNameWords = jest.fn();
const mockGetAllSynonyms = jest.fn();
const mockGetAllAliases = jest.fn();

// Stabile Instanzen wie im echten Context
const mockDatabase = {
  productNameWords: {getAllNameWords: mockGetAllNameWords},
  productSynonyms: {getAllSynonyms: mockGetAllSynonyms},
  itemAliases: {getAllAliases: mockGetAllAliases},
};
jest.mock("../../../Database/DatabaseContext", () => ({
  useDatabase: () => mockDatabase,
}));

const mockAuthUser = {uid: "user-admin", roles: []};
jest.mock("../../../Session/authUserContext", () => ({
  useAuthUser: () => mockAuthUser,
}));

const mockSaveNameRulesChanges = jest.fn();
jest.mock("../saveNameRulesChanges", () => ({
  saveNameRulesChanges: (...args: unknown[]) =>
    mockSaveNameRulesChanges(...args),
}));

const mockTrackEvent = jest.fn();
jest.mock("../../../Analytics/analyticsService", () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
  getAnalyticsRole: () => "admin",
}));

jest.mock("@sentry/react", () => ({captureException: jest.fn()}));

import {useNameRulesEditor} from "../useNameRulesEditor";

/* =====================================================================
// Test-Daten und Hilfen
// ===================================================================== */
const GEHACKT_INPUT = {
  word: "gehackt",
  kind: NameWordKind.DETAIL,
  property: null,
  genericTerm: null,
};

const MOEHREN_INPUT = {nameA: "Möhren", nameB: "Karotten"};

const PHILI_INPUT = {
  itemType: "product" as const,
  itemUid: "p-frischkaese",
  name: "Phili",
  source: ItemAliasSource.MANUAL,
};

/** Stand nach dem Speichern, wie ihn das Neuladen liefert. */
const RELOADED_WORDS = [
  ...SAVED_RULES.nameWords,
  {...GEHACKT_INPUT, uid: "db-gehackt"},
];

let uuidCounter = 0;

/** Rendert den Hook und wartet, bis der erste Ladevorgang fertig ist. */
const renderLoadedEditor = async () => {
  const rendered = renderHook(() => useNameRulesEditor());
  await waitFor(() => expect(rendered.result.current.isLoading).toBe(false));
  return rendered;
};

beforeEach(() => {
  jest.clearAllMocks();
  uuidCounter = 0;
  jest.spyOn(crypto, "randomUUID").mockImplementation(() => {
    uuidCounter++;
    return `uuid-${uuidCounter}` as `${string}-${string}-${string}-${string}-${string}`;
  });
  mockGetAllNameWords.mockResolvedValue(SAVED_RULES.nameWords);
  mockGetAllSynonyms.mockResolvedValue(SAVED_RULES.synonyms);
  mockGetAllAliases.mockResolvedValue(SAVED_RULES.aliases);
  mockSaveNameRulesChanges.mockResolvedValue([]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/* =====================================================================
// Laden
// ===================================================================== */
describe("useNameRulesEditor: Laden", () => {
  test("lädt beim Mount Wörter, Synonyme und Aliasse; Entwurf = gespeicherter Stand", async () => {
    const {result} = renderHook(() => useNameRulesEditor());

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockGetAllNameWords).toHaveBeenCalledTimes(1);
    expect(mockGetAllSynonyms).toHaveBeenCalledTimes(1);
    expect(mockGetAllAliases).toHaveBeenCalledTimes(1);
    expect(result.current.saved).toStrictEqual(SAVED_RULES);
    expect(result.current.draft).toStrictEqual(SAVED_RULES);
    expect(result.current.changeCount).toBe(0);
    expect(result.current.hasLoadError).toBe(false);
  });

  test("Entwurf und gespeicherter Stand teilen keine Alias-Liste", async () => {
    const {result} = await renderLoadedEditor();

    expect(result.current.draft.aliases).not.toBe(result.current.saved.aliases);
  });

  test("scheitern nur die Aliasse, gilt das Laden als gescheitert", async () => {
    mockGetAllAliases.mockRejectedValueOnce(new Error("kaputt"));
    const {result} = await renderLoadedEditor();

    expect(result.current.hasLoadError).toBe(true);
  });

  test("Ladefehler setzt hasLoadError, Speichern ruft nichts auf", async () => {
    mockGetAllSynonyms.mockRejectedValueOnce(new Error("kaputt"));
    const {result} = await renderLoadedEditor();

    expect(result.current.hasLoadError).toBe(true);

    act(() => result.current.addNameWord(GEHACKT_INPUT));
    await act(() => result.current.save());

    expect(mockSaveNameRulesChanges).not.toHaveBeenCalled();
  });
});

/* =====================================================================
// Entwurf bearbeiten
// ===================================================================== */
describe("useNameRulesEditor: Entwurf", () => {
  test("addNameWord hängt das Wort mit neuer uid an, saved bleibt", async () => {
    const {result} = await renderLoadedEditor();

    act(() => result.current.addNameWord(GEHACKT_INPUT));

    expect(result.current.draft.nameWords).toStrictEqual([
      ...SAVED_RULES.nameWords,
      {...GEHACKT_INPUT, uid: "uuid-1"},
    ]);
    expect(result.current.saved.nameWords).toStrictEqual(SAVED_RULES.nameWords);
    expect(result.current.changes.nameWordsToInsert).toHaveLength(1);
  });

  test("zwei neue Einträge bekommen verschiedene uids", async () => {
    const {result} = await renderLoadedEditor();

    act(() => result.current.addNameWord(GEHACKT_INPUT));
    act(() => result.current.addNameWord({...GEHACKT_INPUT, word: "gerieben"}));

    const [first, second] = result.current.changes.nameWordsToInsert;
    expect(first.uid).not.toBe(second.uid);
  });

  test("replaceNameWord ersetzt das Wort mit gleicher uid an seiner Stelle", async () => {
    const {result} = await renderLoadedEditor();
    const changedCoop = {...COOP_WORD, kind: NameWordKind.FILLER};

    act(() => result.current.replaceNameWord(changedCoop));

    expect(result.current.draft.nameWords).toStrictEqual([
      VEGAN_WORD,
      SAVED_RULES.nameWords[1],
      changedCoop,
      GEMAHLEN_WORD,
    ]);
    expect(result.current.saved.nameWords[2]).toStrictEqual(COOP_WORD);
    expect(result.current.changes.nameWordsToUpdate).toStrictEqual([
      changedCoop,
    ]);
  });

  test("removeNameWord entfernt das Wort nur aus dem Entwurf", async () => {
    const {result} = await renderLoadedEditor();

    act(() => result.current.removeNameWord(VEGAN_WORD.uid));

    expect(result.current.draft.nameWords).not.toContainEqual(VEGAN_WORD);
    expect(result.current.saved.nameWords).toContainEqual(VEGAN_WORD);
    expect(result.current.changes.nameWordsToDelete).toStrictEqual([
      VEGAN_WORD.uid,
    ]);
  });

  test("addSynonym, replaceSynonym und removeSynonym ändern nur den Entwurf", async () => {
    const {result} = await renderLoadedEditor();

    act(() => result.current.addSynonym(MOEHREN_INPUT));
    act(() =>
      result.current.replaceSynonym({...RUEEBLI_SYNONYM, nameB: "Rüebli rot"}),
    );
    act(() => result.current.removeSynonym(ZIBELE_SYNONYM.uid));

    expect(result.current.draft.synonyms).toStrictEqual([
      {...RUEEBLI_SYNONYM, nameB: "Rüebli rot"},
      {...MOEHREN_INPUT, uid: "uuid-1"},
    ]);
    expect(result.current.saved.synonyms).toStrictEqual(SAVED_RULES.synonyms);
  });

  test("addAlias hängt den Alias mit neuer uid und leerem Datum an, removeAlias entfernt", async () => {
    const {result} = await renderLoadedEditor();

    act(() => result.current.addAlias(PHILI_INPUT));
    act(() => result.current.removeAlias(ALU_ALIAS.uid));

    expect(result.current.draft.aliases).toStrictEqual([
      CANNELLE_ALIAS,
      {...PHILI_INPUT, uid: "uuid-1", createdAt: ""},
    ]);
    expect(result.current.saved.aliases).toStrictEqual(SAVED_RULES.aliases);
    expect(result.current.entryChangeCount).toBe(2);
  });

  test("discardChanges bringt einen gelöschten Alias zurück", async () => {
    const {result} = await renderLoadedEditor();
    act(() => result.current.removeAlias(CANNELLE_ALIAS.uid));

    act(() => result.current.discardChanges());

    expect(result.current.draft.aliases).toStrictEqual(SAVED_RULES.aliases);
  });

  test("changeCount zählt alle fünf Listen zusammen", async () => {
    const {result} = await renderLoadedEditor();

    act(() => result.current.removeNameWord(VEGAN_WORD.uid));
    act(() =>
      result.current.replaceNameWord({...COOP_WORD, kind: NameWordKind.FILLER}),
    );
    act(() => result.current.addNameWord(GEHACKT_INPUT));
    // Geändertes Synonym = löschen + einfügen
    act(() =>
      result.current.replaceSynonym({...RUEEBLI_SYNONYM, nameB: "Möhren"}),
    );

    expect(result.current.changeCount).toBe(5);
  });

  test("discardChanges setzt den Entwurf auf den gespeicherten Stand zurück", async () => {
    const {result} = await renderLoadedEditor();
    act(() => result.current.addNameWord(GEHACKT_INPUT));
    act(() => result.current.removeSynonym(RUEEBLI_SYNONYM.uid));

    act(() => result.current.discardChanges());

    expect(result.current.draft).toStrictEqual(SAVED_RULES);
    expect(result.current.changeCount).toBe(0);
  });

  test("nach discardChanges landet eine neue Änderung nicht in saved", async () => {
    // Entwurf und gespeicherter Stand dürfen sich keine Arrays teilen
    const {result} = await renderLoadedEditor();
    act(() => result.current.removeSynonym(RUEEBLI_SYNONYM.uid));
    act(() => result.current.discardChanges());

    act(() => result.current.addNameWord(GEHACKT_INPUT));
    act(() => result.current.addSynonym(MOEHREN_INPUT));

    expect(result.current.saved).toStrictEqual(SAVED_RULES);
    expect(result.current.changeCount).toBe(2);
  });
});

/* =====================================================================
// Speichern
// ===================================================================== */
describe("useNameRulesEditor: Speichern", () => {
  test("übergibt Änderungen, gespeicherten Stand, Datenbank und Person", async () => {
    const {result} = await renderLoadedEditor();
    act(() => result.current.addNameWord(GEHACKT_INPUT));

    await act(() => result.current.save());

    expect(mockSaveNameRulesChanges).toHaveBeenCalledWith({
      changes: expect.objectContaining({
        nameWordsToInsert: [{...GEHACKT_INPUT, uid: "uuid-1"}],
      }),
      saved: SAVED_RULES,
      database: mockDatabase,
      authUser: mockAuthUser,
    });
  });

  test("ohne Änderungen wird nichts gespeichert", async () => {
    const {result} = await renderLoadedEditor();

    await act(() => result.current.save());

    expect(mockSaveNameRulesChanges).not.toHaveBeenCalled();
  });

  test("isSaving ist während des Speicherns true, danach false", async () => {
    let finishSave: (failures: never[]) => void = () => {};
    mockSaveNameRulesChanges.mockReturnValueOnce(
      new Promise((resolve) => {
        finishSave = resolve;
      }),
    );
    const {result} = await renderLoadedEditor();
    act(() => result.current.addNameWord(GEHACKT_INPUT));

    let savePromise: Promise<void> = Promise.resolve();
    act(() => {
      savePromise = result.current.save();
    });
    expect(result.current.isSaving).toBe(true);

    await act(async () => {
      finishSave([]);
      await savePromise;
    });
    expect(result.current.isSaving).toBe(false);
  });

  test("lädt nach dem Speichern neu; Entwurf = neuer Stand", async () => {
    const {result} = await renderLoadedEditor();
    act(() => result.current.addNameWord(GEHACKT_INPUT));
    mockGetAllNameWords.mockResolvedValueOnce(RELOADED_WORDS);

    await act(() => result.current.save());

    expect(mockGetAllNameWords).toHaveBeenCalledTimes(2);
    expect(mockGetAllSynonyms).toHaveBeenCalledTimes(2);
    expect(result.current.saved.nameWords).toStrictEqual(RELOADED_WORDS);
    expect(result.current.draft.nameWords).toStrictEqual(RELOADED_WORDS);
    expect(result.current.changeCount).toBe(0);
  });

  test("lädt auch neu, wenn Einträge gescheitert sind", async () => {
    mockSaveNameRulesChanges.mockResolvedValueOnce([
      {label: "gehackt", reason: NameRulesSaveFailureReason.ALREADY_EXISTS},
    ]);
    const {result} = await renderLoadedEditor();
    act(() => result.current.addNameWord(GEHACKT_INPUT));

    await act(() => result.current.save());

    expect(mockGetAllNameWords).toHaveBeenCalledTimes(2);
    expect(result.current.changeCount).toBe(0);
  });

  test("saveResult enthält die gescheiterten Einträge", async () => {
    const failures = [
      {label: "gehackt", reason: NameRulesSaveFailureReason.ALREADY_EXISTS},
    ];
    mockSaveNameRulesChanges.mockResolvedValueOnce(failures);
    const {result} = await renderLoadedEditor();
    expect(result.current.saveResult).toBeNull();
    act(() => result.current.addNameWord(GEHACKT_INPUT));

    await act(() => result.current.save());

    expect(result.current.saveResult).toStrictEqual({failures});
  });

  test("eine neue Änderung blendet das alte Ergebnis aus", async () => {
    const {result} = await renderLoadedEditor();
    act(() => result.current.addNameWord(GEHACKT_INPUT));
    await act(() => result.current.save());
    expect(result.current.saveResult).toStrictEqual({failures: []});

    act(() => result.current.removeNameWord(COOP_WORD.uid));

    expect(result.current.saveResult).toBeNull();
  });

  test("sendet NAME_RULES_SAVED mit Anzahl Änderungen und gescheiterten", async () => {
    mockSaveNameRulesChanges.mockResolvedValueOnce([
      {label: "gehackt", reason: NameRulesSaveFailureReason.NOT_ALLOWED},
    ]);
    const {result} = await renderLoadedEditor();
    act(() => result.current.addNameWord(GEHACKT_INPUT));
    act(() => result.current.removeNameWord(VEGAN_WORD.uid));

    await act(() => result.current.save());

    expect(mockTrackEvent).toHaveBeenCalledWith(
      AnalyticsEvent.NAME_RULES_SAVED,
      {changes: 2, failed: 1, role: "admin"},
    );
  });
});
