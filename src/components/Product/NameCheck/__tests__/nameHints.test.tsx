/**
 * Tests für NameHints: die Hinweise unter dem Namensfeld beim Erstellen.
 *
 * Das Bauteil ist reine Anzeige; Hinweise kommen fertig aus der
 * Abgleich-Logik, die Aktionen gehen über Callbacks an den Dialog.
 * Handy und Desktop unterscheiden sich im Verhalten (Einklappen), darum
 * wird `matchMedia` für das Handy gezielt gemockt.
 */
import React from "react";
import {render, screen, within} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {NameHints, NameHintsProps} from "../nameHints";
import {NameHint, NameHintKind} from "../../Matching/nameHint.types";
import {
  ItemDeactivationReason,
  MatchCandidate,
  MatchRule,
  MatchSource,
  ProductMatch,
} from "../../Matching/productMatching.types";
import {NAME_CHECK_PREPARING, NAME_CHECK_USE} from "../../../../constants/text";
import {NameProperty} from "../../Matching/productMatching.types";
import {Allergen, Diet, DietProperties} from "../../product.types";

/* =====================================================================
// Test-Daten und Hilfen
// ===================================================================== */
const candidate = (
  name: string,
  source: MatchSource = "product",
): MatchCandidate => ({
  uid: `${source}-${name}`,
  name,
  source,
  usable: true,
});

/** Vorschlag mit dem Namen eines bestehenden Eintrags. */
const match = (
  name: string,
  source: MatchSource = "product",
): ProductMatch => ({
  candidate: candidate(name, source),
  score: 0.8,
  rule: MatchRule.STEM,
  containsAll: true,
  coversQuery: true,
});

/** Hinweis einer Art; Vorschläge, Wort und Ersatzname nach Bedarf. */
const hint = (
  kind: NameHintKind,
  details: Partial<NameHint> = {},
): NameHint => ({
  kind,
  suggestions: [],
  blocking: false,
  ...details,
});

const exactHint = (...names: string[]) =>
  hint(NameHintKind.EXACT_PRODUCT, {
    blocking: true,
    suggestions: names.map((name) => match(name)),
  });

const similarHint = (...names: string[]) =>
  hint(NameHintKind.SIMILAR_PRODUCT, {
    suggestions: names.map((name) => match(name)),
  });

const detailHint = () =>
  hint(NameHintKind.DETAIL_WORD, {word: "gemahlen", replacementName: "Zimt"});

const DETAIL_TITLE = "Zubereitung im Namen";
const DETAIL_TEXT = "«gemahlen» gehört ins Rezept, nicht in den Namen.";
const COMBINATION_TITLE = "Mehrere Produkte in einem Namen";
const COMBINATION_TEXT = "Erstelle jedes Produkt einzeln.";
const BRAND_TITLE = "Das ist eine Marke";

const makeProps = (
  overrides: Partial<NameHintsProps> = {},
): NameHintsProps => ({
  hints: [],
  target: "product",
  enteredName: "Zimt",
  isPreparing: false,
  onUseSuggestion: jest.fn(),
  onReplaceName: jest.fn(),
  ...overrides,
});

const renderHints = (overrides: Partial<NameHintsProps> = {}) => {
  const props = makeProps(overrides);
  const view = render(<NameHints {...props} />);
  return {...view, props};
};

/** Bereich, der Änderungen höflich vorliest. */
const liveRegion = (container: HTMLElement): HTMLElement => {
  const region = container.querySelector<HTMLElement>('[aria-live="polite"]');
  if (!region) throw new Error("Kein Bereich mit aria-live=polite");
  return region;
};

/** Hinweis-Karte mit diesem Titel. */
const card = (title: string): HTMLElement => {
  const found = screen
    .getAllByRole("note")
    .find((note) => note.textContent?.includes(title));
  if (!found) throw new Error(`Keine Karte mit Titel «${title}»`);
  return found;
};

/** Sichtbare Buttons «Verwenden» einer Liste, in der Reihenfolge der Anzeige. */
const listUseButtons = (container: HTMLElement): HTMLElement[] =>
  within(container)
    .queryAllByRole("button")
    .filter((button) => button.textContent === NAME_CHECK_USE);

