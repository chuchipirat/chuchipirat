/**
 * Schreibt die Änderungen eines Entwurfs von Wortliste, Synonymen und Aliassen.
 *
 * Kein React: alles läuft über die übergebene Datenbank, darum ohne Rendern
 * testbar. Die Aufrufe laufen einzeln und der Reihe nach; ein gescheiterter
 * Eintrag hält die übrigen nicht auf, sondern landet mit Namen in der Rückgabe.
 */
import {DatabaseService} from "../../Database/DatabaseService";
import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import {ProductSynonymDomain} from "../../Database/Repository/ProductSynonymRepository";
import {ItemAliasDomain} from "../../Database/Repository/ItemAliasRepository";
import {AuthUser} from "../../Session/authUser.class";
import {
  captureUnexpectedError,
  isRlsViolationError,
} from "../../../utils/errorUtils";
import {
  NameRulesChanges,
  NameRulesDraft,
  NameRulesSaveFailure,
  NameRulesSaveFailureReason,
} from "./nameRules.types";

/** Postgres-Code für einen verletzten eindeutigen Index. */
const UNIQUE_VIOLATION_CODE = "23505";

/** Eingaben für das Speichern. */
type SaveNameRulesParams = {
  /** Schreibaufrufe aus `diffNameRules`. */
  changes: NameRulesChanges;
  /** Stand beim Laden; liefert die Namen der gelöschten Einträge. */
  saved: NameRulesDraft;
  /** Datenbank mit den Repositories für Wortliste, Synonyme und Aliasse. */
  database: DatabaseService;
  /** Angemeldete Person für Einfügen und Ändern. */
  authUser: AuthUser;
};

/**
 * Bestimmt, warum ein Schreibaufruf gescheitert ist.
 *
 * Nur unerwartete Fehler gehen an Sentry: Ein inzwischen angelegtes gleiches
 * Wort oder eine entzogene Berechtigung sind erwartbar, wenn mehrere Admins
 * gleichzeitig pflegen.
 *
 * @param error Der geworfene Wert, meist ein PostgREST-Fehlerobjekt.
 * @returns Grund für die Meldung im Dialog.
 * @example
 * toFailureReason({code: "23505", message: "duplicate key"})
 * // NameRulesSaveFailureReason.ALREADY_EXISTS
 */
const toFailureReason = (error: unknown): NameRulesSaveFailureReason => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === UNIQUE_VIOLATION_CODE
  ) {
    return NameRulesSaveFailureReason.ALREADY_EXISTS;
  }
  if (isRlsViolationError(error)) {
    return NameRulesSaveFailureReason.NOT_ALLOWED;
  }
  // Übergeht Netzfehler selbst, darum hier ohne eigene Prüfung
  captureUnexpectedError(error, {context: "Wortliste speichern"});
  return NameRulesSaveFailureReason.UNEXPECTED;
};

/**
 * Führt einen Schreibaufruf aus und hält ihn fest, falls er scheitert.
 *
 * Wirft nie: Ein gescheiterter Eintrag soll die übrigen nicht aufhalten.
 *
 * @param label Name des Eintrags für die Meldung, z.B. «Rüebli ↔ Karotten».
 * @param write Startet den Aufruf; eine Funktion, damit er erst im `try` beginnt.
 * @param failures Liste der gescheiterten Einträge; wird ergänzt.
 * @example
 * await writeOrRecordFailure(
 *   "gehackt",
 *   () => database.productNameWords.deleteNameWord(uid),
 *   failures,
 * );
 */
const writeOrRecordFailure = async (
  label: string,
  write: () => Promise<unknown>,
  failures: NameRulesSaveFailure[],
): Promise<void> => {
  try {
    await write();
  } catch (error) {
    failures.push({label, reason: toFailureReason(error)});
  }
};

/**
 * Bildet den Namen eines Synonyms für die Meldung.
 *
 * @param synonym Synonympaar.
 * @returns Beide Namen, verbunden mit «↔».
 * @example
 * toSynonymLabel(rueebli) // "Rüebli ↔ Karotten"
 */
const toSynonymLabel = (synonym: ProductSynonymDomain): string =>
  `${synonym.nameA} ↔ ${synonym.nameB}`;

/**
 * Sucht den Namen eines gelöschten Worts im gespeicherten Stand.
 *
 * @param nameWordUid uid des Worts.
 * @param saved Stand beim Laden.
 * @returns Das Wort; die uid, falls es dort fehlt (sollte nicht vorkommen).
 */
const toSavedNameWordLabel = (
  nameWordUid: string,
  saved: NameRulesDraft,
): string =>
  saved.nameWords.find((nameWord) => nameWord.uid === nameWordUid)?.word ??
  nameWordUid;

/**
 * Sucht den Namen eines gelöschten Synonyms im gespeicherten Stand.
 *
 * @param synonymUid uid des Synonyms.
 * @param saved Stand beim Laden.
 * @returns «Name A ↔ Name B»; die uid, falls es dort fehlt.
 */
const toSavedSynonymLabel = (
  synonymUid: string,
  saved: NameRulesDraft,
): string => {
  const synonym = saved.synonyms.find(
    (savedSynonym) => savedSynonym.uid === synonymUid,
  );
  return synonym !== undefined ? toSynonymLabel(synonym) : synonymUid;
};

/**
 * Sucht den Namen eines gelöschten Alias im gespeicherten Stand.
 *
 * @param aliasUid uid des Alias.
 * @param saved Stand beim Laden.
 * @returns Der Alias; die uid, falls er dort fehlt.
 */
const toSavedAliasLabel = (aliasUid: string, saved: NameRulesDraft): string =>
  saved.aliases.find((alias) => alias.uid === aliasUid)?.name ?? aliasUid;

