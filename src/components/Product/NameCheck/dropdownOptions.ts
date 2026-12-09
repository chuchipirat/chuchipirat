/**
 * Einträge des Produkt- und des Material-Dropdowns: normale Treffer, bei
 * wenigen Treffern Vorschläge der Abgleich-Logik («Meintest du …?») und
 * zuletzt «… hinzufügen».
 */

import {NameCheckBase} from "./nameCheck.types";
import {normalizeName} from "../Matching/normalizeName";
import {analyzeName} from "../Matching/analyzeName";
import {ADD as TEXT_ADD} from "../../../constants/text";

/** Gruppe, in der ein Eintrag im Dropdown steht. */
export enum DropdownGroup {
  MATCH = "match",
  SUGGESTION = "suggestion",
  ADD = "add",
}

/** Unter so vielen normalen Treffern kommen Vorschläge dazu. */
export const SUGGESTION_THRESHOLD = 3;

/** Höchstens so viele Vorschläge. */
export const MAX_DROPDOWN_SUGGESTIONS = 5;

/** Was ein Eintrag mindestens hat: Produkt und Material passen beide. */
type DropdownItem = {uid: string; name: string};

/** Eintrag mit seiner Gruppe; ohne Gruppe, solange MUI noch nicht gefiltert hat. */
export type DropdownOption<Item extends DropdownItem> = Item & {
  dropdownGroup?: DropdownGroup;
};

/** Eintrag mit seiner Gruppe; ohne Gruppe, solange MUI noch nicht gefiltert hat. */
export type BuildDropdownOptionsParams<Item> = {
  /** Treffer des normalen Filters (Teilstring), ohne «hinzufügen». */
  filtered: Item[];
  /** Alle Einträge des Dropdowns; nur aus ihnen kommen Vorschläge. */
  items: Item[];
  /** Eingabe im Feld. */
  inputValue: string;
  /**
   * Index und Vokabular; ohne gibt es keine Vorschläge. Vorgeschlagen wird
   * nur, was in `items` steht, also nie ein Eintrag der anderen Liste.
   */
  checkBase?: NameCheckBase | null;
  /** Baut «… hinzufügen»; fehlt die Funktion, gibt es den Eintrag nicht. */
  createAddOption?: (inputValue: string) => Item;
};

/**
 * Ob ein Eintrag gleich heisst wie die Eingabe, nach derselben
 * Normalisierung wie die Prüfung im Dialog.
 *
 * @param inputValue Eingabe im Feld.
 * @param items Einträge des Dropdowns.
 * @returns `true`, wenn ein Eintrag nach der Normalisierung gleich heisst.
 * @example
 * hasSameName(" tomaten", [{uid: "1", name: "Tomaten"}]) // true
 */
export const hasSameName = (
  inputValue: string,
  items: DropdownItem[],
): boolean => {
  const normalizeInput = normalizeName(inputValue);
  return items.some((entry) => normalizeName(entry.name) === normalizeInput);
};

/**
 * Gibt einem Eintrag seine Gruppe.
 *
 * @param entry Eintrag des Dropdowns.
 * @param dropdownGroup Gruppe.
 * @returns Kopie mit Gruppe.
 */
const inGroup = <Item extends DropdownItem>(
  entry: Item,
  dropdownGroup: DropdownGroup,
): DropdownOption<Item> => ({...entry, dropdownGroup});

/**
 * Stellt die Treffer, die mit der Eingabe beginnen, nach vorne.
 *
 * @param filtered Treffer des normalen Filters.
 * @param inputValue Eingabe im Feld.
 * @returns Sortierte Kopie; sonst bleibt die Reihenfolge des Filters.
 */
