/**
 * Tests für DialogNameRules: Rahmen, Fusszeile, Rückfrage beim Schliessen und
 * Ergebnis des Speicherns.
 *
 * Der Hook ist gemockt (eigene Tests in useNameRulesEditor.test.ts); jeder
 * Test baut sich den Zustand, den er braucht.
 */
import React from "react";
import {fireEvent, render, screen} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {countEntryChanges, diffNameRules} from "../diffNameRules";
import {NameRulesDraft, NameRulesSaveFailureReason} from "../nameRules.types";
import {UseNameRulesEditorReturn} from "../useNameRulesEditor";
import {UseRuleTesterParams, UseRuleTesterReturn} from "../useRuleTester";
import {createEmptyProduct, Product} from "../../product.types";
import {
  ALU_ALIAS,
  CANNELLE_ALIAS,
  RUEEBLI_SYNONYM,
  SAVED_RULES,
} from "../__mocks__/nameRules.mock";
import {createEmptyMaterial} from "../../../Material/material.types";
import {
  ALIAS_EMPTY,
  ALIAS_FIELD_NAME,
  NAME_RULES_CHANGE_COUNT,
  NAME_RULES_DELETE_ENTRY,
  NAME_RULES_DISCARD_QUESTION,
  NAME_RULES_LOAD_ERROR,
  NAME_RULES_PENDING_INPUT_IN_TABS,
  NAME_RULES_RELOADED,
  NAME_RULES_SAVE_FAILURE,
  NAME_RULES_SAVE_FAILURE_REASON,
  NAME_RULES_SAVE_SUCCESS,
  NAME_RULES_LABEL_WITH_COUNT,
  NAME_RULES_TAB_ALIASES,
  NAME_RULES_TAB_SYNONYMS,
  NAME_RULES_TAB_TESTER,
  NAME_RULES_TAB_WORDS,
  NAME_RULES_TITLE,
  NAME_WORD_FIELD_WORD,
  NAME_WORDS_EMPTY,
  SYNONYM_TERM,
  SYNONYMS_EMPTY,
  RULE_TESTER_BUTTON_SEARCH_DUPLICATES,
  RULE_TESTER_NAME_FIELD,
} from "../../../../constants/text/nameRules";
import {
  BUTTON_ADD,
  BUTTON_CLOSE,
  BUTTON_DISCARD,
  BUTTON_KEEP_EDITING,
  BUTTON_SAVE,
} from "../../../../constants/text/buttons";

/* =====================================================================
// Mock des Hooks
// ===================================================================== */
let mockEditor: UseNameRulesEditorReturn;
jest.mock("../useNameRulesEditor", () => ({
  useNameRulesEditor: () => mockEditor,
}));

// Der Tester rechnet mit echter Abgleich-Logik und lädt Materialien; hier
// zählt nur, was der Dialog ihm übergibt und dass der Tab erscheint
const mockUseRuleTester = jest.fn();
jest.mock("../useRuleTester", () => ({
  useRuleTester: (params: UseRuleTesterParams) => mockUseRuleTester(params),
}));

// Materialien laden selbst aus der DB; hier zählt nur, dass der Tab sie bekommt
const mockUseAliasMaterials = jest.fn();
jest.mock("../useAliasMaterials", () => ({
  useAliasMaterials: () => mockUseAliasMaterials(),
}));

import {DialogNameRules} from "../dialogNameRules";

const PRODUCTS: Product[] = [
  {...createEmptyProduct(), uid: "p-zimt", name: "Zimt", usable: true},
];

const IDLE_TESTER: UseRuleTesterReturn = {
  nameResult: null,
  duplicateResult: null,
  isCalculating: false,
  hasMaterialLoadError: false,
  hasCalculationError: false,
  testName: jest.fn().mockResolvedValue(undefined),
  searchDuplicates: jest.fn().mockResolvedValue(undefined),
};

/** Entwurf mit einem gelöschten Synonym: eine Änderung. */
const DRAFT_WITH_ONE_CHANGE: NameRulesDraft = {
  ...SAVED_RULES,
  synonyms: SAVED_RULES.synonyms.filter(
    (synonym) => synonym.uid !== RUEEBLI_SYNONYM.uid,
  ),
};

/**
 * Baut den Zustand des Hooks; `changes` und die Zählungen folgen aus dem
 * Entwurf, damit sie zusammenpassen.
 */
