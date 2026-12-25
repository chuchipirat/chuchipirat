/**
 * Tests für NameWordsTab zusammen mit useNameWordForm: Formular mit Feldern je
 * nach Art, Liste in Gruppen mit Markierungen. Der Tab ist reine Anzeige, den
 * Zustand hält der Hook; Änderungen am Entwurf gehen über die Callbacks.
 */
import React from "react";
import {render, screen, within} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {NameWordsTab} from "../nameWordsTab";
import {useNameWordForm} from "../useNameWordForm";
import {diffNameRules} from "../diffNameRules";
import {NameRulesDraft, NameWordProblem} from "../nameRules.types";
import {EntryStatus} from "../entryStatus";
import {NameProperty, NameWordKind} from "../../Matching/productMatching.types";
import {ProductNameWordDomain} from "../../../Database/Repository/ProductNameWordRepository";
import {
  COOP_WORD,
  GEMAHLEN_WORD,
  PHILADELPHIA_WORD,
  SAVED_RULES,
  VEGAN_WORD,
} from "../__mocks__/nameRules.mock";
import {
  NAME_PROPERTY,
  NAME_RULES_APPLY,
  NAME_RULES_DELETE_ENTRY,
  NAME_RULES_EDIT_ENTRY,
  NAME_RULES_ENTRY_STATUS,
  NAME_RULES_PENDING_INPUT,
  NAME_WORD_FIELD_GENERIC_TERM,
  NAME_WORD_FIELD_KIND,
  NAME_WORD_FIELD_PROPERTY,
  NAME_WORD_FIELD_WORD,
  NAME_RULES_LABEL_WITH_COUNT,
  NAME_WORD_KIND,
  NAME_WORD_KIND_HELP,
  NAME_WORD_PROBLEM,
  NAME_WORD_SPOKEN_MAPPING,
  NAME_WORDS_EMPTY,
} from "../../../../constants/text/nameRules";
import {BUTTON_ADD, BUTTON_CANCEL} from "../../../../constants/text/buttons";

/* =====================================================================
// Hilfen
// ===================================================================== */
const mockOnAdd = jest.fn();
const mockOnReplace = jest.fn();
const mockOnRemove = jest.fn();

