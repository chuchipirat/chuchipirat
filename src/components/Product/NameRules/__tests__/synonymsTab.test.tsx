/**
 * Tests für SynonymsTab zusammen mit useSynonymForm: Formular zum Hinzufügen
 * und Bearbeiten, Liste mit Markierungen. Der Tab ist reine Anzeige, den
 * Zustand hält der Hook; Änderungen am Entwurf gehen über die Callbacks.
 */
import React from "react";
import {render, screen, within} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {SynonymsTab} from "../synonymsTab";
import {useSynonymForm} from "../useSynonymForm";
import {diffNameRules} from "../diffNameRules";
import {NameRulesDraft, SynonymProblem} from "../nameRules.types";
import {EntryStatus} from "../entryStatus";
import {
  RUEEBLI_SYNONYM,
  SAVED_RULES,
  ZIBELE_SYNONYM,
} from "../__mocks__/nameRules.mock";
import {
  NAME_RULES_APPLY,
  NAME_RULES_DELETE_ENTRY,
  NAME_RULES_EDIT_ENTRY,
  NAME_RULES_ENTRY_STATUS,
  NAME_RULES_PENDING_INPUT,
  SYNONYM_EQUIVALENT,
  SYNONYM_TERM,
  SYNONYM_PROBLEM,
  SYNONYMS_EMPTY,
  SYNONYM_SPOKEN_PAIR,
} from "../../../../constants/text/nameRules";
import {BUTTON_ADD, BUTTON_CANCEL} from "../../../../constants/text/buttons";

/* =====================================================================
// Hilfen
// ===================================================================== */
const mockOnAdd = jest.fn();
const mockOnReplace = jest.fn();
const mockOnRemove = jest.fn();

// Screenreader hören «gleichbedeutend mit» statt des Pfeils
const RUEEBLI_LABEL = SYNONYM_SPOKEN_PAIR("Rüebli", "Karotten");

/** Tab mit echtem Formular-Hook, wie im Dialog verdrahtet. */
const TabWithForm = ({
  draft,
  isDisabled,
}: {
  draft: NameRulesDraft;
  isDisabled: boolean;
}) => {
  const form = useSynonymForm({
    draft,
    onAdd: mockOnAdd,
    onReplace: mockOnReplace,
    onRemove: mockOnRemove,
  });
  return (
    <SynonymsTab
      draft={draft}
      saved={SAVED_RULES}
      changes={diffNameRules(SAVED_RULES, draft)}
      isDisabled={isDisabled}
      form={form}
    />
  );
};

/** Rendert den Tab mit einem Entwurf; ohne Angabe = gespeicherter Stand. */
const renderTab = (draft: NameRulesDraft = SAVED_RULES, isDisabled = false) =>
  render(<TabWithForm draft={draft} isDisabled={isDisabled} />);

const nameField = () => screen.getByLabelText(SYNONYM_TERM);
const equivalentField = () => screen.getByLabelText(SYNONYM_EQUIVALENT);
const button = (name: string) => screen.getByRole("button", {name});

/** Füllt beide Felder (leere Werte bleiben leer) und klickt den Button. */
const submit = async (
  nameA: string,
  nameB: string,
  buttonName = BUTTON_ADD,
) => {
  const user = userEvent.setup();
  await user.clear(nameField());
  await user.clear(equivalentField());
  if (nameA) await user.type(nameField(), nameA);
  if (nameB) await user.type(equivalentField(), nameB);
  await user.click(button(buttonName));
  return user;
};

/**
 * Prüft, dass eine Zeile beide Namen zeigt. Der Pfeil dazwischen ist ein
 * Symbol ohne Text, deshalb die Namen einzeln statt «A ↔ B» als Ganzes.
 */
const expectPair = (item: HTMLElement, nameA: string, nameB: string) => {
  expect(within(item).getByText(nameA)).toBeInTheDocument();
  expect(within(item).getByText(nameB)).toBeInTheDocument();
};

// jsdom kennt kein Scrollen; ohne Ersatz bräche jeder Klick auf eine Zeile ab
const mockScrollIntoView = jest.fn();
Element.prototype.scrollIntoView = mockScrollIntoView;

beforeEach(() => {
  jest.clearAllMocks();
});

