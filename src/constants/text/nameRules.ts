/**
 * Texte des Dialogs «Wortliste und Synonyme», geordnet wie der Dialog:
 * Rahmen, Speichern, geteilte Listen-Texte, dann je Tab.
 * Wortlaut nach `.claude/docs/ux-writing.md` (Admin-Bereich: neutral, knapp).
 */
import {NameHintKind} from "../../components/Product/Matching/nameHint.types";
import {
  ItemAliasSource,
  MatchSource,
  NameProperty,
  NameWordKind,
} from "../../components/Product/Matching/productMatching.types";
import {EntryStatus} from "../../components/Product/NameRules/entryStatus";
import {
  NameRulesSaveFailureReason,
  NameWordProblem,
  ResultChange,
  SynonymProblem,
} from "../../components/Product/NameRules/nameRules.types";
import {formatCount} from "../../utils/numberUtils";
import {AliasProblem} from "../../components/Product/NameRules/aliasValidation";

/* =====================================================================
// Dialog: Rahmen und Fusszeile
// ===================================================================== */
export const NAME_RULES_TITLE = "Wortliste und Synonyme";
export const NAME_RULES_TAB_WORDS = "Wortliste";
export const NAME_RULES_TAB_SYNONYMS = "Synonyme";
export const NAME_RULES_TAB_TESTER = "Testen";
export const NAME_RULES_TAB_ALIASES = "Aliasse";

/**
 * Beschriftung mit Anzahl, für Tabs und Gruppen der Wortliste.
 *
 * @example
 * NAME_RULES_LABEL_WITH_COUNT("Wortliste", 54) // "Wortliste (54)"
 */
export const NAME_RULES_LABEL_WITH_COUNT = (
  label: string,
  count: number,
): string => `${label} (${formatCount(count)})`;

/** Fusszeile: Anzahl ungespeicherter Änderungen, Einzahl oder Mehrzahl. */
export const NAME_RULES_CHANGE_COUNT = (count: number): string =>
  `Du hast ${formatCount(count)} ${count === 1 ? "ungespeicherte Änderung" : "ungespeicherte Änderungen"}.`;

export const NAME_RULES_DISCARD_QUESTION =
  "Ungespeicherte Änderungen verwerfen? Sie gehen dabei verloren.";

/** Hinweis bei offener Eingabe im Formular: beim Wechsel der Zeile und am Feld. */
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

export const NAME_RULES_LOAD_ERROR =
  "Wortliste und Synonyme konnten nicht geladen werden.";

/* =====================================================================
// Dialog: Ergebnis des Speicherns
// ===================================================================== */
export const NAME_RULES_SAVE_SUCCESS = "Gespeichert.";
export const NAME_RULES_SAVE_FAILED = "Nicht gespeichert:";
export const NAME_RULES_RELOADED = "Die Liste ist neu geladen.";

/** Ein gescheiterter Eintrag in der Meldung, zum Beispiel «gehackt: gibt es inzwischen». */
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

/* =====================================================================
// Formulare und Listen (Wortliste und Synonyme)
// ===================================================================== */
/** Button eines bearbeiteten Eintrags; neu heisst er «Hinzufügen». */
export const NAME_RULES_APPLY = "Übernehmen";

/** Markierung eines Eintrags in der Liste. */
export const NAME_RULES_ENTRY_STATUS: Record<EntryStatus, string> = {
  [EntryStatus.NEW]: "Neu",
  [EntryStatus.CHANGED]: "Geändert",
};

/** `aria-label` einer Zeile; nennt den Eintrag. */
export const NAME_RULES_EDIT_ENTRY = (name: string): string =>
  `Eintrag ${name} bearbeiten`;

/** `aria-label` des Papierkorbs; nennt den Eintrag. */
export const NAME_RULES_DELETE_ENTRY = (name: string): string =>
  `Eintrag ${name} löschen`;

/* =====================================================================
// Tab «Wortliste»
// ===================================================================== */
export const NAME_WORD_EXPLANATION =
  "Wörter, die bei der Duplikatsuche anders zählen. Zum Beispiel gehört «gehackt» ins Rezept, nicht ins Produkt.";
