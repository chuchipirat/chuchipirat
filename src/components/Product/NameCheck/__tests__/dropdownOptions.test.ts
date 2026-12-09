/**
 * Tests für dropdownOptions: welche Einträge das Produkt- und das
 * Material-Dropdown in welcher Gruppe zeigen.
 *
 * Läuft mit echter Abgleich-Logik über den Testbestand. Die Treffer des
 * normalen Filters (Teilstring, von MUI) gibt der Test selbst vor.
 */
import {
  buildDropdownOptions,
  BuildDropdownOptionsParams,
  DropdownGroup,
  hasSameName,
  MAX_DROPDOWN_SUGGESTIONS,
  SUGGESTION_THRESHOLD,
  withoutDropdownGroup,
} from "../dropdownOptions";
import {NameCheckBase} from "../nameCheck.types";
import {buildVocabulary} from "../../Matching/nameVocabulary";
import {ProductMatchIndex} from "../../Matching/productMatchIndex.class";
import {
  BASE_CANDIDATES,
  BASE_RULES,
} from "../../Matching/__mocks__/productMatchingCases.mock";
import {MatchCandidate} from "../../Matching/productMatching.types";
import {ADD} from "../../../../constants/text/shared";

/* =====================================================================
// Test-Daten
// ===================================================================== */
/** Eintrag des Dropdowns, schmal wie in den Tests nötig. */
type TestItem = {uid: string; name: string; usable: boolean};

const vocabulary = buildVocabulary(BASE_RULES);
/** Testbestand; «Karotten» hat zusätzlich den Alias «Philadelphia» (eine Marke in den Testregeln). */
const CANDIDATES_WITH_ALIAS: MatchCandidate[] = BASE_CANDIDATES.map(
  (candidate) =>
    candidate.name === "Karotten"
      ? {...candidate, aliases: ["Philadelphia"]}
      : candidate,
);
const CHECK_BASE: NameCheckBase = {
  index: new ProductMatchIndex(CANDIDATES_WITH_ALIAS, vocabulary),
  vocabulary,
};

const toItem = (candidate: MatchCandidate): TestItem => ({
  uid: candidate.uid,
  name: candidate.name,
  usable: candidate.usable,
});

/** Einträge des Produkt-Dropdowns: alle Produkte des Testbestands. */
const PRODUCT_ITEMS = BASE_CANDIDATES.filter(
  (candidate) => candidate.source === "product",
).map(toItem);

/** Einträge des Material-Dropdowns. */
const MATERIAL_ITEMS = BASE_CANDIDATES.filter(
  (candidate) => candidate.source === "material",
).map(toItem);

/** Eintrag nach Namen aus den Produkten. */
const item = (name: string): TestItem => {
  const found = PRODUCT_ITEMS.find((productItem) => productItem.name === name);
  if (!found) throw new Error(`Testprodukt «${name}» fehlt`);
  return found;
};

/** Eintrag «… hinzufügen», wie ihn die Dropdowns bauen. */
const createAddOption = (inputValue: string): TestItem => ({
  uid: "",
  name: `"${inputValue}" ${ADD}`,
  usable: true,
});

/** Normaler Filter wie MUI: Teilstring, Gross-/Kleinschreibung egal. */
const substringHits = (inputValue: string, items = PRODUCT_ITEMS): TestItem[] =>
  items.filter((entry) =>
    entry.name.toLowerCase().includes(inputValue.toLowerCase()),
  );

/** Produkt-Dropdown mit Prüfung und «hinzufügen». */
const productOptions = (
  inputValue: string,
  overrides: Partial<BuildDropdownOptionsParams<TestItem>> = {},
) =>
  buildDropdownOptions<TestItem>({
    filtered: substringHits(inputValue),
    items: PRODUCT_ITEMS,
    inputValue,
    checkBase: CHECK_BASE,
    createAddOption,
    ...overrides,
  });

/** Namen einer Gruppe in ihrer Reihenfolge. */
const namesIn = (
  options: ReturnType<typeof productOptions>,
  group: DropdownGroup,
): string[] =>
  options
    .filter((option) => option.dropdownGroup === group)
    .map((option) => option.name);

