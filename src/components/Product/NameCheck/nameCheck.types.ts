import {NameCheckContext} from "../Matching/buildNameHints";

/**
 * Der Teil des Prüf-Kontexts, den die Seite vorbereitet: Index und Vokabular.
 *
 * Liste (`target`) und eigener Eintrag (`excludeUid`) ergänzt erst der Dialog,
 * weil nur er weiss, was er anlegt oder umbenennt.
 */
export type NameCheckBase = Pick<NameCheckContext, "index" | "vocabulary">;

/**
 * Prüfung, die eine Seite einmal vorbereitet und an Dropdowns und Dialoge
 * weitergibt, damit pro Seite nur ein Index entsteht.
 */
export type SharedNameCheck = {
  /** Index und Vokabular; `null`, solange die Seite noch lädt oder baut. */
  checkBase: NameCheckBase | null;
};
