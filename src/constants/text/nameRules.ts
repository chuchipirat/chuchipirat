import {EntryStatus} from "../../components/Product/NameRules/entryStatus";
import {
  NameRulesSaveFailureReason,
  SynonymProblem,
} from "../../components/Product/NameRules/nameRules.types";

export const NAME_RULES_TITLE = "Wortliste und Synonyme";

export const NAME_RULES_TAB_SYNONYMS = "Synonyme";

export const NAME_RULES_TAB_LABEL = (label: string, count: number): string =>
  `${label} (${count})`;

export const NAME_RULES_APPLY = "Übernehmen";

export const NAME_RULES_CHANGE_COUNT = (count: number): string =>
  `${count} ${count === 1 ? "Änderung" : "Änderungen"}`;

export const NAME_RULES_DISCARD_QUESTION =
  "Ungespeicherte Änderungen verwerfen?";

export const NAME_RULES_LOAD_ERROR =
  "Wortliste und Synonyme konnten nicht geladen werden.";

export const NAME_RULES_SAVE_SUCCESS = "Gespeichert.";

export const NAME_RULES_SAVE_FAILED = "Nicht gespeichert:";

export const NAME_RULES_RELOADED = "Die Liste ist neu geladen.";

/** Ein gescheiterter Eintrag in der Meldung, z.B. «gehackt: gibt es inzwischen». */
export const NAME_RULES_SAVE_FAILURE = (
  label: string,
  reason: string,
): string => `${label}: ${reason}`;
/** Grund, warum ein Eintrag nicht gespeichert wurde; ein Text pro Enum-Wert. */
export const NAME_RULES_SAVE_FAILURE_REASON: Record<
  NameRulesSaveFailureReason,
  string
> = {
  [NameRulesSaveFailureReason.ALREADY_EXISTS]: "gibt es inzwischen",
  [NameRulesSaveFailureReason.NOT_ALLOWED]: "keine Berechtigung",
  [NameRulesSaveFailureReason.UNEXPECTED]: "unerwarteter Fehler",
};

/** Markierung eines Eintrags in der Liste. */
export const NAME_RULES_ENTRY_STATUS: Record<EntryStatus, string> = {
  [EntryStatus.NEW]: "neu",
  [EntryStatus.CHANGED]: "geändert",
};

export const NAME_RULES_EDIT_ENTRY = (name: string): string =>
  `${name} bearbeiten`;

export const NAME_RULES_DELETE_ENTRY = (name: string): string =>
  `${name} löschen`;

export const SYNONYM_TERM = "Begriff";

export const SYNONYM_EQUIVALENT = "gleichbedeutend mit";

export const SYNONYMS_EMPTY = "Noch keine Synonyme.";

/** Fehlertext unter dem Formular, ein Text pro Problem. */
export const SYNONYM_PROBLEM: Record<SynonymProblem, string> = {
  [SynonymProblem.EMPTY]: "Bitte beide Begriffe ausfüllen.",
  [SynonymProblem.SAME_NAME]: "Bitte zwei verschiedene Begriffe eingeben.",
  [SynonymProblem.DUPLICATE]: "Dieses Paar gibt es schon, auch umgekehrt.",
};

/** Erklärung oben im Tab: was ein Synonym ist und wofür es zählt. */
export const SYNONYM_EXPLANATION =
  "Zwei Begriffe für dasselbe Produkt, z.B. Rüebli und Karotten. Bei der Duplikatsuche gelten sie als gleich.";

/** Hinweis bei offener Eingabe im Formular: beim Wechsel der Zeile und in der Fusszeile. */
export const NAME_RULES_PENDING_INPUT =
  "Zuerst die Eingabe übernehmen oder abbrechen.";

export const SYNONYMS_ALL = "Alle Synonyme";
