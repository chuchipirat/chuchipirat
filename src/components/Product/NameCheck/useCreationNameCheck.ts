import {useCallback, useEffect} from "react";
import {Material} from "../../Material/material.types";
import {
  CreationAttemptResult,
  CreationItemType,
  CreationOrigin,
} from "../CreationLog/creationLog.types";
import {
  MATCHING_RULES_VERSION,
  MatchSource,
} from "../Matching/productMatching.types";
import {Product} from "../product.types";
import {CreateButtonState} from "./nameHintDisplay";
import {LoggedNameHint, NameHint} from "../Matching/nameHint.types";
import {useItemCreationLog} from "../CreationLog/useItemCreationLog";
import {useNameCheckContext} from "./useNameCheckContext";
import {useNameHints} from "./useNameHints";
import {toLoggedNameHint} from "../CreationLog/toLoggedHint";
import {SharedNameCheck} from "./nameCheck.types";

/** Eingaben von `useCreationNameCheck`. */
export type UseCreationNameCheckParams = {
  /** Was angelegt wird, fürs Protokoll. */
  itemType: CreationItemType;
  /** Von wo aus angelegt wird, fürs Protokoll. */
  origin: CreationOrigin;
  /** Liste, in der erstellt wird; bestimmt ausgeblendete Hinweise und Sperre. */
  target: MatchSource;
  /** Bekannte Produkte; fehlen sie, werden sie geladen. */
  products?: Product[];
  /** Bekannte Materialien; fehlen sie, werden sie geladen. */
  materials?: Material[];
  /** Aktueller Name im Formular. */
  name: string;
  /** Name, mit dem der Dialog geöffnet wurde (Prop, nicht Formular). */
  openingName: string;
  /** Ob der Dialog offen ist. */
  dialogOpen: boolean;
  /**
   * Ob angelegt wird. Beim Bearbeiten wird nur auf den gleichen Namen eines
   * anderen Eintrags geprüft und nichts protokolliert.
   */
  isCreating: boolean;
  /** Eintrag, der bearbeitet wird; sein eigener Name blockiert nicht. */
  excludeUid?: string;
  /**
   * Prüfung der Seite. Ist sie da, lädt der Dialog nichts selbst und nutzt
   * ihren Index; fehlt sie, bereitet er beim Öffnen eine eigene vor.
   */
  sharedNameCheck?: SharedNameCheck;
};

/** Ergebnis von `useCreationNameCheck`. */
export type UseCreationNameCheckReturn = {
  /** Sichtbare Hinweise zum aktuellen Namen. */
  hints: NameHint[];
  /** Zustand des Hauptbuttons. */
  buttonState: CreateButtonState;
  /** Kurzform für `buttonState === CreateButtonState.BLOCKED`. */
  isBlocked: boolean;
  /** Ob Index und Vokabular noch geladen werden. */
  isPreparing: boolean;
  /** Einzelnen Hinweis fürs Protokoll merken (Doppelte werden verworfen). */
  recordHint: (hint: LoggedNameHint) => void;
  /** Sichtbare Hinweise merken und den Vorgang abschliessen. */
  finishAttempt: (result: CreationAttemptResult) => void;
};

/**
 * Namensprüfung und Anlegen-Protokoll für den Produkt- und den
 * Material-Dialog: lädt die Prüfgrundlage, liefert Hinweise und
 * Button-Zustand zum aktuellen Namen und führt den Protokoll-Vorgang vom
 * Öffnen bis zum Abschluss.
 *
 * Ins Protokoll kommen nur die Hinweise beim Öffnen und die beim Abschluss
 * sichtbaren, nie Zwischenstände beim Tippen.
 *
 * Beim Bearbeiten (`isCreating: false`) prüft der Hook den neuen Namen gegen
 * alle anderen Einträge (`excludeUid`) und liefert nur blockierende
 * Hinweise; einen Protokoll-Vorgang startet er dann nicht.
 *
 * @param params Siehe `UseCreationNameCheckParams`.
 * @returns Siehe `UseCreationNameCheckReturn`.
 * @example
 * const {hints, isBlocked, finishAttempt} = useCreationNameCheck({
 *   itemType: CreationItemType.PRODUCT, origin, target: "product",
 *   products, materials, name: values.name, openingName: productName,
 *   dialogOpen, isCreating,
 * });
 * finishAttempt({decision: CreationDecision.CANCELLED});
 */
export const useCreationNameCheck = ({
  itemType,
  origin,
  target,
  products,
  materials,
  name,
  openingName,
  dialogOpen,
  isCreating,
  excludeUid,
  sharedNameCheck,
}: UseCreationNameCheckParams): UseCreationNameCheckReturn => {
  const {
    startAttempt,
    recordHint,
    finishAttempt: finishLogEntry,
  } = useItemCreationLog({
    itemType,
    origin,
    rulesVersion: MATCHING_RULES_VERSION,
  });

  // Mit der Prüfung der Seite bleibt die eigene inaktiv und lädt nichts
  const ownNameCheck = useNameCheckContext({
    products,
    materials,
    isActive: dialogOpen && sharedNameCheck === undefined,
  });

  const {checkBase} = sharedNameCheck ?? ownNameCheck;
  const isPreparing = dialogOpen && checkBase === null;

  const {hints, buttonState} = useNameHints({
    checkBase,
    name,
    target,
    excludeUid,
    onlyBlocking: !isCreating,
  });

  // Hinweise zum Namen beim Öffnen, aus der Prop statt aus dem Formular: Das
  // Formular hat den neuen Namen erst beim nächsten Render, beim zweiten
  // Öffnen läsen wir sonst die Hinweise zum alten (leeren) Namen
  const {hints: openingHints} = useNameHints({
    checkBase,
    name: isCreating ? openingName : "",
    target,
  });

  // Ein Vorgang pro Öffnen: Abhängigkeiten bewusst nur `dialogOpen`, sonst
  // startete jede Namens- oder Prop-Änderung einen neuen Vorgang
  useEffect(() => {
    if (!dialogOpen || !isCreating) {
      return;
    }

    startAttempt(openingName);
  }, [dialogOpen]);

  // Läuft beim Öffnen und sobald die Prüfung bereit ist; Doppelte verwirft
  // `recordHint`, ein Neuaufbau des Index schreibt also nichts doppelt.
  // Muss nach dem Start-Effekt stehen: Effekte laufen in Aufrufreihenfolge, und
  // ohne gestarteten Vorgang gingen die Hinweise bei fertigem Index verloren
  useEffect(() => {
    if (!dialogOpen) return;

    openingHints.forEach((hint) => recordHint(toLoggedNameHint(hint)));
  }, [openingHints, dialogOpen, recordHint]);

  // Sichtbare Hinweise erst beim Abschluss merken, danach ist der Vorgang zu
  const finishAttempt = useCallback(
    (result: CreationAttemptResult) => {
      hints.forEach((hint) => recordHint(toLoggedNameHint(hint)));
      finishLogEntry(result);
    },
    [hints, recordHint, finishLogEntry],
  );

  return {
    hints,
    buttonState,
    isBlocked: buttonState === CreateButtonState.BLOCKED,
    isPreparing,
    recordHint,
    finishAttempt,
  };
};