const createEditor = (
  draft: NameRulesDraft = SAVED_RULES,
  overrides: Partial<UseNameRulesEditorReturn> = {},
): UseNameRulesEditorReturn => {
  const changes = diffNameRules(SAVED_RULES, draft);
  return {
    saved: SAVED_RULES,
    draft,
    changes,
    entryChangeCount: countEntryChanges(changes),
    changeCount: Object.values(changes).reduce(
      (sum, list) => sum + list.length,
      0,
    ),
    isLoading: false,
    hasLoadError: false,
    isSaving: false,
    saveResult: null,
    save: jest.fn().mockResolvedValue(undefined),
    addNameWord: jest.fn(),
    replaceNameWord: jest.fn(),
    removeNameWord: jest.fn(),
    addSynonym: jest.fn(),
    replaceSynonym: jest.fn(),
    removeSynonym: jest.fn(),
    addAlias: jest.fn(),
    removeAlias: jest.fn(),
    discardChanges: jest.fn(),
    ...overrides,
  };
};

const mockOnClose = jest.fn();

const renderDialog = () =>
  render(
    <DialogNameRules open={true} onClose={mockOnClose} products={PRODUCTS} />,
  );

const button = (name: string) => screen.getByRole("button", {name});

/** Wechselt in den Tab «Synonyme»; der Dialog öffnet mit «Wortliste». */
const openSynonymsTab = () =>
  userEvent.click(
    screen.getByRole("tab", {
      name: new RegExp(`^${NAME_RULES_TAB_SYNONYMS}`),
    }),
  );

/** Drückt Escape im Dialog (wie die Taste, die MUI als Schliessen meldet). */
const pressEscape = () =>
  fireEvent.keyDown(screen.getByRole("dialog"), {key: "Escape"});

beforeEach(() => {
  jest.clearAllMocks();
  mockEditor = createEditor();
  mockUseRuleTester.mockReturnValue(IDLE_TESTER);
  mockUseAliasMaterials.mockReturnValue({materials: [], hasLoadError: false});
});

/* =====================================================================
// Rahmen und Laden
// ===================================================================== */
describe("DialogNameRules: Rahmen", () => {
  test("zeigt Titel und den Tab «Synonyme» mit Anzahl aus dem Entwurf", () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);

    renderDialog();

    expect(screen.getByText(NAME_RULES_TITLE)).toBeInTheDocument();
    expect(
      screen.getByRole("tab", {
        name: NAME_RULES_LABEL_WITH_COUNT(NAME_RULES_TAB_SYNONYMS, 1),
      }),
    ).toBeInTheDocument();
  });

  test("«Wortliste» steht vor «Synonyme» und ist beim Öffnen aktiv", () => {
    renderDialog();

    const [wordsTab, synonymsTab] = screen.getAllByRole("tab");
    expect(wordsTab).toHaveAccessibleName(
      NAME_RULES_LABEL_WITH_COUNT(
        NAME_RULES_TAB_WORDS,
        SAVED_RULES.nameWords.length,
      ),
    );
    expect(wordsTab).toHaveAttribute("aria-selected", "true");
    expect(synonymsTab).toHaveAttribute("aria-selected", "false");
    expect(screen.getByLabelText(NAME_WORD_FIELD_WORD)).toBeInTheDocument();
    expect(screen.queryByLabelText(SYNONYM_TERM)).not.toBeInTheDocument();
  });

  test("Klick auf «Synonyme» zeigt den Synonym-Tab", async () => {
    renderDialog();

    await openSynonymsTab();

    expect(screen.getByLabelText(SYNONYM_TERM)).toBeInTheDocument();
    expect(
      screen.queryByLabelText(NAME_WORD_FIELD_WORD),
    ).not.toBeInTheDocument();
  });

  test("«Testen» ist der dritte Tab und zeigt den Tester", async () => {
    renderDialog();

    const testerTab = screen.getAllByRole("tab")[2];
    expect(testerTab).toHaveAccessibleName(NAME_RULES_TAB_TESTER);
    await userEvent.click(testerTab);

    expect(screen.getByLabelText(RULE_TESTER_NAME_FIELD)).toBeInTheDocument();
    expect(
      screen.queryByLabelText(NAME_WORD_FIELD_WORD),
    ).not.toBeInTheDocument();
  });

  test.each([
    ["ohne Änderungen gesperrt", SAVED_RULES, true],
    ["mit Änderungen möglich", DRAFT_WITH_ONE_CHANGE, false],
  ])("«Duplikate suchen» ist %s", async (_description, draft, isDisabled) => {
    mockEditor = createEditor(draft);
    renderDialog();

    await userEvent.click(
      screen.getByRole("tab", {name: NAME_RULES_TAB_TESTER}),
    );

    const searchButton = button(RULE_TESTER_BUTTON_SEARCH_DUPLICATES);
    if (isDisabled) expect(searchButton).toBeDisabled();
    else expect(searchButton).toBeEnabled();
  });

  test("der Tester rechnet mit den Produkten, dem gespeicherten Stand und dem Entwurf", () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);

    renderDialog();

    expect(mockUseRuleTester).toHaveBeenCalledWith({
      products: PRODUCTS,
      saved: SAVED_RULES,
      draft: DRAFT_WITH_ONE_CHANGE,
    });
  });

  test("zeigt beim Laden einen Fortschritt statt der Liste", () => {
    mockEditor = createEditor(SAVED_RULES, {isLoading: true});

    renderDialog();

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  test("Ladefehler zeigt eine Meldung und sperrt Speichern", () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE, {hasLoadError: true});

    renderDialog();

    expect(screen.getByText(NAME_RULES_LOAD_ERROR)).toBeInTheDocument();
    expect(button(BUTTON_SAVE)).toBeDisabled();
  });

  test("Ladefehler zeigt weder Formular noch eine scheinbar leere Liste", () => {
    mockEditor = createEditor(
      {nameWords: [], synonyms: [], aliases: []},
      {hasLoadError: true},
    );

    renderDialog();

    expect(screen.queryByText(NAME_WORDS_EMPTY)).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(NAME_WORD_FIELD_WORD),
    ).not.toBeInTheDocument();
  });

  test("Ladefehler zeigt auch im Tab «Synonyme» kein Formular", async () => {
    mockEditor = createEditor(
      {nameWords: [], synonyms: [], aliases: []},
      {hasLoadError: true},
    );
    renderDialog();

    await openSynonymsTab();

    expect(screen.queryByText(SYNONYMS_EMPTY)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(SYNONYM_TERM)).not.toBeInTheDocument();
  });
});