export const NAME_WORD_FIELD_WORD = "Wort";
export const NAME_WORD_FIELD_KIND = "Art";
export const NAME_WORD_FIELD_PROPERTY = "Eigenschaft";
export const NAME_WORD_FIELD_GENERIC_TERM = "Allgemeiner Begriff";
export const NAME_WORDS_EMPTY = "Noch keine Wörter.";

/** Name pro Art, in der Auswahl und als Gruppenüberschrift. */
export const NAME_WORD_KIND: Record<NameWordKind, string> = {
  [NameWordKind.BRAND]: "Marke",
  [NameWordKind.DETAIL]: "Zubereitung",
  [NameWordKind.FILLER]: "Füllwort",
  [NameWordKind.NOT_A_PRODUCT]: "Notizwort",
  [NameWordKind.PROPERTY]: "Eigenschaft",
};

/** Beschreibung pro Art, nur im geöffneten Dropdown: Halbsatz ohne Punkt. */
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

/** Fehlertext am Feld, ein Text pro Problem. */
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

/**
 * Gesprochener Text für ein Wort mit Eigenschaft oder allgemeinem Begriff;
 * der Pfeil → ist nur ein Symbol und wird sonst nicht vorgelesen.
 */
export const NAME_WORD_SPOKEN_MAPPING = (
  word: string,
  target: string,
): string => `${word} wird zu ${target}`;

/* =====================================================================
// Tab «Synonyme»
// ===================================================================== */
/** Erklärung oben im Tab: was ein Synonym ist und wofür es zählt. */
export const SYNONYM_EXPLANATION =
  "Zwei Begriffe für dasselbe Produkt, zum Beispiel Rüebli und Karotten. Bei der Duplikatsuche gelten sie als gleich.";
export const SYNONYM_TERM = "Begriff";
export const SYNONYM_EQUIVALENT = "gleichbedeutend mit";
export const SYNONYMS_EMPTY = "Noch keine Synonyme.";
/** Titel der Liste auf dem Handy, wo die Spaltenköpfe fehlen. */
export const SYNONYMS_ALL = "Alle Synonyme";

/** Fehlertext unter dem Formular, ein Text pro Problem. */
export const SYNONYM_PROBLEM: Record<SynonymProblem, string> = {
  [SynonymProblem.EMPTY]: "Bitte beide Begriffe ausfüllen.",
  [SynonymProblem.TOO_LONG]: "Höchstens 100 Zeichen.",
  [SynonymProblem.SAME_NAME]: "Bitte zwei verschiedene Begriffe eingeben.",
  [SynonymProblem.DUPLICATE]: "Dieses Paar gibt es schon, auch umgekehrt.",
};

/**
 * Gesprochener Text für ein Synonympaar; der Pfeil ↔ ist nur ein Symbol und
 * wird von Screenreadern sonst nicht oder als «Pfeil» vorgelesen.
 */
export const SYNONYM_SPOKEN_PAIR = (nameA: string, nameB: string): string =>
  `${nameA} gleichbedeutend mit ${nameB}`;

/* =====================================================================
// Tab «Testen»
// ===================================================================== */
export const RULE_TESTER_EXPLANATION =
  "Prüfe, was deine Änderungen bewirken, bevor du speicherst.";

/* ------------------------------------------
// Testen: Hinweise oben im Tab
// ------------------------------------------ */
export const RULE_TESTER_PENDING_INPUT =
  "Offene Eingaben zählen noch nicht: zuerst übernehmen oder abbrechen.";
export const RULE_TESTER_MATERIAL_ERROR =
  "Materialien konnten nicht geladen werden. Der Test läuft ohne Materialien.";
export const RULE_TESTER_CALCULATION_ERROR =
  "Die Berechnung ist fehlgeschlagen. Versuche es nochmals.";