/** Tab mit echtem Formular-Hook, wie im Dialog verdrahtet. */
const TabWithForm = ({
  draft,
  isDisabled,
}: {
  draft: NameRulesDraft;
  isDisabled: boolean;
}) => {
  const form = useNameWordForm({
    draft,
    onAdd: mockOnAdd,
    onReplace: mockOnReplace,
    onRemove: mockOnRemove,
  });
  return (
    <NameWordsTab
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

/** Entwurf mit zusätzlichen Wörtern hinter dem gespeicherten Stand. */
const draftWith = (...nameWords: ProductNameWordDomain[]): NameRulesDraft => ({
  ...SAVED_RULES,
  nameWords: [...SAVED_RULES.nameWords, ...nameWords],
});

const wordField = () => screen.getByLabelText(NAME_WORD_FIELD_WORD);
const genericTermField = () =>
  screen.getByLabelText(NAME_WORD_FIELD_GENERIC_TERM);
// Der Name eines MUI-Selects ist Label plus angezeigter Wert, z.B. «Art Marke»
const kindSelect = () =>
  screen.getByRole("combobox", {name: new RegExp(`^${NAME_WORD_FIELD_KIND}`)});
const propertySelect = () =>
  screen.getByRole("combobox", {
    name: new RegExp(`^${NAME_WORD_FIELD_PROPERTY}`),
  });
const queryPropertySelect = () =>
  screen.queryByRole("combobox", {
    name: new RegExp(`^${NAME_WORD_FIELD_PROPERTY}`),
  });
const queryGenericTermField = () =>
  screen.queryByLabelText(NAME_WORD_FIELD_GENERIC_TERM);
const button = (name: string) => screen.getByRole("button", {name});

/** Ziel der Wörter aus den Testdaten, die einen Pfeil in der Zeile haben. */
const TARGET_OF_WORD: Record<string, string> = {
  vegan: NAME_PROPERTY[NameProperty.VEGAN],
  veg: NAME_PROPERTY[NameProperty.VEGETARIAN],
  Philadelphia: "Frischkäse",
};

/**
 * Name, den Screenreader für eine Zeile hören: mit Ziel «… wird zu …».
 *
 * @param word Angezeigtes Wort.
 * @param target Ziel, falls es von den Testdaten abweicht.
 */
const spokenLabel = (word: string, target = TARGET_OF_WORD[word]) =>
  target ? NAME_WORD_SPOKEN_MAPPING(word, target) : word;
const editButton = (word: string, target?: string) =>
  button(NAME_RULES_EDIT_ENTRY(spokenLabel(word, target)));
const deleteButton = (word: string) =>
  button(NAME_RULES_DELETE_ENTRY(spokenLabel(word)));

/**
 * Öffnet ein Select und wählt einen Eintrag. Der Name einer Art enthält auch
 * ihren Hilfetext, deshalb genügt der Anfang.
 */
const choose = async (select: HTMLElement, optionName: string) => {
  const user = userEvent.setup();
  await user.click(select);
  await user.click(
    screen.getByRole("option", {name: new RegExp(`^${optionName}`)}),
  );
};
const chooseKind = (kind: NameWordKind) =>
  choose(kindSelect(), NAME_WORD_KIND[kind]);

/** Ersetzt den Inhalt eines Felds; ein leerer Wert lässt es leer. */
const fill = async (field: HTMLElement, value: string) => {
  const user = userEvent.setup();
  await user.clear(field);
  if (value) await user.type(field, value);
};

/** Prüft, dass `first` im Dokument vor `second` steht. */
const expectBefore = (first: HTMLElement, second: HTMLElement) => {
  expect(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
};

/** Prüft die Reihenfolge mehrerer Elemente im Dokument. */
const expectInOrder = (elements: HTMLElement[]) => {
  elements.slice(1).forEach((element, index) => {
    expectBefore(elements[index], element);
  });
};

/** Zeile eines Worts, über den Bearbeiten-Button der Zeile. */
const rowOf = (word: string, target?: string): HTMLElement => {
  const row = editButton(word, target).closest("li");
  if (!row) throw new Error(`Keine Zeile für ${word}`);
  return row;
};

// jsdom kennt kein Scrollen; ohne Ersatz bräche jeder Klick auf eine Zeile ab
const mockScrollIntoView = jest.fn();
Element.prototype.scrollIntoView = mockScrollIntoView;

beforeEach(() => {
  jest.clearAllMocks();
});

/* =====================================================================
// Liste in Gruppen
// ===================================================================== */
describe("NameWordsTab: Liste", () => {
  test("Gruppen in fester Reihenfolge mit Anzahl, unabhängig von der Reihenfolge im Entwurf", () => {
    renderTab(
      draftWith(
        {
          ...GEMAHLEN_WORD,
          uid: "neu-und",
          word: "und",
          kind: NameWordKind.FILLER,
        },
        {
          ...GEMAHLEN_WORD,
          uid: "neu-fuer",
          word: "für",
          kind: NameWordKind.NOT_A_PRODUCT,
        },
      ),
    );

    expectInOrder([
      screen.getByText(
        NAME_RULES_LABEL_WITH_COUNT(NAME_WORD_KIND[NameWordKind.DETAIL], 1),
      ),
      screen.getByText(
        NAME_RULES_LABEL_WITH_COUNT(NAME_WORD_KIND[NameWordKind.PROPERTY], 1),
      ),
      screen.getByText(
        NAME_RULES_LABEL_WITH_COUNT(NAME_WORD_KIND[NameWordKind.BRAND], 2),
      ),
      screen.getByText(
        NAME_RULES_LABEL_WITH_COUNT(
          NAME_WORD_KIND[NameWordKind.NOT_A_PRODUCT],
          1,
        ),
      ),
      screen.getByText(
        NAME_RULES_LABEL_WITH_COUNT(NAME_WORD_KIND[NameWordKind.FILLER], 1),
      ),
    ]);
  });

  test("jedes Wort steht in seiner Gruppe, innerhalb alphabetisch", () => {
    // «gehackt» kommt nach «gemahlen» in den Entwurf, steht aber davor;
    // «Philadelphia» steht im Entwurf vor «Coop», aber dahinter
    renderTab(
      draftWith({...GEMAHLEN_WORD, uid: "neu-gehackt", word: "gehackt"}),
    );

    expectInOrder([
      screen.getByText(
        NAME_RULES_LABEL_WITH_COUNT(NAME_WORD_KIND[NameWordKind.DETAIL], 2),
      ),
      editButton("gehackt"),
      editButton("gemahlen"),
      screen.getByText(
        NAME_RULES_LABEL_WITH_COUNT(NAME_WORD_KIND[NameWordKind.PROPERTY], 1),
      ),
      editButton("vegan"),
      screen.getByText(
        NAME_RULES_LABEL_WITH_COUNT(NAME_WORD_KIND[NameWordKind.BRAND], 2),
      ),
      editButton("Coop"),
      editButton("Philadelphia"),
    ]);
  });

  test("leere Gruppen werden nicht angezeigt", () => {
    renderTab();

    expect(
      screen.queryByText(new RegExp(`^${NAME_WORD_KIND[NameWordKind.FILLER]}`)),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        new RegExp(`^${NAME_WORD_KIND[NameWordKind.NOT_A_PRODUCT]}`),
      ),
    ).not.toBeInTheDocument();
  });

  test("sortiert eine Kopie, der Entwurf bleibt in seiner Reihenfolge", () => {
    const draft = {
      ...SAVED_RULES,
      nameWords: [PHILADELPHIA_WORD, COOP_WORD, VEGAN_WORD, GEMAHLEN_WORD],
    };

    renderTab(draft);

    expect(draft.nameWords).toStrictEqual([
      PHILADELPHIA_WORD,
      COOP_WORD,
      VEGAN_WORD,
      GEMAHLEN_WORD,
    ]);
  });

  test("eine Eigenschaft steht mit ihrem Text in der Zeile", () => {
    renderTab(
      draftWith({
        ...VEGAN_WORD,
        uid: "neu-veg",
        word: "veg",
        property: NameProperty.VEGETARIAN,
      }),
    );

    expect(rowOf("veg")).toHaveTextContent(
      NAME_PROPERTY[NameProperty.VEGETARIAN],
    );
  });

  test("eine Marke zeigt den allgemeinen Begriff, ohne Begriff keinen Pfeil", () => {
    renderTab();

    expect(rowOf("Philadelphia")).toHaveTextContent("Frischkäse");
    expect(
      within(rowOf("Philadelphia")).getByTestId("ArrowRightAltOutlinedIcon"),
    ).toBeInTheDocument();
    expect(
      within(rowOf("Coop")).queryByTestId("ArrowRightAltOutlinedIcon"),
    ).not.toBeInTheDocument();
  });

  test("Screenreader hören Wort und Ziel, der Pfeil wird zu «wird zu»", () => {
    renderTab();

    expect(NAME_WORD_SPOKEN_MAPPING("Philadelphia", "Frischkäse")).toBe(
      "Philadelphia wird zu Frischkäse",
    );
    expect(
      button(
        NAME_RULES_EDIT_ENTRY(
          NAME_WORD_SPOKEN_MAPPING("Philadelphia", "Frischkäse"),
        ),
      ),
    ).toBeInTheDocument();
    expect(
      button(
        NAME_RULES_DELETE_ENTRY(
          NAME_WORD_SPOKEN_MAPPING("vegan", NAME_PROPERTY[NameProperty.VEGAN]),
        ),
      ),
    ).toBeInTheDocument();
    expect(button(NAME_RULES_EDIT_ENTRY("Coop"))).toBeInTheDocument();
  });

  test("markiert neue und geänderte Wörter, unveränderte nicht", () => {
    renderTab({
      ...SAVED_RULES,
      nameWords: [
        VEGAN_WORD,
        {...PHILADELPHIA_WORD, genericTerm: "Rahmkäse"},
        COOP_WORD,
        GEMAHLEN_WORD,
        {...GEMAHLEN_WORD, uid: "neu-gehackt", word: "gehackt"},
      ],
    });

    expect(rowOf("gehackt")).toHaveTextContent(
      NAME_RULES_ENTRY_STATUS[EntryStatus.NEW],
    );
    expect(rowOf("Philadelphia", "Rahmkäse")).toHaveTextContent(
      NAME_RULES_ENTRY_STATUS[EntryStatus.CHANGED],
    );
    expect(rowOf("Coop")).not.toHaveTextContent(
      NAME_RULES_ENTRY_STATUS[EntryStatus.NEW],
    );
    expect(rowOf("Coop")).not.toHaveTextContent(
      NAME_RULES_ENTRY_STATUS[EntryStatus.CHANGED],
    );
  });

  test("ohne Wörter steht ein Leertext", () => {
    renderTab({...SAVED_RULES, nameWords: []});

    expect(screen.getByText(NAME_WORDS_EMPTY)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: /bearbeiten$/}),
    ).not.toBeInTheDocument();
  });

  test("Löschen ruft onRemove mit der uid", async () => {
    renderTab();

    await userEvent.click(deleteButton("Coop"));

    expect(mockOnRemove).toHaveBeenCalledWith(COOP_WORD.uid);
  });
});

