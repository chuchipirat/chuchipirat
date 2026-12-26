/**
 * Zustand des Dialogs «Wortliste und Synonyme»: lädt den gespeicherten Stand
 * (Wortliste, Synonyme, Aliasse), sammelt Änderungen in einem Entwurf und
 * speichert sie.
 *
 * Der Entwurf teilt nie Arrays mit dem gespeicherten Stand. Sonst würde eine
 * Änderung beide treffen, und `diffNameRules` fände keinen Unterschied mehr.
 */
import {useCallback, useEffect, useMemo, useState} from "react";
import {AnalyticsEvent} from "../../Analytics/analyticsEvents";
import {getAnalyticsRole, trackEvent} from "../../Analytics/analyticsService";
import {useDatabase} from "../../Database/DatabaseContext";
import {DatabaseService} from "../../Database/DatabaseService";
import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import {ProductSynonymDomain} from "../../Database/Repository/ProductSynonymRepository";
import {NewItemAlias} from "../../Database/Repository/ItemAliasRepository";
import {useAuthUser} from "../../Session/authUserContext";
import {captureUnexpectedError} from "../../../utils/errorUtils";
import {countEntryChanges, diffNameRules} from "./diffNameRules";
import {
  NameRulesChanges,
  NameRulesDraft,
  NameRulesSaveFailure,
} from "./nameRules.types";
import {saveNameRulesChanges} from "./saveNameRulesChanges";

/** Ergebnis des letzten Speicherns. */
export type NameRulesSaveResult = {
  /** Gescheiterte Einträge; leer, wenn alles gespeichert ist. */
  failures: NameRulesSaveFailure[];
};

/** Aktionen, die nur den Entwurf ändern. */
export type NameRulesDraftActions = {
  /** Hängt ein neues Wort an; die vorläufige uid vergibt der Hook. */
  addNameWord: (nameWord: Omit<ProductNameWordDomain, "uid">) => void;
  /** Ersetzt das Wort mit derselben uid an seiner Stelle. */
  replaceNameWord: (nameWord: ProductNameWordDomain) => void;
  /** Entfernt das Wort mit dieser uid. */
  removeNameWord: (nameWordUid: string) => void;
  /** Hängt ein neues Synonym an; die vorläufige uid vergibt der Hook. */
  addSynonym: (synonym: Omit<ProductSynonymDomain, "uid">) => void;
  /** Ersetzt das Synonym mit derselben uid an seiner Stelle. */
  replaceSynonym: (synonym: ProductSynonymDomain) => void;
  /** Entfernt das Synonym mit dieser uid. */
  removeSynonym: (synonymUid: string) => void;
  /** Hängt einen neuen Alias an; vorläufige uid vergibt der Hook, das Datum die DB. */
  addAlias: (alias: NewItemAlias) => void;
  /** Entfernt den Alias mit dieser uid. */
  removeAlias: (aliasUid: string) => void;
  /** Setzt den Entwurf auf den gespeicherten Stand zurück. */
  discardChanges: () => void;
};

/** Rückgabe von `useNameRulesEditor`. */
export type UseNameRulesEditorReturn = NameRulesDraftActions & {
  /** Stand beim letzten Laden. */
  saved: NameRulesDraft;
  /** Stand im Dialog, mit allen ungespeicherten Änderungen. */
  draft: NameRulesDraft;
  /** Schreibaufrufe, die den Entwurf speichern würden. */
  changes: NameRulesChanges;
  /** Anzahl Schreibaufrufe; ein geändertes Synonym zählt doppelt (für Analytics und Sperren). */
  changeCount: number;
  /** Anzahl geänderter Einträge, wie sie der Dialog anzeigt; ein geändertes Synonym zählt einmal. */
  entryChangeCount: number;
  /** `true`, solange geladen wird (auch nach dem Speichern). */
  isLoading: boolean;
  /** `true`, wenn das letzte Laden scheiterte; Speichern ist dann gesperrt. */
  hasLoadError: boolean;
  /** `true`, solange gespeichert wird. */
  isSaving: boolean;
  /** Ergebnis des letzten Speicherns; `null` nach jeder neuen Änderung. */
  saveResult: NameRulesSaveResult | null;
  /** Speichert den Entwurf und lädt danach neu. */
  save: () => Promise<void>;
};

const EMPTY_RULES: NameRulesDraft = {nameWords: [], synonyms: [], aliases: []};

