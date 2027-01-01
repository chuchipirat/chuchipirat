/**
 * Tests für useNameHints: Hinweise und Button-Zustand zum Namen im Dialog.
 *
 * Läuft gegen einen echten Index aus dem Testbestand der Abgleich-Logik,
 * damit die Tests zeigen, was der Dialog wirklich anzeigt.
 */
import {renderHook} from "@testing-library/react";

import {useNameHints, UseNameHintsParams} from "../useNameHints";
import {CreateButtonState} from "../nameHintDisplay";
import {NameCheckBase} from "../nameCheck.types";
import {NameHintKind} from "../../Matching/nameHint.types";
import {buildVocabulary} from "../../Matching/nameVocabulary";
import {ProductMatchIndex} from "../../Matching/productMatchIndex.class";
import {
  BASE_CANDIDATES,
  BASE_RULES,
} from "../../Matching/__mocks__/productMatchingCases.mock";

/* =====================================================================
// Test-Daten und Hilfen
// ===================================================================== */
const vocabulary = buildVocabulary(BASE_RULES);
const checkBase: NameCheckBase = {
  index: new ProductMatchIndex(BASE_CANDIDATES, vocabulary),
  vocabulary,
};

const renderNameHints = (params: Partial<UseNameHintsParams> = {}) =>
  renderHook((props: UseNameHintsParams) => useNameHints(props), {
    initialProps: {checkBase, name: "", target: "product", ...params},
  });

/** Arten der Hinweise in ihrer Reihenfolge. */
const kindsOf = (hints: {kind: NameHintKind}[]): NameHintKind[] =>
  hints.map((hint) => hint.kind);

/* =====================================================================
// Ohne Prüfung
// ===================================================================== */
describe("useNameHints: ohne Prüfung", () => {
  test("ohne Prüfgrundlage: keine Hinweise, Erstellen", () => {
    const {result} = renderNameHints({checkBase: null, name: "Zimt"});

    expect(result.current.hints).toEqual([]);
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE);
  });

  test.each(["", "   "])("leerer Name «%s»: keine Hinweise", (name) => {
    const {result} = renderNameHints({name});

    expect(result.current.hints).toEqual([]);
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE);
  });
});

/* =====================================================================
// Hinweise und Button
// ===================================================================== */
describe("useNameHints: Hinweise und Button", () => {
  test("gleicher Name: blockierender Hinweis, Button gesperrt", () => {
    const {result} = renderNameHints({name: "Zimt"});

    expect(kindsOf(result.current.hints)[0]).toBe(NameHintKind.EXACT_PRODUCT);
    expect(result.current.buttonState).toBe(CreateButtonState.BLOCKED);
  });

  test("Leerzeichen um den Namen ändern nichts", () => {
    const {result} = renderNameHints({name: "  Zimt  "});

    expect(kindsOf(result.current.hints)[0]).toBe(NameHintKind.EXACT_PRODUCT);
  });

  test("Zubereitung: Hinweis mit Ersatzname, Trotzdem erstellen", () => {
    const {result} = renderNameHints({name: "Zimt, gemahlen"});

    const detail = result.current.hints.find(
      (hint) => hint.kind === NameHintKind.DETAIL_WORD,
    );
    expect(detail?.replacementName).toBe("Zimt");
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE_ANYWAY);
  });

  test("Produkt-Dialog zeigt die Eigenschaft, Erstellen bleibt", () => {
    const {result} = renderNameHints({name: "Tofu, vegan"});

    expect(kindsOf(result.current.hints)).toEqual([NameHintKind.PROPERTY]);
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE);
  });

  test("Material-Dialog blendet die Eigenschaft aus, auch für den Button", () => {
    const {result} = renderNameHints({name: "Tofu, vegan", target: "material"});

    expect(result.current.hints).toEqual([]);
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE);
  });

  test("Material-Dialog: gleicher Produktname blockiert nicht", () => {
    const {result} = renderNameHints({name: "Zimt", target: "material"});

    expect(kindsOf(result.current.hints)).toEqual([NameHintKind.OTHER_LIST]);
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE_ANYWAY);
  });
});

/* =====================================================================
// Umbenennen
// ===================================================================== */
describe("useNameHints: Umbenennen", () => {
  test("eigener Eintrag ausgeschlossen: der eigene Name blockiert nicht", () => {
    const {result} = renderNameHints({
      name: "Zimt",
      excludeUid: "product-Zimt",
    });

    expect(kindsOf(result.current.hints)).not.toContain(
      NameHintKind.EXACT_PRODUCT,
    );
    expect(result.current.buttonState).not.toBe(CreateButtonState.BLOCKED);
  });

  test("Name eines anderen Eintrags blockiert trotz Ausschluss", () => {
    const {result} = renderNameHints({
      name: "Zimt",
      excludeUid: "product-Tomaten",
    });

    expect(kindsOf(result.current.hints)[0]).toBe(NameHintKind.EXACT_PRODUCT);
    expect(result.current.buttonState).toBe(CreateButtonState.BLOCKED);
  });

  test("nur blockierende: andere Hinweise fallen weg, Erstellen", () => {
    const {result} = renderNameHints({
      name: "Zimt, gemahlen",
      onlyBlocking: true,
    });

    expect(result.current.hints).toEqual([]);
    expect(result.current.buttonState).toBe(CreateButtonState.CREATE);
  });

  test("nur blockierende: gleicher Name bleibt und sperrt", () => {
    const {result} = renderNameHints({name: "Zimt", onlyBlocking: true});

    expect(kindsOf(result.current.hints)).toEqual([NameHintKind.EXACT_PRODUCT]);
    expect(result.current.buttonState).toBe(CreateButtonState.BLOCKED);
  });
});

/* =====================================================================
// Neu berechnen
// ===================================================================== */
describe("useNameHints: neu berechnen", () => {
  test("neuer Name: neue Hinweise", () => {
    const {result, rerender} = renderNameHints({name: "Zimt"});

    rerender({checkBase, name: "Zimt, gemahlen", target: "product"});

    expect(kindsOf(result.current.hints)).not.toContain(
      NameHintKind.EXACT_PRODUCT,
    );
    expect(kindsOf(result.current.hints)).toContain(NameHintKind.DETAIL_WORD);
  });

  test("Prüfgrundlage kommt nach: Hinweise erscheinen", () => {
    const {result, rerender} = renderNameHints({checkBase: null, name: "Zimt"});

    expect(result.current.hints).toEqual([]);
    rerender({checkBase, name: "Zimt", target: "product"});

    expect(kindsOf(result.current.hints)[0]).toBe(NameHintKind.EXACT_PRODUCT);
  });

  test("gleiche Eingaben: dieselbe Liste, nicht neu gebaut", () => {
    const {result, rerender} = renderNameHints({name: "Zimt, gemahlen"});
    const firstHints = result.current.hints;

    rerender({checkBase, name: "Zimt, gemahlen", target: "product"});

    expect(result.current.hints).toBe(firstHints);
  });
});