/* =====================================================================
// Fusszeile und Speichern
// ===================================================================== */
describe("DialogNameRules: Fusszeile", () => {
  test("zeigt «1 Änderung» in der Einzahl", () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);

    renderDialog();

    expect(screen.getByText(NAME_RULES_CHANGE_COUNT(1))).toBeInTheDocument();
    expect(NAME_RULES_CHANGE_COUNT(1)).toBe(
      "Du hast 1 ungespeicherte Änderung.",
    );
  });

  test("zeigt die Anzahl in der Mehrzahl", () => {
    mockEditor = createEditor({...SAVED_RULES, synonyms: []});

    renderDialog();

    expect(screen.getByText(NAME_RULES_CHANGE_COUNT(2))).toBeInTheDocument();
    expect(NAME_RULES_CHANGE_COUNT(2)).toBe(
      "Du hast 2 ungespeicherte Änderungen.",
    );
  });

  test("ohne Änderungen keine Anzahl, Speichern und Verwerfen gesperrt", () => {
    renderDialog();

    expect(screen.queryByText(/Änderung/)).not.toBeInTheDocument();
    expect(button(BUTTON_SAVE)).toBeDisabled();
    expect(button(BUTTON_DISCARD)).toBeDisabled();
  });

  test("Speichern ruft save", async () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);
    renderDialog();

    await userEvent.click(button(BUTTON_SAVE));

    expect(mockEditor.save).toHaveBeenCalledTimes(1);
  });

  test("während des Speicherns ist Speichern gesperrt", () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE, {isSaving: true});

    renderDialog();

    expect(button(BUTTON_SAVE)).toBeDisabled();
  });

  test("Verwerfen in der Fusszeile setzt den Entwurf zurück und schliesst nicht", async () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);
    renderDialog();

    await userEvent.click(button(BUTTON_DISCARD));

    expect(mockEditor.discardChanges).toHaveBeenCalledTimes(1);
    expect(mockOnClose).not.toHaveBeenCalled();
  });
});