/* =====================================================================
// Zustände
// ===================================================================== */
describe("NameHints: Zustände", () => {
  test("Vorbereitung: Ladetext statt Hinweisen", () => {
    renderHints({isPreparing: true, hints: [detailHint()]});

    expect(screen.getByText(NAME_CHECK_PREPARING)).toBeInTheDocument();
    expect(screen.queryByText(DETAIL_TITLE)).not.toBeInTheDocument();
  });

  test("ohne Hinweise: Bereich bleibt für Ansagen da, aber leer", () => {
    // Ein Live-Bereich muss vor der Änderung im DOM sein, sonst liest der
    // Screenreader den ersten Hinweis nicht vor
    const {container} = renderHints();

    expect(liveRegion(container)).toBeEmptyDOMElement();
  });

  test("Hinweise stehen im Bereich mit aria-live=polite", () => {
    const {container} = renderHints({hints: [detailHint()]});

    expect(
      within(liveRegion(container)).getByText(DETAIL_TITLE),
    ).toBeInTheDocument();
  });

  test("Ladetext steht im selben Bereich", () => {
    const {container} = renderHints({isPreparing: true});

    expect(
      within(liveRegion(container)).getByText(NAME_CHECK_PREPARING),
    ).toBeInTheDocument();
  });
});

