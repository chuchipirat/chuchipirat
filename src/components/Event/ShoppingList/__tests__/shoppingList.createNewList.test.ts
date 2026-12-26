/**
 * Unit-Tests für ShoppingList.createNewList.
 *
 * Regression CHUCHIPIRAT-G6: "Die Auswahl beinhaltet keine Artikel." ist ein
 * Nutzer-Hinweis (leere Auswahl an Menüs/Abteilungen), wurde aber als rohe
 * Exception geworfen und in der UI unconditional an Sentry gemeldet.
 *
 * Regression CHUCHIPIRAT-HY: Verweist ein Rezept oder der Menüplan auf ein
 * Produkt/Material, das nicht in der geladenen Liste ist (z.B. inzwischen
 * deaktiviert), crashte `addTraceEntry` mit "reading 'uid'".
 */
import {ItemType, ShoppingList} from "../shoppingList.class";
import {FieldValidationError} from "../../../Shared/fieldValidation.error.class";
import {createEmptyMenuplan} from "../../Menuplan/menuplanService";
import {UsedRecipes} from "../../UsedRecipes/usedRecipes.class";
import Recipe from "../../../Recipe/recipe.class";
import {Product} from "../../../Product/product.types";
import Department from "../../../Department/department.class";
import {MenuplanData} from "../../Menuplan/menuplan.types";

describe("ShoppingList.createNewList", () => {
  test("wirft FieldValidationError, wenn die Auswahl keine Artikel ergibt", () => {
    expect(() =>
      ShoppingList.createNewList({
        selectedMenues: [],
        selectedDepartments: [],
        menueplan: createEmptyMenuplan(),
        recipes: {},
        products: [],
        materials: [],
        departments: [],
        units: [],
        unitConversionBasic: {},
        unitConversionProducts: {},
      }),
    ).toThrow(FieldValidationError);
  });

  test("die geworfene FieldValidationError trägt die Nutzer-Hinweismeldung", () => {
    try {
      ShoppingList.createNewList({
        selectedMenues: [],
        selectedDepartments: [],
        menueplan: createEmptyMenuplan(),
        recipes: {},
        products: [],
        materials: [],
        departments: [],
        units: [],
        unitConversionBasic: {},
        unitConversionProducts: {},
      });
      expect.fail("sollte werfen");
    } catch (error) {
      expect(error).toBeInstanceOf(FieldValidationError);
      expect((error as Error).message).toBe(
        "Die Auswahl beinhaltet keine Artikel.",
      );
    }
  });
});