/* =====================================================================
// Normale Treffer
// ===================================================================== */
describe("buildDropdownOptions: normale Treffer", () => {
  test("Einträge, die mit der Eingabe beginnen, stehen vorne", () => {
    const options = productOptions("ZI", {
      filtered: [item("Mais"), item("Zitronen"), item("Rahm"), item("Zimt")],
    });

    // Gross-/Kleinschreibung egal, auf beiden Seiten; sonst bleibt die Reihenfolge des Filters
    expect(namesIn(options, DropdownGroup.MATCH)).toEqual([
      "Zitronen",
      "Zimt",
      "Mais",
      "Rahm",
    ]);
  });

  test("innerhalb der Gruppen bleibt die Reihenfolge des Filters", () => {
    const options = productOptions("e", {
      filtered: [item("Zimt"), item("Wienerli"), item("Rahm")],
      createAddOption: undefined,
    });

    // Keiner beginnt mit «e»: Reihenfolge wie übergeben
    expect(namesIn(options, DropdownGroup.MATCH)).toEqual([
      "Zimt",
      "Wienerli",
      "Rahm",
    ]);
  });

  test("ohne Eingabe alle Einträge, ohne Vorschläge und ohne «hinzufügen»", () => {
    const options = productOptions("", {filtered: PRODUCT_ITEMS});

    expect(options).toHaveLength(PRODUCT_ITEMS.length);
    expect(
      options.every((option) => option.dropdownGroup === DropdownGroup.MATCH),
    ).toBe(true);
  });

  test("ändert die übergebenen Einträge nicht", () => {
    const filtered = [item("Zimtstangen"), item("Zimt")];
    const before = filtered.map((entry) => ({...entry}));

    productOptions("zimt", {filtered});

    expect(filtered).toEqual(before);
  });
});

/* =====================================================================
// Meintest du …?
// ===================================================================== */
describe("buildDropdownOptions: Vorschläge", () => {
  test("Tippfehler ohne Treffer: das passende Produkt als Vorschlag", () => {
    const options = productOptions("Tomatem");

    expect(namesIn(options, DropdownGroup.MATCH)).toEqual([]);
    expect(namesIn(options, DropdownGroup.SUGGESTION)).toEqual(["Tomaten"]);
  });

  test("Synonym: «Rüebli» schlägt «Karotten» vor", () => {
    expect(namesIn(productOptions("Rüebli"), DropdownGroup.SUGGESTION)).toEqual(
      ["Karotten"],
    );
  });

  test("Verkleinerung: «Würstli» schlägt beide Würste vor", () => {
    expect(
      namesIn(productOptions("Würstli"), DropdownGroup.SUGGESTION),
    ).toEqual(["Würste", "Würste, vegan"]);
  });

  test(`unter ${SUGGESTION_THRESHOLD} Treffern gibt es Vorschläge`, () => {
    const options = productOptions("Tomatem", {
      filtered: [item("Mais"), item("Rahm")],
    });

    expect(namesIn(options, DropdownGroup.SUGGESTION)).toEqual(["Tomaten"]);
  });

  test(`ab ${SUGGESTION_THRESHOLD} Treffern keine Vorschläge`, () => {
    const options = productOptions("Tomatem", {
      filtered: [item("Mais"), item("Rahm"), item("Zimt")],
    });

    expect(namesIn(options, DropdownGroup.SUGGESTION)).toEqual([]);
  });

  test("was schon als Treffer steht, erscheint nicht nochmals", () => {
    // «Zimtstange» findet als Teilstring «Zimtstangen», der Index dazu «Zimt»
    const options = productOptions("Zimtstange");

    expect(namesIn(options, DropdownGroup.MATCH)).toEqual(["Zimtstangen"]);
    expect(namesIn(options, DropdownGroup.SUGGESTION)).toEqual(["Zimt"]);
  });

  test(`höchstens ${MAX_DROPDOWN_SUGGESTIONS} Vorschläge, der beste zuerst`, () => {
    const options = productOptions("Wienerli Rahm Zimt Tomaten Mais Karotten");

    expect(namesIn(options, DropdownGroup.SUGGESTION)).toEqual([
      "Wienerli",
      "Rahm",
      "Zimt",
      "Tomaten",
      "Mais",
    ]);
  });

  test("das Produkt-Dropdown schlägt keine Materialien vor", () => {
    expect(
      namesIn(productOptions("Alufolien"), DropdownGroup.SUGGESTION),
    ).toEqual([]);
  });

  test("das Material-Dropdown schlägt Materialien vor, keine Produkte", () => {
    const materialOptions = (inputValue: string) =>
      buildDropdownOptions<TestItem>({
        filtered: substringHits(inputValue, MATERIAL_ITEMS),
        items: MATERIAL_ITEMS,
        inputValue,
        checkBase: CHECK_BASE,
        createAddOption,
      });

    expect(
      namesIn(materialOptions("Alufolien"), DropdownGroup.SUGGESTION),
    ).toEqual(["Alufolie"]);
    expect(
      namesIn(materialOptions("Tomatem"), DropdownGroup.SUGGESTION),
    ).toEqual([]);
  });

  test("vorgeschlagen werden die Einträge des Dropdowns selbst", () => {
    const [suggestion] = productOptions("Tomatem").filter(
      (option) => option.dropdownGroup === DropdownGroup.SUGGESTION,
    );

    expect(suggestion).toEqual({
      ...item("Tomaten"),
      dropdownGroup: DropdownGroup.SUGGESTION,
    });
  });

  test("ein Treffer, den das Dropdown nicht kennt, wird übersprungen", () => {
    const withoutTomatoes = PRODUCT_ITEMS.filter(
      (entry) => entry.name !== "Tomaten",
    );

    expect(
      namesIn(
        productOptions("Tomatem", {items: withoutTomatoes}),
        DropdownGroup.SUGGESTION,
      ),
    ).toEqual([]);
  });

  test("ohne Prüfgrundlage keine Vorschläge, sonst wie bisher", () => {
    for (const checkBase of [null, undefined]) {
      const options = productOptions("Tomatem", {checkBase});

      expect(namesIn(options, DropdownGroup.SUGGESTION)).toEqual([]);
      expect(namesIn(options, DropdownGroup.ADD)).toEqual([`"Tomatem" ${ADD}`]);
    }
  });
});

