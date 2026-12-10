/**
 * Texte der Hinweise beim Erstellen eines Produkts oder Materials, geordnet
 * wie die Hinweise im Dialog: blockierend, Treffer, Wörter, dann Aktionen und
 * Fusszeile. Wortlaut nach `.claude/docs/ux-writing.md` (Du, «», «zum Beispiel»).
 *
 * Texte, die je nach Liste anders lauten, nehmen `target` und schreiben beide
 * Sätze aus: «Diese Produkte» (Nominativ) und «zu den Produkten» (Dativ)
 * brauchen verschiedene Formen, eine gemeinsame Tabelle der Mehrzahl ginge
 * darum nicht.
 */
import {
  ItemDeactivationReason,
  MatchSource,
} from "../../components/Product/Matching/productMatching.types";
import {formatCount} from "../../utils/numberUtils";

/* =====================================================================
// Zustand
// ===================================================================== */
export const NAME_CHECK_PREPARING = "Prüfung wird vorbereitet …";

/** Überschrift der Vorschläge im Dropdown, wenn es wenige Treffer gibt. */
export const NAME_CHECK_DID_YOU_MEAN = "Meinst du …?";

/* =====================================================================
// Gleicher Name (blockiert)
// ===================================================================== */
/** Titel: Name gibt es in der Liste des Dialogs schon. */
export const NAME_CHECK_EXACT_TITLE = (target: MatchSource): string =>
  target === "product"
    ? "Dieses Produkt gibt es schon"
    : "Dieses Material gibt es schon";

/**
 * Satz zum gleichen Namen, mit dem Namen des bestehenden Eintrags.
 *
 * @example
 * NAME_CHECK_EXACT_TEXT("product", "Zimt")
 * // "«Zimt» ist bereits als Produkt erfasst."
 */
export const NAME_CHECK_EXACT_TEXT = (
  target: MatchSource,
  name: string,
): string =>
  target === "product"
    ? `«${name}» ist bereits als Produkt erfasst.`
    : `«${name}» ist bereits als Material erfasst.`;

/** Titel: gleicher Name, aber deaktiviert. */
export const NAME_CHECK_DEACTIVATED_TITLE = (target: MatchSource): string =>
  target === "product"
    ? "Dieses Produkt ist deaktiviert"
    : "Dieses Material ist deaktiviert";
    
/** Bezeichnung eines Deaktivierungsgrunds, im Hinweis und im Dialog «Deaktivieren». */
export const DEACTIVATION_REASON_LABEL: Record<ItemDeactivationReason, string> =
  {
    [ItemDeactivationReason.BRAND]: "Marke",
    [ItemDeactivationReason.NOT_A_PRODUCT]: "Kein Produkt",
    [ItemDeactivationReason.MATERIAL]: "Material",
    [ItemDeactivationReason.COMBINATION]: "Mehrere Produkte in einem",
    [ItemDeactivationReason.OTHER]: "Anderes",
  };

/** Was der Hinweis zum deaktivierten Namen zusätzlich nennen kann. */
export type DeactivatedTextDetails = {
  /** Grund; «anderes» wird nicht genannt. */
  reason?: ItemDeactivationReason;
  /** Hinweistext des Admins, wörtlich. */
  note?: string | null;
  /** Name des Ersatzes; ohne heisst es «Wähle einen anderen Namen». */
  replacementName?: string | null;
};

/**
 * Satz zum deaktivierten Namen; gleich für beide Listen.
 *
 * @example
 * NAME_CHECK_DEACTIVATED_TEXT("Philadelphia", {reason: ItemDeactivationReason.BRAND, replacementName: "Frischkäse"})
 * // "«Philadelphia» gibt es, es ist aber deaktiviert und kann nicht ausgewählt werden. Grund: Marke. Verwende stattdessen «Frischkäse»."
 */
export const NAME_CHECK_DEACTIVATED_TEXT = (
  name: string,
  {reason, note, replacementName}: DeactivatedTextDetails = {},
): string =>
  [
    `«${name}» gibt es, es ist aber deaktiviert und kann nicht ausgewählt werden.`,
    reason && reason !== ItemDeactivationReason.OTHER
      ? `Grund: ${DEACTIVATION_REASON_LABEL[reason]}.`
      : null,
    note,
    replacementName
      ? `Verwende stattdessen «${replacementName}».`
      : "Wähle einen anderen Namen.",
  ]
    .filter(Boolean)
    .join(" ");