/* =====================================================================
// Karten
// ===================================================================== */
describe("NameHints: Karten", () => {
  test("jede Karte zeigt Titel und Satz", () => {
    renderHints({hints: [detailHint()]});

    expect(card(DETAIL_TITLE)).toHaveTextContent(DETAIL_TEXT);
  });

  test("Satz mit der Eingabe, wo kein bestehender Name passt", () => {
    renderHints({
      enteredName: "Früchte für Fruchtsalat",
      hints: [
        hint(NameHintKind.CONTAINS_PRODUCT, {
          suggestions: [match("Früchte"), match("Fruchtsalat")],
        }),
      ],
    });

    expect(
      screen.getByText(
        "«Früchte für Fruchtsalat» enthält bestehende Produkte. Wähle eines, um es zu verwenden.",
      ),
    ).toBeInTheDocument();
  });

  test("Reihenfolge wie von der Logik geliefert", () => {
    renderHints({
      hints: [
        hint(NameHintKind.BRAND, {word: "Coop"}),
        detailHint(),
        hint(NameHintKind.COMBINATION),
      ],
    });

    const titles = screen
      .getAllByRole("note")
      .map((note) =>
        [BRAND_TITLE, DETAIL_TITLE, COMBINATION_TITLE].find((title) =>
          note.textContent?.includes(title),
        ),
      );
    expect(titles).toEqual([BRAND_TITLE, DETAIL_TITLE, COMBINATION_TITLE]);
  });

  test("keine Karte unterbricht als role=alert, jede ist role=note", () => {
    renderHints({hints: [exactHint("Zimt"), detailHint()]});

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getAllByRole("note")).toHaveLength(2);
  });

  test("blockierend als Fehler, sonst als Info", () => {
    renderHints({
      enteredName: "zimt",
      hints: [exactHint("Zimt"), detailHint()],
    });

    expect(card("Dieses Produkt gibt es schon")).toHaveClass(
      "MuiAlert-colorError",
    );
    expect(card(DETAIL_TITLE)).toHaveClass("MuiAlert-colorInfo");
  });

  test("Material-Dialog: Eigenschaft und Notizwort fehlen", () => {
    renderHints({
      target: "material",
      hints: [
        hint(NameHintKind.PROPERTY, {word: "vegan"}),
        hint(NameHintKind.NOT_A_PRODUCT, {word: "Reste"}),
        detailHint(),
      ],
    });

    expect(screen.queryByText("Eigenschaft im Namen")).not.toBeInTheDocument();
    expect(screen.queryByText("Eher eine Notiz")).not.toBeInTheDocument();
    expect(screen.getAllByRole("note")).toHaveLength(1);
  });

  test("Produkt-Dialog: Eigenschaft und Notizwort sichtbar", () => {
    renderHints({
      hints: [
        hint(NameHintKind.PROPERTY, {word: "vegan"}),
        hint(NameHintKind.NOT_A_PRODUCT, {word: "Reste"}),
      ],
    });

    expect(screen.getByText("Eigenschaft im Namen")).toBeInTheDocument();
    expect(screen.getByText("Eher eine Notiz")).toBeInTheDocument();
  });

  test.each([
    ["deaktiviert", hint(NameHintKind.DEACTIVATED_PRODUCT, {blocking: true})],
    [
      "andere Liste",
      hint(NameHintKind.OTHER_LIST, {
        suggestions: [match("Alufolie", "material")],
      }),
    ],
    ["Eigenschaft", hint(NameHintKind.PROPERTY, {word: "vegan"})],
    ["Notizwort", hint(NameHintKind.NOT_A_PRODUCT, {word: "Reste"})],
    ["mehrere Produkte", hint(NameHintKind.COMBINATION)],
  ])("%s: reiner Hinweis ohne Button", (_label, onlyHint) => {
    renderHints({hints: [onlyHint]});

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

/* =====================================================================
// Ein Vorschlag oder Liste
// ===================================================================== */
describe("NameHints: ein Vorschlag oder Liste", () => {
  test("gleicher Name mit einem Vorschlag: Button «Zimt verwenden»", async () => {
    const {props} = renderHints({hints: [exactHint("Zimt")]});

    const button = screen.getByRole("button", {name: "Zimt verwenden"});
    expect(button).toHaveTextContent("Zimt verwenden");

    await userEvent.click(button);
    expect(props.onUseSuggestion).toHaveBeenCalledTimes(1);
    expect(props.onUseSuggestion).toHaveBeenCalledWith(candidate("Zimt"));
  });

  test("gleicher Name mit zwei Vorschlägen: Liste", () => {
    renderHints({hints: [exactHint("Zimt", "Zimtstangen")]});

    expect(listUseButtons(document.body)).toHaveLength(2);
    expect(screen.getByText("Zimtstangen")).toBeInTheDocument();
  });

  test("enthalten mit einem Vorschlag: Button mit dem Namen", async () => {
    const {props} = renderHints({
      enteredName: "Früchte für Fruchtsalat",
      hints: [
        hint(NameHintKind.CONTAINS_PRODUCT, {suggestions: [match("Früchte")]}),
      ],
    });

    await userEvent.click(
      screen.getByRole("button", {name: "Früchte verwenden"}),
    );
    expect(props.onUseSuggestion).toHaveBeenCalledWith(candidate("Früchte"));
    expect(listUseButtons(document.body)).toHaveLength(0);
  });

  test("enthalten mit zwei Vorschlägen: Liste", () => {
    renderHints({
      hints: [
        hint(NameHintKind.CONTAINS_PRODUCT, {
          suggestions: [match("Früchte"), match("Fruchtsalat")],
        }),
      ],
    });

    expect(listUseButtons(document.body)).toHaveLength(2);
  });

  test("ähnlich mit einem Vorschlag: trotzdem Liste", () => {
    renderHints({hints: [similarHint("Tomaten")]});

    expect(listUseButtons(document.body)).toHaveLength(1);
  });

  test("Marke mit Vorschlägen: Liste der allgemeinen Begriffe", async () => {
    const {props} = renderHints({
      enteredName: "Philadelphia",
      hints: [
        hint(NameHintKind.BRAND, {
          word: "Philadelphia",
          suggestions: [match("Frischkäse")],
        }),
      ],
    });

    const [useButton] = listUseButtons(document.body);
    expect(useButton).toHaveAccessibleName("Frischkäse verwenden");
    await userEvent.click(useButton);
    expect(props.onUseSuggestion).toHaveBeenCalledWith(candidate("Frischkäse"));
  });

  test("Marke ohne Vorschläge: kein Button", () => {
    renderHints({hints: [hint(NameHintKind.BRAND, {word: "Coop"})]});

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

/* =====================================================================
// Eigenschaft im Namen: Widerspruch
// ===================================================================== */
describe("NameHints: Eigenschaft im Widerspruch", () => {
  const veganHint = () =>
    hint(NameHintKind.PROPERTY, {word: "vegan", property: NameProperty.VEGAN});
  const meat: DietProperties = {diet: Diet.Meat, allergens: []};
  const vegan: DietProperties = {diet: Diet.Vegan, allergens: []};
  const PROPERTY_TEXT =
    "«vegan» ist eine Eigenschaft. Prüfe, ob die Produkteigenschaft unten passt.";
  const CONFLICT_TEXT =
    "«vegan» steht im Namen, die Produkteigenschaft ist aber «ist Fleisch».";

  test("Widerspruch: Satz nennt die Produkteigenschaft, Button löst ihn", async () => {
    const onResolveProperty = jest.fn();
    renderHints({
      hints: [veganHint()],
      dietProperties: meat,
      onResolveProperty,
    });

    expect(card("Eigenschaft im Namen")).toHaveTextContent(CONFLICT_TEXT);
    await userEvent.click(
      screen.getByRole("button", {name: "Auf «Vegan» setzen"}),
    );
    expect(onResolveProperty).toHaveBeenCalledTimes(1);
    expect(onResolveProperty).toHaveBeenCalledWith(NameProperty.VEGAN);
  });

  test("Unverträglichkeit: Button zum Abwählen", () => {
    renderHints({
      hints: [
        hint(NameHintKind.PROPERTY, {
          word: "laktosefrei",
          property: NameProperty.LACTOSE_FREE,
        }),
      ],
      dietProperties: {diet: Diet.Vegan, allergens: [Allergen.Lactose]},
      onResolveProperty: jest.fn(),
    });

    expect(card("Eigenschaft im Namen")).toHaveTextContent(
      "«laktosefrei» steht im Namen, die Produkteigenschaft ist aber «mit Laktose».",
    );
    expect(
      screen.getByRole("button", {name: "«mit Laktose» abwählen"}),
    ).toBeInTheDocument();
  });

  test("ohne Widerspruch: bisheriger Satz, kein Button", () => {
    renderHints({
      hints: [veganHint()],
      dietProperties: vegan,
      onResolveProperty: jest.fn(),
    });

    expect(card("Eigenschaft im Namen")).toHaveTextContent(PROPERTY_TEXT);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  test("ohne Produkteigenschaft (zum Beispiel Material): bisheriger Satz", () => {
    renderHints({hints: [veganHint()], onResolveProperty: jest.fn()});

    expect(card("Eigenschaft im Namen")).toHaveTextContent(PROPERTY_TEXT);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  test("ohne Callback: bisheriger Satz, kein Button", () => {
    renderHints({hints: [veganHint()], dietProperties: meat});

    expect(card("Eigenschaft im Namen")).toHaveTextContent(PROPERTY_TEXT);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

/* =====================================================================
// Ohne «Verwenden» (Umbenennen)
// ===================================================================== */
describe("NameHints: ohne Callback zum Verwenden", () => {
  test("gleicher Name: Karte mit Satz, aber kein Button", () => {
    renderHints({hints: [exactHint("Zimt")], onUseSuggestion: undefined});

    expect(card("Dieses Produkt gibt es schon")).toHaveTextContent(
      "«Zimt» ist bereits als Produkt erfasst.",
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  test("Liste: keine Buttons «Verwenden»", () => {
    renderHints({
      hints: [exactHint("Zimt", "Zimtstangen")],
      onUseSuggestion: undefined,
    });

    expect(listUseButtons(document.body)).toHaveLength(0);
  });

  test("Zubereitung: «Name ändern» bleibt", () => {
    renderHints({hints: [detailHint()], onUseSuggestion: undefined});

    expect(
      screen.getByRole("button", {name: "Name auf «Zimt» ändern"}),
    ).toBeInTheDocument();
  });
});

/* =====================================================================
// Liste: Verwenden, mehr und weniger
// ===================================================================== */
describe("NameHints: Vorschlagsliste", () => {
  const FIVE = [
    "Tomaten",
    "Tomaten, ganz",
    "Tomaten, gehackt",
    "Tomatenmark",
    "Tomatenpüree",
  ];

  test("jedes «Verwenden» nennt seinen Namen und ruft den richtigen Kandidaten", async () => {
    const {props} = renderHints({
      hints: [similarHint("Tomaten", "Tomaten, ganz")],
    });

    const buttons = listUseButtons(document.body);
    expect(buttons[0]).toHaveAccessibleName("Tomaten verwenden");
    expect(buttons[1]).toHaveAccessibleName("Tomaten, ganz verwenden");

    await userEvent.click(buttons[1]);
    expect(props.onUseSuggestion).toHaveBeenCalledTimes(1);
    expect(props.onUseSuggestion).toHaveBeenCalledWith(
      candidate("Tomaten, ganz"),
    );
  });

  test("mit fünf: drei sichtbar, «2 weitere anzeigen»", () => {
    renderHints({hints: [similarHint(...FIVE)]});

    expect(listUseButtons(document.body)).toHaveLength(3);
    expect(screen.queryByText("Tomatenmark")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", {name: "2 weitere anzeigen"}),
    ).toHaveAttribute("aria-expanded", "false");
  });

  test("aufklappen zeigt alle fünf, «Weniger anzeigen» wieder drei", async () => {
    renderHints({hints: [similarHint(...FIVE)]});

    await userEvent.click(
      screen.getByRole("button", {name: "2 weitere anzeigen"}),
    );
    expect(listUseButtons(document.body)).toHaveLength(5);
    expect(screen.getByText("Tomatenpüree")).toBeInTheDocument();
    const lessButton = screen.getByRole("button", {name: "Weniger anzeigen"});
    expect(lessButton).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(lessButton);
    expect(listUseButtons(document.body)).toHaveLength(3);
    expect(
      screen.getByRole("button", {name: "2 weitere anzeigen"}),
    ).toBeInTheDocument();
  });

  test("mit vier: «1 weiteres anzeigen»", () => {
    renderHints({hints: [similarHint(...FIVE.slice(0, 4))]});

    expect(
      screen.getByRole("button", {name: "1 weiteres anzeigen"}),
    ).toBeInTheDocument();
  });

  test("mit drei: kein Mehr-Button", () => {
    renderHints({hints: [similarHint(...FIVE.slice(0, 3))]});

    expect(listUseButtons(document.body)).toHaveLength(3);
    expect(
      screen.queryByRole("button", {name: /anzeigen/}),
    ).not.toBeInTheDocument();
  });

  test("die ersten drei bleiben die ersten drei der Logik", () => {
    renderHints({hints: [similarHint(...FIVE)]});

    expect(
      listUseButtons(document.body).map((button) =>
        button.getAttribute("aria-label"),
      ),
    ).toEqual([
      "Tomaten verwenden",
      "Tomaten, ganz verwenden",
      "Tomaten, gehackt verwenden",
    ]);
  });
});

/* =====================================================================
// Zubereitung
// ===================================================================== */
describe("NameHints: Zubereitung", () => {
  test("Button übernimmt den Namen ohne Zubereitung, nicht die Eingabe", async () => {
    const {props} = renderHints({
      enteredName: "Zimt, gemahlen",
      hints: [detailHint()],
    });

    await userEvent.click(
      screen.getByRole("button", {name: "Name auf «Zimt» ändern"}),
    );
    expect(props.onReplaceName).toHaveBeenCalledTimes(1);
    expect(props.onReplaceName).toHaveBeenCalledWith("Zimt");
  });

  test("ohne Ersatzname: kein Button", () => {
    renderHints({
      hints: [hint(NameHintKind.DETAIL_WORD, {word: "gemahlen"})],
    });

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

/* =====================================================================
// Handy und Desktop
// ===================================================================== */
describe("NameHints: Handy", () => {
  /**
   * Simuliert eine schmale Anzeige: `useMediaQuery` fragt `matchMedia`, das
   * jsdom nicht kennt.
   *
   * @param isNarrow - Ob die Abfrage zutrifft.
   */
  const mockScreenWidth = (isNarrow: boolean) => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: isNarrow,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
  };

  afterEach(() => {
    delete (window as {matchMedia?: unknown}).matchMedia;
  });

  const threeHints = () => [
    hint(NameHintKind.BRAND, {word: "Coop"}),
    detailHint(),
    hint(NameHintKind.COMBINATION),
  ];

  test("erster Hinweis offen, weitere nur mit Titel", () => {
    mockScreenWidth(true);
    renderHints({hints: threeHints()});

    expect(
      screen.getByText(
        "Marken gehören nicht in den Namen. Verwende einen allgemeinen Begriff.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(DETAIL_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(DETAIL_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByText(COMBINATION_TEXT)).not.toBeInTheDocument();
  });

  test("eingeklappter Titel ist ein Button mit aria-expanded; Klick klappt auf", async () => {
    mockScreenWidth(true);
    renderHints({hints: threeHints()});

    const toggle = screen.getByRole("button", {name: DETAIL_TITLE});
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(toggle);
    expect(screen.getByText(DETAIL_TEXT)).toBeInTheDocument();
    expect(
      screen.getByRole("button", {name: "Name auf «Zimt» ändern"}),
    ).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  test("erneuter Klick klappt wieder ein", async () => {
    mockScreenWidth(true);
    renderHints({hints: threeHints()});

    const toggle = screen.getByRole("button", {name: DETAIL_TITLE});
    await userEvent.click(toggle);
    await userEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  test("eingeklappt zeigt keine Aktionen", () => {
    mockScreenWidth(true);
    renderHints({
      hints: [hint(NameHintKind.BRAND, {word: "Coop"}), detailHint()],
    });

    expect(
      screen.queryByRole("button", {name: "Name auf «Zimt» ändern"}),
    ).not.toBeInTheDocument();
  });

  test("blockierender Hinweis ist nie eingeklappt, auch nicht an zweiter Stelle", () => {
    mockScreenWidth(true);
    renderHints({
      enteredName: "zimt",
      hints: [detailHint(), exactHint("Zimt")],
    });

    expect(
      screen.getByText("«Zimt» ist bereits als Produkt erfasst."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: "Dieses Produkt gibt es schon"}),
    ).not.toBeInTheDocument();
  });

  test("aufgeklappt bleibt aufgeklappt, wenn ein Hinweis davor wegfällt", async () => {
    // Beim Tippen ändert sich die Liste; der Zustand hängt an der Art, nicht
    // an der Stelle
    mockScreenWidth(true);
    const {rerender, props} = renderHints({hints: threeHints()});

    await userEvent.click(
      screen.getByRole("button", {name: COMBINATION_TITLE}),
    );
    rerender(
      <NameHints
        {...props}
        hints={[detailHint(), hint(NameHintKind.COMBINATION)]}
      />,
    );

    expect(screen.getByText(COMBINATION_TEXT)).toBeInTheDocument();
  });

  test("Desktop: alle Hinweise offen, keine Klapp-Buttons", () => {
    mockScreenWidth(false);
    renderHints({hints: threeHints()});

    expect(screen.getByText(DETAIL_TEXT)).toBeInTheDocument();
    expect(screen.getByText(COMBINATION_TEXT)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {name: DETAIL_TITLE}),
    ).not.toBeInTheDocument();
  });
});

/* =====================================================================
// Alias und Ersatz eines deaktivierten Namens
// ===================================================================== */
describe("NameHints: Alias und Ersatz", () => {
  test("Alias-Karte mit «… verwenden», ruft den Callback mit dem Ziel", async () => {
    const {props} = renderHints({
      enteredName: "Philadelphia",
      hints: [hint(NameHintKind.ALIAS, {suggestions: [match("Frischkäse")]})],
    });

    expect(screen.getByText("Heisst bei uns anders")).toBeInTheDocument();
    expect(
      screen.getByText("«Philadelphia» heisst bei uns «Frischkäse».", {
        exact: false,
      }),
    ).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", {name: "Frischkäse verwenden"}),
    );

    expect(props.onUseSuggestion).toHaveBeenCalledWith(candidate("Frischkäse"));
  });

  test("deaktiviert mit Ersatz: Button für den Ersatz", async () => {
    const {props} = renderHints({
      enteredName: "Philadelphia",
      hints: [
        hint(NameHintKind.DEACTIVATED_PRODUCT, {
          blocking: true,
          suggestions: [match("Frischkäse")],
          deactivation: {
            reason: ItemDeactivationReason.BRAND,
            note: null,
            replacementUid: "product-Frischkäse",
          },
        }),
      ],
    });

    await userEvent.click(
      screen.getByRole("button", {name: "Frischkäse verwenden"}),
    );

    expect(props.onUseSuggestion).toHaveBeenCalledWith(candidate("Frischkäse"));
  });

  test("deaktiviert ohne Ersatz: kein Button", () => {
    renderHints({
      enteredName: "Zimt alt",
      hints: [hint(NameHintKind.DEACTIVATED_PRODUCT, {blocking: true})],
    });

    expect(
      screen.queryByRole("button", {name: /verwenden/}),
    ).not.toBeInTheDocument();
  });

  test("beim Umbenennen (ohne Callback) auch beim Alias kein Button", () => {
    renderHints({
      enteredName: "Philadelphia",
      onUseSuggestion: undefined,
      hints: [hint(NameHintKind.ALIAS, {suggestions: [match("Frischkäse")]})],
    });

    expect(
      screen.queryByRole("button", {name: /verwenden/}),
    ).not.toBeInTheDocument();
  });
});
