/**
 * Markierung «neu»/«geändert» für Einträge im Pflege-Dialog.
 *
 * Abgeleitet aus denselben Änderungen, die beim Speichern geschrieben werden,
 * damit die Liste nie etwas anderes verspricht, als gespeichert wird.
 */
import {NameRulesChanges, NameRulesDraft} from "./nameRules.types";

/** Markierung eines Eintrags; unveränderte Einträge haben keine. */
export enum EntryStatus {
  /** Wird beim Speichern neu angelegt. */
  NEW = "new",
  /** Gespeicherter Eintrag mit geänderten Feldern. */
  CHANGED = "changed",
}

/**
 * Bestimmt die Markierung eines Eintrags im Entwurf.
 *
 * Ein geändertes Synonym steht in `synonymsToInsert`, weil es gelöscht und neu
 * eingefügt wird; es gilt trotzdem als «geändert», wenn seine uid schon
 * gespeichert ist.
 *
 * @param uid uid des Worts, Synonyms oder Alias.
 * @param changes Ergebnis von `diffNameRules`.
 * @param saved Gespeicherter Stand, um neue von geänderten Synonymen zu trennen.
 * @returns `EntryStatus` oder `null`, wenn der Eintrag unverändert ist.
 * @example
 * getEntryStatus(word.uid, diffNameRules(saved, draft), saved) // EntryStatus.NEW
 */
export const getEntryStatus = (
  uid: string,
  changes: NameRulesChanges,
  saved: NameRulesDraft,
): EntryStatus | null => {
  if (changes.nameWordsToUpdate.some((nameWord) => nameWord.uid === uid)) {
    return EntryStatus.CHANGED;
  }

  if (changes.nameWordsToInsert.some((nameWord) => nameWord.uid === uid)) {
    return EntryStatus.NEW;
  }

  if (changes.synonymsToInsert.some((synonym) => synonym.uid === uid)) {
    if (saved.synonyms.some((synonym) => synonym.uid === uid)) {
      return EntryStatus.CHANGED;
    }
    return EntryStatus.NEW;
  }

  // Aliasse werden nie geändert, nur neu angelegt
  if (changes.aliasesToInsert.some((alias) => alias.uid === uid)) {
    return EntryStatus.NEW;
  }

  return null;
};
