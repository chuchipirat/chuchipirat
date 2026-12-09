/**
 * Übersetzt Hinweise der Abgleich-Logik in Titel und Satz für den Dialog.
 *
 * Je eine Tabelle pro Text, mit einem Eintrag pro Hinweis-Art: `Record`
 * erzwingt einen Eintrag für jede Art, eine neue Art fällt also schon beim
 * Typecheck auf.
 */
import {
  NAME_CHECK_BRAND_TEXT,
  NAME_CHECK_BRAND_TEXT_WITH_SUGGESTIONS,
  NAME_CHECK_BRAND_TITLE,
  NAME_CHECK_COMBINATION_TEXT,
  NAME_CHECK_COMBINATION_TITLE,
  NAME_CHECK_CONTAINS_TEXT_MANY,
  NAME_CHECK_CONTAINS_TEXT_SINGLE,
  NAME_CHECK_CONTAINS_TITLE,
  NAME_CHECK_DEACTIVATED_TEXT,
  NAME_CHECK_DEACTIVATED_TITLE,
  NAME_CHECK_DETAIL_TEXT,
  NAME_CHECK_DETAIL_TITLE,
  NAME_CHECK_EXACT_TEXT,
  NAME_CHECK_EXACT_TITLE,
  NAME_CHECK_NOTE_TEXT,
  NAME_CHECK_NOTE_TITLE,
  NAME_CHECK_OTHER_LIST_TEXT,
  NAME_CHECK_OTHER_LIST_TITLE,
  NAME_CHECK_PROPERTY_TEXT,
  NAME_CHECK_PROPERTY_TITLE,
  NAME_CHECK_SIMILAR_TEXT,
  NAME_CHECK_SIMILAR_TITLE,
  NAME_CHECK_ALIAS_TITLE,
  NAME_CHECK_ALIAS_TEXT,
} from "../../../constants/text";
import {NameHint, NameHintKind} from "../Matching/nameHint.types";
import {MatchSource} from "../Matching/productMatching.types";

/** Liefert den Titel eines Hinweises für eine Liste. */
type HintTitleBuilder = (target: MatchSource) => string;

/** Liefert den Satz eines Hinweises für eine Liste und eine Eingabe. */
type HintTextBuilder = (
  hint: NameHint,
  target: MatchSource,
  enteredName: string,
) => string;

/**
 * Name des besten Vorschlags, also des bestehenden Eintrags.
 *
 * Der Satz soll den Eintrag so nennen, wie er gespeichert ist («Zimt»),
 * nicht wie getippt («zimt»). Ohne Vorschlag bleibt die Eingabe, damit der
 * Satz nie leere Anführungszeichen zeigt.
 *
 * @param hint Hinweis mit Vorschlägen.
 * @param enteredName Eingabe als Rückfall.
 * @returns Name des ersten Vorschlags oder die Eingabe.
 * @example
 * firstSuggestionName(exactZimt, "zimt") // "Zimt"
 */
const firstSuggestionName = (hint: NameHint, enteredName: string): string =>
  hint.suggestions[0]?.candidate.name ?? enteredName;

/** Titel je Art, in der Reihenfolge der Anzeige. */
const HINT_TITLES: Record<NameHintKind, HintTitleBuilder> = {
  [NameHintKind.EXACT_PRODUCT]: NAME_CHECK_EXACT_TITLE,
  [NameHintKind.DEACTIVATED_PRODUCT]: NAME_CHECK_DEACTIVATED_TITLE,
  [NameHintKind.ALIAS]: () => NAME_CHECK_ALIAS_TITLE,
  [NameHintKind.OTHER_LIST]: NAME_CHECK_OTHER_LIST_TITLE,
  [NameHintKind.CONTAINS_PRODUCT]: NAME_CHECK_CONTAINS_TITLE,
  [NameHintKind.SIMILAR_PRODUCT]: NAME_CHECK_SIMILAR_TITLE,
  [NameHintKind.BRAND]: () => NAME_CHECK_BRAND_TITLE,
  [NameHintKind.PROPERTY]: () => NAME_CHECK_PROPERTY_TITLE,
  [NameHintKind.DETAIL_WORD]: () => NAME_CHECK_DETAIL_TITLE,
  [NameHintKind.NOT_A_PRODUCT]: () => NAME_CHECK_NOTE_TITLE,
  [NameHintKind.COMBINATION]: NAME_CHECK_COMBINATION_TITLE,
};

