/**
 * Tests für die Texte der Hinweise beim Erstellen.
 *
 * Die erwarteten Sätze stehen hier wörtlich: Sie sind der freigegebene
 * Wortlaut (UX-Leitfaden) und dürfen sich nicht unbemerkt ändern.
 */
import {hintText, hintTitle} from "../nameHintTexts";
import {NameHint, NameHintKind} from "../../Matching/nameHint.types";
import {
  ItemDeactivationReason,
  MatchCandidate,
  MatchRule,
  MatchSource,
  ProductMatch,
} from "../../Matching/productMatching.types";
import {DEACTIVATION_REASON_LABEL} from "../../../../constants/text/nameCheck";
import {
  NAME_CHECK_BLOCKED_REASON,
  NAME_CHECK_CREATE_ANYWAY,
  NAME_CHECK_DETAIL_REPLACE,
  NAME_CHECK_PREPARING,
  NAME_CHECK_SHOW_LESS,
  NAME_CHECK_SHOW_MORE,
  NAME_CHECK_USE,
  NAME_CHECK_USE_NAMED,
} from "../../../../constants/text";

/** Vorschlag mit dem Namen eines bestehenden Eintrags. */
const match = (name: string, source: MatchSource = "product"): ProductMatch => {
  const candidate: MatchCandidate = {
    uid: `${source}-${name}`,
    name,
    source,
    usable: true,
  };
  return {
    candidate,
    score: 0.8,
    rule: MatchRule.STEM,
    containsAll: true,
    coversQuery: true,
  };
};

/** Hinweis einer Art; Vorschläge und Wort nach Bedarf. */
const hint = (
  kind: NameHintKind,
  details: Partial<NameHint> = {},
): NameHint => ({
  kind,
  suggestions: [],
  blocking: false,
  ...details,
});

/* =====================================================================
// Gleicher Name
// ===================================================================== */
describe("Texte: gleicher Name", () => {
  const exact = hint(NameHintKind.EXACT_PRODUCT, {
    blocking: true,
    suggestions: [match("Zimt")],
  });

  test("Titel je Liste", () => {
    expect(hintTitle(exact, "product")).toBe("Dieses Produkt gibt es schon");
    expect(hintTitle(exact, "material")).toBe("Dieses Material gibt es schon");
  });

  test("Satz nennt den bestehenden Namen, nicht die Eingabe", () => {
    expect(hintText(exact, "product", "zimt")).toBe(
      "«Zimt» ist bereits als Produkt erfasst.",
    );
    expect(hintText(exact, "material", "zimt")).toBe(
      "«Zimt» ist bereits als Material erfasst.",
    );
  });
});

describe("Texte: gleicher Name, deaktiviert", () => {
  const deactivated = hint(NameHintKind.DEACTIVATED_PRODUCT, {blocking: true});

  test("Titel je Liste", () => {
    expect(hintTitle(deactivated, "product")).toBe(
      "Dieses Produkt ist deaktiviert",
    );
    expect(hintTitle(deactivated, "material")).toBe(
      "Dieses Material ist deaktiviert",
    );
  });

  test("Satz nennt die Eingabe, denn es gibt keinen Vorschlag", () => {
    expect(hintText(deactivated, "product", "Zimt alt")).toBe(
      "«Zimt alt» gibt es, es ist aber deaktiviert und kann nicht ausgewählt werden. Wähle einen anderen Namen.",
    );
  });
  test("mit Grund, Hinweistext und Ersatz", () => {
    const withDetails = hint(NameHintKind.DEACTIVATED_PRODUCT, {
      blocking: true,
      suggestions: [match("Frischkäse")],
      deactivation: {
        reason: ItemDeactivationReason.BRAND,
        note: "Bitte den allgemeinen Begriff verwenden.",
        replacementUid: "product-Frischkäse",
      },
    });

    expect(hintText(withDetails, "product", "Philadelphia")).toBe(
      "«Philadelphia» gibt es, es ist aber deaktiviert und kann nicht ausgewählt werden. Grund: Marke. Bitte den allgemeinen Begriff verwenden. Verwende stattdessen «Frischkäse».",
    );
  });

  test("Grund «anderes» wird nicht genannt, ohne Ersatz wie bisher", () => {
    const other = hint(NameHintKind.DEACTIVATED_PRODUCT, {
      blocking: true,
      deactivation: {
        reason: ItemDeactivationReason.OTHER,
        note: null,
        replacementUid: null,
      },
    });

    expect(hintText(other, "product", "Zimt alt")).toBe(
      "«Zimt alt» gibt es, es ist aber deaktiviert und kann nicht ausgewählt werden. Wähle einen anderen Namen.",
    );
  });

  test.each([
    [ItemDeactivationReason.BRAND, "Marke"],
    [ItemDeactivationReason.NOT_A_PRODUCT, "Kein Produkt"],
    [ItemDeactivationReason.MATERIAL, "Material"],
    [ItemDeactivationReason.COMBINATION, "Mehrere Produkte in einem"],
    [ItemDeactivationReason.OTHER, "Anderes"],
  ])("Bezeichnung des Grunds %s: «%s»", (reason, label) => {
    expect(DEACTIVATION_REASON_LABEL[reason]).toBe(label);
  });
});

