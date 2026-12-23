/**
 * Tests für AliasesTab zusammen mit useAliasForm: Formular mit Wahl der
 * Liste, Liste mit Markierung «Neu». Der Tab ist reine Anzeige, den Zustand
 * hält der Hook; Änderungen am Entwurf gehen über die Callbacks.
 */
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen, within} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {AliasesTab} from "../aliasesTab";
import {AliasProblem} from "../aliasValidation";
import {useAliasForm} from "../useAliasForm";
import {diffNameRules} from "../diffNameRules";
import {EntryStatus} from "../entryStatus";
import {NameRulesDraft} from "../nameRules.types";
import {
  ALU_ALIAS,
  CANNELLE_ALIAS,
  SAVED_RULES,
} from "../__mocks__/nameRules.mock";
import {ItemAliasSource} from "../../Matching/productMatching.types";
import {createEmptyProduct, Product} from "../../product.types";
import {createEmptyMaterial, Material} from "../../../Material/material.types";
import {
  ALIAS_EMPTY,
  ALIAS_FIELD_LIST,
  ALIAS_FIELD_NAME,
  ALIAS_MATERIALS_LOAD_ERROR,
  ALIAS_PROBLEM,
  ALIAS_UNKNOWN_TARGET,
  NAME_RULES_DELETE_ENTRY,
  NAME_RULES_ENTRY_STATUS,
} from "../../../../constants/text/nameRules";
import {BUTTON_ADD, BUTTON_CANCEL} from "../../../../constants/text/buttons";

/* =====================================================================
// Hilfen
// ===================================================================== */
const mockOnAdd = jest.fn();
const mockOnRemove = jest.fn();

const product = (uid: string, name: string, usable = true): Product => ({
  ...createEmptyProduct(),
  uid,
  name,
  usable,
});
const material = (uid: string, name: string, usable = true): Material => ({
  ...createEmptyMaterial(),
  uid,
  name,
  usable,
});

const PRODUCTS: Product[] = [
  product("p-zimt", "Zimt"),
  product("p-frischkaese", "Frischkäse"),
  product("p-quark-alt", "Quark alt", false),
];
const MATERIALS: Material[] = [
  material("m-alufolie", "Alufolie"),
  material("m-backpapier", "Backpapier"),
  material("m-kerze-alt", "Kerze alt", false),
];

/** Neuer Alias im Entwurf, noch nicht gespeichert. */
const PHILI_ALIAS = {
  uid: "neu-phili",
  itemType: "product" as const,
  itemUid: "p-frischkaese",
  name: "Phili",
  source: ItemAliasSource.MANUAL,
  createdAt: "",
};

type TabWithFormProps = {
  draft?: NameRulesDraft;
  materials?: Material[];
  hasMaterialLoadError?: boolean;
  isDisabled?: boolean;
};

/** Tab mit echtem Formular-Hook, wie im Dialog verdrahtet. */
const TabWithForm = ({
  draft = SAVED_RULES,
  materials = MATERIALS,
  hasMaterialLoadError = false,
  isDisabled = false,
}: TabWithFormProps) => {
  const form = useAliasForm({
    draft,
    products: PRODUCTS,
    materials,
    onAdd: mockOnAdd,
    onRemove: mockOnRemove,
  });
  return (
    <AliasesTab
      draft={draft}
      saved={SAVED_RULES}
      changes={diffNameRules(SAVED_RULES, draft)}
      isDisabled={isDisabled}
      form={form}
      products={PRODUCTS}
      materials={materials}
      hasMaterialLoadError={hasMaterialLoadError}
    />
  );
};

const nameField = () => screen.getByRole("textbox", {name: ALIAS_FIELD_NAME});
const targetField = (list: "Produkt" | "Material") =>
  screen.getByRole("combobox", {name: list});
const listChoice = (list: "Produkt" | "Material") =>
  within(screen.getByRole("group", {name: ALIAS_FIELD_LIST})).getByRole(
    "button",
    {name: list},
  );

/** Wählt im Ziel-Feld einen Eintrag aus. */
const chooseTarget = async (list: "Produkt" | "Material", name: string) => {
  await userEvent.click(targetField(list));
  await userEvent.click(await screen.findByRole("option", {name}));
};

/** Zeilen der Liste als Text, in angezeigter Reihenfolge. */
const rowTexts = () =>
  screen.getAllByRole("listitem").map((row) => row.textContent ?? "");

beforeEach(() => {
  jest.clearAllMocks();
});

