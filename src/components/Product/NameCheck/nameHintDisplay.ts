/**
 * Anzeige-Regeln der Hinweise beim Erstellen: welche Hinweise ein Dialog
 * zeigt und welchen Zustand der Button «Erstellen» daraus bekommt.
 */
import {NameHint, NameHintKind} from "../Matching/nameHint.types";
import {MatchSource} from "../Matching/productMatching.types";

/**
 * Arten, die ein Dialog ausblendet. Material hat keine Produkteigenschaft,
 * auf die der Eigenschafts-Hinweis verweisen könnte, und Notizwörter
 * betreffen nur Zutaten.
 */
const HIDDEN_KINDS: Record<MatchSource, NameHintKind[]> = {
  product: [],
  material: [NameHintKind.PROPERTY, NameHintKind.NOT_A_PRODUCT],
};

/** Zustand des Buttons «Erstellen» im Dialog. */
export enum CreateButtonState {
  /** Keine Bedenken: «Erstellen». */
  CREATE = "create",
  /** Hinweise, die man übergehen darf: «Trotzdem erstellen». */
  CREATE_ANYWAY = "create_anyway",
  /** Gleicher Name: «Erstellen», gesperrt, mit Grund daneben. */
  BLOCKED = "blocked",
}

/**
 * Hinweise, die der Dialog einer Liste zeigt, in der Reihenfolge der Logik.
 *
 * @param hints Hinweise aus `buildNameHints`; bleiben unverändert.
 * @param target Liste, in der erstellt wird.
 * @returns Neue Liste ohne die ausgeblendeten Arten.
 * @example
 * visibleHints([property, brand], "material") // [brand]
 */
export const visibleHints = (
  hints: NameHint[],
  target: MatchSource,
): NameHint[] =>
  hints.filter((hint) => !HIDDEN_KINDS[target].includes(hint.kind));

/**
 * Zustand des Buttons «Erstellen» aus den sichtbaren Hinweisen.
 *
 * Was blockiert, entscheidet die Logik über `blocking`, nicht die Art. Eine
 * Eigenschaft allein ist kein Bedenken, denn es bleibt ein eigenes Produkt.
 *
 * @param hints Sichtbare Hinweise.
 * @returns `BLOCKED`, sobald ein Hinweis blockiert, sonst `CREATE_ANYWAY`
 * bei einem Hinweis ausser Eigenschaft, sonst `CREATE`.
 * @example
 * createButtonState([property]) // CreateButtonState.CREATE
 * createButtonState([property, detailWord]) // CreateButtonState.CREATE_ANYWAY
 */
export const createButtonState = (hints: NameHint[]): CreateButtonState => {
  // Blockierend zuerst: sonst gewänne «Trotzdem erstellen» bei gemischten Hinweisen
  if (hints.some((hint) => hint.blocking)) return CreateButtonState.BLOCKED;
  if (hints.some((hint) => hint.kind !== NameHintKind.PROPERTY)) {
    return CreateButtonState.CREATE_ANYWAY;
  }
  return CreateButtonState.CREATE;
};
