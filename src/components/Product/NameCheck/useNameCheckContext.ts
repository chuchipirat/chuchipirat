/**
 * Bereitet vor, was die Namensprüfung beim Anlegen von Produkten und
 * Materialien neben den Listen der Seite braucht: Wortliste, Synonyme,
 * deaktivierte Namen und, wo die Seite sie nicht hat, die andere Liste.
 */
import {useEffect, useRef, useState} from "react";
import {useDatabase} from "../../Database/DatabaseContext";
import DatabaseService from "../../Database/DatabaseService";
import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import {ProductDomain} from "../../Database/Repository/ProductRepository";
import {ProductSynonymDomain} from "../../Database/Repository/ProductSynonymRepository";
import {ItemAliasDomain} from "../../Database/Repository/ItemAliasRepository";
import {DeactivatedItem} from "../Matching/productMatching.types";
import {buildVocabulary} from "../Matching/nameVocabulary";
import {ProductMatchIndex} from "../Matching/productMatchIndex.class";
import {toMatchingRules} from "../NameRules/toMatchingRules";
import {toMatchCandidates} from "../NameRules/toMatchCandidates";
import {NameCheckBase} from "./nameCheck.types";
import {Product} from "../product.types";
import {Material} from "../../Material/material.types";
import {captureUnexpectedError} from "../../../utils/errorUtils";

/** Eingaben von `useNameCheckContext`. */
export type UseNameCheckContextParams = {
  /** Nutzbare Produkte der Seite; fehlt die Liste, lädt der Hook sie selbst. */
  products?: Product[];
  /** Nutzbare Materialien der Seite; fehlt die Liste, lädt der Hook sie selbst. */
  materials?: Material[];
  /** `true`, solange ein Anlegen-Dialog offen ist; vorher wird nichts geladen. */
  isActive: boolean;
};

/** Rückgabe von `useNameCheckContext`. */
export type UseNameCheckContextReturn = {
  /** Index und Vokabular für die Prüfung; `null`, solange sie nicht bereit sind. */
  checkBase: NameCheckBase | null;
  /** `true`, wenn der Dialog offen ist, die Prüfung aber noch nicht bereit. */
  isPreparing: boolean;
  /** `true`, wenn beim letzten Laden mindestens eine Quelle fehlschlug. */
  hasLoadError: boolean;
  /** Geladene deaktivierte Produkte (z.B. für die Meldung beim Speichern eines Rezepts). */
  deactivatedProducts: DeactivatedItem[];
};

/**
 * Bisher geladene Quellen.
 *
 * Ein fehlendes Feld heisst «noch nicht geladen oder fehlgeschlagen», eine
 * leere Liste «geladen, aber leer». Fehlgeschlagene werden nie gespeichert;
 * so gelten sie beim nächsten Öffnen wieder als fehlend und werden erneut
 * versucht.
 */
type NameCheckSources = {
  /** Wortliste (Zubereitung, Eigenschaft, Marke, Notizwort, Füllwort). */
  nameWords?: ProductNameWordDomain[];
  /** Synonympaare. */
  synonyms?: ProductSynonymDomain[];
  /** Deaktivierte Produkte; ein gleicher Name blockiert auch dann. */
  deactivatedProducts?: DeactivatedItem[];
  /** Deaktivierte Materialien; ein gleicher Name blockiert auch dann. */
  deactivatedMaterials?: DeactivatedItem[];
  /** Nutzbare Produkte, nur wenn die Seite keine übergibt. */
  products?: ProductDomain[];
  /** Nutzbare Materialien, nur wenn die Seite keine übergibt. */
  materials?: Material[];
  /** Aliasse beider Listen. */
  aliases?: ItemAliasDomain[];
};

/** Stabile leere Liste, solange nichts geladen ist (kein neues Array pro Render). */
const NO_DEACTIVATED_PRODUCTS: DeactivatedItem[] = [];

/** Name einer Quelle, z.B. `"synonyms"`. */
type NameCheckSourceKey = keyof NameCheckSources;

/** Quellen, die jede Seite nachladen muss; keine Seite hat sie schon. */
const ALWAYS_NEEDED_SOURCES: NameCheckSourceKey[] = [
  "nameWords",
  "synonyms",
  "deactivatedProducts",
  "deactivatedMaterials",
  "aliases",
];

/**
 * Bestimmt, welche Quellen eine Seite für die Prüfung braucht.
 *
 * @param hasProducts Ob die Seite ihre Produkte übergibt.
 * @param hasMaterials Ob die Seite ihre Materialien übergibt.
 * @returns Die immer nötigen Quellen, dazu jede Liste, die die Seite nicht hat.
 * @example
 * neededSources(true, false)
 * // ["nameWords", "synonyms", "deactivatedProducts", "deactivatedMaterials", "materials"]
 */
const neededSources = (
  hasProducts: boolean,
  hasMaterials: boolean,
): NameCheckSourceKey[] => {
  const sources = [...ALWAYS_NEEDED_SOURCES];

  if (!hasProducts) sources.push("products");
  if (!hasMaterials) sources.push("materials");

  return sources;
};