/* =====================================================================
// Liste
// ===================================================================== */
describe("AliasesTab: Liste", () => {
  test("Alias → Ziel mit Liste und Herkunft, nach Alias sortiert", () => {
    render(<TabWithForm />);

    const rows = rowTexts();
    expect(rows[0]).toContain("Alu → Alufolie");
    expect(rows[0]).toContain("Material · Zusammengeführt");
    expect(rows[1]).toContain("Cannelle → Zimt");
    expect(rows[1]).toContain("Produkt · Von Hand");
  });

  test("ein neuer Alias im Entwurf trägt die Markierung «Neu», gespeicherte keine", () => {
    render(
      <TabWithForm
        draft={{...SAVED_RULES, aliases: [...SAVED_RULES.aliases, PHILI_ALIAS]}}
      />,
    );

    const newLabel = NAME_RULES_ENTRY_STATUS[EntryStatus.NEW];
    const rows = rowTexts();
    expect(rows[2]).toContain("Phili → Frischkäse");
    expect(rows[2]).toContain(newLabel);
    expect(rows[0]).not.toContain(newLabel);
    expect(rows[1]).not.toContain(newLabel);
  });

  test("Löschen entfernt den Alias aus dem Entwurf, ohne Rückfrage", async () => {
    render(<TabWithForm />);

    await userEvent.click(
      screen.getByRole("button", {
        name: NAME_RULES_DELETE_ENTRY(CANNELLE_ALIAS.name),
      }),
    );

    expect(mockOnRemove).toHaveBeenCalledWith(CANNELLE_ALIAS.uid);
  });

  test("ohne Materialien zeigt ein Material-Alias ein unbekanntes Ziel und einen Hinweis", () => {
    render(<TabWithForm materials={[]} hasMaterialLoadError={true} />);

    expect(rowTexts()[0]).toContain(`Alu → ${ALIAS_UNKNOWN_TARGET}`);
    expect(screen.getByText(ALIAS_MATERIALS_LOAD_ERROR)).toBeInTheDocument();
  });

  test("ohne Ladefehler kein Hinweis", () => {
    render(<TabWithForm />);

    expect(
      screen.queryByText(ALIAS_MATERIALS_LOAD_ERROR),
    ).not.toBeInTheDocument();
  });

  test("leere Liste mit Erklärung", () => {
    render(<TabWithForm draft={{...SAVED_RULES, aliases: []}} />);

    expect(screen.getByText(ALIAS_EMPTY)).toBeInTheDocument();
  });

  test("gesperrt: kein Löschen und kein Hinzufügen", () => {
    render(<TabWithForm isDisabled={true} />);

    expect(
      screen.getByRole("button", {
        name: NAME_RULES_DELETE_ENTRY(ALU_ALIAS.name),
      }),
    ).toBeDisabled();
    expect(screen.getByRole("button", {name: BUTTON_ADD})).toBeDisabled();
  });
});

