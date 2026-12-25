/**
 * Unit-Tests für den Hinweis-Dialog zu fehlenden Einträgen einer
 * Einkaufsliste: keine Abfrage ohne fehlende Einträge, nur die nötigen
 * Abfragen, und der Hinweis erscheint auch, wenn der Stand nicht lädt.
 */
import "@testing-library/jest-dom";
import {render, screen} from "@testing-library/react";

import {notifyMissingListItems} from "../notifyMissingListItems";
import {ItemType, MissingListItem} from "../shoppingList.class";
import {DialogType} from "../../../Shared/customDialogContext";
import {DatabaseService} from "../../../Database/DatabaseService";
import {ItemDeactivationReason} from "../../../Product/Matching/productMatching.types";
import {captureUnexpectedError} from "../../../../utils/errorUtils";

jest.mock("../../../../utils/errorUtils", () => ({
  captureUnexpectedError: jest.fn(),
}));

const philadelphia: MissingListItem = {
  uid: "p-phil",
  name: "Philadelphia",
  itemType: ItemType.food,
  recipeNames: ["Cheesecake"],
  inMenuplan: false,
};

/** Datenbank-Attrappe mit den zwei Abfragen für deaktivierte Einträge. */
const createDatabase = () => ({
  products: {
    getDeactivatedProducts: jest.fn().mockResolvedValue([
      {
        uid: "p-phil",
        name: "Philadelphia",
        deactivation: {
          reason: ItemDeactivationReason.BRAND,
          note: null,
          replacementUid: null,
        },
      },
    ]),
  },
  materials: {getDeactivatedMaterials: jest.fn().mockResolvedValue([])},
});

/** Ruft den Hinweis mit einer Attrappe für den Dialog auf. */
const notify = async (
  missingItems: MissingListItem[],
  database: ReturnType<typeof createDatabase>,
) => {
  const customDialog = jest.fn().mockResolvedValue(true);
  await notifyMissingListItems({
    missingItems,
    activeItems: {products: [], materials: []},
    database: database as unknown as DatabaseService,
    customDialog,
  });
  return customDialog;
};

describe("notifyMissingListItems", () => {
  afterEach(() => jest.clearAllMocks());

  test("ohne fehlende Einträge: keine Abfrage, kein Dialog", async () => {
    const database = createDatabase();

    const customDialog = await notify([], database);

    expect(database.products.getDeactivatedProducts).not.toHaveBeenCalled();
    expect(database.materials.getDeactivatedMaterials).not.toHaveBeenCalled();
    expect(customDialog).not.toHaveBeenCalled();
  });

  test("lädt nur die deaktivierten Produkte, wenn nur Produkte fehlen", async () => {
    const database = createDatabase();

    await notify([philadelphia], database);

    expect(database.products.getDeactivatedProducts).toHaveBeenCalledTimes(1);
    expect(database.materials.getDeactivatedMaterials).not.toHaveBeenCalled();
  });

  test("zeigt einen Dialog mit nur «Schliessen» und dem Grund", async () => {
    const customDialog = await notify([philadelphia], createDatabase());

    expect(customDialog).toHaveBeenCalledWith(
      expect.objectContaining({
        dialogType: DialogType.Confirm,
        title: "Nicht mehr verfügbar",
        buttonTextConfirm: "Schliessen",
        hideCancel: true,
      }),
    );
    render(customDialog.mock.calls[0][0].text);
    expect(screen.getByText("«Philadelphia»")).toBeInTheDocument();
    expect(
      screen.getByText("Rezept «Cheesecake». Deaktiviert (Grund: Marke)."),
    ).toBeInTheDocument();
  });

  test("zeigt den Hinweis auch, wenn der Stand nicht lädt, und meldet den Fehler", async () => {
    const database = createDatabase();
    database.products.getDeactivatedProducts.mockRejectedValue(
      new Error("Verbindung unterbrochen"),
    );

    const customDialog = await notify([philadelphia], database);

    expect(captureUnexpectedError).toHaveBeenCalledTimes(1);
    expect(customDialog).toHaveBeenCalledTimes(1);
    render(customDialog.mock.calls[0][0].text);
    expect(screen.getByText("Rezept «Cheesecake»")).toBeInTheDocument();
  });
});
