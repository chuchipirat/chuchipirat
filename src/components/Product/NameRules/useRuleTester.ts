/**
 * Regel-Tester: rechnet dieselbe Frage einmal mit den gespeicherten Regeln und
 * einmal mit dem Entwurf und vergleicht die Ergebnisse. Zu den Regeln zählen
 * auch die Aliasse; sie hängen an den Einträgen des Index.
 */
import {useRef, useState} from "react";
import {Product} from "../product.types";
import {
  compareDuplicatePairs,
  compareNameHints,
  HintComparison,
  PairComparison,
} from "./compareRuleResults";
import {NameRulesDraft} from "./nameRules.types";
import {Material} from "../../Material/material.types";
import {useDatabase} from "../../Database/DatabaseContext";
import {captureUnexpectedError} from "../../../utils/errorUtils";
import {buildVocabulary, NameVocabulary} from "../Matching/nameVocabulary";
import {ProductMatchIndex} from "../Matching/productMatchIndex.class";
import {MatchCandidate} from "../Matching/productMatching.types";
import {toMatchingRules} from "./toMatchingRules";
import {toMatchCandidates} from "./toMatchCandidates";
import {buildNameHints} from "../Matching/buildNameHints";
import {
  DismissedPair,
  findDuplicatePairs,
} from "../Matching/findDuplicatePairs";

// Bestätigte Nicht-Duplikate lassen sich noch nicht lesen; kommt mit der
// neuen Duplikat-Suche. Ein bestätigtes Paar kann darum als «neu» erscheinen.
const NO_DISMISSALS: DismissedPair[] = [];

/** Eingaben von `useRuleTester`. */
export type UseRuleTesterParams = {
  /** Alle Produkte; eine neue Liste baut den gespeicherten Index neu. */
  products: Product[];
  /** Regeln, wie sie in der Datenbank stehen. */
  saved: NameRulesDraft;
  /** Regeln, wie sie gerade im Dialog bearbeitet werden. */
  draft: NameRulesDraft;
};

/** Ergebnis von «Name testen». */
export type NameTestResult = {
  /** Der getestete Name. */
  name: string;
  /** Hinweise mit gespeicherten Regeln und mit dem Entwurf, markiert. */
  comparison: HintComparison;
  /** `true`, wenn der Entwurf seit dem Test geändert wurde. */
  isOutdated: boolean;
};

/** Ergebnis von «Produkte auf Duplikate prüfen». */
export type DuplicateResult = {
  /** Duplikat-Paare, die mit dem Entwurf neu sind oder wegfallen. */
  comparison: PairComparison;
  /** `true`, wenn der Entwurf seit der Suche geändert wurde. */
  isOutdated: boolean;
};

/** Rückgabe von `useRuleTester`. */
export type UseRuleTesterReturn = {
  /** Letzter Namenstest; `null` vor dem ersten Test. */
  nameResult: NameTestResult | null;
  /** Letzte Duplikat-Suche; `null` vor der ersten. */
  duplicateResult: DuplicateResult | null;
  /** `true`, solange geladen oder gerechnet wird. */
  isCalculating: boolean;
  /** `true`, wenn die Materialien nicht geladen werden konnten. */
  hasMaterialLoadError: boolean;
  /** `true`, wenn die Berechnung nicht durchgeführt werden konnte. */
  hasCalculationError: boolean;
  /** Testet einen Namen mit beiden Regel-Ständen. */
  testName: (name: string) => Promise<void>;
  /** Sucht Duplikat-Paare im Bestand mit beiden Regel-Ständen. */
  searchDuplicates: () => Promise<void>;
};

/** Gerechneter Namenstest samt dem Entwurf, mit dem er entstand. */
type CalculatedNameTest = {
  name: string;
  comparison: HintComparison;
  testedDraft: NameRulesDraft;
};

/** Duplikat-Suche samt dem Entwurf, mit dem sie gerechnet wurde. */
type CalculatedDuplicates = {
  comparison: PairComparison;
  testedDraft: NameRulesDraft;
};

/** Wörterbuch, Index und Einträge eines Regel-Stands, wie die Abgleich-Logik sie braucht. */
type MatchingContext = {
  vocabulary: NameVocabulary;
  index: ProductMatchIndex;
  /** Produkte und Materialien mit den Aliassen dieses Regel-Stands. */
  candidates: MatchCandidate[];
};

/** Gespeicherter Index samt dem Stand, aus dem er gebaut wurde. */
type SavedContextCache = {
  saved: NameRulesDraft;
  products: Product[];
  context: MatchingContext;
};

/** Alles, was ein Klick zum Rechnen braucht. */
type PreparedContexts = {
  /** Wörterbuch, Index und Einträge der gespeicherten Regeln. */
  savedContext: MatchingContext;
  /** Wörterbuch, Index und Einträge des Entwurfs. */
  draftContext: MatchingContext;
};

/**
 * Baut Wörterbuch und Index für einen Regel-Stand.
 *
 * Die Einträge entstehen pro Regel-Stand neu, weil jeder seine eigenen
 * Aliasse an die Produkte und Materialien hängt.
 *
 * @param rules Gespeicherte Regeln oder Entwurf, mit Aliassen.
 * @param products Alle Produkte.
 * @param materials Alle Materialien; leer, wenn sie nicht geladen werden konnten.
 * @returns Wörterbuch, Index und Einträge.
 */
const buildMatchingContext = (
  rules: NameRulesDraft,
  products: Product[],
  materials: Material[],
): MatchingContext => {
  const candidates = toMatchCandidates(
    products,
    materials,
    undefined,
    rules.aliases,
  );
  const vocabulary = buildVocabulary(toMatchingRules(rules));
  return {
    vocabulary,
    index: new ProductMatchIndex(candidates, vocabulary),
    candidates,
  };
};

