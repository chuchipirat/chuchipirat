/**
 * Typen für die Pflege von Wortliste und Synonymen.
 *
 * Ein Entwurf sammelt Änderungen im Dialog, bis gespeichert wird. Die
 * Problem-Enums haben String-Werte, damit sie lesbar bleiben, wenn sie
 * später protokolliert oder in Tests verglichen werden.
 */
import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import {ProductSynonymDomain} from "../../Database/Repository/ProductSynonymRepository";
import {ItemAliasDomain} from "../../Database/Repository/ItemAliasRepository";

/** Wortliste, Synonyme und Aliasse; gleich für gespeicherten Stand und Entwurf. */
export type NameRulesDraft = {
  /** Einträge der Wortliste, neue mit vorläufiger `uid`. */
  nameWords: ProductNameWordDomain[];
  /** Synonympaare, neue mit vorläufiger `uid`. */
  synonyms: ProductSynonymDomain[];
  /** Aliasse beider Listen, neue mit vorläufiger `uid`. */
  aliases: ItemAliasDomain[];
};

/**
 * Schreibaufrufe, die einen Entwurf speichern.
 *
 * Geordnet wie das Speichern: zuerst löschen, dann ändern, dann einfügen,
 * damit ein freigewordener Name im selben Entwurf neu vergeben werden kann.
 */
export type NameRulesChanges = {
  /** uids der Wörter, die im Entwurf fehlen. */
  nameWordsToDelete: string[];
  /** Gespeicherte Wörter mit geänderten Feldern. */
  nameWordsToUpdate: ProductNameWordDomain[];
  /** Neue Wörter (uid nicht im gespeicherten Stand). */
  nameWordsToInsert: ProductNameWordDomain[];
  /** uids der Synonyme, die fehlen oder geändert wurden. */
  synonymsToDelete: string[];
  /** Neue und geänderte Synonyme. */
  synonymsToInsert: ProductSynonymDomain[];
  /** uids der Aliasse, die im Entwurf fehlen. */
  aliasesToDelete: string[];
  /** Neue Aliasse; ändern gibt es nicht (löschen und neu anlegen). */
  aliasesToInsert: ItemAliasDomain[];
};

/** Grund, warum ein Wort so nicht gespeichert werden kann (wie die CHECKs der DB). */
export enum NameWordProblem {
  /** Nach der Normalisierung bleibt nichts übrig, z.B. «!!». */
  EMPTY = "empty",
  /** Mehr als 100 Zeichen ohne Leerraum am Rand. */
  TOO_LONG = "too_long",
  /** Art Eigenschaft, aber keine Eigenschaft gewählt. */
  PROPERTY_MISSING = "property_missing",
  /** Allgemeiner Begriff gesetzt, aber nur Leerraum. */
  GENERIC_TERM_EMPTY = "generic_term_empty",
  /** Allgemeiner Begriff mit mehr als 100 Zeichen. */
  GENERIC_TERM_TOO_LONG = "generic_term_too_long",
  /** Dasselbe Wort steht schon im Entwurf, egal mit welcher Art. */
  DUPLICATE = "duplicate",
}

/** Grund, warum ein Synonym so nicht gespeichert werden kann. */
export enum SynonymProblem {
  /** Eine Seite ist nach der Normalisierung leer. */
  EMPTY = "empty",
  /** Eine Seite ist länger als 100 Zeichen (wie die Grenze in der Datenbank). */
  TOO_LONG = "too_long",
  /** Beide Seiten sind nach der Normalisierung gleich. */
  SAME_NAME = "same_name",
  /** Das Paar steht schon im Entwurf, auch umgekehrt oder anders geschrieben. */
  DUPLICATE = "duplicate",
}

/** Grund, warum ein Eintrag beim Speichern gescheitert ist. */
export enum NameRulesSaveFailureReason {
  /** Gibt es inzwischen, z.B. von einem zweiten Admin angelegt (`23505`). */
  ALREADY_EXISTS = "already_exists",
  /** Keine Berechtigung mehr, z.B. Rolle entzogen oder Sitzung weg (`42501`). */
  NOT_ALLOWED = "not_allowed",
  /** Alles andere, auch Netzfehler; geht an Sentry, ausser Netzfehler. */
  UNEXPECTED = "unexpected",
}

/** Ein Eintrag, der beim Speichern nicht geschrieben werden konnte. */
export type NameRulesSaveFailure = {
  /** Name für die Meldung: das Wort, «Name A ↔ Name B» oder der Alias. */
  label: string;
  /** Warum der Eintrag gescheitert ist. */
  reason: NameRulesSaveFailureReason;
};

/** Markierung im Regel-Tester: was mit dem Entwurf neu ist, wegfällt oder sich ändert. */
export enum ResultChange {
  /** Nur mit dem Entwurf vorhanden. */
  ADDED = "added",
  /** Nur mit den gespeicherten Regeln vorhanden. */
  REMOVED = "removed",
  /** Auf beiden Seiten vorhanden, aber mit anderem Wert. */
  CHANGED = "changed",
}