/**
 * Kopiert die Listen, damit Entwurf und gespeicherter Stand keine Arrays teilen.
 *
 * @param rules Wortliste und Synonyme.
 * @returns Neues Objekt mit neuen Arrays; die Einträge selbst werden nie verändert.
 */
const copyRules = (rules: NameRulesDraft): NameRulesDraft => ({
  nameWords: [...rules.nameWords],
  synonyms: [...rules.synonyms],
  aliases: [...rules.aliases],
});

/**
 * Zählt die Schreibaufrufe über alle Listen.
 *
 * @param changes Ergebnis von `diffNameRules`.
 * @returns Summe der Listenlängen.
 */
const countChanges = (changes: NameRulesChanges): number =>
  Object.values(changes).reduce((sum, list) => sum + list.length, 0);

/**
 * Ersetzt den Eintrag mit derselben uid, die Reihenfolge bleibt.
 *
 * @param entries Bisherige Einträge.
 * @param replacement Neue Fassung.
 * @returns Neue Liste.
 */
const replaceByUid = <Entry extends {uid: string}>(
  entries: Entry[],
  replacement: Entry,
): Entry[] =>
  entries.map((entry) => (entry.uid === replacement.uid ? replacement : entry));

/**
 * Entfernt den Eintrag mit dieser uid.
 *
 * @param entries Bisherige Einträge.
 * @param uid uid des Eintrags.
 * @returns Neue Liste ohne den Eintrag.
 */
const removeByUid = <Entry extends {uid: string}>(
  entries: Entry[],
  uid: string,
): Entry[] => entries.filter((entry) => entry.uid !== uid);

/**
 * Lädt Wörter, Synonyme und Aliasse parallel und setzt Stand und Entwurf.
 *
 * @param database Datenbank mit den drei Repositories.
 * @returns Stand, Entwurf mit Setter, Ladezustand und `load` zum Neuladen.
 */
const useNameRulesLoading = (database: DatabaseService) => {
  const [saved, setSaved] = useState<NameRulesDraft>(EMPTY_RULES);
  const [draft, setDraft] = useState<NameRulesDraft>(EMPTY_RULES);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadError, setHasLoadError] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const [nameWords, synonyms, aliases] = await Promise.all([
        database.productNameWords.getAllNameWords(),
        database.productSynonyms.getAllSynonyms(),
        database.itemAliases.getAllAliases(),
      ]);
      setSaved({nameWords, synonyms, aliases});
      setDraft(copyRules({nameWords, synonyms, aliases}));
      setHasLoadError(false);
    } catch (error) {
      captureUnexpectedError(error, {context: "Wortliste laden"});
      setHasLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [database]);

  useEffect(() => {
    load();
  }, [load]);

  return {saved, draft, setDraft, isLoading, hasLoadError, load};
};

/**
 * Baut die Aktionen, die den Entwurf ändern.
 *
 * Jede Aktion blendet das Ergebnis des letzten Speicherns aus, damit kein
 * altes «Gespeichert.» neben neuen Änderungen steht.
 *
 * @param saved Gespeicherter Stand, Ziel von `discardChanges`.
 * @param setDraft Setter des Entwurfs.
 * @param clearSaveResult Blendet das letzte Ergebnis aus.
 * @returns Stabile Aktionen für den Dialog.
 */
const useDraftActions = (
  saved: NameRulesDraft,
  setDraft: (update: (draft: NameRulesDraft) => NameRulesDraft) => void,
  clearSaveResult: () => void,
): NameRulesDraftActions =>
  useMemo(() => {
    const updateDraft = (update: (draft: NameRulesDraft) => NameRulesDraft) => {
      clearSaveResult();
      setDraft(update);
    };
    return {
      addNameWord: (nameWord) =>
        updateDraft((draft) => ({
          ...draft,
          nameWords: [
            ...draft.nameWords,
            {...nameWord, uid: crypto.randomUUID()},
          ],
        })),
      replaceNameWord: (nameWord) =>
        updateDraft((draft) => ({
          ...draft,
          nameWords: replaceByUid(draft.nameWords, nameWord),
        })),
      removeNameWord: (nameWordUid) =>
        updateDraft((draft) => ({
          ...draft,
          nameWords: removeByUid(draft.nameWords, nameWordUid),
        })),
      addSynonym: (synonym) =>
        updateDraft((draft) => ({
          ...draft,
          synonyms: [...draft.synonyms, {...synonym, uid: crypto.randomUUID()}],
        })),
      replaceSynonym: (synonym) =>
        updateDraft((draft) => ({
          ...draft,
          synonyms: replaceByUid(draft.synonyms, synonym),
        })),
      removeSynonym: (synonymUid) =>
        updateDraft((draft) => ({
          ...draft,
          synonyms: removeByUid(draft.synonyms, synonymUid),
        })),
      addAlias: (alias) =>
        updateDraft((draft) => ({
          ...draft,
          aliases: [
            ...draft.aliases,
            {...alias, uid: crypto.randomUUID(), createdAt: ""},
          ],
        })),
      removeAlias: (aliasUid) =>
        updateDraft((draft) => ({
          ...draft,
          aliases: removeByUid(draft.aliases, aliasUid),
        })),
      discardChanges: () => updateDraft(() => copyRules(saved)),
    };
  }, [saved, setDraft, clearSaveResult]);