/**
 * Stellt «Name testen» und «Produkte auf Duplikate prüfen» für den Dialog bereit.
 *
 * Materialien werden beim ersten Klick einmal geladen, der gespeicherte Index
 * nur neu gebaut, wenn sich Regeln oder Produkte ändern. Der Entwurfs-Index
 * entsteht bei jedem Klick neu, weil sich der Entwurf ständig ändert. Ob ein
 * Ergebnis veraltet ist, wird bei jedem Render aus dem Vergleich mit dem
 * aktuellen Entwurf abgeleitet.
 *
 * @param params Produkte, gespeicherte Regeln und Entwurf.
 * @returns Ergebnisse, Ladezustand und die beiden Aktionen.
 * @example
 * const {nameResult, isCalculating, testName} =
 *   useRuleTester({products, saved, draft});
 * await testName("Rüebli, gehackt");
 */
export const useRuleTester = ({
  products,
  saved,
  draft,
}: UseRuleTesterParams): UseRuleTesterReturn => {
  const database = useDatabase();

  const [calculatedNameTest, setCalculatedNameTest] =
    useState<CalculatedNameTest | null>(null);
  const [calculatedDuplicates, setCalculatedDuplicates] =
    useState<CalculatedDuplicates | null>(null);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [hasMaterialLoadError, setHasMaterialLoadError] =
    useState<boolean>(false);
  const [hasCalculationError, setHasCalculationError] =
    useState<boolean>(false);
  const materialsRef = useRef<Material[] | null>(null);
  const savedContextRef = useRef<SavedContextCache | null>(null);

  /** Lädt die Materialien beim ersten Aufruf; bei einem Fehler ohne Materialien weiter. */
  const loadMaterialsOnce = async (): Promise<Material[]> => {
    if (materialsRef.current !== null) return materialsRef.current;

    try {
      materialsRef.current = await database.materials.getAllMaterials(false);
    } catch (error) {
      captureUnexpectedError(error, {
        context: "Materialien für den Regel-Tester laden",
      });
      setHasMaterialLoadError(true);
      materialsRef.current = [];
    }

    return materialsRef.current;
  };

  /** Liefert den gespeicherten Index, neu gebaut nur bei neuen Regeln oder Produkten. */
  const getSavedContext = (materials: Material[]): MatchingContext => {
    const cache = savedContextRef.current;
    // Gleicher Stand wie beim letzten Aufbau: Index wiederverwenden
    if (
      cache !== null &&
      cache.saved === saved &&
      cache.products === products
    ) {
      return cache.context;
    }

    // Materialien kommen nur einmal, sie gehören darum nicht zum Schlüssel
    const context = buildMatchingContext(saved, products, materials);
    savedContextRef.current = {context, products, saved};
    return context;
  };

  /** Startet die Ladeanzeige und baut beide Regel-Stände für einen Klick. */
  const prepareContexts = async (): Promise<PreparedContexts> => {
    setIsCalculating(true);
    setHasCalculationError(false);
    const materials = await loadMaterialsOnce();

    // Erst rendern lassen, sonst erscheint die Ladeanzeige nie: der Aufbau blockiert
    await new Promise((resolve) => setTimeout(resolve, 0));

    return {
      savedContext: getSavedContext(materials),
      draftContext: buildMatchingContext(draft, products, materials),
    };
  };

  const reportCalculationError = (error: unknown): void => {
    captureUnexpectedError(error, {context: "Regel-Tester rechnen"});
    setHasCalculationError(true);
  };

  const testName = async (name: string): Promise<void> => {
    try {
      const {savedContext, draftContext} = await prepareContexts();
      const savedHints = buildNameHints(name, {
        ...savedContext,
        target: "product",
      });
      const draftHints = buildNameHints(name, {
        ...draftContext,
        target: "product",
      });

      setCalculatedNameTest({
        name,
        comparison: compareNameHints(savedHints, draftHints),
        testedDraft: draft,
      });
    } catch (error) {
      reportCalculationError(error);
    } finally {
      setIsCalculating(false);
    }
  };

  const searchDuplicates = async (): Promise<void> => {
    try {
      const {savedContext, draftContext} = await prepareContexts();

      const savedPairs = findDuplicatePairs(
        savedContext.candidates,
        savedContext.index,
        savedContext.vocabulary,
        NO_DISMISSALS,
      );
      const draftPairs = findDuplicatePairs(
        draftContext.candidates,
        draftContext.index,
        draftContext.vocabulary,
        NO_DISMISSALS,
      );

      setCalculatedDuplicates({
        comparison: compareDuplicatePairs(savedPairs, draftPairs),
        testedDraft: draft,
      });
    } catch (error) {
      reportCalculationError(error);
    } finally {
      setIsCalculating(false);
    }
  };

  const nameResult: NameTestResult | null =
    calculatedNameTest === null
      ? null
      : {
          name: calculatedNameTest.name,
          comparison: calculatedNameTest.comparison,
          isOutdated: calculatedNameTest.testedDraft !== draft,
        };

  const duplicateResult: DuplicateResult | null =
    calculatedDuplicates === null
      ? null
      : {
          comparison: calculatedDuplicates.comparison,
          isOutdated: calculatedDuplicates.testedDraft !== draft,
        };

  return {
    nameResult,
    duplicateResult,
    isCalculating,
    hasMaterialLoadError,
    hasCalculationError,
    testName,
    searchDuplicates,
  };
};
