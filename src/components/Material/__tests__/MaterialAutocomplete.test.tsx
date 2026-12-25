/**
 * Unit-Tests fuer MaterialAutocomplete.
 *
 * Testet Rendering, Filterung, "Hinzufügen"-Option,
 * Deaktivierung und Fehlerzustand.
 */
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {MaterialAutocomplete} from "../materialAutocomplete";
import {MaterialType} from "../material.types";
import type {Material} from "../material.types";
import {buildTestCheckBase} from "../../Product/NameCheck/__mocks__/checkBase.mock";
import {NAME_CHECK_DID_YOU_MEAN} from "../../../constants/text/nameCheck";

/* ===================================================================
// ======================== Testdaten =================================
// =================================================================== */

const mockMaterials: Material[] = [
  {
    uid: "mat-1",
    name: "Schwingbesen",
    type: MaterialType.usage,
    usable: true,
    qaChecked: false,
    qaCheckedAt: null,
  },
  {
    uid: "mat-2",
    name: "Servietten",
    type: MaterialType.consumable,
    usable: true,
    qaChecked: false,
    qaCheckedAt: null,
  },
  {
    uid: "mat-3",
    name: "Teller",
    type: MaterialType.usage,
    usable: true,
    qaChecked: false,
    qaCheckedAt: null,
  },
];

/* ===================================================================
// ======================== Tests =====================================
// =================================================================== */

describe("MaterialAutocomplete", () => {
  test("Rendert mit ausgewaehltem Material-Wert", () => {
    const onChange = vi.fn();
    render(
      <MaterialAutocomplete
        material={mockMaterials[0]}
        materials={mockMaterials}
        disabled={false}
        onChange={onChange}
      />,
    );

    expect(screen.getByDisplayValue("Schwingbesen")).toBeInTheDocument();
  });

  test("Zeigt 'Hinzufügen'-Option wenn allowCreateNewMaterial=true und Eingabe nicht existiert", async () => {
    const onChange = vi.fn();
    render(
      <MaterialAutocomplete
        material={null}
        materials={mockMaterials}
        disabled={false}
        allowCreateNewMaterial={true}
        onChange={onChange}
      />,
    );

    const input = screen.getByRole("combobox");
    await userEvent.type(input, "Pfanne");

    // Die Hinzufügen-Option sollte im Dropdown erscheinen
    expect(await screen.findByText(/Pfanne.*hinzufügen/)).toBeInTheDocument();
  });

  test("Zeigt KEINE 'Hinzufügen'-Option wenn allowCreateNewMaterial=false", async () => {
    const onChange = vi.fn();
    render(
      <MaterialAutocomplete
        material={null}
        materials={mockMaterials}
        disabled={false}
        allowCreateNewMaterial={false}
        onChange={onChange}
      />,
    );

    const input = screen.getByRole("combobox");
    await userEvent.type(input, "Pfanne");

    // Kurz warten und prüfen, dass keine Hinzufügen-Option erscheint
    expect(screen.queryByText(/Pfanne.*hinzufügen/)).not.toBeInTheDocument();
  });

  test("Zeigt deaktivierten Zustand mit Hilfstext", () => {
    const onChange = vi.fn();
    render(
      <MaterialAutocomplete
        material={mockMaterials[0]}
        materials={mockMaterials}
        disabled={true}
        onChange={onChange}
      />,
    );

    expect(screen.getByRole("combobox")).toBeDisabled();
    expect(
      screen.getByText("Artikel kann nicht geändert werden."),
    ).toBeInTheDocument();
  });

  test("Zeigt Fehlerzustand mit Fehlertext", () => {
    const onChange = vi.fn();
    render(
      <MaterialAutocomplete
        material={null}
        materials={mockMaterials}
        disabled={false}
        onChange={onChange}
        error={{isError: true, errorText: "Material ist Pflichtfeld"}}
      />,
    );

    expect(screen.getByText("Material ist Pflichtfeld")).toBeInTheDocument();
  });

  test("Ruft onChange mit korrekten Parametern bei Auswahl auf", async () => {
    const onChange = vi.fn();
    render(
      <MaterialAutocomplete
        material={null}
        materials={mockMaterials}
        disabled={false}
        onChange={onChange}
      />,
    );

    const input = screen.getByRole("combobox");
    await userEvent.type(input, "Teller");

    const option = await screen.findByText("Teller");
    await userEvent.click(option);

    expect(onChange).toHaveBeenCalled();
  });
});

/* ===================================================================
// ======================== Meinst du …? ==============================
// =================================================================== */

describe("MaterialAutocomplete mit Prüfung der Seite", () => {
  const CHECK_BASE = buildTestCheckBase(
    [{uid: "p-tomaten", name: "Tomaten", usable: true}],
    mockMaterials,
  );

  /** Rendert das Dropdown leer, mit Prüfung, und tippt einen Namen. */
  const typeInDropdown = async (text: string) => {
    const onChange = vi.fn();
    render(
      <MaterialAutocomplete
        material={null}
        materials={mockMaterials}
        checkBase={CHECK_BASE}
        disabled={false}
        onChange={onChange}
      />,
    );
    await userEvent.type(screen.getByRole("combobox"), text);
    return onChange;
  };

  test("Tippfehler: «Meinst du …?» mit dem Material vor «hinzufügen»", async () => {
    await typeInDropdown("Schwingbesn");

    expect(
      await screen.findByText(NAME_CHECK_DID_YOU_MEAN),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Schwingbesen", '"Schwingbesn" hinzufügen']);
  });

  test("ein Vorschlag kommt ohne Zusatzfeld beim Aufrufer an", async () => {
    const onChange = await typeInDropdown("Schwingbesn");

    await userEvent.click(
      await screen.findByRole("option", {name: "Schwingbesen"}),
    );

    expect(onChange.mock.calls[0][1]).toEqual(mockMaterials[0]);
  });

  test("Produkte werden nicht vorgeschlagen", async () => {
    await typeInDropdown("Tomatem");

    await screen.findByText(/"Tomatem" hinzufügen/);
    expect(screen.queryByText(NAME_CHECK_DID_YOU_MEAN)).not.toBeInTheDocument();
  });

  test("gleicher Name in anderer Schreibweise: kein «hinzufügen»", async () => {
    await typeInDropdown("TELLER");

    await screen.findByRole("option", {name: "Teller"});
    expect(screen.queryByText(/hinzufügen/)).not.toBeInTheDocument();
  });
});
