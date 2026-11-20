import {
  NameProperty,
  NameWordKind,
} from "../../components/Product/Matching/productMatching.types";
import {EntryStatus} from "../../components/Product/NameRules/entryStatus";
import {
  NameRulesSaveFailureReason,
  NameWordProblem,
  SynonymProblem,
} from "../../components/Product/NameRules/nameRules.types";

export const NAME_RULES_TITLE = "Wortliste und Synonyme";

export const NAME_RULES_TAB_SYNONYMS = "Synonyme";

export const NAME_RULES_TAB_LABEL = (label: string, count: number): string =>
  `${label} (${count})`;

export const NAME_RULES_APPLY = "Übernehmen";

export const NAME_RULES_CHANGE_COUNT = (count: number): string =>
  `Du hast ${count} ${count === 1 ? "ungespeicherte Änderung" : "ungespeicherte Änderungen"}.`;

export const NAME_RULES_DISCARD_QUESTION =
  "Ungespeicherte Änderungen verwerfen? Sie gehen dabei verloren.";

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
  [EntryStatus.NEW]: "Neu",
  [EntryStatus.CHANGED]: "Geändert",
};

export const NAME_RULES_EDIT_ENTRY = (name: string): string =>
  `Eintrag ${name} bearbeiten`;

export const NAME_RULES_DELETE_ENTRY = (name: string): string =>
  `Eintrag ${name} löschen`;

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
  "Zwei Begriffe für dasselbe Produkt, zum Beispiel Rüebli und Karotten. Bei der Duplikatsuche gelten sie als gleich.";

/** Hinweis bei offener Eingabe im Formular: beim Wechsel der Zeile und in der Fusszeile. */
export const NAME_RULES_PENDING_INPUT =
  "Zuerst die Eingabe übernehmen oder abbrechen.";

/**
 * Hinweis in der Fusszeile bei offener Eingabe: nennt die Tabs, damit klar
 * ist, wo die Eingabe steht, auch wenn gerade ein anderer Tab offen ist.
 */
export const NAME_RULES_PENDING_INPUT_IN_TABS = (tabNames: string[]): string =>
  tabNames.length === 1
    ? `Offene Eingabe im Tab «${tabNames[0]}»: zuerst übernehmen oder abbrechen.`
    : `Offene Eingaben in den Tabs ${tabNames.map((tabName) => `«${tabName}»`).join(" und ")}: zuerst übernehmen oder abbrechen.`;

/**
 * Gesprochener Text für ein Synonympaar; der Pfeil ↔ ist nur ein Symbol und
 * wird von Screenreadern sonst nicht oder als «Pfeil» vorgelesen.
 */
export const SYNONYM_SPOKEN_PAIR = (nameA: string, nameB: string): string =>
  `${nameA} gleichbedeutend mit ${nameB}`;

export const SYNONYMS_ALL = "Alle Synonyme";

export const NAME_RULES_TAB_WORDS = "Wortliste";

export const NAME_WORD_EXPLANATION =
  "Wörter, die bei der Duplikatsuche anders zählen. Zum Beispiel gehört «gehackt» ins Rezept, nicht ins Produkt.";
export const NAME_WORD_FIELD_WORD = "Wort";
export const NAME_WORD_FIELD_KIND = "Art";
export const NAME_WORD_FIELD_PROPERTY = "Eigenschaft";
export const NAME_WORD_FIELD_GENERIC_TERM = "Allgemeiner Begriff";

export const NAME_WORD_KIND: Record<NameWordKind, string> = {
  [NameWordKind.BRAND]: "Marke",
  [NameWordKind.DETAIL]: "Zubereitung",
  [NameWordKind.FILLER]: "Füllwort",
  [NameWordKind.NOT_A_PRODUCT]: "Kein Produkt",
  [NameWordKind.PROPERTY]: "Eigenschaft",
};

export const NAME_WORD_KIND_HELP: Record<NameWordKind, string> = {
  [NameWordKind.BRAND]: "allgemeiner Begriff statt Marke, zum Beispiel Haribo",
  [NameWordKind.DETAIL]: "gehört ins Rezept, zum Beispiel gehackt",
  [NameWordKind.FILLER]: "zählt beim Abgleich nicht, zum Beispiel und",
  [NameWordKind.NOT_A_PRODUCT]: "deutet auf eine Notiz hin, zum Beispiel für",
  [NameWordKind.PROPERTY]:
    "wird getrennt vom Namen geprüft, zum Beispiel vegan",
};

export const NAME_PROPERTY: Record<NameProperty, string> = {
  [NameProperty.GLUTEN_FREE]: "glutenfrei",
  [NameProperty.LACTOSE_FREE]: "laktosefrei",
  [NameProperty.VEGAN]: "vegan",
  [NameProperty.VEGETARIAN]: "vegetarisch",
};

export const NAME_WORD_PROBLEM: Record<NameWordProblem, string> = {
  [NameWordProblem.DUPLICATE]:
    "Dieses Wort gibt es schon, auch in anderer Schreibweise oder Art.",
  [NameWordProblem.EMPTY]:
    "Bitte ein Wort mit Buchstaben oder Ziffern eingeben.",
  [NameWordProblem.GENERIC_TERM_EMPTY]:
    "Bitte Buchstaben oder Ziffern eingeben oder das Feld leeren.",
  [NameWordProblem.GENERIC_TERM_TOO_LONG]: "Höchstens 100 Zeichen.",
  [NameWordProblem.PROPERTY_MISSING]: "Bitte eine Eigenschaft wählen.",
  [NameWordProblem.TOO_LONG]: "Höchstens 100 Zeichen.",
};
export const NAME_WORDS_EMPTY = "Noch keine Wörter.";

/**
 * Gesprochener Text für ein Wort mit Eigenschaft oder allgemeinem Begriff;
 * der Pfeil → ist nur ein Symbol und wird sonst nicht vorgelesen.
 */
export const NAME_WORD_SPOKEN_MAPPING = (
  word: string,
  target: string,
): string => `${word} wird zu ${target}`;

export const NAME_WORD_GROUP_LABEL = (label: string, count: number) =>
  `${label} (${count})`;