/* ------------------------------------------
// Testen: Name testen
// ------------------------------------------ */
export const RULE_TESTER_NAME_TITLE = "Name testen";
export const RULE_TESTER_NAME_FIELD = "Name";
export const RULE_TESTER_BUTTON_TEST = "Testen";
export const RULE_TESTER_COLUMN_SAVED = "Gespeichert";
export const RULE_TESTER_COLUMN_DRAFT = "Mit deinen Änderungen";
/** Spaltentitel, wenn es nichts zu vergleichen gibt. */
export const RULE_TESTER_COLUMN_RESULT = "Ergebnis";
/** Liste der Zeilen, die sich mit dem Entwurf unterscheiden. */
export const RULE_TESTER_ROWS_CHANGED = "Abweichend";
/** Liste der Zeilen, die gleich bleiben; auf dem Handy als Überschrift. */
export const RULE_TESTER_ROWS_UNCHANGED = "Unverändert";
/** Rechte Spalte einer Zeile, die sich nicht ändert. */
export const RULE_TESTER_VALUE_SAME = "gleich";
/** Wert einer Seite, auf der die Hinweis-Art fehlt. */
export const RULE_TESTER_VALUE_NONE = "Keine";
/** Wert eines Hinweises ohne Wort und ohne Vorschläge. */
export const RULE_TESTER_HINT_FOUND = "erkannt";
export const RULE_TESTER_NO_HINTS = "Keine Hinweise.";
export const RULE_TESTER_NO_CHANGES =
  "Du hast keine ungespeicherten Änderungen. Das Ergebnis gilt für die gespeicherten Einträge.";
export const RULE_TESTER_NAME_OUTDATED =
  "Du hast seit dem Test etwas geändert. Teste nochmals.";

/** Chip an einer Zeile oder einem Paar. */
export const RULE_TESTER_CHANGE: Record<ResultChange, string> = {
  [ResultChange.ADDED]: "Neu",
  [ResultChange.REMOVED]: "Wegfällt",
  [ResultChange.CHANGED]: "Geändert",
};

/**
 * Zeilenbeschriftung pro Hinweis-Art. Als Nomen, weil die Zeile daneben einen
 * Wert trägt; wo es passt, dieselben Wörter wie die Arten der Wortliste.
 */
export const RULE_TESTER_HINT_KIND: Record<NameHintKind, string> = {
  [NameHintKind.EXACT_PRODUCT]: "Gleicher Name",
  [NameHintKind.DEACTIVATED_PRODUCT]: "Gleicher Name, deaktiviert",
  [NameHintKind.ALIAS]: "Anderer Name (Alias)",
  [NameHintKind.SIMILAR_PRODUCT]: "Ähnliche Produkte",
  [NameHintKind.CONTAINS_PRODUCT]: "Enthaltene Produkte",
  [NameHintKind.OTHER_LIST]: "In der anderen Liste",
  [NameHintKind.DETAIL_WORD]: "Zubereitung",
  [NameHintKind.PROPERTY]: "Eigenschaft",
  [NameHintKind.COMBINATION]: "Mehrere Produkte",
  [NameHintKind.BRAND]: "Marke",
  [NameHintKind.NOT_A_PRODUCT]: "Notizwort",
};

/* ------------------------------------------
// Testen: Produkte auf Duplikate prüfen
// ------------------------------------------ */
export const RULE_TESTER_DUPLICATES_TITLE = "Produkte auf Duplikate prüfen";
export const RULE_TESTER_DUPLICATES_EXPLANATION =
  "Du siehst, welche Produkte als mögliche Duplikate gelten, mit und ohne deine Änderungen.";
export const RULE_TESTER_BUTTON_SEARCH_DUPLICATES = "Duplikate suchen";
/** Ohne Änderungen wäre das Ergebnis immer «keine Änderung». */
export const RULE_TESTER_DUPLICATES_NEEDS_CHANGES =
  "Du kannst Duplikate suchen, sobald du etwas geändert hast.";
export const RULE_TESTER_DUPLICATES_OUTDATED =
  "Du hast seit der Suche etwas geändert. Suche nochmals.";
/** Name der Liste mit den geänderten Paaren, für Screenreader. */
export const RULE_TESTER_PAIRS = "Mögliche Duplikate";

/**
 * Zweiter Name eines Paars, auf dem Handy in einer eigenen Zeile. Bewusst
 * ohne «↔»: das Symbol steht im Dialog für Synonyme.
 */
export const RULE_TESTER_PAIR_SECOND = (nameB: string): string =>
  `und ${nameB}`;

/** Satz unter einer gekürzten Paar-Liste. @param count Anzahl nicht angezeigter Paare. */
export const RULE_TESTER_MORE_PAIRS = (count: number): string =>
  count === 1
    ? "1 weiteres Paar wird nicht angezeigt."
    : `${formatCount(count)} weitere Paare werden nicht angezeigt.`;

