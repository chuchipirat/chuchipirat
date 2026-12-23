/**
 * Rechnet aus den gezählten Anlegen-Vorgängen die Kennzahlen und Tabellen
 * der Auswertung. Reine Funktionen ohne DB und ohne Text.
 */
import {NameHintKind} from "../Matching/nameHint.types";
import {CreationDecision, CreationItemType} from "./creationLog.types";
import {CreationStatsGroup} from "./creationStats.types";

/** Welche Vorgänge zählen. */
export type CreationStatsFilter = {
  /** `false` lässt Vorgänge der Admin-Seiten weg; Admins kennen die Regeln. */
  includeAdminOrigin: boolean;
  /** Nur Produkte oder nur Materialien; `null` für beide. */
  itemType: CreationItemType | null;
};

/** Ausgang einer Menge von Vorgängen. */
export type DecisionCounts = {
  /** Alle Vorgänge. */
  total: number;
  /** Neu angelegt. */
  created: number;
  /** Vorschlag übernommen statt neu angelegt. */
  suggestionTaken: number;
  /** Ohne Ergebnis abgebrochen. */
  cancelled: number;
  /** Neu angelegt und später zusammengeführt: Dubletten trotz Prüfung. */
  laterMerged: number;
  /** Neu angelegt und später gelöscht: falsch oder unnötig angelegt. */
  laterDeleted: number;
};

/** Zeile der Tabelle «nach Hinweis-Art». */
export type HintKindSummary = {
  /** Art des Hinweises. */
  kind: NameHintKind;
  /** Ausgang der Vorgänge, in denen diese Art mindestens einmal erschien. */
  counts: DecisionCounts;
};

/** Zeile der Tabelle «nach Regelversion». */
export type RulesVersionSummary = {
  /** Version der Prüfregeln. */
  rulesVersion: number;
  /** Ausgang aller Vorgänge dieser Version. */
  counts: DecisionCounts;
  /** Ausgang der Vorgänge dieser Version mit mindestens einem Hinweis. */
  withHints: DecisionCounts;
};

/** Ergebnis von `summarizeCreationStats`. */
export type CreationSummary = {
  /** Ausgang aller gezählten Vorgänge. */
  totals: DecisionCounts;
  /** Ausgang der Vorgänge mit mindestens einem Hinweis. */
  withHints: DecisionCounts;
  /** Je Hinweis-Art, häufigste zuerst. */
  byHintKind: HintKindSummary[];
  /** Je Regelversion, älteste zuerst. */
  byRulesVersion: RulesVersionSummary[];
};

/**
 * Leere Zählung, Ausgangspunkt jeder Summe.
 *
 * @returns Zählung mit lauter Nullen.
 */
export const emptyCounts = (): DecisionCounts => ({
  total: 0,
  created: 0,
  suggestionTaken: 0,
  cancelled: 0,
  laterMerged: 0,
  laterDeleted: 0,
});

/** Feld der Zählung zu jedem Entscheid. */
const COUNT_FIELD: Record<
  CreationDecision,
  "created" | "suggestionTaken" | "cancelled"
> = {
  [CreationDecision.CREATED]: "created",
  [CreationDecision.SUGGESTION_TAKEN]: "suggestionTaken",
  [CreationDecision.CANCELLED]: "cancelled",
};

/**
 * Zählt eine Gruppe zu einer Zählung dazu, ohne sie zu verändern.
 *
 * @param counts Bisherige Zählung.
 * @param group Gruppe gleicher Vorgänge.
 * @returns Neue Zählung.
 */
const addGroup = (
  counts: DecisionCounts,
  group: CreationStatsGroup,
): DecisionCounts => {
  const field = COUNT_FIELD[group.decision];
  return {
    ...counts,
    total: counts.total + group.logCount,
    [field]: counts[field] + group.logCount,
    laterMerged: counts.laterMerged + (group.laterMerged ? group.logCount : 0),
    laterDeleted:
      counts.laterDeleted + (group.laterDeleted ? group.logCount : 0),
  };
};

