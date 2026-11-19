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
import {RUEEBLI_SYNONYM, SAVED_RULES} from "../__mocks__/nameRules.mock";
import {
  NAME_RULES_CHANGE_COUNT,
  NAME_RULES_DISCARD_QUESTION,
  NAME_RULES_LOAD_ERROR,
  NAME_RULES_PENDING_INPUT,
  NAME_RULES_RELOADED,
  NAME_RULES_SAVE_FAILURE,
  NAME_RULES_SAVE_FAILURE_REASON,
  NAME_RULES_SAVE_SUCCESS,
  NAME_RULES_TAB_LABEL,
  NAME_RULES_TAB_SYNONYMS,
  NAME_RULES_TITLE,
  SYNONYM_TERM,
  SYNONYMS_EMPTY,
} from "../../../../constants/text/nameRules";
import {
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

import {DialogNameRules} from "../dialogNameRules";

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
    discardChanges: jest.fn(),
    ...overrides,
  };
};

const mockOnClose = jest.fn();

const renderDialog = () =>
  render(<DialogNameRules open={true} onClose={mockOnClose} />);

const button = (name: string) => screen.getByRole("button", {name});

/** Drückt Escape im Dialog (wie die Taste, die MUI als Schliessen meldet). */
const pressEscape = () =>
  fireEvent.keyDown(screen.getByRole("dialog"), {key: "Escape"});

beforeEach(() => {
  jest.clearAllMocks();
  mockEditor = createEditor();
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
        name: NAME_RULES_TAB_LABEL(NAME_RULES_TAB_SYNONYMS, 1),
      }),
    ).toBeInTheDocument();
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
      {...SAVED_RULES, synonyms: []},
      {hasLoadError: true},
    );

    renderDialog();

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
    expect(NAME_RULES_CHANGE_COUNT(1)).toBe("1 Änderung");
  });

  test("zeigt die Anzahl in der Mehrzahl", () => {
    mockEditor = createEditor({...SAVED_RULES, synonyms: []});

    renderDialog();

    expect(screen.getByText(NAME_RULES_CHANGE_COUNT(2))).toBeInTheDocument();
    expect(NAME_RULES_CHANGE_COUNT(2)).toBe("2 Änderungen");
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
  /** Tippt in das erste Feld des Synonym-Formulars. */
  const typeIntoForm = (text: string) =>
    userEvent.type(screen.getByLabelText(SYNONYM_TERM), text);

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
    expect(screen.getByText(NAME_RULES_PENDING_INPUT)).toBeInTheDocument();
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
});