/** Eingaben für das Speichern im Hook. */
type NameRulesSavingParams = {
  /** Datenbank mit beiden Repositories. */
  database: DatabaseService;
  /** Lade-Zustand; liefert den gespeicherten Stand und `load` zum Neuladen. */
  loading: ReturnType<typeof useNameRulesLoading>;
  /** Schreibaufrufe aus `diffNameRules`. */
  changes: NameRulesChanges;
  /** Anzahl Schreibaufrufe. */
  changeCount: number;
};

/**
 * Speichert den Entwurf, meldet das Ergebnis und lädt danach neu.
 *
 * @param params Datenbank, Lade-Zustand, Änderungen und deren Anzahl.
 * @returns `save`, `isSaving`, das letzte Ergebnis und `clearSaveResult`.
 */
const useNameRulesSaving = ({
  database,
  loading,
  changes,
  changeCount,
}: NameRulesSavingParams) => {
  const authUser = useAuthUser();
  const [isSaving, setIsSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<NameRulesSaveResult | null>(
    null,
  );
  const clearSaveResult = useCallback(() => setSaveResult(null), []);

  const save = async () => {
    if (loading.hasLoadError || authUser === null || changeCount === 0) {
      return;
    }
    setIsSaving(true);
    const failures = await saveNameRulesChanges({
      changes,
      saved: loading.saved,
      database,
      authUser,
    });
    trackEvent(AnalyticsEvent.NAME_RULES_SAVED, {
      changes: changeCount,
      failed: failures.length,
      role: getAnalyticsRole(authUser),
    });
    // Auch bei gescheiterten Einträgen: Der Dialog zeigt, was wirklich gilt
    await loading.load();
    setSaveResult({failures});
    setIsSaving(false);
  };

  return {isSaving, saveResult, clearSaveResult, save};
};

/**
 * Lädt Wortliste, Synonyme und Aliasse und verwaltet den Entwurf des
 * Pflege-Dialogs.
 *
 * Nach dem Speichern wird immer neu geladen, auch wenn Einträge gescheitert
 * sind: Dann zeigt der Dialog, was wirklich in der Datenbank steht, auch
 * Änderungen anderer Admins.
 *
 * @returns Stand, Entwurf, Änderungen, Zustände und Aktionen.
 * @example
 * const editor = useNameRulesEditor();
 * editor.addNameWord({word: "gehackt", kind: NameWordKind.DETAIL, property: null, genericTerm: null});
 * await editor.save();
 */
export const useNameRulesEditor = (): UseNameRulesEditorReturn => {
  const database = useDatabase();
  const loading = useNameRulesLoading(database);
  const changes = useMemo(
    () => diffNameRules(loading.saved, loading.draft),
    [loading.saved, loading.draft],
  );
  const changeCount = countChanges(changes);
  const saving = useNameRulesSaving({database, loading, changes, changeCount});
  const actions = useDraftActions(
    loading.saved,
    loading.setDraft,
    saving.clearSaveResult,
  );

  return {
    ...actions,
    saved: loading.saved,
    draft: loading.draft,
    changes,
    changeCount,
    entryChangeCount: countEntryChanges(changes),
    isLoading: loading.isLoading,
    hasLoadError: loading.hasLoadError,
    isSaving: saving.isSaving,
    saveResult: saving.saveResult,
    save: saving.save,
  };
};