/* =====================================================================
// Alias
// ===================================================================== */
describe("Texte: Alias", () => {
  const alias = hint(NameHintKind.ALIAS, {suggestions: [match("Frischkäse")]});

  test("Titel je Liste", () => {
    expect(hintTitle(alias, "product")).toBe("Heisst bei uns anders");
    expect(hintTitle(alias, "material")).toBe("Heisst bei uns anders");
  });

  test("Satz nennt Eingabe und Ziel", () => {
    expect(hintText(alias, "product", "Philadelphia")).toBe(
      "«Philadelphia» heisst bei uns «Frischkäse».",
    );
  });
});

/* =====================================================================
// Andere Liste
// ===================================================================== */
describe("Texte: andere Liste", () => {
  test("im Produkt-Dialog: gibt es als Material", () => {
    const otherList = hint(NameHintKind.OTHER_LIST, {
      suggestions: [match("Alufolie", "material")],
    });

    expect(hintTitle(otherList, "product")).toBe("Das gibt es als Material");
    expect(hintText(otherList, "product", "alufolie")).toBe(
      "«Alufolie» gehört zu den Materialien, nicht zu den Produkten. Erfasse es dort.",
    );
  });

  test("im Material-Dialog: gibt es als Produkt", () => {
    const otherList = hint(NameHintKind.OTHER_LIST, {
      suggestions: [match("Zimt", "product")],
    });

    expect(hintTitle(otherList, "material")).toBe("Das gibt es als Produkt");
    expect(hintText(otherList, "material", "zimt")).toBe(
      "«Zimt» gehört zu den Produkten, nicht zu den Materialien. Erfasse es dort.",
    );
  });
});

/* =====================================================================
// Ähnlich und enthalten
// ===================================================================== */
describe("Texte: ähnliche Einträge", () => {
  const similar = hint(NameHintKind.SIMILAR_PRODUCT, {
    suggestions: [match("Tomaten"), match("Tomaten, ganz")],
  });

  test("Titel je Liste", () => {
    expect(hintTitle(similar, "product")).toBe(
      "Meinst du ein bestehendes Produkt?",
    );
    expect(hintTitle(similar, "material")).toBe(
      "Meinst du ein bestehendes Material?",
    );
  });

  test("Satz je Liste", () => {
    expect(hintText(similar, "product", "Tomatem")).toBe(
      "Diese Produkte gibt es schon. Wähle eines, um es zu verwenden.",
    );
    expect(hintText(similar, "material", "Becherr")).toBe(
      "Diese Materialien gibt es schon. Wähle eines, um es zu verwenden.",
    );
  });
});

describe("Texte: enthaltene Einträge", () => {
  test("Titel je Liste", () => {
    const contains = hint(NameHintKind.CONTAINS_PRODUCT, {
      suggestions: [match("Früchte")],
    });

    expect(hintTitle(contains, "product")).toBe(
      "Im Namen steckt ein bestehendes Produkt",
    );
    expect(hintTitle(contains, "material")).toBe(
      "Im Namen steckt ein bestehendes Material",
    );
  });

  test("mit einem Vorschlag nennt der Satz Eingabe und Vorschlag", () => {
    const contains = hint(NameHintKind.CONTAINS_PRODUCT, {
      suggestions: [match("Früchte")],
    });

    expect(hintText(contains, "product", "Früchte für Fruchtsalat")).toBe(
      "«Früchte für Fruchtsalat» enthält «Früchte». Meinst du dieses Produkt?",
    );
    const containsMaterial = hint(NameHintKind.CONTAINS_PRODUCT, {
      suggestions: [match("Becher", "material")],
    });
    expect(hintText(containsMaterial, "material", "Becher für Tee")).toBe(
      "«Becher für Tee» enthält «Becher». Meinst du dieses Material?",
    );
  });

  test("mit mehreren Vorschlägen bittet der Satz um eine Wahl", () => {
    const contains = hint(NameHintKind.CONTAINS_PRODUCT, {
      suggestions: [match("Früchte"), match("Fruchtsalat")],
    });

    expect(hintText(contains, "product", "Früchte für Fruchtsalat")).toBe(
      "«Früchte für Fruchtsalat» enthält bestehende Produkte. Wähle eines, um es zu verwenden.",
    );
    expect(hintText(contains, "material", "Becher und Teller")).toBe(
      "«Becher und Teller» enthält bestehende Materialien. Wähle eines, um es zu verwenden.",
    );
  });
});