/**
 * Bildet den Namen eines Alias für die Meldung.
 *
 * @param alias Alias aus dem Entwurf.
 * @returns Der Alias in Originalschreibweise.
 */
const toAliasLabel = (alias: ItemAliasDomain): string => alias.name;

/**
 * Schreibt die Einträge einer Liste einzeln und der Reihe nach.
 *
 * @param entries Einträge, z.B. zu löschende uids oder neue Wörter.
 * @param toLabel Name eines Eintrags für die Meldung.
 * @param write Schreibaufruf für einen Eintrag.
 * @param failures Liste der gescheiterten Einträge; wird ergänzt.
 * @example
 * await writeEach(uids, (uid) => uid, (uid) => repository.deleteSynonym(uid), failures);
 */
const writeEach = async <Entry>(
  entries: Entry[],
  toLabel: (entry: Entry) => string,
  write: (entry: Entry) => Promise<unknown>,
  failures: NameRulesSaveFailure[],
): Promise<void> => {
  // Einzeln mit await statt Promise.all: Gelöschtes muss weg sein, bevor
  // derselbe Name neu eingefügt wird
  for (const entry of entries) {
    await writeOrRecordFailure(toLabel(entry), () => write(entry), failures);
  }
};

/**
 * Bildet den Namen eines Worts für die Meldung.
 *
 * @param nameWord Eintrag der Wortliste.
 * @returns Das Wort in Originalschreibweise.
 */
const toNameWordLabel = (nameWord: ProductNameWordDomain): string =>
  nameWord.word;

/**
 * Schreibt die Änderungen an der Wortliste: löschen, ändern, einfügen.
 *
 * @param params Änderungen, gespeicherter Stand, Datenbank, Person.
 * @param failures Liste der gescheiterten Einträge; wird ergänzt.
 */
const saveNameWordChanges = async (
  {changes, saved, database, authUser}: SaveNameRulesParams,
  failures: NameRulesSaveFailure[],
): Promise<void> => {
  const repository = database.productNameWords;

  await writeEach(
    changes.nameWordsToDelete,
    (nameWordUid) => toSavedNameWordLabel(nameWordUid, saved),
    (nameWordUid) => repository.deleteNameWord(nameWordUid),
    failures,
  );
  await writeEach(
    changes.nameWordsToUpdate,
    toNameWordLabel,
    (nameWord) => repository.updateNameWord(nameWord, authUser),
    failures,
  );
  // Ohne vorläufige uid, die Datenbank vergibt die echte
  await writeEach(
    changes.nameWordsToInsert,
    toNameWordLabel,
    ({word, kind, property, genericTerm}) =>
      repository.insertNameWord({word, kind, property, genericTerm}, authUser),
    failures,
  );
};

/**
 * Schreibt die Änderungen an den Synonymen: löschen, dann einfügen.
 *
 * @param params Änderungen, gespeicherter Stand, Datenbank, Person.
 * @param failures Liste der gescheiterten Einträge; wird ergänzt.
 */
const saveSynonymChanges = async (
  {changes, saved, database, authUser}: SaveNameRulesParams,
  failures: NameRulesSaveFailure[],
): Promise<void> => {
  const repository = database.productSynonyms;

  await writeEach(
    changes.synonymsToDelete,
    (synonymUid) => toSavedSynonymLabel(synonymUid, saved),
    (synonymUid) => repository.deleteSynonym(synonymUid),
    failures,
  );
  await writeEach(
    changes.synonymsToInsert,
    toSynonymLabel,
    ({nameA, nameB}) => repository.insertSynonym({nameA, nameB}, authUser),
    failures,
  );
};

/**
 * Schreibt die Änderungen an den Aliassen: löschen, dann einfügen.
 *
 * @param params Änderungen, gespeicherter Stand, Datenbank, Person.
 * @param failures Liste der gescheiterten Einträge; wird ergänzt.
 */
const saveAliasChanges = async (
  {changes, saved, database, authUser}: SaveNameRulesParams,
  failures: NameRulesSaveFailure[],
): Promise<void> => {
  const repository = database.itemAliases;

  await writeEach(
    changes.aliasesToDelete,
    (aliasUid) => toSavedAliasLabel(aliasUid, saved),
    (aliasUid) => repository.deleteAlias(aliasUid),
    failures,
  );
  // Ohne vorläufige uid und Datum, beides setzt die Datenbank
  await writeEach(
    changes.aliasesToInsert,
    toAliasLabel,
    ({itemType, itemUid, name, source}) =>
      repository.insertAlias({itemType, itemUid, name, source}, authUser),
    failures,
  );
};

/**
 * Speichert einen Entwurf: Wörter löschen, ändern, einfügen, dann Synonyme
 * löschen und einfügen, dann Aliasse löschen und einfügen.
 *
 * Wirft nie. Jeder Aufruf läuft für sich; was scheitert, kommt mit Namen und
 * Grund zurück, der Rest wird trotzdem geschrieben.
 *
 * @param params Änderungen, gespeicherter Stand, Datenbank, Person.
 * @returns Gescheiterte Einträge in der Reihenfolge der Aufrufe; leer, wenn alles geklappt hat.
 * @example
 * const failures = await saveNameRulesChanges({
 *   changes: diffNameRules(saved, draft),
 *   saved,
 *   database,
 *   authUser,
 * });
 */
export const saveNameRulesChanges = async (
  params: SaveNameRulesParams,
): Promise<NameRulesSaveFailure[]> => {
  const failures: NameRulesSaveFailure[] = [];
  await saveNameWordChanges(params, failures);
  await saveSynonymChanges(params, failures);
  await saveAliasChanges(params, failures);
  return failures;
};