/* =====================================================================
// Dialog «Deaktivieren» (Admin)
// ===================================================================== */
/** Titel des Grund-Dialogs. */
export const DEACTIVATE_TITLE = (name: string): string =>
  `«${name}» deaktivieren`;

/** Erklärung im Grund-Dialog. */
export const DEACTIVATE_INTRO = (target: MatchSource): string =>
  target === "product"
    ? "Deaktivierte Produkte erscheinen nicht mehr in der Auswahl. Wer den Namen eingibt, sieht Grund, Hinweis und Ersatz."
    : "Deaktivierte Materialien erscheinen nicht mehr in der Auswahl. Wer den Namen eingibt, sieht Grund, Hinweis und Ersatz.";

export const DEACTIVATE_REASON = "Grund";
export const DEACTIVATE_NOTE = "Hinweis (optional)";
export const DEACTIVATE_REPLACEMENT = (target: MatchSource): string =>
  target === "product"
    ? "Ersatz-Produkt (optional)"
    : "Ersatz-Material (optional)";
export const DEACTIVATE_CONFIRM = "Deaktivieren";

/** Höchstlänge des Hinweistexts, wie der CHECK in der DB. */
export const DEACTIVATION_NOTE_MAX_LENGTH = 300;

/* =====================================================================
// Rückfrage beim Speichern umbenannter Einträge (Admin)
// ===================================================================== */
export const RENAME_ALIAS_TITLE = "Alte Namen als Alias behalten?";

/** Erklärung der Rückfrage. */
export const RENAME_ALIAS_INTRO = (target: MatchSource): string =>
  target === "product"
    ? "Wer einen alten Namen eingibt, landet beim umbenannten Produkt. Bei einer reinen Korrektur eines Tippfehlers abwählen."
    : "Wer einen alten Namen eingibt, landet beim umbenannten Material. Bei einer reinen Korrektur eines Tippfehlers abwählen.";

/** Beschriftung je Umbenennung. */
export const RENAME_ALIAS_ROW = (oldName: string, newName: string): string =>
  `«${oldName}» → «${newName}»`;

/** Meldung, wenn alte Namen nicht Alias werden konnten. */
export const RENAME_ALIAS_SKIPPED = (oldNames: string[]): string =>
  `Gespeichert. Nicht als Alias übernommen, weil der Name schon vergeben ist: ${oldNames
    .map((oldName) => `«${oldName}»`)
    .join(", ")}.`;

/* =====================================================================
// Alias
// ===================================================================== */
/** Titel: der Name ist ein Alias eines bestehenden Eintrags. */
export const NAME_CHECK_ALIAS_TITLE = "Heisst bei uns anders";

/**
 * Satz zum Alias.
 *
 * @example
 * NAME_CHECK_ALIAS_TEXT("Philadelphia", "Frischkäse") // "«Philadelphia» heisst bei uns «Frischkäse»."
 */
export const NAME_CHECK_ALIAS_TEXT = (
  name: string,
  targetName: string,
): string => `«${name}» heisst bei uns «${targetName}».`;

/* =====================================================================
// Treffer: andere Liste, ähnlich, enthalten
// ===================================================================== */
/** Titel: Name gibt es in der jeweils anderen Liste. */
export const NAME_CHECK_OTHER_LIST_TITLE = (target: MatchSource): string =>
  target === "product" ? "Das gibt es als Material" : "Das gibt es als Produkt";

/**
 * Satz zur anderen Liste, mit dem Namen des bestehenden Eintrags.
 *
 * @example
 * NAME_CHECK_OTHER_LIST_TEXT("product", "Alufolie")
 * // "«Alufolie» gehört zu den Materialien, nicht zu den Produkten. Erfasse es dort."
 */