/* =====================================================================
// hinzufügen
// ===================================================================== */
describe("buildDropdownOptions: hinzufügen", () => {
  test("«hinzufügen» steht ganz am Schluss, nach den Vorschlägen", () => {
    const options = productOptions("Tomatem");

    expect(options.map((option) => option.dropdownGroup)).toEqual([
      DropdownGroup.SUGGESTION,
      DropdownGroup.ADD,
    ]);
    expect(options[options.length - 1].name).toBe(`"Tomatem" ${ADD}`);
  });

  test.each(["Tomaten", "tomaten ", "TOMATEN", "Wuerste"])(
    "kein «hinzufügen» bei gleichem Namen: «%s»",
    (inputValue) => {
      expect(namesIn(productOptions(inputValue), DropdownGroup.ADD)).toEqual(
        [],
      );
    },
  );

  test("kein «hinzufügen» ohne Funktion dafür", () => {
    expect(
      namesIn(
        productOptions("Avocado", {createAddOption: undefined}),
        DropdownGroup.ADD,
      ),
    ).toEqual([]);
  });

  test("kein «hinzufügen», wenn die Eingabe schon der Eintrag selbst ist", () => {
    expect(
      namesIn(productOptions(`"Avocado" ${ADD}`), DropdownGroup.ADD),
    ).toEqual([]);
  });

  test("nur Leerzeichen: kein «hinzufügen»", () => {
    expect(namesIn(productOptions("   "), DropdownGroup.ADD)).toEqual([]);
  });
});

/* =====================================================================
// Hilfen
// ===================================================================== */
describe("hasSameName", () => {
  test.each([
    ["Tomaten", true],
    ["  tomaten ", true],
    ["Wuerste", true],
    ["Tomate", false],
    ["", false],
  ])("«%s» → %s", (inputValue, expected) => {
    expect(hasSameName(inputValue, PRODUCT_ITEMS)).toBe(expected);
  });
});

describe("withoutDropdownGroup", () => {
  test("entfernt nur die Gruppe und lässt das Original unverändert", () => {
    const option = {...item("Zimt"), dropdownGroup: DropdownGroup.SUGGESTION};

    const result = withoutDropdownGroup(option);

    expect(result).toEqual(item("Zimt"));
    expect(result).not.toHaveProperty("dropdownGroup");
    expect(option.dropdownGroup).toBe(DropdownGroup.SUGGESTION);
  });

  test("ein Eintrag ohne Gruppe bleibt gleich", () => {
    expect(withoutDropdownGroup(item("Zimt"))).toEqual(item("Zimt"));
  });
});

describe("buildDropdownOptions: Alias", () => {
  test("ein exakter Alias schlägt sein Ziel zuerst vor, auch wenn er eine Marke ist", () => {
    expect(
      namesIn(productOptions("philadelphia"), DropdownGroup.SUGGESTION)[0],
    ).toBe("Karotten");
  });
});
