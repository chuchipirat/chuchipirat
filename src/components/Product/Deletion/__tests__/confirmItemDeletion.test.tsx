import {render, screen} from "@testing-library/react";
import "@testing-library/jest-dom";

import {confirmItemDeletion} from "../confirmItemDeletion";
import {DialogType} from "../../../Shared/customDialogContext";
import {WhereUsedEntry} from "../../../Database/Repository/AdminOperationsRepository";

/* ===================================================================
// ======================== Test-Helfer ==============================
// =================================================================== */

/** Zutat in einem Rezept. */
const RECIPE_ENTRY: WhereUsedEntry = {
  table_name: "recipe_ingredients",
  column_name: "product_id",
  record_id: "ri-1",
  parent_id: "recipe-1",
  parent_type: "recipe",
  context: "Älplermagronen",
};

/** Umrechnung des Produkts. */
const CONVERSION_ENTRY: WhereUsedEntry = {
  table_name: "unit_conversion_products",
  column_name: "product_id",
  record_id: "uc-1",
  parent_id: "prod-1",
  parent_type: "product",
  context: "1 Stk = 50 g",
};

/** Material in einer Materialliste. */
const MATERIAL_LIST_ENTRY: WhereUsedEntry = {
  table_name: "event_material_list_items",
  column_name: "material_id",
  record_id: "mli-1",
  parent_id: "event-1",
  parent_type: "event",
  context: "Sommerlager",
};

/**
 * Mock für `customDialog`, der mit der gegebenen Antwort schliesst.
 *
 * @param answer - Antwort des Dialogs.
 * @returns Mock-Funktion.
 */
const dialogAnswering = (answer: boolean) =>
  jest.fn().mockResolvedValue(answer);

/**
 * Die Optionen des ersten Dialogs, den die Funktion geöffnet hat.
 *
 * @param customDialog - Mock aus `dialogAnswering`.
 * @returns Übergebene Optionen.
 */
const dialogOptions = (customDialog: jest.Mock) =>
  customDialog.mock.calls[0][0];

/**
 * Rendert den Text des geöffneten Dialogs.
 *
 * @param customDialog - Mock aus `dialogAnswering`.
 */
const renderDialogText = (customDialog: jest.Mock) => {
  render(dialogOptions(customDialog).text);
};

/* ===================================================================
// ======================== Tests ====================================
// =================================================================== */

describe("confirmItemDeletion", () => {
  describe("noch verwendet", () => {
    test("Produkt: erklärt den Ausweg, nur ein Button, kein Löschen", async () => {
      const customDialog = dialogAnswering(true);

      const confirmed = await confirmItemDeletion({
        itemType: "product",
        itemName: "Zimt",
        references: [RECIPE_ENTRY, CONVERSION_ENTRY],
        customDialog,
      });

      expect(confirmed).toBe(false);
      expect(dialogOptions(customDialog)).toEqual(
        expect.objectContaining({
          dialogType: DialogType.Confirm,
          title: "«Zimt» wird noch verwendet",
          buttonTextConfirm: "Schliessen",
          hideCancel: true,
        }),
      );
      expect(dialogOptions(customDialog).destructive).toBeFalsy();

      renderDialogText(customDialog);
      expect(
        screen.getByText(
          "Ein Produkt lässt sich erst löschen, wenn es nirgends mehr vorkommt. Führe es mit einem anderen Produkt zusammen oder deaktiviere es.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByText("Älplermagronen")).toBeInTheDocument();
      // Umrechnungen verhindern nichts und lenken hier nur ab
      expect(screen.queryByText("1 Stk = 50 g")).not.toBeInTheDocument();
    });

    test("Material: eigener Text", async () => {
      const customDialog = dialogAnswering(true);

      const confirmed = await confirmItemDeletion({
        itemType: "material",
        itemName: "Alufolie",
        references: [MATERIAL_LIST_ENTRY],
        customDialog,
      });

      expect(confirmed).toBe(false);
      renderDialogText(customDialog);
      expect(
        screen.getByText(
          "Ein Material lässt sich erst löschen, wenn es nirgends mehr vorkommt. Führe es mit einem anderen Material zusammen oder deaktiviere es.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByText("Sommerlager")).toBeInTheDocument();
    });
  });

  describe("löschbar", () => {
    test("nur Umrechnungen: warnt, dass sie mitgelöscht werden", async () => {
      const customDialog = dialogAnswering(true);

      const confirmed = await confirmItemDeletion({
        itemType: "product",
        itemName: "Zimt",
        references: [CONVERSION_ENTRY],
        customDialog,
      });

      expect(confirmed).toBe(true);
      expect(dialogOptions(customDialog)).toEqual(
        expect.objectContaining({
          dialogType: DialogType.Confirm,
          title: "Produkt «Zimt» wirklich löschen?",
          buttonTextConfirm: "Löschen",
          destructive: true,
        }),
      );
      expect(dialogOptions(customDialog).hideCancel).toBeFalsy();
      renderDialogText(customDialog);
      expect(
        screen.getByText("Diese Umrechnungen werden mitgelöscht:"),
      ).toBeInTheDocument();
      expect(screen.getByText("1 Stk = 50 g")).toBeInTheDocument();
    });

    test("nirgends verwendet: Bestätigung entscheidet", async () => {
      const customDialog = dialogAnswering(false);

      const confirmed = await confirmItemDeletion({
        itemType: "material",
        itemName: "Alufolie",
        references: [],
        customDialog,
      });

      expect(confirmed).toBe(false);
      expect(dialogOptions(customDialog).title).toBe(
        "Material «Alufolie» wirklich löschen?",
      );
      renderDialogText(customDialog);
      expect(
        screen.getByText(
          "Dieses Material wird nirgends verwendet und kann bedenkenlos gelöscht werden.",
        ),
      ).toBeInTheDocument();
    });
  });
});