export const NAME_CHECK_OTHER_LIST_TEXT = (
  target: MatchSource,
  name: string,
): string =>
  target === "product"
    ? `«${name}» gehört zu den Materialien, nicht zu den Produkten. Erfasse es dort.`
    : `«${name}» gehört zu den Produkten, nicht zu den Materialien. Erfasse es dort.`;

/** Titel: ähnliche Einträge (Tippfehler, Ein-/Mehrzahl, Synonym). */
export const NAME_CHECK_SIMILAR_TITLE = (target: MatchSource): string =>
  target === "product"
    ? "Meinst du ein bestehendes Produkt?"
    : "Meinst du ein bestehendes Material?";

/** Satz über der Vorschlagsliste ähnlicher Einträge. */
export const NAME_CHECK_SIMILAR_TEXT = (target: MatchSource): string =>
  target === "product"
    ? "Diese Produkte gibt es schon. Wähle eines, um es zu verwenden."
    : "Diese Materialien gibt es schon. Wähle eines, um es zu verwenden.";

/** Titel: im Namen steckt ein bestehender Eintrag. */
export const NAME_CHECK_CONTAINS_TITLE = (target: MatchSource): string =>
  target === "product"
    ? "Im Namen steckt ein bestehendes Produkt"
    : "Im Namen steckt ein bestehendes Material";

/**
 * Satz bei genau einem enthaltenen Eintrag.
 *
 * @example
 * NAME_CHECK_CONTAINS_TEXT_SINGLE("product", "Früchte für Fruchtsalat", "Früchte")
 * // "«Früchte für Fruchtsalat» enthält «Früchte». Meinst du dieses Produkt?"
 */
export const NAME_CHECK_CONTAINS_TEXT_SINGLE = (
  target: MatchSource,
  name: string,
  suggestion: string,
): string =>
  target === "product"
    ? `«${name}» enthält «${suggestion}». Meinst du dieses Produkt?`
    : `«${name}» enthält «${suggestion}». Meinst du dieses Material?`;

/** Satz bei mehreren enthaltenen Einträgen; darunter steht die Liste. */
export const NAME_CHECK_CONTAINS_TEXT_MANY = (
  target: MatchSource,
  name: string,
): string =>
  target === "product"
    ? `«${name}» enthält bestehende Produkte. Wähle eines, um es zu verwenden.`
    : `«${name}» enthält bestehende Materialien. Wähle eines, um es zu verwenden.`;

/* =====================================================================
// Wörter aus der Wortliste
// ===================================================================== */
export const NAME_CHECK_BRAND_TITLE = "Das ist eine Marke";
export const NAME_CHECK_BRAND_TEXT_WITH_SUGGESTIONS =
  "Marken gehören nicht in den Namen. Wähle einen allgemeinen Begriff, um ihn zu verwenden.";
export const NAME_CHECK_BRAND_TEXT =
  "Marken gehören nicht in den Namen. Verwende einen allgemeinen Begriff.";

export const NAME_CHECK_PROPERTY_TITLE = "Eigenschaft im Namen";

/** Satz zur Eigenschaft, nur im Produkt-Dialog (verweist auf die Produkteigenschaft). */
export const NAME_CHECK_PROPERTY_TEXT = (word: string): string =>
  `«${word}» ist eine Eigenschaft. Prüfe, ob die Produkteigenschaft unten passt.`;

/**
 * Satz bei Widerspruch zwischen Eigenschaft im Namen und Produkteigenschaft,
 * mit der Beschriftung, die im Dialog gerade gewählt ist.
 *
 * @example
 * NAME_CHECK_PROPERTY_CONFLICT_TEXT("vegan", "ist Fleisch")
 * // "«vegan» steht im Namen, die Produkteigenschaft ist aber «ist Fleisch»."
 */
export const NAME_CHECK_PROPERTY_CONFLICT_TEXT = (
  word: string,
  current: string,
): string =>
  `«${word}» steht im Namen, die Produkteigenschaft ist aber «${current}».`;

/**
 * Button, der die Diät passend zum Namen setzt.
 *
 * @example
 * NAME_CHECK_PROPERTY_SET("Vegan") // "Auf «Vegan» setzen"
 */
export const NAME_CHECK_PROPERTY_SET = (label: string): string =>
  `Auf «${label}» setzen`;

