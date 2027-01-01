/**
 * Prüft einen Alias vor dem Speichern, mit denselben Regeln wie die DB.
 */
import {normalizeName} from "../Matching/normalizeName";

/** Warum ein Alias nicht gespeichert werden kann. */
export enum AliasProblem {
  EMPTY = "empty",
  TOO_LONG = "too_long",
  NO_TARGET = "no_target",
  ALREADY_ALIAS = "already_alias",
  ACTIVE_NAME = "active_name",
}

/** Höchstlänge, wie der CHECK in der DB. */
export const ALIAS_MAX_LENGTH = 200;

/** Eingaben von `findAliasProblem`. */
export type AliasCheck = {
  /** Eingegebener Alias. */
  name: string;
  /** Gewähltes Produkt; `null` ohne Wahl. */
  targetUid: string | null;
  /** Bestehende Aliasse der gewählten Liste (nur Name nötig). */
  aliasNames: string[];
  /** Einträge der gewählten Liste; aktive Namen sind als Alias verboten. */
  items: {name: string; usable: boolean}[];
};

/**
 * Sucht das erste Problem eines neuen Alias, für Produkte wie Materialien.
 *
 * Gleiche Reihenfolge wie die Felder: Name, Ziel, dann Kollisionen nach
 * `normalizeName` (die DB vergleicht über `normalize_name`). Geprüft wird nur
 * die gewählte Liste, weil die DB Aliasse und Namen je Liste eindeutig hält.
 *
 * @param check Siehe `AliasCheck`.
 * @returns Problem oder `null`, wenn der Alias gespeichert werden kann.
 * @example
 * findAliasProblem({name: "Zimt", targetUid: "p-1", aliasNames: [], items: [{name: "Zimt", usable: true}]})
 * // AliasProblem.ACTIVE_NAME
 */
export const findAliasProblem = ({
  name,
  targetUid,
  aliasNames,
  items,
}: AliasCheck): AliasProblem | null => {
  const trimmed = name.trim();
  if (trimmed === "") return AliasProblem.EMPTY;
  if (trimmed.length > ALIAS_MAX_LENGTH) return AliasProblem.TOO_LONG;
  if (targetUid === null) return AliasProblem.NO_TARGET;

  const normalized = normalizeName(trimmed);
  if (aliasNames.some((aliasName) => normalizeName(aliasName) === normalized)) {
    return AliasProblem.ALREADY_ALIAS;
  }
  if (
    items.some((item) => item.usable && normalizeName(item.name) === normalized)
  ) {
    return AliasProblem.ACTIVE_NAME;
  }
  return null;
};
