/**
 * Unit-Tests für den Hinweis-Dialog zu fehlenden Einträgen einer Einkaufs-
 * oder Materialliste: keine Abfrage ohne fehlende Einträge, nur die nötigen
 * Abfragen, deaktivierte Materialien nur in der Liste ihres Typs, und der
 * Hinweis erscheint auch, wenn der Stand nicht lädt.
 */
import {render, screen} from "@testing-library/react";

import {notifyMissingListItems} from "../notifyMissingListItems";
import {ItemType} from "../shoppingList.class";
import {MissingListItem} from "../missingListItems";
import {MaterialType} from "../../../Material/material.types";
import {DialogType} from "../../../Shared/customDialogContext";
import {DatabaseService} from "../../../Database/DatabaseService";
import {ItemDeactivationReason} from "../../../Product/Matching/productMatching.types";
import {captureUnexpectedError} from "../../../../utils/errorUtils";

vi.mock("../../../../utils/errorUtils", () => ({
  captureUnexpectedError: vi.fn(),
}));

const philadelphia: MissingListItem = {
  uid: "p-phil",
  name: "Philadelphia",
  itemType: ItemType.food,
  recipeNames: ["Cheesecake"],
  inMenuplan: false,
};

/** Fehlendes Material aus dem Rezept «Risotto». */
const missingMaterial = (uid: string, name: string): MissingListItem => ({
  uid,
  name,
  itemType: ItemType.material,
  recipeNames: ["Risotto"],
  inMenuplan: false,
});
const gaskartusche = missingMaterial("m-gaskartusche", "Gaskartusche");
const servietten = missingMaterial("m-servietten", "Servietten");
const neueZange = missingMaterial("m-zange", "Grillzange");

/** Deaktiviertes Material des angegebenen Typs. */
const deactivatedMaterial = (
  uid: string,
  name: string,
  type: MaterialType,
) => ({
  uid,
  name,
  type,
  deactivation: {
    reason: ItemDeactivationReason.OTHER,
    note: null,
    replacementUid: null,
  },
});

/** Datenbank-Attrappe mit den zwei Abfragen für deaktivierte Einträge. */
const createDatabase = () => ({
  products: {
    getDeactivatedProducts: vi.fn().mockResolvedValue([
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
  materials: {
    getDeactivatedMaterials: vi
      .fn()
      .mockResolvedValue([
        deactivatedMaterial(
          "m-gaskartusche",
          "Gaskartusche",
          MaterialType.usage,
        ),
        deactivatedMaterial(
          "m-servietten",
          "Servietten",
          MaterialType.consumable,
        ),
      ]),
  },
});

/** Ruft den Hinweis mit einer Attrappe für den Dialog auf. */
const notify = async (
  missingItems: MissingListItem[],
  database: ReturnType<typeof createDatabase>,
  listKind: "shoppingList" | "materialList" = "shoppingList",
) => {
  const customDialog = vi.fn().mockResolvedValue(true);
  await notifyMissingListItems({
    missingItems,
    activeItems: {products: [], materials: []},
    database: database as unknown as DatabaseService,
    customDialog,
    listKind,
  });
  return customDialog;
};

describe("notifyMissingListItems", () => {
  afterEach(() => vi.clearAllMocks());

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

  test("Materialliste: Einleitung nennt Materialien und die Materialliste", async () => {
    const customDialog = await notify(
      [gaskartusche],
      createDatabase(),
      "materialList",
    );

    render(customDialog.mock.calls[0][0].text);
    expect(
      screen.getByText(
        "Diese Materialien aus den gewählten Menüs sind nicht mehr verfügbar und darum nicht in der Materialliste:",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("«Gaskartusche»")).toBeInTheDocument();
  });

  test("Materialliste: deaktiviertes Verbrauchsmaterial gehört nicht hinein, kein Dialog", async () => {
    const customDialog = await notify(
      [servietten],
      createDatabase(),
      "materialList",
    );

    expect(customDialog).not.toHaveBeenCalled();
  });

  test("Einkaufsliste: deaktiviertes Gebrauchsmaterial gehört nicht hinein, kein Dialog", async () => {
    const customDialog = await notify([gaskartusche], createDatabase());

    expect(customDialog).not.toHaveBeenCalled();
  });

  test("Einkaufsliste: zeigt nur die Einträge, die in die Liste gehören", async () => {
    const customDialog = await notify(
      [gaskartusche, servietten, philadelphia],
      createDatabase(),
    );

    render(customDialog.mock.calls[0][0].text);
    expect(screen.getByText("«Servietten»")).toBeInTheDocument();
    expect(screen.getByText("«Philadelphia»")).toBeInTheDocument();
    expect(screen.queryByText("«Gaskartusche»")).not.toBeInTheDocument();
  });

  test("ein neu angelegtes Material erscheint in beiden Listen, der Typ ist unbekannt", async () => {
    const forMaterialList = await notify(
      [neueZange],
      createDatabase(),
      "materialList",
    );
    const forShoppingList = await notify([neueZange], createDatabase());

    expect(forMaterialList).toHaveBeenCalledTimes(1);
    expect(forShoppingList).toHaveBeenCalledTimes(1);
  });

  test("lädt der Stand nicht, erscheinen alle Materialien", async () => {
    const database = createDatabase();
    database.materials.getDeactivatedMaterials.mockRejectedValue(
      new Error("Verbindung unterbrochen"),
    );

    const customDialog = await notify(
      [gaskartusche, servietten],
      database,
      "materialList",
    );

    render(customDialog.mock.calls[0][0].text);
    expect(screen.getByText("«Gaskartusche»")).toBeInTheDocument();
    expect(screen.getByText("«Servietten»")).toBeInTheDocument();
  });
});