/**
 * Button, der eine Unverträglichkeit abwählt, die dem Namen widerspricht.
 *
 * @example
 * NAME_CHECK_PROPERTY_UNCHECK("mit Laktose") // "«mit Laktose» abwählen"
 */
export const NAME_CHECK_PROPERTY_UNCHECK = (label: string): string =>
  `«${label}» abwählen`;

export const NAME_CHECK_DETAIL_TITLE = "Zubereitung im Namen";

/** Satz zur Zubereitung; «Namen» statt «Produktnamen», damit er für beide Listen passt. */
export const NAME_CHECK_DETAIL_TEXT = (word: string): string =>
  `«${word}» gehört ins Rezept, nicht in den Namen.`;

export const NAME_CHECK_NOTE_TITLE = "Eher eine Notiz";

/** Satz zum Notizwort, nur im Produkt-Dialog. */
export const NAME_CHECK_NOTE_TEXT = (word: string): string =>
  `«${word}» deutet darauf hin, dass es kein eigenes Produkt ist. Schreib es besser als Notiz zur Zutat.`;

/** Titel: der Name fasst mehrere Einträge zusammen. */
export const NAME_CHECK_COMBINATION_TITLE = (target: MatchSource): string =>
  target === "product"
    ? "Mehrere Produkte in einem Namen"
    : "Mehrere Materialien in einem Namen";

/**
 * Satz zur Kombination, ohne Beispiel: Die erkannten Teile enthalten bei
 * Klammern den Oberbegriff («Gewürze (Zimt, Nelken)»), ein Beispiel daraus
 * wäre irreführend.
 */
export const NAME_CHECK_COMBINATION_TEXT = (target: MatchSource): string =>
  target === "product"
    ? "Erstelle jedes Produkt einzeln."
    : "Erstelle jedes Material einzeln.";

/* =====================================================================
// Aktionen
// ===================================================================== */
export const NAME_CHECK_USE = "Verwenden";

/**
 * Button bei einem einzelnen Vorschlag, auch als `aria-label` für «Verwenden»
 * in der Liste.
 *
 * @example
 * NAME_CHECK_USE_NAMED("Zimt") // "Zimt verwenden"
 */
export const NAME_CHECK_USE_NAMED = (name: string): string =>
  `${name} verwenden`;

/**
 * Button, der weitere Vorschläge aufklappt, Einzahl oder Mehrzahl.
 *
 * @example
 * NAME_CHECK_SHOW_MORE(1) // "1 weiteres anzeigen"
 * NAME_CHECK_SHOW_MORE(2) // "2 weitere anzeigen"
 */
export const NAME_CHECK_SHOW_MORE = (count: number): string =>
  `${formatCount(count)} ${count === 1 ? "weiteres" : "weitere"} anzeigen`;

export const NAME_CHECK_SHOW_LESS = "Weniger anzeigen";

/**
 * Button der Zubereitung: Name ohne Zubereitungswörter übernehmen.
 *
 * @example
 * NAME_CHECK_DETAIL_REPLACE("Zimt") // "Name auf «Zimt» ändern"
 */
export const NAME_CHECK_DETAIL_REPLACE = (name: string): string =>
  `Name auf «${name}» ändern`;

/* =====================================================================
// Fusszeile
// ===================================================================== */
export const NAME_CHECK_CREATE_ANYWAY = "Trotzdem erstellen";

/** Grund neben dem gesperrten «Erstellen» (Muster «sobald»). */
export const NAME_CHECK_BLOCKED_REASON = (target: MatchSource): string =>
  target === "product"
    ? "Du kannst das Produkt erstellen, sobald du einen anderen Namen eingibst."
    : "Du kannst das Material erstellen, sobald du einen anderen Namen eingibst.";

/** Grund neben dem gesperrten «OK»/«Speichern» beim Umbenennen (Muster «sobald»). */
export const NAME_CHECK_BLOCKED_REASON_EDIT = (target: MatchSource): string =>
  target === "product"
    ? "Du kannst das Produkt speichern, sobald du einen anderen Namen eingibst."
    : "Du kannst das Material speichern, sobald du einen anderen Namen eingibst.";