/* =====================================================================
// Felder je nach Art
// ===================================================================== */
describe("NameWordsTab: Felder je nach Art", () => {
  test("beim Hinzufügen ist Zubereitung gewählt, ohne Zusatzfeld", () => {
    renderTab();

    expect(kindSelect()).toHaveTextContent(NAME_WORD_KIND[NameWordKind.DETAIL]);
    expect(queryPropertySelect()).not.toBeInTheDocument();
    expect(queryGenericTermField()).not.toBeInTheDocument();
  });

  test("die Auswahl zeigt jede Art mit ihrem Hilfetext, der gewählte Wert nur den Namen", async () => {
    renderTab();

    expect(kindSelect()).not.toHaveTextContent(
      NAME_WORD_KIND_HELP[NameWordKind.DETAIL],
    );
    await userEvent.click(kindSelect());

    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(Object.values(NameWordKind).length);
    Object.values(NameWordKind).forEach((kind) => {
      const option = options.find((candidate) =>
        candidate.textContent?.startsWith(NAME_WORD_KIND[kind]),
      );
      expect(option).toHaveTextContent(NAME_WORD_KIND_HELP[kind]);
    });
  });

  test.each([
    [NameWordKind.PROPERTY, true, false],
    [NameWordKind.BRAND, false, true],
    [NameWordKind.NOT_A_PRODUCT, false, false],
    [NameWordKind.FILLER, false, false],
  ])(
    "Art %s: Eigenschaft sichtbar %s, Begriff sichtbar %s",
    async (kind, hasProperty, hasGenericTerm) => {
      renderTab();

      await chooseKind(kind);

      expect(queryPropertySelect() !== null).toBe(hasProperty);
      expect(queryGenericTermField() !== null).toBe(hasGenericTerm);
    },
  );

  test("Wechsel der Art räumt den Begriff weg, zurück bleibt er leer", async () => {
    renderTab();
    await chooseKind(NameWordKind.BRAND);
    await fill(genericTermField(), "Frischkäse");

    await chooseKind(NameWordKind.FILLER);
    await chooseKind(NameWordKind.BRAND);

    expect(genericTermField()).toHaveValue("");
  });

  test("Wechsel der Art beim Bearbeiten speichert ohne Begriff", async () => {
    renderTab();
    await userEvent.click(editButton("Philadelphia"));

    await chooseKind(NameWordKind.FILLER);
    await userEvent.click(button(NAME_RULES_APPLY));

    expect(mockOnReplace).toHaveBeenCalledWith({
      ...PHILADELPHIA_WORD,
      kind: NameWordKind.FILLER,
      genericTerm: null,
    });
  });

  test("Wechsel der Art beim Bearbeiten speichert ohne Eigenschaft", async () => {
    renderTab();
    await userEvent.click(editButton("vegan"));

    await chooseKind(NameWordKind.DETAIL);
    await userEvent.click(button(NAME_RULES_APPLY));

    expect(mockOnReplace).toHaveBeenCalledWith({
      ...VEGAN_WORD,
      kind: NameWordKind.DETAIL,
      property: null,
    });
  });
});