/* =====================================================================
// Schliessen mit Rückfrage
// ===================================================================== */
describe("DialogNameRules: Schliessen", () => {
  test("ohne Änderungen schliesst Schliessen sofort", async () => {
    renderDialog();

    await userEvent.click(button(BUTTON_CLOSE));

    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  test("ohne Änderungen schliesst auch Escape sofort", () => {
    renderDialog();

    pressEscape();

    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  test("mit Änderungen fragt Schliessen zuerst nach", async () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);
    renderDialog();

    await userEvent.click(button(BUTTON_CLOSE));

    expect(screen.getByText(NAME_RULES_DISCARD_QUESTION)).toBeInTheDocument();
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  test("mit Änderungen fragt auch Escape zuerst nach", () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);
    renderDialog();

    pressEscape();

    expect(screen.getByText(NAME_RULES_DISCARD_QUESTION)).toBeInTheDocument();
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  test("«Weiter bearbeiten» schliesst die Rückfrage und behält den Entwurf", async () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);
    renderDialog();
    await userEvent.click(button(BUTTON_CLOSE));

    await userEvent.click(button(BUTTON_KEEP_EDITING));

    expect(
      screen.queryByText(NAME_RULES_DISCARD_QUESTION),
    ).not.toBeInTheDocument();
    expect(mockEditor.discardChanges).not.toHaveBeenCalled();
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  test("«Verwerfen» in der Rückfrage verwirft und schliesst", async () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);
    renderDialog();
    await userEvent.click(button(BUTTON_CLOSE));

    await userEvent.click(button(BUTTON_DISCARD));

    expect(mockEditor.discardChanges).toHaveBeenCalledTimes(1);
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });
});

/* =====================================================================
// Ergebnis des Speicherns
// ===================================================================== */
describe("DialogNameRules: Ergebnis", () => {
  test("ohne Ergebnis keine Meldung", () => {
    renderDialog();

    expect(screen.queryByText(NAME_RULES_SAVE_SUCCESS)).not.toBeInTheDocument();
    expect(screen.queryByText(NAME_RULES_RELOADED)).not.toBeInTheDocument();
  });

  test("alles gespeichert zeigt «Gespeichert.»", () => {
    mockEditor = createEditor(SAVED_RULES, {saveResult: {failures: []}});

    renderDialog();

    expect(screen.getByText(NAME_RULES_SAVE_SUCCESS)).toBeInTheDocument();
  });

  test.each(Object.values(NameRulesSaveFailureReason))(
    "ein gescheiterter Eintrag mit Grund %s steht mit Namen und Grund da",
    (reason) => {
      mockEditor = createEditor(SAVED_RULES, {
        saveResult: {failures: [{label: "gehackt", reason}]},
      });

      renderDialog();

      expect(
        screen.getByText(
          NAME_RULES_SAVE_FAILURE(
            "gehackt",
            NAME_RULES_SAVE_FAILURE_REASON[reason],
          ),
        ),
      ).toBeInTheDocument();
      expect(screen.getByText(NAME_RULES_RELOADED)).toBeInTheDocument();
      expect(
        screen.queryByText(NAME_RULES_SAVE_SUCCESS),
      ).not.toBeInTheDocument();
    },
  );

  test("mehrere gescheiterte Einträge stehen alle da", () => {
    mockEditor = createEditor(SAVED_RULES, {
      saveResult: {
        failures: [
          {
            label: "gehackt",
            reason: NameRulesSaveFailureReason.ALREADY_EXISTS,
          },
          {
            label: "Möhren ↔ Karotten",
            reason: NameRulesSaveFailureReason.NOT_ALLOWED,
          },
        ],
      },
    });

    renderDialog();

    expect(
      screen.getByText(
        NAME_RULES_SAVE_FAILURE(
          "gehackt",
          NAME_RULES_SAVE_FAILURE_REASON[
            NameRulesSaveFailureReason.ALREADY_EXISTS
          ],
        ),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        NAME_RULES_SAVE_FAILURE(
          "Möhren ↔ Karotten",
          NAME_RULES_SAVE_FAILURE_REASON[
            NameRulesSaveFailureReason.NOT_ALLOWED
          ],
        ),
      ),
    ).toBeInTheDocument();
  });
});

/* =====================================================================
// Anzahl und offene Eingabe
// ===================================================================== */
describe("DialogNameRules: offene Eingabe", () => {
  /** Wechselt zu «Synonyme» und tippt in das erste Feld des Formulars. */
  const typeIntoForm = async (text: string) => {
    await openSynonymsTab();
    await userEvent.type(screen.getByLabelText(SYNONYM_TERM), text);
  };

  /** Tippt in das Feld «Wort» (Tab «Wortliste» ist beim Öffnen aktiv). */
  const typeIntoWordForm = (text: string) =>
    userEvent.type(screen.getByLabelText(NAME_WORD_FIELD_WORD), text);

  test("ein geändertes Synonym zählt als «1 Änderung», nicht als zwei", () => {
    mockEditor = createEditor({
      ...SAVED_RULES,
      synonyms: SAVED_RULES.synonyms.map((synonym) =>
        synonym.uid === RUEEBLI_SYNONYM.uid
          ? {...synonym, nameB: "Möhren"}
          : synonym,
      ),
    });

    renderDialog();

    expect(screen.getByText(NAME_RULES_CHANGE_COUNT(1))).toBeInTheDocument();
  });

  test("offene Eingabe sperrt Speichern und ersetzt die Anzahl durch einen Hinweis", async () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);
    renderDialog();

    await typeIntoForm("Möhren");

    expect(button(BUTTON_SAVE)).toBeDisabled();
    expect(
      screen.getByText(
        NAME_RULES_PENDING_INPUT_IN_TABS([NAME_RULES_TAB_SYNONYMS]),
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(NAME_RULES_CHANGE_COUNT(1)),
    ).not.toBeInTheDocument();
  });

  test("Schliessen mit offener Eingabe fragt nach, auch ohne Änderungen im Entwurf", async () => {
    renderDialog();
    await typeIntoForm("Möhren");

    await userEvent.click(button(BUTTON_CLOSE));

    expect(screen.getByText(NAME_RULES_DISCARD_QUESTION)).toBeInTheDocument();
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  test("Verwerfen in der Fusszeile leert auch das Formular", async () => {
    renderDialog();
    await typeIntoForm("Möhren");

    await userEvent.click(button(BUTTON_DISCARD));

    expect(screen.getByLabelText(SYNONYM_TERM)).toHaveValue("");
    expect(mockEditor.discardChanges).toHaveBeenCalledTimes(1);
  });

  test("offene Eingabe in der Wortliste sperrt Speichern, auch im Tab «Synonyme»", async () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);
    renderDialog();
    await typeIntoWordForm("gehackt");

    await openSynonymsTab();

    expect(button(BUTTON_SAVE)).toBeDisabled();
    // Der Hinweis nennt den Tab, sonst sucht man die Eingabe im falschen
    expect(
      screen.getByText(
        NAME_RULES_PENDING_INPUT_IN_TABS([NAME_RULES_TAB_WORDS]),
      ),
    ).toBeInTheDocument();
    expect(NAME_RULES_PENDING_INPUT_IN_TABS([NAME_RULES_TAB_WORDS])).toBe(
      "Offene Eingabe im Tab «Wortliste»: zuerst übernehmen oder abbrechen.",
    );
  });

  test("offene Eingaben in beiden Tabs nennen beide, in der Reihenfolge der Tabs", async () => {
    renderDialog();
    await typeIntoForm("Möhren");
    await userEvent.click(
      screen.getByRole("tab", {name: new RegExp(`^${NAME_RULES_TAB_WORDS}`)}),
    );
    await typeIntoWordForm("gehackt");

    expect(
      screen.getByText(
        NAME_RULES_PENDING_INPUT_IN_TABS([
          NAME_RULES_TAB_WORDS,
          NAME_RULES_TAB_SYNONYMS,
        ]),
      ),
    ).toBeInTheDocument();
    expect(
      NAME_RULES_PENDING_INPUT_IN_TABS([
        NAME_RULES_TAB_WORDS,
        NAME_RULES_TAB_SYNONYMS,
      ]),
    ).toBe(
      "Offene Eingaben in den Tabs «Wortliste» und «Synonyme»: zuerst übernehmen oder abbrechen.",
    );
  });

  test("die Eingabe in der Wortliste bleibt beim Wechsel der Tabs stehen", async () => {
    renderDialog();
    await typeIntoWordForm("gehackt");

    await openSynonymsTab();
    await userEvent.click(
      screen.getByRole("tab", {name: new RegExp(`^${NAME_RULES_TAB_WORDS}`)}),
    );

    expect(screen.getByLabelText(NAME_WORD_FIELD_WORD)).toHaveValue("gehackt");
  });

  test("Schliessen mit offener Eingabe in der Wortliste fragt nach", async () => {
    renderDialog();
    await typeIntoWordForm("gehackt");

    await userEvent.click(button(BUTTON_CLOSE));

    expect(screen.getByText(NAME_RULES_DISCARD_QUESTION)).toBeInTheDocument();
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  test("Verwerfen in der Fusszeile leert auch das Wort-Formular", async () => {
    renderDialog();
    await typeIntoWordForm("gehackt");

    await userEvent.click(button(BUTTON_DISCARD));

    expect(screen.getByLabelText(NAME_WORD_FIELD_WORD)).toHaveValue("");
  });
});

describe("DialogNameRules: Tab «Aliasse»", () => {
  /** Wechselt in den Tab «Aliasse»; der Name enthält die Anzahl. */
  const openAliasesTab = () =>
    userEvent.click(
      screen.getByRole("tab", {
        name: new RegExp(`^${NAME_RULES_TAB_ALIASES}`),
      }),
    );

  test("Tab mit Anzahl aus dem Entwurf; zeigt die Aliasse mit ihren Zielen", async () => {
    mockUseAliasMaterials.mockReturnValue({
      materials: [
        {
          ...createEmptyMaterial(),
          uid: ALU_ALIAS.itemUid,
          name: "Alufolie",
          usable: true,
        },
      ],
      hasLoadError: false,
    });
    mockEditor = createEditor({...SAVED_RULES, aliases: [ALU_ALIAS]});
    renderDialog();

    await userEvent.click(
      screen.getByRole("tab", {
        name: NAME_RULES_LABEL_WITH_COUNT(NAME_RULES_TAB_ALIASES, 1),
      }),
    );

    expect(screen.getByText("Alu → Alufolie")).toBeInTheDocument();
  });

  test("Hinzufügen und Löschen gehen in den Entwurf", async () => {
    const addAlias = jest.fn();
    const removeAlias = jest.fn();
    mockEditor = createEditor(SAVED_RULES, {addAlias, removeAlias});
    renderDialog();
    await openAliasesTab();

    await userEvent.type(
      screen.getByRole("textbox", {name: ALIAS_FIELD_NAME}),
      "Kaneel",
    );
    await userEvent.click(screen.getByRole("combobox", {name: "Produkt"}));
    await userEvent.click(await screen.findByRole("option", {name: "Zimt"}));
    await userEvent.click(button(BUTTON_ADD));
    await userEvent.click(button(NAME_RULES_DELETE_ENTRY(CANNELLE_ALIAS.name)));

    expect(addAlias).toHaveBeenCalledWith(
      expect.objectContaining({name: "Kaneel", itemUid: "p-zimt"}),
    );
    expect(removeAlias).toHaveBeenCalledWith(CANNELLE_ALIAS.uid);
  });

  test("ohne geladene Regeln zeigt der Tab nichts, auch keine leere Liste", async () => {
    mockEditor = createEditor(
      {nameWords: [], synonyms: [], aliases: []},
      {hasLoadError: true},
    );
    renderDialog();

    await openAliasesTab();

    expect(screen.queryByText(ALIAS_EMPTY)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", {name: ALIAS_FIELD_NAME}),
    ).not.toBeInTheDocument();
  });

  test("eine offene Eingabe nennt den Tab in der Fusszeile und sperrt Speichern", async () => {
    mockEditor = createEditor(DRAFT_WITH_ONE_CHANGE);
    renderDialog();
    await openAliasesTab();

    await userEvent.type(
      screen.getByRole("textbox", {name: ALIAS_FIELD_NAME}),
      "Kaneel",
    );

    expect(
      screen.getByText(
        NAME_RULES_PENDING_INPUT_IN_TABS([NAME_RULES_TAB_ALIASES]),
      ),
    ).toBeInTheDocument();
    expect(button(BUTTON_SAVE)).toBeDisabled();
  });

  test("Verwerfen leert auch das Alias-Formular", async () => {
    renderDialog();
    await openAliasesTab();
    await userEvent.type(
      screen.getByRole("textbox", {name: ALIAS_FIELD_NAME}),
      "Kaneel",
    );

    await userEvent.click(button(BUTTON_DISCARD));

    expect(screen.getByRole("textbox", {name: ALIAS_FIELD_NAME})).toHaveValue(
      "",
    );
  });
});