const startWithFirst = <Item extends DropdownItem>(
  filtered: Item[],
  inputValue: string,
): Item[] => {
  const prefix = inputValue.toLocaleLowerCase();
  const startWithInput = (entry: Item) =>
    entry.name.toLocaleLowerCase().startsWith(prefix);

  return [
    ...filtered.filter(startWithInput),
    ...filtered.filter((entry) => !startWithInput(entry)),
  ];
};
/**
 * Sucht Vorschläge der Abgleich-Logik, die nicht schon als Treffer stehen.
 *
 * Der Index kennt beide Listen; über die IDs bleiben nur Einträge dieses
 * Dropdowns übrig.
 *
 * @param params Siehe `BuildDropdownOptionsParams`.
 * @param checkBase Index und Vokabular.
 * @returns Höchstens `MAX_DROPDOWN_SUGGESTIONS` Einträge des Dropdowns.
 */
const findSuggestions = <Item extends DropdownItem>(
  {filtered, items, inputValue}: BuildDropdownOptionsParams<Item>,
  checkBase: NameCheckBase,
): Item[] => {
  const itemByUid = new Map(items.map((entry) => [entry.uid, entry]));
  const shownUids = new Set(filtered.map((entry) => entry.uid));

  return checkBase.index
    .findMatches(analyzeName(inputValue, checkBase.vocabulary))
    .filter((match) => !shownUids.has(match.candidate.uid))
    .map((match) => itemByUid.get(match.candidate.uid))
    .filter((entry): entry is Item => entry !== undefined)
    .slice(0, MAX_DROPDOWN_SUGGESTIONS);
};

/**
 * Stellt die Einträge des Dropdowns zusammen.
 *
 * Normale Treffer (die mit der Eingabe beginnenden zuerst); gibt es weniger
 * als `SUGGESTION_THRESHOLD`, Vorschläge der Abgleich-Logik (Tippfehler,
 * Ein-/Mehrzahl, Synonyme); zuletzt «… hinzufügen», ausser ein Eintrag heisst
 * schon so.
 *
 * @param params Siehe `BuildDropdownOptionsParams`.
 * @returns Einträge mit ihrer Gruppe, in Anzeigereihenfolge.
 * @example
 * buildDropdownOptions({filtered: [], items: products, inputValue: "Tomatem",
 *   checkBase, createAddOption})
 * // [Tomaten (suggestion), "Tomatem" hinzufügen (add)]
 */
export const buildDropdownOptions = <Item extends DropdownItem>(
  params: BuildDropdownOptionsParams<Item>,
): DropdownOption<Item>[] => {
  const {filtered, items, inputValue, checkBase, createAddOption} = params;
  const hasInput = inputValue.trim() !== "";

  const matches = startWithFirst(filtered, inputValue).map((entry) =>
    inGroup(entry, DropdownGroup.MATCH),
  );
  const suggestions =
    checkBase && hasInput && filtered.length < SUGGESTION_THRESHOLD
      ? findSuggestions(params, checkBase).map((entry) =>
          inGroup(entry, DropdownGroup.SUGGESTION),
        )
      : [];
  const canAdd =
    createAddOption !== undefined &&
    hasInput &&
    !inputValue.endsWith(TEXT_ADD) &&
    !hasSameName(inputValue, items);
  const addOption = canAdd
    ? [inGroup(createAddOption(inputValue), DropdownGroup.ADD)]
    : [];

  return [...matches, ...suggestions, ...addOption];
};
/**
 * Entfernt die Gruppe wieder, bevor ein Eintrag die Komponente verlässt.
 *
 * @param option Eintrag aus dem Dropdown.
 * @returns Kopie ohne `dropdownGroup`.
 * @example
 * withoutDropdownGroup({uid: "1", name: "Zimt", dropdownGroup: DropdownGroup.MATCH})
 * // {uid: "1", name: "Zimt"}
 */
export const withoutDropdownGroup = <Item extends DropdownItem>(
  option: DropdownOption<Item>,
): Item => {
  const {dropdownGroup: _dropdownGroup, ...entry} = option;
  return entry as unknown as Item;
};