/* =====================================================================
// Wörter
// ===================================================================== */
describe("Texte: Marke", () => {
  test("Titel", () => {
    expect(hintTitle(hint(NameHintKind.BRAND), "product")).toBe(
      "Das ist eine Marke",
    );
  });

  test("mit Vorschlägen: zur Wahl auffordern", () => {
    const brand = hint(NameHintKind.BRAND, {
      word: "Philadelphia",
      suggestions: [match("Frischkäse")],
    });

    expect(hintText(brand, "product", "Philadelphia")).toBe(
      "Marken gehören nicht in den Namen. Wähle einen allgemeinen Begriff, um ihn zu verwenden.",
    );
  });

  test("ohne Vorschläge: nur den allgemeinen Begriff empfehlen", () => {
    const brand = hint(NameHintKind.BRAND, {word: "Coop"});

    expect(hintText(brand, "product", "Coop Rahm")).toBe(
      "Marken gehören nicht in den Namen. Verwende einen allgemeinen Begriff.",
    );
  });
});

describe("Texte: Eigenschaft, Zubereitung, Notizwort", () => {
  test("Eigenschaft nennt das Wort", () => {
    const property = hint(NameHintKind.PROPERTY, {word: "vegan"});

    expect(hintTitle(property, "product")).toBe("Eigenschaft im Namen");
    expect(hintText(property, "product", "Haferrahm, vegan")).toBe(
      "«vegan» ist eine Eigenschaft. Prüfe, ob die Produkteigenschaft unten passt.",
    );
  });

  test("Zubereitung nennt das Wort, gleich in beiden Listen", () => {
    const detail = hint(NameHintKind.DETAIL_WORD, {
      word: "gemahlen",
      replacementName: "Zimt",
    });

    expect(hintTitle(detail, "product")).toBe("Zubereitung im Namen");
    expect(hintTitle(detail, "material")).toBe("Zubereitung im Namen");
    expect(hintText(detail, "product", "Zimt, gemahlen")).toBe(
      "«gemahlen» gehört ins Rezept, nicht in den Namen.",
    );
    expect(hintText(detail, "material", "Becher, gross")).toBe(
      "«gemahlen» gehört ins Rezept, nicht in den Namen.",
    );
  });

  test("Notizwort nennt das Wort", () => {
    const note = hint(NameHintKind.NOT_A_PRODUCT, {word: "Reste"});

    expect(hintTitle(note, "product")).toBe("Eher eine Notiz");
    expect(hintText(note, "product", "Gemüsereste")).toBe(
      "«Reste» deutet darauf hin, dass es kein eigenes Produkt ist. Schreib es besser als Notiz zur Zutat.",
    );
  });
});

describe("Texte: mehrere Produkte", () => {
  const combination = hint(NameHintKind.COMBINATION);

  test("Titel je Liste", () => {
    expect(hintTitle(combination, "product")).toBe(
      "Mehrere Produkte in einem Namen",
    );
    expect(hintTitle(combination, "material")).toBe(
      "Mehrere Materialien in einem Namen",
    );
  });

  test("Satz ohne Beispiel, je Liste", () => {
    expect(hintText(combination, "product", "Gewürze (Zimt, Nelken)")).toBe(
      "Erstelle jedes Produkt einzeln.",
    );
    expect(hintText(combination, "material", "Becher und Teller")).toBe(
      "Erstelle jedes Material einzeln.",
    );
  });
});

/* =====================================================================
// Texte rund um die Hinweise
// ===================================================================== */
describe("Texte: Aktionen und Zustände", () => {
  test("Verwenden, allgemein und mit Namen", () => {
    expect(NAME_CHECK_USE).toBe("Verwenden");
    expect(NAME_CHECK_USE_NAMED("Zimt")).toBe("Zimt verwenden");
  });

  test("weitere anzeigen in Einzahl und Mehrzahl", () => {
    expect(NAME_CHECK_SHOW_MORE(1)).toBe("1 weiteres anzeigen");
    expect(NAME_CHECK_SHOW_MORE(2)).toBe("2 weitere anzeigen");
    expect(NAME_CHECK_SHOW_LESS).toBe("Weniger anzeigen");
  });

  test("Name ändern", () => {
    expect(NAME_CHECK_DETAIL_REPLACE("Zimt")).toBe("Name auf «Zimt» ändern");
  });

  test("Erstellen-Button und Sperrgrund je Liste", () => {
    expect(NAME_CHECK_CREATE_ANYWAY).toBe("Trotzdem erstellen");
    expect(NAME_CHECK_BLOCKED_REASON("product")).toBe(
      "Du kannst das Produkt erstellen, sobald du einen anderen Namen eingibst.",
    );
    expect(NAME_CHECK_BLOCKED_REASON("material")).toBe(
      "Du kannst das Material erstellen, sobald du einen anderen Namen eingibst.",
    );
  });

  test("Ladezustand", () => {
    expect(NAME_CHECK_PREPARING).toBe("Prüfung wird vorbereitet …");
  });
});
