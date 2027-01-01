/**
 * Tests für die Anzeige-Regeln der Hinweise: welche Hinweise ein Dialog
 * zeigt und welchen Zustand der Button «Erstellen» daraus bekommt.
 */
import {
  createButtonState,
  CreateButtonState,
  visibleHints,
} from "../nameHintDisplay";
import {NameHint, NameHintKind} from "../../Matching/nameHint.types";

/** Blockierend sind nur gleiche Namen, wie in der Abgleich-Logik. */
const BLOCKING_KINDS = [
  NameHintKind.EXACT_PRODUCT,
  NameHintKind.DEACTIVATED_PRODUCT,
];

/** Hinweis einer Art ohne Vorschläge; blockiert wie die echte Logik. */
const hint = (kind: NameHintKind): NameHint => ({
  kind,
  suggestions: [],
  blocking: BLOCKING_KINDS.includes(kind),
});

const ALL_KINDS = Object.values(NameHintKind);

/* =====================================================================
// visibleHints
// ===================================================================== */
describe("visibleHints", () => {
  test("im Produkt-Dialog bleiben alle Arten sichtbar", () => {
    const hints = ALL_KINDS.map(hint);

    expect(visibleHints(hints, "product")).toEqual(hints);
  });

  test("im Material-Dialog fehlen Eigenschaft und Notizwort", () => {
    const visibleKinds = visibleHints(ALL_KINDS.map(hint), "material").map(
      (visibleHint) => visibleHint.kind,
    );

    expect(visibleKinds).not.toContain(NameHintKind.PROPERTY);
    expect(visibleKinds).not.toContain(NameHintKind.NOT_A_PRODUCT);
    expect(visibleKinds).toHaveLength(ALL_KINDS.length - 2);
  });

  test("die Reihenfolge der Logik bleibt erhalten", () => {
    const hints = [
      hint(NameHintKind.BRAND),
      hint(NameHintKind.PROPERTY),
      hint(NameHintKind.DETAIL_WORD),
      hint(NameHintKind.COMBINATION),
    ];

    expect(
      visibleHints(hints, "material").map((visibleHint) => visibleHint.kind),
    ).toEqual([
      NameHintKind.BRAND,
      NameHintKind.DETAIL_WORD,
      NameHintKind.COMBINATION,
    ]);
  });

  test("ändert die übergebene Liste nicht", () => {
    const hints = [hint(NameHintKind.PROPERTY), hint(NameHintKind.BRAND)];

    visibleHints(hints, "material");

    expect(hints).toHaveLength(2);
  });
});

/* =====================================================================
// createButtonState
// ===================================================================== */
describe("createButtonState", () => {
  test("ohne Hinweise: Erstellen", () => {
    expect(createButtonState([])).toBe(CreateButtonState.CREATE);
  });

  test("nur eine Eigenschaft: Erstellen, denn das ist ein eigenes Produkt", () => {
    expect(createButtonState([hint(NameHintKind.PROPERTY)])).toBe(
      CreateButtonState.CREATE,
    );
  });

  test.each(
    ALL_KINDS.filter(
      (kind) =>
        kind !== NameHintKind.PROPERTY && !BLOCKING_KINDS.includes(kind),
    ),
  )("Hinweis «%s»: Trotzdem erstellen", (kind) => {
    expect(createButtonState([hint(kind)])).toBe(
      CreateButtonState.CREATE_ANYWAY,
    );
  });

  test("Eigenschaft und Zubereitung: Trotzdem erstellen", () => {
    expect(
      createButtonState([
        hint(NameHintKind.PROPERTY),
        hint(NameHintKind.DETAIL_WORD),
      ]),
    ).toBe(CreateButtonState.CREATE_ANYWAY);
  });

  test.each(BLOCKING_KINDS)("Hinweis «%s»: gesperrt", (kind) => {
    expect(createButtonState([hint(kind)])).toBe(CreateButtonState.BLOCKED);
  });

  test("blockierend gewinnt, auch wenn er nicht zuerst steht", () => {
    expect(
      createButtonState([
        hint(NameHintKind.DETAIL_WORD),
        hint(NameHintKind.PROPERTY),
        hint(NameHintKind.EXACT_PRODUCT),
      ]),
    ).toBe(CreateButtonState.BLOCKED);
  });

  test("entscheidet nach `blocking`, nicht nach der Art", () => {
    // Die Logik bestimmt, was blockiert; die Anzeige rät nicht nach
    const nonBlockingExact: NameHint = {
      ...hint(NameHintKind.EXACT_PRODUCT),
      blocking: false,
    };

    expect(createButtonState([nonBlockingExact])).toBe(
      CreateButtonState.CREATE_ANYWAY,
    );
  });
});