/* =====================================================================
// Hinzufügen und Fehler
// ===================================================================== */
describe("NameWordsTab: Hinzufügen", () => {
  test("ruft onAdd mit getrimmtem Wort und leert das Formular", async () => {
    renderTab();

    await fill(wordField(), "  gehackt ");
    await userEvent.click(button(BUTTON_ADD));

    expect(mockOnAdd).toHaveBeenCalledWith({
      word: "gehackt",
      kind: NameWordKind.DETAIL,
      property: null,
      genericTerm: null,
    });
    expect(wordField()).toHaveValue("");
  });

  test("Eigenschaft wird mitgegeben", async () => {
    renderTab();
    await fill(wordField(), "glutenfrei");
    await chooseKind(NameWordKind.PROPERTY);

    await choose(propertySelect(), NAME_PROPERTY[NameProperty.GLUTEN_FREE]);
    await userEvent.click(button(BUTTON_ADD));

    expect(mockOnAdd).toHaveBeenCalledWith({
      word: "glutenfrei",
      kind: NameWordKind.PROPERTY,
      property: NameProperty.GLUTEN_FREE,
      genericTerm: null,
    });
  });

  test("Marke mit getrimmtem Begriff", async () => {
    renderTab();
    await fill(wordField(), "Thomy");
    await chooseKind(NameWordKind.BRAND);

    await fill(genericTermField(), " Mayonnaise  ");
    await userEvent.click(button(BUTTON_ADD));

    expect(mockOnAdd).toHaveBeenCalledWith({
      word: "Thomy",
      kind: NameWordKind.BRAND,
      property: null,
      genericTerm: "Mayonnaise",
    });
  });

  test("Marke ohne Begriff speichert null, nicht einen leeren Text", async () => {
    renderTab();
    await fill(wordField(), "Thomy");
    await chooseKind(NameWordKind.BRAND);

    await fill(genericTermField(), "M");
    await fill(genericTermField(), "");
    await userEvent.click(button(BUTTON_ADD));

    expect(mockOnAdd).toHaveBeenCalledWith({
      word: "Thomy",
      kind: NameWordKind.BRAND,
      property: null,
      genericTerm: null,
    });
  });

  test("zeigt beim Tippen noch keinen Fehler", async () => {
    renderTab();

    await fill(wordField(), "!!");

    expect(
      screen.queryByText(NAME_WORD_PROBLEM[NameWordProblem.EMPTY]),
    ).not.toBeInTheDocument();
  });

  test.each([
    ["", NameWordProblem.EMPTY],
    ["!!", NameWordProblem.EMPTY],
    ["a".repeat(101), NameWordProblem.TOO_LONG],
    ["Gemahlen!", NameWordProblem.DUPLICATE],
  ])(
    "Wort «%s» zeigt den Fehler %s am Feld «Wort» und ruft onAdd nicht",
    async (word, problem) => {
      renderTab();

      await fill(wordField(), word);
      await userEvent.click(button(BUTTON_ADD));

      expect(wordField()).toHaveAccessibleDescription(
        NAME_WORD_PROBLEM[problem],
      );
      expect(mockOnAdd).not.toHaveBeenCalled();
    },
  );

  test("eine Eigenschaft ohne Auswahl zeigt den Fehler am Feld «Eigenschaft»", async () => {
    renderTab();
    await fill(wordField(), "glutenfrei");
    await chooseKind(NameWordKind.PROPERTY);

    await userEvent.click(button(BUTTON_ADD));

    expect(propertySelect()).toHaveAccessibleDescription(
      NAME_WORD_PROBLEM[NameWordProblem.PROPERTY_MISSING],
    );
    expect(wordField()).not.toHaveAccessibleDescription(
      NAME_WORD_PROBLEM[NameWordProblem.PROPERTY_MISSING],
    );
    expect(mockOnAdd).not.toHaveBeenCalled();
  });

  test.each([
    ["   ", NameWordProblem.GENERIC_TERM_EMPTY],
    ["b".repeat(101), NameWordProblem.GENERIC_TERM_TOO_LONG],
  ])(
    "Begriff «%s» zeigt den Fehler %s am Feld «Allgemeiner Begriff»",
    async (genericTerm, problem) => {
      renderTab();
      await fill(wordField(), "Thomy");
      await chooseKind(NameWordKind.BRAND);

      await fill(genericTermField(), genericTerm);
      await userEvent.click(button(BUTTON_ADD));

      expect(genericTermField()).toHaveAccessibleDescription(
        NAME_WORD_PROBLEM[problem],
      );
      expect(wordField()).not.toHaveAccessibleDescription(
        NAME_WORD_PROBLEM[problem],
      );
      expect(mockOnAdd).not.toHaveBeenCalled();
    },
  );

  test("der Fehler verschwindet, sobald man wieder tippt", async () => {
    renderTab();
    await userEvent.click(button(BUTTON_ADD));

    await userEvent.type(wordField(), "g");

    expect(
      screen.queryByText(NAME_WORD_PROBLEM[NameWordProblem.EMPTY]),
    ).not.toBeInTheDocument();
  });

  test("der Fehler verschwindet auch beim Wechsel der Art", async () => {
    renderTab();
    await userEvent.click(button(BUTTON_ADD));

    await chooseKind(NameWordKind.FILLER);

    expect(
      screen.queryByText(NAME_WORD_PROBLEM[NameWordProblem.EMPTY]),
    ).not.toBeInTheDocument();
  });
});