/**
 * Zählt alle Gruppen zusammen.
 *
 * @param groups Gruppen gleicher Vorgänge.
 * @returns Summe.
 */
const sumGroups = (groups: CreationStatsGroup[]): DecisionCounts =>
  groups.reduce(addGroup, emptyCounts());

/**
 * Prüft, ob eine Gruppe zum Filter passt.
 *
 * @param group Gruppe gleicher Vorgänge.
 * @param filter Siehe `CreationStatsFilter`.
 * @returns `true`, wenn die Gruppe zählt.
 */
const matchesFilter = (
  group: CreationStatsGroup,
  filter: CreationStatsFilter,
): boolean =>
  (filter.includeAdminOrigin || !group.isAdminOrigin) &&
  (filter.itemType === null || group.itemType === filter.itemType);

/**
 * Zählt je Hinweis-Art; ein Vorgang zählt bei jeder seiner Arten.
 *
 * @param groups Gefilterte Gruppen.
 * @returns Häufigste Art zuerst, bei Gleichstand alphabetisch nach Art.
 */
const summarizeByHintKind = (
  groups: CreationStatsGroup[],
): HintKindSummary[] => {
  const countsByKind = new Map<NameHintKind, DecisionCounts>();
  groups.forEach((group) =>
    group.hintKinds.forEach((kind) =>
      countsByKind.set(
        kind,
        addGroup(countsByKind.get(kind) ?? emptyCounts(), group),
      ),
    ),
  );
  return [...countsByKind.entries()]
    .map(([kind, counts]) => ({kind, counts}))
    .sort(
      (rowA, rowB) =>
        rowB.counts.total - rowA.counts.total ||
        rowA.kind.localeCompare(rowB.kind),
    );
};

/**
 * Zählt je Regelversion, alle Vorgänge und die mit Hinweis.
 *
 * @param groups Gefilterte Gruppen.
 * @returns Älteste Version zuerst.
 */
const summarizeByRulesVersion = (
  groups: CreationStatsGroup[],
): RulesVersionSummary[] => {
  const versions = [...new Set(groups.map((group) => group.rulesVersion))];
  return versions
    .sort((versionA, versionB) => versionA - versionB)
    .map((rulesVersion) => {
      const ofVersion = groups.filter(
        (group) => group.rulesVersion === rulesVersion,
      );
      return {
        rulesVersion,
        counts: sumGroups(ofVersion),
        withHints: sumGroups(ofVersion.filter(hasHints)),
      };
    });
};

/**
 * Prüft, ob die Vorgänge einer Gruppe mindestens einen Hinweis sahen.
 *
 * @param group Gruppe gleicher Vorgänge.
 * @returns `true` mit Hinweis.
 */
const hasHints = (group: CreationStatsGroup): boolean =>
  group.hintKinds.length > 0;

/**
 * Rechnet Kennzahlen und Tabellen der Auswertung.
 *
 * @param groups Gruppen aus `getCreationStats`.
 * @param filter Welche Vorgänge zählen.
 * @returns Summen, je Hinweis-Art und je Regelversion.
 * @example
 * summarizeCreationStats(groups, {includeAdminOrigin: false, itemType: null}).totals.cancelled
 */
export const summarizeCreationStats = (
  groups: CreationStatsGroup[],
  filter: CreationStatsFilter,
): CreationSummary => {
  const counted = groups.filter((group) => matchesFilter(group, filter));
  return {
    totals: sumGroups(counted),
    withHints: sumGroups(counted.filter(hasHints)),
    byHintKind: summarizeByHintKind(counted),
    byRulesVersion: summarizeByRulesVersion(counted),
  };
};

/**
 * Anteil eines Teils am Ganzen, für Prozentangaben.
 *
 * @param part Teil.
 * @param total Ganzes.
 * @returns Anteil 0..1; `null` ohne Ganzes, damit nie «0 %» statt «–» erscheint.
 * @example
 * shareOf(1, 4) // 0.25
 * shareOf(0, 0) // null
 */
export const shareOf = (part: number, total: number): number | null =>
  total === 0 ? null : part / total;