/** «3 neue mögliche Duplikate» bzw. «1 neues mögliches Duplikat». */
const addedDuplicates = (count: number): string =>
  count === 1
    ? "1 neues mögliches Duplikat"
    : `${formatCount(count)} neue mögliche Duplikate`;

/**
 * Zusammenfassung der Duplikat-Suche in einem Satz. Nennt neue und
 * wegfallende Paare getrennt, damit sich die beiden nicht gegenseitig
 * aufheben.
 *
 * @param added Anzahl neuer Paare.
 * @param removed Anzahl wegfallender Paare.
 * @returns Satz mit Punkt.
 * @example
 * RULE_TESTER_DUPLICATES_SUMMARY(3, 1)
 * // "Mit deinen Änderungen: 3 neue mögliche Duplikate, 1 fällt weg."
 */
export const RULE_TESTER_DUPLICATES_SUMMARY = (
  added: number,
  removed: number,
): string => {
  if (added === 0 && removed === 0)
    return "Deine Änderungen verändern die möglichen Duplikate nicht.";
  if (added === 0)
    return removed === 1
      ? "Mit deinen Änderungen fällt 1 mögliches Duplikat weg."
      : `Mit deinen Änderungen fallen ${formatCount(removed)} mögliche Duplikate weg.`;
  if (removed === 0) return `Mit deinen Änderungen: ${addedDuplicates(added)}.`;

  const removedPart =
    removed === 1 ? "1 fällt weg" : `${formatCount(removed)} fallen weg`;
  return `Mit deinen Änderungen: ${addedDuplicates(added)}, ${removedPart}.`;
};

/* ------------------------------------------
// Tab «Aliasse»
// ------------------------------------------ */
export const ALIAS_EXPLANATION =
  "Andere Namen, die zu einem Produkt oder Material führen, zum Beispiel Cannelle zu Zimt. Bei der Produkterkennung zählt ein Alias wie der Name.";
export const ALIAS_FIELD_LIST = "Liste";
export const ALIAS_FIELD_NAME = "Alias";
export const ALIAS_EMPTY =
  "Noch keine Aliasse. Sie entstehen beim Zusammenführen und Umbenennen oder hier von Hand.";
export const ALIAS_MATERIALS_LOAD_ERROR =
  "Die Materialien konnten nicht geladen werden. Material-Aliasse zeigen darum kein Ziel.";
export const ALIAS_UNKNOWN_TARGET = "(unbekannt)";

/** Herkunft eines Alias in der Liste. */
export const ALIAS_SOURCE: Record<ItemAliasSource, string> = {
  [ItemAliasSource.MERGE]: "Zusammengeführt",
  [ItemAliasSource.RENAME]: "Umbenannt",
  [ItemAliasSource.MANUAL]: "Von Hand",
};

/** Liste des Ziels in der Liste. */
export const ALIAS_LIST: Record<MatchSource, string> = {
  product: "Produkt",
  material: "Material",
};

/** Zweite Zeile eines Alias: Liste und Herkunft. */
export const ALIAS_ROW_DETAIL = (list: string, source: string): string =>
  `${list} · ${source}`;

/**
 * Fehler am Feld beim Hinzufügen; Ziel und aktiver Name nennen die gewählte
 * Liste («das Produkt», «das Material»).
 *
 * @param problem Problem aus `findAliasProblem`.
 * @param itemType Gewählte Liste.
 * @returns Text für das Feld.
 */
export const ALIAS_PROBLEM = (
  problem: AliasProblem,
  itemType: MatchSource,
): string => {
  const list = ALIAS_LIST[itemType];
  const texts: Record<AliasProblem, string> = {
    [AliasProblem.EMPTY]: "Gib einen Alias ein.",
    [AliasProblem.TOO_LONG]: "Höchstens 200 Zeichen.",
    [AliasProblem.NO_TARGET]: `Wähle das ${list}, zu dem der Alias führt.`,
    [AliasProblem.ALREADY_ALIAS]: "Diesen Alias gibt es schon.",
    [AliasProblem.ACTIVE_NAME]: `So heisst schon ein ${list}.`,
  };
  return texts[problem];
};