/* =====================================================================
// Bearbeiten
// ===================================================================== */
describe("NameWordsTab: Bearbeiten", () => {
  test("Klick auf die Zeile füllt das Formular, der Button heisst «Übernehmen»", async () => {
    renderTab();

    await userEvent.click(editButton("Philadelphia"));

    expect(wordField()).toHaveValue("Philadelphia");
    expect(kindSelect()).toHaveTextContent(NAME_WORD_KIND[NameWordKind.BRAND]);
    expect(genericTermField()).toHaveValue("Frischkäse");
    expect(button(NAME_RULES_APPLY)).toBeInTheDocument();
    expect(screen.queryByRole("button", {name: BUTTON_ADD})).toBeNull();
  });

  test("Klick auf eine Zeile holt das Feld «Wort» ins Bild und setzt den Fokus dorthin", async () => {
    renderTab();

    await userEvent.click(editButton("Philadelphia"));

    expect(wordField()).toHaveFocus();
    expect(mockScrollIntoView).toHaveBeenCalledTimes(1);
    expect(mockScrollIntoView.mock.contexts[0]).toBe(wordField());
  });

  test("auch mit offener Eingabe holt der Klick das Formular ins Bild, damit der Hinweis sichtbar ist", async () => {
    renderTab();
    await userEvent.type(wordField(), "gehackt");

    await userEvent.click(editButton("Coop"));

    expect(wordField()).toHaveFocus();
    expect(mockScrollIntoView).toHaveBeenCalledTimes(1);
    expect(mockScrollIntoView.mock.contexts[0]).toBe(wordField());
  });

  test("Übernehmen ruft onReplace mit derselben uid und leert das Formular", async () => {
    renderTab();
    await userEvent.click(editButton("Philadelphia"));

    await fill(genericTermField(), "Rahmkäse");
    await userEvent.click(button(NAME_RULES_APPLY));

    expect(mockOnReplace).toHaveBeenCalledWith({
      ...PHILADELPHIA_WORD,
      genericTerm: "Rahmkäse",
    });
    expect(mockOnAdd).not.toHaveBeenCalled();
    expect(wordField()).toHaveValue("");
    expect(button(BUTTON_ADD)).toBeInTheDocument();
  });

  test("das bearbeitete Wort gilt nicht als doppelt mit sich selbst", async () => {
    renderTab();
    await userEvent.click(editButton("vegan"));

    await userEvent.click(button(NAME_RULES_APPLY));

    expect(mockOnReplace).toHaveBeenCalledWith(VEGAN_WORD);
  });

  test("Abbrechen leert das Formular, ohne etwas zu ändern", async () => {
    renderTab();
    await userEvent.click(editButton("Philadelphia"));

    await userEvent.click(button(BUTTON_CANCEL));

    expect(wordField()).toHaveValue("");
    expect(kindSelect()).toHaveTextContent(NAME_WORD_KIND[NameWordKind.DETAIL]);
    expect(button(BUTTON_ADD)).toBeInTheDocument();
    expect(mockOnReplace).not.toHaveBeenCalled();
  });

  test("Löschen des bearbeiteten Worts bricht das Bearbeiten ab", async () => {
    renderTab();
    await userEvent.click(editButton("Coop"));

    await userEvent.click(deleteButton("Coop"));

    expect(wordField()).toHaveValue("");
    expect(button(BUTTON_ADD)).toBeInTheDocument();
  });

  test("Löschen eines anderen Worts lässt das Bearbeiten offen", async () => {
    renderTab();
    await userEvent.click(editButton("Coop"));

    await userEvent.click(deleteButton("vegan"));

    expect(wordField()).toHaveValue("Coop");
    expect(button(NAME_RULES_APPLY)).toBeInTheDocument();
  });
});