/**
 * Filtert die Quellen heraus, die noch nicht geladen sind.
 *
 * @param needed Quellen, die die Seite braucht.
 * @param loaded Bisher geladene Quellen.
 * @returns Quellen ohne Wert; eine leere Liste gilt als geladen.
 * @example
 * missingSources(["nameWords", "synonyms"], {nameWords: []}) // ["synonyms"]
 */
const missingSources = (
  needed: NameCheckSourceKey[],
  loaded: NameCheckSources,
): NameCheckSourceKey[] => needed.filter((key) => loaded[key] === undefined);

/**
 * Lädt eine einzelne Quelle aus der Datenbank.
 *
 * Das Ergebnis ist ein Objekt mit genau diesem einen Feld, damit sich die
 * Ergebnisse mehrerer Quellen ohne Umwandlung zusammenführen lassen.
 *
 * @param database Datenbank-Zugriff aus `useDatabase`.
 * @param sourceKey Zu ladende Quelle.
 * @returns Die Quelle als `NameCheckSources` mit einem Feld.
 * @throws {PostgrestError} Wenn die Abfrage fehlschlägt; wird vom Aufrufer
 * pro Quelle aufgefangen.
 * @example
 * await loadSource(database, "synonyms") // {synonyms: [...]}
 */
const loadSource = async (
  database: DatabaseService,
  sourceKey: NameCheckSourceKey,
): Promise<NameCheckSources> => {
  switch (sourceKey) {
    case "nameWords":
      return {nameWords: await database.productNameWords.getAllNameWords()};
    case "synonyms":
      return {synonyms: await database.productSynonyms.getAllSynonyms()};
    case "deactivatedProducts":
      return {
        deactivatedProducts: await database.products.getDeactivatedProducts(),
      };
    case "deactivatedMaterials":
      return {
        deactivatedMaterials:
          await database.materials.getDeactivatedMaterials(),
      };
    case "products":
      return {
        products: await database.products.getAllProducts({onlyUsable: true}),
      };
    case "materials":
      return {
        materials: await database.materials.getAllMaterials(true),
      };
    case "aliases":
      return {aliases: await database.itemAliases.getAllAliases()};
  }
};

/** Ergebnis eines Ladevorgangs über mehrere Quellen. */
type LoadResult = {
  /** Erfolgreich geladene Quellen, zu einem Objekt zusammengeführt. */
  loaded: NameCheckSources;
  /** Ob mindestens eine Quelle fehlschlug. */
  hasFailures: boolean;
};

/**
 * Lädt mehrere Quellen gleichzeitig; eine fehlgeschlagene hält die übrigen
 * nicht auf.
 *
 * Jeder Fehler geht einzeln an Sentry, mit dem Namen der Quelle. Die
 * Funktion selbst wirft nie: Die Prüfung ist ein Hinweis, das Anlegen darf
 * an ihr nicht scheitern.
 *
 * @param database Datenbank-Zugriff aus `useDatabase`.
 * @param missingKeys Quellen, die noch fehlen.
 * @returns Die erfolgreichen Quellen und ob etwas fehlschlug; auch wenn alle
 * fehlschlagen, ein leeres Objekt.
 */
const loadMissingSources = async (
  database: DatabaseService,
  missingKeys: NameCheckSourceKey[],
): Promise<LoadResult> => {
  const results = await Promise.allSettled(
    missingKeys.map((key) => loadSource(database, key)),
  );

  const successful: NameCheckSources[] = [];

  results.forEach((result, position) => {
    if (result.status === "fulfilled") {
      successful.push(result.value);
    } else {
      captureUnexpectedError(result.reason, {
        context: `Namensprüfung: Quelle «${missingKeys[position]}» laden`,
      });
    }
  });

  return {
    loaded: successful.reduce<NameCheckSources>(
      (merged, result) => ({...merged, ...result}),
      {},
    ),
    hasFailures: results.some((result) => result.status === "rejected"),
  };
};

/**
 * Baut Vokabular und Index aus den Listen der Seite und den geladenen Quellen.
 *
 * Fehlt eine Quelle (fehlgeschlagen), wird mit einer leeren Liste gebaut:
 * Der gleiche Name blockiert dann weiter, nur die Hinweise dieser Quelle
 * fehlen.
 *
 * @param products Produkte der Seite oder selbst geladene.
 * @param materials Materialien der Seite oder selbst geladene.
 * @param sources Wortliste, Synonyme und deaktivierte Namen.
 * @returns Index und Vokabular für die Prüfung.
 * @example
 * const base = buildCheckBase(products, materials, sources);
 * base.index.findExact("Zimt alt") // auch deaktiviert gefunden
 */
