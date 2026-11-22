import {NameCheckContext} from "../Matching/buildNameHints";

/**
 * Der Teil des Prüf-Kontexts, den die Seite vorbereitet: Index und Vokabular.
 *
 * Liste (`target`) und eigener Eintrag (`excludeUid`) ergänzt erst der Dialog,
 * weil nur er weiss, was er anlegt oder umbenennt.
 */
export type NameCheckBase = Pick<NameCheckContext, "index" | "vocabulary">;
