import React from "react";
import {act, fireEvent, render, screen} from "@testing-library/react";
import {ConfirmSecureDialog} from "../ConfirmSecureDialog";

/* ===================================================================
// ======================== Hilfsfunktionen ==========================
// =================================================================== */

/**
 * Rendert den sicheren Lösch-Dialog mit dem Namen eines Anlasses als
 * Bestätigungstext.
 *
 * @returns Das Eingabefeld für den Bestätigungstext.
 */
const renderConfirmSecureDialog = () => {
  render(
    <ConfirmSecureDialog
      visible
      title="Löschen?"
      subtitle="Das kann nicht rückgängig gemacht werden."
      text="Gib zur Bestätigung den Namen des Anlasses ein:"
      buttonTextConfirm="Löschen"
      buttonTextCancel="Abbrechen"
      confirmationString="Anlass 1"
      onConfirm={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  return screen.getByRole("textbox");
};

/* ===================================================================
// ======================== Tests ====================================
// =================================================================== */

describe("ConfirmSecureDialog — Validierung der Eingabe", () => {
  // Der Dialog verlangt je nach Aufrufer einen Namen, eine Einheit oder ein
  // Wort. Die Fehlermeldung darf deshalb nicht von einer "ID" sprechen.
  test("zeigt bei falscher Eingabe eine neutrale Meldung ohne 'ID'", () => {
    const confirmationInput = renderConfirmSecureDialog();

    fireEvent.change(confirmationInput, {target: {value: "Anlass"}});

    expect(
      screen.getByText("Die Eingabe stimmt nicht überein"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\bID\b/)).not.toBeInTheDocument();
  });

  test("zeigt bei korrekter Eingabe keine Fehlermeldung", () => {
    const confirmationInput = renderConfirmSecureDialog();

    fireEvent.change(confirmationInput, {target: {value: "Anlass 1"}});

    expect(
      screen.queryByText("Die Eingabe stimmt nicht überein"),
    ).not.toBeInTheDocument();
  });
});

describe("ConfirmSecureDialog — Löschen freigeben", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Wartet länger als die kurze Pause vor der Freigabe. */
  const waitForRelease = () => act(() => vi.advanceTimersByTime(1000));

  test("gibt den Button nach der richtigen Eingabe frei", () => {
    const confirmationInput = renderConfirmSecureDialog();
    const deleteButton = screen.getByRole("button", {name: "Löschen"});

    fireEvent.change(confirmationInput, {target: {value: "Anlass 1"}});
    expect(deleteButton).toBeDisabled();

    waitForRelease();
    expect(deleteButton).toBeEnabled();
  });

  test("bleibt gesperrt, wenn während der Pause weitergetippt wird", () => {
    const confirmationInput = renderConfirmSecureDialog();

    fireEvent.change(confirmationInput, {target: {value: "Anlass 1"}});
    fireEvent.change(confirmationInput, {target: {value: "Anlass 12"}});
    waitForRelease();

    expect(screen.getByRole("button", {name: "Löschen"})).toBeDisabled();
  });
});