/** Satz je Art, in der Reihenfolge der Anzeige. */
const HINT_TEXTS: Record<NameHintKind, HintTextBuilder> = {
  [NameHintKind.EXACT_PRODUCT]: (hint, target, enteredName) =>
    NAME_CHECK_EXACT_TEXT(target, firstSuggestionName(hint, enteredName)),
  [NameHintKind.DEACTIVATED_PRODUCT]: (hint, _target, enteredName) =>
    NAME_CHECK_DEACTIVATED_TEXT(enteredName, {
      reason: hint.deactivation?.reason,
      note: hint.deactivation?.note,
      replacementName: hint.suggestions[0]?.candidate.name,
    }),
  [NameHintKind.ALIAS]: (hint, _target, enteredName) =>
    NAME_CHECK_ALIAS_TEXT(enteredName, firstSuggestionName(hint, enteredName)),
  [NameHintKind.OTHER_LIST]: (hint, target, enteredName) =>
    NAME_CHECK_OTHER_LIST_TEXT(target, firstSuggestionName(hint, enteredName)),
  // Ein Vorschlag: direkt nennen; mehrere: zur Wahl aus der Liste auffordern
  [NameHintKind.CONTAINS_PRODUCT]: (hint, target, enteredName) =>
    hint.suggestions.length === 1
      ? NAME_CHECK_CONTAINS_TEXT_SINGLE(
          target,
          enteredName,
          firstSuggestionName(hint, enteredName),
        )
      : NAME_CHECK_CONTAINS_TEXT_MANY(target, enteredName),
  [NameHintKind.SIMILAR_PRODUCT]: (_hint, target) =>
    NAME_CHECK_SIMILAR_TEXT(target),
  // Marke ohne allgemeinen Begriff hat keine Vorschläge zum Wählen
  [NameHintKind.BRAND]: (hint) =>
    hint.suggestions.length > 0
      ? NAME_CHECK_BRAND_TEXT_WITH_SUGGESTIONS
      : NAME_CHECK_BRAND_TEXT,
  [NameHintKind.PROPERTY]: (hint) => NAME_CHECK_PROPERTY_TEXT(hint.word ?? ""),
  [NameHintKind.DETAIL_WORD]: (hint) => NAME_CHECK_DETAIL_TEXT(hint.word ?? ""),
  [NameHintKind.NOT_A_PRODUCT]: (hint) => NAME_CHECK_NOTE_TEXT(hint.word ?? ""),
  [NameHintKind.COMBINATION]: (_hint, target) =>
    NAME_CHECK_COMBINATION_TEXT(target),
};

/**
 * Titel eines Hinweises.
 *
 * @param hint Hinweis aus `buildNameHints`.
 * @param target Liste, in der erstellt wird.
 * @returns Titel, z.B. «Dieses Produkt gibt es schon».
 * @example
 * hintTitle(exactZimt, "material") // "Dieses Material gibt es schon"
 */
export const hintTitle = (hint: NameHint, target: MatchSource): string =>
  HINT_TITLES[hint.kind](target);

/**
 * Satz eines Hinweises, mit eingesetztem Namen oder Wort.
 *
 * @param hint Hinweis aus `buildNameHints`.
 * @param target Liste, in der erstellt wird.
 * @param enteredName Eingegebener Name; erscheint dort, wo es keinen
 * bestehenden Eintrag zu nennen gibt.
 * @returns Satz, z.B. «Zimt» ist bereits als Produkt erfasst.
 * @example
 * hintText(exactZimt, "product", "zimt")
 * // "«Zimt» ist bereits als Produkt erfasst."
 */
export const hintText = (
  hint: NameHint,
  target: MatchSource,
  enteredName: string,
): string => HINT_TEXTS[hint.kind](hint, target, enteredName);