/* =====================================================================
// Markierung und offene Eingabe
// ===================================================================== */
describe("NameWordsTab: offene Eingabe", () => {
  test("die bearbeitete Zeile ist hervorgehoben, die anderen nicht", async () => {
    renderTab();

    await userEvent.click(editButton("Coop"));

    expect(editButton("Coop")).toHaveClass("Mui-selected");
    expect(editButton("vegan")).not.toHaveClass("Mui-selected");
  });

  test("Klick auf eine Zeile mit offener Eingabe überschreibt sie nicht und zeigt einen Hinweis", async () => {
    renderTab();
    await userEvent.type(wordField(), "gehackt");

    await userEvent.click(editButton("Coop"));

    expect(wordField()).toHaveValue("gehackt");
    expect(wordField()).toHaveAccessibleDescription(NAME_RULES_PENDING_INPUT);
    expect(button(BUTTON_ADD)).toBeInTheDocument();
  });

  test("auch eine geänderte Art allein gilt als offene Eingabe", async () => {
    renderTab();
    await chooseKind(NameWordKind.FILLER);

    await userEvent.click(editButton("Coop"));

    expect(kindSelect()).toHaveTextContent(NAME_WORD_KIND[NameWordKind.FILLER]);
    expect(screen.getByText(NAME_RULES_PENDING_INPUT)).toBeInTheDocument();
  });

  test("beim Bearbeiten wechselt ein Klick ohne Änderung direkt zum anderen Wort", async () => {
    renderTab();
    await userEvent.click(editButton("Coop"));

    await userEvent.click(editButton("vegan"));

    expect(wordField()).toHaveValue("vegan");
    expect(
      screen.queryByText(NAME_RULES_PENDING_INPUT),
    ).not.toBeInTheDocument();
  });

  test("der Hinweis verschwindet beim Tippen", async () => {
    renderTab();
    await userEvent.type(wordField(), "gehackt");
    await userEvent.click(editButton("Coop"));

    await userEvent.type(wordField(), "!");

    expect(
      screen.queryByText(NAME_RULES_PENDING_INPUT),
    ).not.toBeInTheDocument();
  });

  test("Abbrechen erscheint beim Hinzufügen erst mit einer Eingabe", async () => {
    renderTab();
    expect(screen.queryByRole("button", {name: BUTTON_CANCEL})).toBeNull();

    await userEvent.type(wordField(), "gehackt");
    await userEvent.click(button(BUTTON_CANCEL));

    expect(wordField()).toHaveValue("");
    expect(screen.queryByRole("button", {name: BUTTON_CANCEL})).toBeNull();
  });

  test("ein wieder geleerter Begriff gilt nicht als offene Eingabe", async () => {
    renderTab();
    await userEvent.click(editButton("Coop"));

    await fill(genericTermField(), "M");
    await fill(genericTermField(), "");
    await userEvent.click(editButton("vegan"));

    expect(wordField()).toHaveValue("vegan");
  });
});

/* =====================================================================
// Gesperrt
// ===================================================================== */
describe("NameWordsTab: gesperrt", () => {
  test("isDisabled sperrt Felder, Auswahl und alle Buttons", () => {
    renderTab(SAVED_RULES, true);

    expect(wordField()).toBeDisabled();
    expect(kindSelect()).toHaveAttribute("aria-disabled", "true");
    // Die Zeilen sind <div role="button"> und melden die Sperre nur über aria-disabled
    screen.getAllByRole("button").forEach((anyButton) => {
      const isBlocked =
        anyButton.matches(":disabled") ||
        anyButton.getAttribute("aria-disabled") === "true";
      expect(isBlocked).toBe(true);
    });
    expect(within(rowOf("Coop")).getAllByRole("button").length).toBeGreaterThan(
      0,
    );
  });
});