/* =====================================================================
// Liste
// ===================================================================== */
describe("SynonymsTab: Liste", () => {
  test("zeigt jedes Paar mit beiden Namen, alphabetisch nach dem ersten", () => {
    renderTab({
      ...SAVED_RULES,
      synonyms: [
        ...SAVED_RULES.synonyms,
        {uid: "neu-apfel", nameA: "Apfel", nameB: "Öpfel"},
      ],
    });

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expectPair(items[0], "Apfel", "Öpfel");
    expectPair(items[1], "Rüebli", "Karotten");
    expectPair(items[2], "Zibele", "Zwiebeln");
  });

  test("sortiert eine Kopie, der Entwurf bleibt in seiner Reihenfolge", () => {
    const draft = {
      ...SAVED_RULES,
      synonyms: [ZIBELE_SYNONYM, RUEEBLI_SYNONYM],
    };

    renderTab(draft);

    expect(draft.synonyms).toStrictEqual([ZIBELE_SYNONYM, RUEEBLI_SYNONYM]);
  });

  test("markiert neue und geänderte Paare, unveränderte nicht", () => {
    renderTab({
      ...SAVED_RULES,
      synonyms: [
        {...RUEEBLI_SYNONYM, nameB: "Möhren"},
        ZIBELE_SYNONYM,
        {uid: "neu-apfel", nameA: "Apfel", nameB: "Öpfel"},
      ],
    });

    const [apfel, rueebli, zibele] = screen.getAllByRole("listitem");
    expect(apfel).toHaveTextContent(NAME_RULES_ENTRY_STATUS[EntryStatus.NEW]);
    expect(rueebli).toHaveTextContent(
      NAME_RULES_ENTRY_STATUS[EntryStatus.CHANGED],
    );
    expect(zibele).not.toHaveTextContent(
      NAME_RULES_ENTRY_STATUS[EntryStatus.NEW],
    );
    expect(zibele).not.toHaveTextContent(
      NAME_RULES_ENTRY_STATUS[EntryStatus.CHANGED],
    );
  });

  test("ohne Synonyme steht ein Leertext", () => {
    renderTab({...SAVED_RULES, synonyms: []});

    expect(screen.getByText(SYNONYMS_EMPTY)).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  test("Löschen ruft onRemove mit der uid", async () => {
    renderTab();

    await userEvent.click(button(NAME_RULES_DELETE_ENTRY(RUEEBLI_LABEL)));

    expect(mockOnRemove).toHaveBeenCalledWith(RUEEBLI_SYNONYM.uid);
  });
});

/* =====================================================================
// Hinzufügen und Fehler
// ===================================================================== */
describe("SynonymsTab: Hinzufügen", () => {
  test("ruft onAdd mit getrimmten Namen und leert das Formular", async () => {
    renderTab();

    await submit("  Möhren ", " Karotten");

    expect(mockOnAdd).toHaveBeenCalledWith({
      nameA: "Möhren",
      nameB: "Karotten",
    });
    expect(nameField()).toHaveValue("");
    expect(equivalentField()).toHaveValue("");
  });

  test("zeigt beim Tippen noch keinen Fehler", async () => {
    renderTab();

    await userEvent.type(nameField(), "Rüebli");

    expect(
      screen.queryByText(SYNONYM_PROBLEM[SynonymProblem.EMPTY]),
    ).not.toBeInTheDocument();
  });

  test.each([
    ["", "Karotten", SynonymProblem.EMPTY],
    ["Rüebli", "rüebli!", SynonymProblem.SAME_NAME],
    ["karotten", "RÜEBLI", SynonymProblem.DUPLICATE],
  ])(
    "«%s» und «%s» zeigt den Fehler %s und ruft onAdd nicht",
    async (nameA, nameB, problem) => {
      renderTab();

      await submit(nameA, nameB);

      expect(screen.getByText(SYNONYM_PROBLEM[problem])).toBeInTheDocument();
      expect(mockOnAdd).not.toHaveBeenCalled();
    },
  );

  test("der Fehler verschwindet, sobald man wieder tippt", async () => {
    renderTab();
    const user = await submit("", "Karotten");

    await user.type(nameField(), "M");

    expect(
      screen.queryByText(SYNONYM_PROBLEM[SynonymProblem.EMPTY]),
    ).not.toBeInTheDocument();
  });
});

/* =====================================================================
// Bearbeiten
// ===================================================================== */
describe("SynonymsTab: Bearbeiten", () => {
  test("Bearbeiten füllt das Formular, der Button heisst «Übernehmen»", async () => {
    renderTab();

    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    expect(nameField()).toHaveValue("Rüebli");
    expect(equivalentField()).toHaveValue("Karotten");
    expect(button(NAME_RULES_APPLY)).toBeInTheDocument();
    expect(screen.queryByRole("button", {name: BUTTON_ADD})).toBeNull();
  });

  test("Klick auf eine Zeile holt das erste Feld ins Bild und setzt den Fokus dorthin", async () => {
    renderTab();

    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    expect(nameField()).toHaveFocus();
    expect(mockScrollIntoView).toHaveBeenCalledTimes(1);
    expect(mockScrollIntoView.mock.contexts[0]).toBe(nameField());
  });

  test("auch mit offener Eingabe holt der Klick das Formular ins Bild, damit der Hinweis sichtbar ist", async () => {
    renderTab();
    await userEvent.type(nameField(), "Möhren");

    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    expect(nameField()).toHaveFocus();
    expect(mockScrollIntoView).toHaveBeenCalledTimes(1);
    expect(mockScrollIntoView.mock.contexts[0]).toBe(nameField());
  });

  test("Übernehmen ruft onReplace mit derselben uid und leert das Formular", async () => {
    renderTab();
    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    await submit("Rüebli", "Möhren", NAME_RULES_APPLY);

    expect(mockOnReplace).toHaveBeenCalledWith({
      uid: RUEEBLI_SYNONYM.uid,
      nameA: "Rüebli",
      nameB: "Möhren",
    });
    expect(mockOnAdd).not.toHaveBeenCalled();
    expect(nameField()).toHaveValue("");
    expect(button(BUTTON_ADD)).toBeInTheDocument();
  });

  test("das bearbeitete Paar gilt nicht als doppelt mit sich selbst", async () => {
    renderTab();
    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    await userEvent.click(button(NAME_RULES_APPLY));

    expect(mockOnReplace).toHaveBeenCalledWith(RUEEBLI_SYNONYM);
  });

  test("Abbrechen leert das Formular, ohne etwas zu ändern", async () => {
    renderTab();
    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    await userEvent.click(button(BUTTON_CANCEL));

    expect(nameField()).toHaveValue("");
    expect(button(BUTTON_ADD)).toBeInTheDocument();
    expect(mockOnReplace).not.toHaveBeenCalled();
  });

  test("Löschen des bearbeiteten Paars bricht das Bearbeiten ab", async () => {
    renderTab();
    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    await userEvent.click(button(NAME_RULES_DELETE_ENTRY(RUEEBLI_LABEL)));

    expect(nameField()).toHaveValue("");
    expect(button(BUTTON_ADD)).toBeInTheDocument();
  });

  test("Löschen eines anderen Paars lässt das Bearbeiten offen", async () => {
    renderTab();
    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    await userEvent.click(
      button(
        NAME_RULES_DELETE_ENTRY(SYNONYM_SPOKEN_PAIR("Zibele", "Zwiebeln")),
      ),
    );

    expect(nameField()).toHaveValue("Rüebli");
    expect(button(NAME_RULES_APPLY)).toBeInTheDocument();
  });
});

/* =====================================================================
// Markierung und offene Eingabe
// ===================================================================== */
describe("SynonymsTab: offene Eingabe", () => {
  test("die bearbeitete Zeile ist hervorgehoben, die anderen nicht", async () => {
    renderTab();

    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    expect(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL))).toHaveClass(
      "Mui-selected",
    );
    expect(
      button(NAME_RULES_EDIT_ENTRY(SYNONYM_SPOKEN_PAIR("Zibele", "Zwiebeln"))),
    ).not.toHaveClass("Mui-selected");
  });

  test("Klick auf eine Zeile mit offener Eingabe überschreibt sie nicht und zeigt einen Hinweis", async () => {
    renderTab();
    await userEvent.type(nameField(), "Möhren");

    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    expect(nameField()).toHaveValue("Möhren");
    expect(screen.getByText(NAME_RULES_PENDING_INPUT)).toBeInTheDocument();
    expect(button(BUTTON_ADD)).toBeInTheDocument();
  });

  test("beim Bearbeiten wechselt ein Klick ohne Änderung direkt zur anderen Zeile", async () => {
    renderTab();
    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    await userEvent.click(
      button(NAME_RULES_EDIT_ENTRY(SYNONYM_SPOKEN_PAIR("Zibele", "Zwiebeln"))),
    );

    expect(nameField()).toHaveValue("Zibele");
    expect(
      screen.queryByText(NAME_RULES_PENDING_INPUT),
    ).not.toBeInTheDocument();
  });

  test("der Hinweis verschwindet beim Tippen", async () => {
    renderTab();
    await userEvent.type(nameField(), "Möhren");
    await userEvent.click(button(NAME_RULES_EDIT_ENTRY(RUEEBLI_LABEL)));

    await userEvent.type(nameField(), "!");

    expect(
      screen.queryByText(NAME_RULES_PENDING_INPUT),
    ).not.toBeInTheDocument();
  });

  test("Abbrechen erscheint auch beim Hinzufügen, sobald etwas eingegeben ist", async () => {
    renderTab();
    expect(screen.queryByRole("button", {name: BUTTON_CANCEL})).toBeNull();

    await userEvent.type(nameField(), "Möhren");
    await userEvent.click(button(BUTTON_CANCEL));

    expect(nameField()).toHaveValue("");
    expect(screen.queryByRole("button", {name: BUTTON_CANCEL})).toBeNull();
  });
});

/* =====================================================================
// Gesperrt
// ===================================================================== */
describe("SynonymsTab: gesperrt", () => {
  test("isDisabled sperrt Felder und alle Buttons", () => {
    renderTab(SAVED_RULES, true);

    expect(nameField()).toBeDisabled();
    expect(equivalentField()).toBeDisabled();
    // Die Zeile ist ein <div role="button"> und meldet die Sperre nur über aria-disabled
    screen.getAllByRole("button").forEach((anyButton) => {
      const isBlocked =
        anyButton.matches(":disabled") ||
        anyButton.getAttribute("aria-disabled") === "true";
      expect(isBlocked).toBe(true);
    });
    const firstItem = screen.getAllByRole("listitem")[0];
    expect(within(firstItem).getAllByRole("button").length).toBeGreaterThan(0);
  });
});