/* =====================================================================
// Formular
// ===================================================================== */
describe("AliasesTab: Formular", () => {
  test("Produkt-Alias: übergibt getrimmten Namen, Ziel und Herkunft «Von Hand»", async () => {
    render(<TabWithForm />);

    await userEvent.type(nameField(), "  Gervais ");
    await chooseTarget("Produkt", "Frischkäse");
    await userEvent.click(screen.getByRole("button", {name: BUTTON_ADD}));

    expect(mockOnAdd).toHaveBeenCalledWith({
      itemType: "product",
      itemUid: "p-frischkaese",
      name: "Gervais",
      source: ItemAliasSource.MANUAL,
    });
  });

  test("nach dem Hinzufügen ist das Formular leer, die Liste bleibt gewählt", async () => {
    render(<TabWithForm />);

    await userEvent.click(listChoice("Material"));
    await userEvent.type(nameField(), "Backpapierli");
    await chooseTarget("Material", "Backpapier");
    await userEvent.click(screen.getByRole("button", {name: BUTTON_ADD}));

    expect(mockOnAdd).toHaveBeenCalledWith(
      expect.objectContaining({itemType: "material", itemUid: "m-backpapier"}),
    );
    expect(nameField()).toHaveValue("");
    expect(targetField("Material")).toHaveValue("");
    expect(listChoice("Material")).toHaveAttribute("aria-pressed", "true");
  });

  test("Enter im Feld Alias sendet ab wie der Button", async () => {
    render(<TabWithForm />);

    await chooseTarget("Produkt", "Zimt");
    await userEvent.type(nameField(), "Kaneel{Enter}");

    expect(mockOnAdd).toHaveBeenCalledWith(
      expect.objectContaining({name: "Kaneel", itemUid: "p-zimt"}),
    );
  });

  test("als Ziel nur aktive Einträge der gewählten Liste, alphabetisch", async () => {
    render(<TabWithForm />);

    await userEvent.click(targetField("Produkt"));
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Frischkäse", "Zimt"]);
    await userEvent.keyboard("{Escape}");

    await userEvent.click(listChoice("Material"));
    await userEvent.click(targetField("Material"));
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Alufolie", "Backpapier"]);
  });

  test("ein Wechsel der Liste leert das gewählte Ziel", async () => {
    render(<TabWithForm />);
    await chooseTarget("Produkt", "Zimt");

    await userEvent.click(listChoice("Material"));
    await userEvent.click(listChoice("Produkt"));

    expect(targetField("Produkt")).toHaveValue("");
  });

  test("ein zweiter Klick auf die gewählte Liste hebt die Wahl nicht auf", async () => {
    render(<TabWithForm />);
    await userEvent.click(listChoice("Material"));

    await userEvent.click(listChoice("Material"));

    expect(listChoice("Material")).toHaveAttribute("aria-pressed", "true");
    expect(targetField("Material")).toBeInTheDocument();
  });

  test.each([
    ["", "product", AliasProblem.EMPTY],
    ["cannelle", "product", AliasProblem.ALREADY_ALIAS],
    ["zimt", "product", AliasProblem.ACTIVE_NAME],
    ["alu", "material", AliasProblem.ALREADY_ALIAS],
    ["alufolie", "material", AliasProblem.ACTIVE_NAME],
  ] as const)(
    "«%s» in der Liste %s: %s am Feld, nichts übernommen, Eingabe bleibt",
    async (name, itemType, problem) => {
      render(<TabWithForm />);
      const list = itemType === "product" ? "Produkt" : "Material";
      await userEvent.click(listChoice(list));
      if (name !== "") await userEvent.type(nameField(), name);
      await chooseTarget(list, itemType === "product" ? "Zimt" : "Alufolie");

      await userEvent.click(screen.getByRole("button", {name: BUTTON_ADD}));

      expect(nameField()).toHaveAccessibleDescription(
        ALIAS_PROBLEM(problem, itemType),
      );
      expect(nameField()).toHaveValue(name);
      expect(mockOnAdd).not.toHaveBeenCalled();
    },
  );

  test("ein Alias, der in der anderen Liste vorkommt, ist erlaubt", async () => {
    render(<TabWithForm />);

    // «Alu» ist schon ein Material-Alias, als Produkt-Alias aber frei
    await userEvent.type(nameField(), "Alu");
    await chooseTarget("Produkt", "Zimt");
    await userEvent.click(screen.getByRole("button", {name: BUTTON_ADD}));

    expect(mockOnAdd).toHaveBeenCalledTimes(1);
  });

  test("ohne Ziel steht der Fehler am Ziel-Feld und nennt die Liste", async () => {
    render(<TabWithForm />);
    await userEvent.click(listChoice("Material"));

    await userEvent.type(nameField(), "Alufolie dick");
    await userEvent.click(screen.getByRole("button", {name: BUTTON_ADD}));

    expect(targetField("Material")).toHaveAccessibleDescription(
      ALIAS_PROBLEM(AliasProblem.NO_TARGET, "material"),
    );
    expect(nameField()).not.toHaveAccessibleDescription();
  });

  test("Tippen blendet den Fehler aus", async () => {
    render(<TabWithForm />);
    await userEvent.click(screen.getByRole("button", {name: BUTTON_ADD}));

    await userEvent.type(nameField(), "K");

    expect(nameField()).not.toHaveAccessibleDescription();
  });

  test("«Abbrechen» erscheint erst mit einer Eingabe und leert das Formular", async () => {
    render(<TabWithForm />);
    expect(
      screen.queryByRole("button", {name: BUTTON_CANCEL}),
    ).not.toBeInTheDocument();

    await chooseTarget("Produkt", "Zimt");
    await userEvent.click(screen.getByRole("button", {name: BUTTON_CANCEL}));

    expect(targetField("Produkt")).toHaveValue("");
    expect(
      screen.queryByRole("button", {name: BUTTON_CANCEL}),
    ).not.toBeInTheDocument();
  });
});
