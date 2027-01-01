/**
 * Fasst die Hinweise beider Regel-Stände zu einer Zeile pro Hinweis-Art
 * zusammen, wie der Tab «Testen» sie zeigt.
 */
import {HintComparison} from "./compareRuleResults";
import {ResultChange} from "./nameRules.types";
import {NameHint, NameHintKind} from "../Matching/nameHint.types";
import {RULE_TESTER_HINT_FOUND as TEXT_RULE_TESTER_HINT_FOUND} from "../../../constants/text";

// Höchstens drei Vorschläge pro Hinweis: Die Zelle ist schmal, auf dem Handy erst recht
const MAX_SUGGESTION_NAMES = 3;

// Feste Reihenfolge der Arten: blockierende und ähnliche Produkte zuerst, wie im Enum
const KIND_ORDER = Object.values(NameHintKind);

/** Eine Zeile im Ergebnis von «Name testen». */
export type HintRow = {
  /** Art der Hinweise in dieser Zeile. */
  kind: NameHintKind;
  /** Wert mit den gespeicherten Regeln; `null`, wenn die Art dort fehlt. */
  savedValue: string | null;
  /** Wert mit dem Entwurf; `null`, wenn die Art dort fehlt. */
  draftValue: string | null;
  /** Neu, wegfallend oder geändert; `null`, wenn beide Werte gleich sind. */
  change: ResultChange | null;
};

/**
 * Wert eines einzelnen Hinweises: das auslösende Wort, sonst die Namen der
 * besten Vorschläge.
 *
 * Das Wort geht vor, weil es zeigt, welcher Teil des Namens die Regel
 * ausgelöst hat; die Vorschläge sind dann nur Folge davon.
 *
 * @param hint Hinweis aus `buildNameHints`.
 * @returns Wort, Namen mit Komma getrennt, oder «erkannt», wenn beides fehlt.
 */
const hintValue = (hint: NameHint): string => {
  if (hint.word !== undefined) return hint.word;

  const names = hint.suggestions
    .slice(0, MAX_SUGGESTION_NAMES)
    .map((suggestion) => suggestion.candidate.name);
  return names.length > 0 ? names.join(", ") : TEXT_RULE_TESTER_HINT_FOUND;
};

/**
 * Wert aller Hinweise einer Art auf einer Seite, in der gelieferten Reihenfolge.
 *
 * @returns Werte mit Komma getrennt, oder `null`, wenn die Art fehlt.
 */
const valueOfKind = (hints: NameHint[], kind: NameHintKind): string | null => {
  const values = hints
    .filter((hint) => hint.kind === kind)
    .map((hint) => hintValue(hint));
  return values.length > 0 ? values.join(", ") : null;
};

/**
 * Markierung einer Zeile aus ihren beiden Werten.
 *
 * Verglichen wird der sichtbare Wert, nicht die Vorschlags-IDs: Eine Zeile
 * soll nur als geändert gelten, wenn man den Unterschied auch sieht.
 */
const rowChange = (
  savedValue: string | null,
  draftValue: string | null,
): ResultChange | null => {
  if (savedValue === draftValue) return null;
  if (savedValue === null) return ResultChange.ADDED;
  if (draftValue === null) return ResultChange.REMOVED;
  return ResultChange.CHANGED;
};

/**
 * Baut aus dem Vergleich der Hinweise eine Zeile pro vorkommender Art.
 *
 * Geänderte Zeilen kommen zuerst, damit sie oben stehen und auf dem Handy
 * vom Rest unter «Unverändert» getrennt werden können.
 *
 * @param comparison Hinweise beider Seiten aus `compareNameHints`.
 * @returns Zeilen, geänderte zuerst, sonst in der Reihenfolge der Arten.
 * @example
 * toHintRows({saved: [], draft: [{hint: gehacktHint, change: ResultChange.ADDED}]})
 * // [{kind: DETAIL_WORD, savedValue: null, draftValue: "gehackt", change: ADDED}]
 */
export const toHintRows = (comparison: HintComparison): HintRow[] => {
  const savedHints = comparison.saved.map((comparedHint) => comparedHint.hint);
  const draftHints = comparison.draft.map((comparedHint) => comparedHint.hint);

  const rows = KIND_ORDER.map((kind) => {
    const savedValue = valueOfKind(savedHints, kind);
    const draftValue = valueOfKind(draftHints, kind);
    return {
      kind,
      savedValue,
      draftValue,
      change: rowChange(savedValue, draftValue),
    };
  }).filter((row) => row.savedValue !== null || row.draftValue !== null);

  return [
    ...rows.filter((row) => row.change !== null),
    ...rows.filter((row) => row.change === null),
  ];
};