describe("ShoppingList.createNewList — fehlende Produkte/Materialien (CHUCHIPIRAT-HY)", () => {
  const department = {uid: "dep-1", name: "Gemüse", pos: 1} as Department;
  const knownProduct = {
    uid: "prod-known",
    name: "Rüebli",
    department: {uid: "dep-1"},
  } as unknown as Product;

  /**
   * Baut einen Menüplan mit einem Menü, das ein Rezept sowie direkt
   * eingetragene Produkte enthält.
   */
  const buildMenuplan = (menuplanProductUids: string[]): MenuplanData => {
    const menuplan = createEmptyMenuplan();
    menuplan.menues = {
      "menue-1": {
        mealRecipeOrder: ["meal-recipe-1"],
        productOrder: menuplanProductUids.map((uid) => `mp-${uid}`),
        materialOrder: [],
      },
    } as never;
    menuplan.mealRecipes = {
      "meal-recipe-1": {
        recipe: {recipeUid: "recipe-1", name: "Suppe"},
        totalPortions: 10,
      },
    } as never;
    menuplan.products = Object.fromEntries(
      menuplanProductUids.map((uid) => [
        `mp-${uid}`,
        {productUid: uid, totalQuantity: 2, unit: "kg"},
      ]),
    ) as never;
    return menuplan;
  };

  /**
   * Ruft createNewList mit den Standard-Stammdaten auf.
   */
  const createList = (params: {
    menuplan: MenuplanData;
    departments?: Department[];
  }) =>
    ShoppingList.createNewList({
      selectedMenues: ["menue-1"],
      selectedDepartments: ["dep-1"],
      menueplan: params.menuplan,
      recipes: {"recipe-1": {uid: "recipe-1"} as unknown as Recipe},
      products: [knownProduct],
      materials: [],
      departments: params.departments ?? [department],
      units: [],
      unitConversionBasic: {},
      unitConversionProducts: {},
    });

  /**
   * Liefert alle Item-UIDs der generierten Liste.
   */
  const itemUids = (shoppingList: ShoppingList) =>
    Object.values(shoppingList.list).flatMap((listDepartment) =>
      listDepartment.items.map((listItem) => listItem.item.uid),
    );

  beforeEach(() => {
    vi.spyOn(UsedRecipes, "defineSelectedRecipes").mockReturnValue([
      "recipe-1",
    ] as never);
    vi.spyOn(Recipe, "scaleIngredients").mockReturnValue({} as never);
    vi.spyOn(Recipe, "scaleMaterials").mockReturnValue({} as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("überspringt eine Rezept-Zutat, deren Produkt nicht geladen ist", () => {
    vi.spyOn(Recipe, "scaleIngredients").mockReturnValue({
      "ing-1": {product: {uid: "prod-missing"}, quantity: 1, unit: "kg"},
      "ing-2": {product: {uid: "prod-known"}, quantity: 3, unit: "kg"},
    } as never);

    const {shoppingList, trace} = createList({menuplan: buildMenuplan([])});

    expect(itemUids(shoppingList)).toEqual(["prod-known"]);
    expect(Object.keys(trace)).toEqual(["prod-known"]);
  });

  test("überspringt ein Menüplan-Produkt, das nicht geladen ist", () => {
    const {shoppingList, trace} = createList({
      menuplan: buildMenuplan(["prod-missing", "prod-known"]),
    });

    expect(itemUids(shoppingList)).toEqual(["prod-known"]);
    expect(Object.keys(trace)).toEqual(["prod-known"]);
  });

  test("überspringt ein Rezept-Material, das nicht geladen ist (ohne Non-Food-Abteilung)", () => {
    vi.spyOn(Recipe, "scaleMaterials").mockReturnValue({
      "mat-pos-1": {material: {uid: "mat-missing"}, quantity: 1},
    } as never);

    const {shoppingList, trace} = createList({
      menuplan: buildMenuplan(["prod-known"]),
      departments: [department],
    });

    expect(itemUids(shoppingList)).toEqual(["prod-known"]);
    expect(trace).not.toHaveProperty("mat-missing");
  });

  test("fehlen alle Artikel, entsteht eine leere Liste statt des Hinweises «keine Artikel»", () => {
    vi.spyOn(Recipe, "scaleIngredients").mockReturnValue({
      "ing-1": {
        product: {uid: "prod-missing", name: "Philadelphia"},
        quantity: 1,
        unit: "kg",
      },
    } as never);

    const {shoppingList, missingItems} = createList({
      menuplan: buildMenuplan([]),
    });

    expect(itemUids(shoppingList)).toEqual([]);
    expect(missingItems.map((missingItem) => missingItem.name)).toEqual([
      "Philadelphia",
    ]);
  });

  test("meldet eine fehlende Rezept-Zutat mit Name und Rezept", () => {
    vi.spyOn(Recipe, "scaleIngredients").mockReturnValue({
      "ing-1": {
        product: {uid: "prod-missing", name: "Philadelphia"},
        quantity: 1,
        unit: "kg",
      },
    } as never);

    const {missingItems} = createList({
      menuplan: buildMenuplan(["prod-known"]),
    });

    expect(missingItems).toEqual([
      {
        uid: "prod-missing",
        name: "Philadelphia",
        itemType: ItemType.food,
        recipeNames: ["Suppe"],
        inMenuplan: false,
      },
    ]);
  });

  test("meldet ein fehlendes Menüplan-Produkt als «direkt im Menüplan»", () => {
    const menuplan = buildMenuplan(["prod-missing", "prod-known"]);
    menuplan.products["mp-prod-missing"].productName = "Vaya Bean Salt";

    const {missingItems} = createList({menuplan});

    expect(missingItems).toEqual([
      {
        uid: "prod-missing",
        name: "Vaya Bean Salt",
        itemType: ItemType.food,
        recipeNames: [],
        inMenuplan: true,
      },
    ]);
  });

  test("meldet einen Eintrag nur einmal, mit allen Fundorten", () => {
    vi.spyOn(Recipe, "scaleIngredients").mockReturnValue({
      "ing-1": {
        product: {uid: "prod-missing", name: "Philadelphia"},
        quantity: 1,
        unit: "kg",
      },
      "ing-2": {
        product: {uid: "prod-missing", name: "Philadelphia"},
        quantity: 2,
        unit: "kg",
      },
    } as never);
    const menuplan = buildMenuplan(["prod-missing"]);
    menuplan.products["mp-prod-missing"].productName = "Philadelphia";

    const {missingItems} = createList({menuplan});

    expect(missingItems).toHaveLength(1);
    expect(missingItems[0]).toMatchObject({
      recipeNames: ["Suppe"],
      inMenuplan: true,
    });
  });

  test("sortiert die fehlenden Einträge nach Name", () => {
    vi.spyOn(Recipe, "scaleIngredients").mockReturnValue({
      "ing-1": {
        product: {uid: "prod-z", name: "Zimtstangen"},
        quantity: 1,
        unit: "kg",
      },
      "ing-2": {
        product: {uid: "prod-a", name: "Äpfel, getrocknet"},
        quantity: 1,
        unit: "kg",
      },
    } as never);

    const {missingItems} = createList({
      menuplan: buildMenuplan(["prod-known"]),
    });

    expect(missingItems.map((missingItem) => missingItem.name)).toEqual([
      "Äpfel, getrocknet",
      "Zimtstangen",
    ]);
  });

  test("meldet ein fehlendes Material, wenn «NON FOOD» zur Liste gehört", () => {
    const nonFood = {uid: "dep-nf", name: "Non Food", pos: 9} as Department;
    vi.spyOn(Recipe, "scaleMaterials").mockReturnValue({
      "mat-pos-1": {
        material: {uid: "mat-missing", name: "Grillkohle"},
        quantity: 1,
      },
    } as never);

    const {missingItems} = ShoppingList.createNewList({
      selectedMenues: ["menue-1"],
      selectedDepartments: ["dep-1", "dep-nf"],
      menueplan: buildMenuplan(["prod-known"]),
      recipes: {"recipe-1": {uid: "recipe-1"} as unknown as Recipe},
      products: [knownProduct],
      materials: [],
      departments: [department, nonFood],
      units: [],
      unitConversionBasic: {},
      unitConversionProducts: {},
    });

    expect(missingItems).toEqual([
      expect.objectContaining({
        name: "Grillkohle",
        itemType: ItemType.material,
      }),
    ]);
  });

  test("meldet kein fehlendes Material, wenn «NON FOOD» nicht gewählt ist", () => {
    const nonFood = {uid: "dep-nf", name: "Non Food", pos: 9} as Department;
    vi.spyOn(Recipe, "scaleMaterials").mockReturnValue({
      "mat-pos-1": {
        material: {uid: "mat-missing", name: "Grillkohle"},
        quantity: 1,
      },
    } as never);

    const {missingItems} = createList({
      menuplan: buildMenuplan(["prod-known"]),
      departments: [department, nonFood],
    });

    expect(missingItems).toEqual([]);
  });
});