const buildCheckBase = (
  products: Product[] | ProductDomain[],
  materials: Material[],
  sources: NameCheckSources,
): NameCheckBase => {
  const vocabulary = buildVocabulary(
    toMatchingRules({
      nameWords: sources.nameWords ?? [],
      synonyms: sources.synonyms ?? [],
    }),
  );
  const candidates = toMatchCandidates(
    products,
    materials,
    {
      products: sources.deactivatedProducts ?? [],
      materials: sources.deactivatedMaterials ?? [],
    },
    sources.aliases ?? [],
  );

  return {
    index: new ProductMatchIndex(candidates, vocabulary),
    vocabulary,
  };
};

/**
 * Gebauter Index samt den Eingaben, aus denen er entstand.
 *
 * Die Eingaben werden roh gespeichert (ohne `?? []`): Ein neues leeres Array
 * wäre bei jedem Render ein anderes, der Vergleich nie gleich, und es würde
 * endlos neu gebaut.
 */
type BuiltCheckBase = {
  /** Produktliste beim Aufbau; `undefined`, wenn keine da war. */
  products: Product[] | ProductDomain[] | undefined;
  /** Materialliste beim Aufbau; `undefined`, wenn keine da war. */
  materials: Material[] | undefined;
  /** Geladene Quellen beim Aufbau. */
  sources: NameCheckSources;
  /** Index und Vokabular. */
  base: NameCheckBase;
};

/**
 * Bereitet die Namensprüfung für einen Anlegen-Dialog vor: lädt beim ersten
 * Öffnen, was zusätzlich zu den Listen der Seite nötig ist, und baut daraus
 * Index und Vokabular.
 *
 * Vorher wird nichts geladen, denn die meisten Seitenbesuche legen nichts
 * an. Geladene Quellen bleiben für den ganzen Seitenbesuch; fehlgeschlagene
 * werden beim nächsten Öffnen erneut versucht, erfolgreiche nicht.
 *
 * Gebaut wird erst, wenn alles geladen ist, und neu nur, wenn sich eine
 * Liste oder die Quellen ändern (z.B. nach dem Anlegen eines Produkts).
 * Passt der Index nicht mehr zu den Listen, kommt `null` statt des alten
 * Stands: Sonst würde ein eben angelegter Name nicht blockiert.
 *
 * @param params Listen der Seite und ob ein Dialog offen ist.
 * @returns Grundlage für die Prüfung, Ladezustand und Fehler-Flag.
 * @example
 * const {checkBase, isPreparing, hasLoadError} = useNameCheckContext({
 *   products,
 *   materials,
 *   isActive: productDialogOpen,
 * });
 */
export const useNameCheckContext = ({
  products,
  materials,
  isActive,
}: UseNameCheckContextParams): UseNameCheckContextReturn => {
  const database = useDatabase();

  const [sources, setSources] = useState<NameCheckSources>({});
  const [hasLoadError, setHasLoadError] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [built, setBuilt] = useState<BuiltCheckBase | null>(null);

  const currentProducts = products ?? sources.products;
  const currentMaterials = materials ?? sources.materials;

  // Der Effekt liest den aktuellen Stand über die Ref statt über die
  // Abhängigkeiten: Sonst löste jedes Laden ein neues Laden aus, und eine
  // dauerhaft fehlschlagende Quelle würde endlos neu angefragt.
  const sourcesRef = useRef(sources);
  sourcesRef.current = sources;
  const hasProducts = products !== undefined;
  const hasMaterials = materials !== undefined;
  const isCurrent =
    built !== null &&
    built.products === currentProducts &&
    built.materials === currentMaterials &&
    built.sources === sources;
  const checkBase = isCurrent ? built.base : null;
  const isPreparing = checkBase === null && isActive;

  useEffect(() => {
    if (!isActive) return;
    const missingKeys = missingSources(
      neededSources(hasProducts, hasMaterials),
      sourcesRef.current,
    );

    if (missingKeys.length === 0) return;
    setIsLoading(true);
    loadMissingSources(database, missingKeys).then(({loaded, hasFailures}) => {
      setSources((previous) => ({...previous, ...loaded}));
      setHasLoadError(hasFailures);
      setIsLoading(false);
    });
  }, [isActive, database, hasProducts, hasMaterials]);

  // Erst nach dem Laden bauen, sonst entstünde zuerst ein Index ohne Regeln.
  // Aufgeschoben, damit der Dialog «wird vorbereitet» zeigt, bevor der Aufbau
  // den Browser blockiert; ändert sich vorher etwas, bricht die Aufräum-
  // Funktion den Aufbau ab.
  useEffect(() => {
    if (!isActive || isLoading || isCurrent) return;

    const timer = setTimeout(() => {
      const base = buildCheckBase(
        currentProducts ?? [],
        currentMaterials ?? [],
        sources,
      );
      setBuilt({
        base,
        products: currentProducts,
        materials: currentMaterials,
        sources,
      });
    }, 0);

    return function cleanup() {
      clearTimeout(timer);
    };
  }, [
    isActive,
    isLoading,
    isCurrent,
    currentProducts,
    currentMaterials,
    sources,
  ]);

  return {
    checkBase,
    isPreparing,
    hasLoadError,
    deactivatedProducts: sources.deactivatedProducts ?? NO_DEACTIVATED_PRODUCTS,
  };
};
