/**
 * ShoppingList — Domain-Service für Einkaufslisten.
 *
 * Reine Geschäftslogik ohne Persistenz-Code. Die Klasse generiert
 * Einkaufslisten aus dem Menüplan, verwaltet Positionen (hinzufügen,
 * löschen, Checkbox-Status) und bietet Hilfsmethoden für die UI.
 *
 * Persistenz erfolgt über das ShoppingListRepository.
 */
import Department from "../../Department/department.class";
import {Unit} from "../../Unit/unit.class";
import {
  Menue,
  MenuplanData,
} from "../Menuplan/menuplan.types";
import {UsedRecipes} from "../UsedRecipes/usedRecipes.class";
import {
  ERROR_NO_RECIPE_PRODUCT_MATERIAL_FOUND as TEXT_ERROR_NO_RECIPE_PRODUCT_MATERIAL_FOUND,
} from "../../../constants/text";
import {FieldValidationError} from "../../Shared/fieldValidation.error.class";
import Recipe, {
  Ingredient,
  RecipeMaterialPosition,
} from "../../Recipe/recipe.class";
import {Product} from "../../Product/product.types";
import {
  UnitConversionBasic,
  UnitConversionProducts,
} from "../../Unit/unitConversion.class";
import {Material, MaterialType} from "../../Material/material.types";

import {Utils} from "../../Shared/utils.class";


/** Abteilungsname für Non-Food-Artikel (Materialien). */
const NON_FOOD_DEPARTMENT_NAME = "NON FOOD";

/**
 * Prüft, ob Materialien in die Liste gehören: Sie landen immer in der
 * Abteilung «NON FOOD». Fehlt diese Abteilung oder wurde nicht nach
 * Abteilungen gefiltert, gehören sie dazu.
 *
 * @param departments Alle Abteilungen.
 * @param selectedDepartments Für die Liste gewählte Abteilungen.
 * @returns `true`, wenn Materialien in die Liste gehören.
 */
const isNonFoodSelected = (
  departments: Department[],
  selectedDepartments: Department["uid"][] | undefined,
): boolean => {
  const nonFood = departments.find(
    (department) => department.name.toUpperCase() === NON_FOOD_DEPARTMENT_NAME,
  );
  return !nonFood || !selectedDepartments || selectedDepartments.includes(nonFood.uid);
};

/** Platzhalter-Abteilung für Items ohne zuweisbare Abteilung. */
const UNASSIGNED_DEPARTMENT: Department = {
  uid: "NotIdentifiable",
  name: "Keine Zuordnung möglich",
  pos: 99,
  usable: true,
};


/** Art einer Einkaufslistenposition. */
export enum ItemType {
  none = 0,
  food,
  material,
  custom,
}

/**
 * Einzelne Position in einer Einkaufsliste.
 *
 * @param checked - Abgehakt-Status
 * @param quantity - Menge
 * @param unit - Einheiten-Key
 * @param item - Produkt-/Material-Referenz mit UID und Name
 * @param type - Art der Position (food, material, custom)
 * @param manualEdit - Wurde die Position manuell bearbeitet
 * @param manualAdd - Wurde die Position manuell hinzugefügt
 * @param id - Stabile Zeilen-ID (client-generiert bei Erstellung, bleibt über
 *   Speichervorgänge/Realtime hinweg konstant). Persistenz und Realtime-Diff
 *   adressieren die Position darüber.
 * @param supabaseId - `true`-wertig, sobald die Position in der DB existiert
 *   (nur vom Lese-Adapter gesetzt). Wird von den granularen Schnellspuren
 *   (Checkbox) genutzt, um „schon persistiert?" zu erkennen.
 */
export interface ShoppingListItem {
  checked: boolean;
  quantity: number;
  unit: Unit["key"];
  item: {uid: string; name: string};
  type: ItemType;
  manualEdit?: boolean;
  manualAdd?: boolean;
  id: string;
  supabaseId?: string;
}

/**
 * Abteilung in einer Einkaufsliste mit ihren Positionen.
 *
 * @param departmentUid - UID der Abteilung
 * @param departmentName - Anzeigename der Abteilung
 * @param items - Positionen in dieser Abteilung
 */
export interface ShoppingListDepartment {
  departmentUid: Department["uid"];
  departmentName: Department["name"];
  items: ShoppingListItem[];
}

/**
 * Trace-Eintrag für eine einzelne Position — zeigt, aus welchem
 * Rezept/Menü die Menge stammt.
 *
 * @param menueUid - UID des Menüs
 * @param recipe - Rezept-Referenz (UID + Name)
 * @param planedPortions - Geplante Portionen
 * @param quantity - Menge aus diesem Rezept
 * @param unit - Einheiten-Key
 * @param manualAdd - Manuell hinzugefügt
 * @param manualEdit - Menge wurde manuell geändert
 * @param itemType - Art der Position
 */
export interface ProductTrace {
  menueUid: Menue["uid"];
  recipe: {uid: Recipe["uid"]; name: Recipe["name"]};
  planedPortions?: number;
  quantity: number;
  unit: Unit["key"];
  manualAdd?: boolean;
  manualEdit?: boolean;
  itemType: ItemType;
}

/**
 * Trace-Map: Item-UID → Array von Trace-Einträgen.
 * Zeigt für jede Position, wie sich deren Gesamtmenge zusammensetzt.
 */
export interface ShoppingListTrace {
  [key: Product["uid"]]: ProductTrace[];
}


/**
 * Produkt oder Material aus Rezept oder Menüplan, das beim Erstellen der
 * Liste nicht geladen war und darum fehlt.
 *
 * Meist ist es inzwischen deaktiviert, seltener wurde es erst nach dem Öffnen
 * des Anlasses angelegt. Ohne Hinweis würden die Köch*innen es nicht einkaufen.
 */
export type MissingListItem = {
  /** ID des Produkts bzw. Materials. */
  uid: string;
  /** Name, wie ihn Rezept oder Menüplan gespeichert haben. */
  name: string;
  /** Produkt (`food`) oder Material. */
  itemType: ItemType.food | ItemType.material;
  /** Rezepte, in denen der Eintrag vorkommt, ohne Doppelte. */
  recipeNames: string[];
  /** `true`, wenn der Eintrag direkt im Menüplan steht. */
  inMenuplan: boolean;
};

/** Sammelt fehlende Einträge; Schlüssel aus Art und ID, damit jeder nur einmal erscheint. */
type MissingListItems = Map<string, MissingListItem>;

/** Ergebnis der Listengenerierung. */
export type CreatedShoppingList = {
  /** Die generierte Liste. */
  shoppingList: ShoppingList;
  /** Herkunft jeder Position. */
  trace: ShoppingListTrace;
  /** Einträge, die nicht übernommen werden konnten, sortiert nach Name. */
  missingItems: MissingListItem[];
};

interface CreateNewListParams {
  selectedMenues: Menue["uid"][];
  selectedDepartments: Department["uid"][];
  menueplan: MenuplanData;
  /** Vorgeladene Rezepte — Key: recipeUid, Value: Recipe-Objekt */
  recipes: {[key: string]: Recipe};
  products: Product[];
  materials: Material[];
  departments: Department[];
  units: Unit[];
  unitConversionBasic: UnitConversionBasic;
  unitConversionProducts: UnitConversionProducts;
}

interface AddItemParams {
  shoppingListReference: ShoppingList;
  item: Product | Material;
  quantity: number;
  unit: Unit["key"];
  department: Department | undefined;
  addedManually?: boolean;
  itemType: ItemType;
}

interface DeleteItemParams {
  shoppingListReference: ShoppingList;
  itemUid: Product["uid"] | Material["uid"];
  unit: Unit["key"];
  departmentKey: Department["pos"];
}

interface AddTraceEntryParams {
  trace: ShoppingListTrace;
  item: Product | Material;
  menueUid: Menue["uid"];
  recipe: {uid: Recipe["uid"]; name: Recipe["name"]};
  planedPortions?: number;
  quantity: number;
  unit: Unit["key"];
  addedManually?: boolean;
  itemType: ItemType;
}


/**
 * Domain-Service für Einkaufslisten.
 *
 * Generiert Listen aus dem Menüplan, verwaltet Positionen und bietet
 * Hilfsmethoden für die UI. Keine Persistenz-Logik enthalten.
 */
export class ShoppingList {
  uid: string;
  list: {
    [key: Department["pos"]]: ShoppingListDepartment;
  };

  constructor() {
    this.uid = "";
    this.list = {0: {departmentUid: "", departmentName: "", items: []}};
  }
  /**
   * Generiert eine neue Einkaufsliste aus dem Menüplan.
   *
   * Skaliert Rezept-Zutaten auf die geplanten Portionen, fügt
   * Menüplan-Produkte und -Materialien hinzu, und baut parallel
   * eine Trace-Map auf.
   *
   * Produkte und Materialien, die nicht geladen sind (meist deaktiviert),
   * fehlen in der Liste und werden in `missingItems` gemeldet.
   *
   * @param params - Ausgewählte Menüs, vorgeladene Rezepte, Stammdaten
   * @returns Generierte ShoppingList, Trace-Map und fehlende Einträge
   * @throws {FieldValidationError} Wenn die Auswahl weder Produkte noch
   *   Materialien enthält — Nutzer-Hinweis, wird nicht an Sentry gemeldet.
   *   Fehlen nur Einträge, entsteht eine leere Liste; die fehlenden Einträge
   *   erklären dann, warum.
   */
  static createNewList(params: CreateNewListParams): CreatedShoppingList {
    const shoppingList = {list: {}, uid: ""} as ShoppingList;
    let trace = {} as ShoppingListTrace;
    let itemCounter = 0;
    const missingItems: MissingListItems = new Map();

    // 1. Zutaten aus Rezepten hinzufügen
    const ingredientResult = ShoppingList.addIngredientsFromRecipes({
      shoppingList,
      trace,
      missingItems,
      ...params,
    });
    trace = ingredientResult.trace;
    itemCounter += ingredientResult.itemCount;

    // 2. Produkte direkt aus dem Menüplan hinzufügen
    const productResult = ShoppingList.addProductsFromMenuplan({
      shoppingList,
      trace,
      missingItems,
      ...params,
    });
    trace = productResult.trace;
    itemCounter += productResult.itemCount;

    // 3. Materialien direkt aus dem Menüplan hinzufügen
    const materialResult = ShoppingList.addMaterialsFromMenuplan({
      shoppingList,
      trace,
      missingItems,
      ...params,
    });
    trace = materialResult.trace;
    itemCounter += materialResult.itemCount;

    if (itemCounter === 0 && missingItems.size === 0) {
      throw new FieldValidationError(TEXT_ERROR_NO_RECIPE_PRODUCT_MATERIAL_FOUND);
    }

    return {
      shoppingList,
      trace,
      missingItems: [...missingItems.values()].sort((itemA, itemB) =>
        itemA.name.localeCompare(itemB.name, "de"),
      ),
    };
  }
  /**
   * Merkt sich einen Eintrag, der nicht geladen ist. Kommt er mehrfach vor,
   * werden nur die Fundorte ergänzt.
   *
   * @param params.missingItems Sammlung, wird ergänzt.
   * @param params.recipeName Rezept, in dem der Eintrag vorkommt; ohne
   *   steht er direkt im Menüplan.
   */
  private static noteMissingItem({
    missingItems,
    uid,
    name,
    itemType,
    recipeName,
  }: {
    missingItems: MissingListItems;
    uid: string;
    name: string;
    itemType: MissingListItem["itemType"];
    recipeName?: string;
  }): void {
    const key = `${itemType}:${uid}`;
    const missingItem = missingItems.get(key) ?? {
      uid,
      name,
      itemType,
      recipeNames: [],
      inMenuplan: false,
    };

    if (recipeName === undefined) {
      missingItem.inMenuplan = true;
    } else if (!missingItem.recipeNames.includes(recipeName)) {
      missingItem.recipeNames.push(recipeName);
    }
    missingItems.set(key, missingItem);
  }
  /**
   * Skaliert Rezept-Zutaten auf geplante Portionen und fügt sie zur Liste hinzu.
   */
  private static addIngredientsFromRecipes(params: {
    shoppingList: ShoppingList;
    trace: ShoppingListTrace;
    missingItems: MissingListItems;
    selectedMenues: Menue["uid"][];
    selectedDepartments: Department["uid"][];
    menueplan: MenuplanData;
    recipes: {[key: string]: Recipe};
    products: Product[];
    materials: Material[];
    departments: Department[];
    units: Unit[];
    unitConversionBasic: UnitConversionBasic;
    unitConversionProducts: UnitConversionProducts;
  }): {trace: ShoppingListTrace; itemCount: number} {
    const {
      shoppingList, missingItems, selectedMenues, selectedDepartments, menueplan,
      recipes, products, materials, departments, units,
      unitConversionBasic, unitConversionProducts,
    } = params;
    let {trace} = params;
    let itemCount = 0;

    // Rezept-UIDs aus den ausgewählten Menüs ableiten
    const recipeList = UsedRecipes.defineSelectedRecipes({
      selectedMenues,
      menueplan,
    });

    if (recipeList.length === 0) return {trace, itemCount};

    selectedMenues.forEach((menueUid) => {
      menueplan.menues[menueUid].mealRecipeOrder.forEach((mealRecipeUid) => {
        const mealRecipe = menueplan.mealRecipes[mealRecipeUid];
        // Gelöschtes Rezept überspringen
        if (!mealRecipe.recipe.recipeUid) {
          return;
        }

        const recipe = recipes[mealRecipe.recipe.recipeUid];
        if (!recipe) return;

        // Zutaten skalieren
        const scaledIngredients = Recipe.scaleIngredients({
          recipe,
          portionsToScale: mealRecipe.totalPortions,
          scalingOptions: {convertUnits: true},
          units,
          unitConversionBasic,
          unitConversionProducts,
          products,
        });

        // Skalierte Zutaten zur Liste hinzufügen
        Object.values(scaledIngredients).forEach((ingredient: Ingredient) => {
          const product = products.find((p) => p.uid === ingredient.product.uid);
          // Produkt nicht (mehr) geladen — z.B. inzwischen deaktiviert oder
          // nach dem Laden der Produktliste erstellt → melden statt still weglassen
          if (!product) {
            ShoppingList.noteMissingItem({
              missingItems,
              uid: ingredient.product.uid,
              name: ingredient.product.name,
              itemType: ItemType.food,
              recipeName: mealRecipe.recipe.name,
            });
            return;
          }
          const department = departments.find(
            (d) => d.uid === product.department.uid,
          );

          if (
            !department ||
            !selectedDepartments ||
            selectedDepartments.includes(department.uid)
          ) {
            ShoppingList.addItem({
              shoppingListReference: shoppingList,
              item: product,
              quantity: ingredient.quantity,
              unit: ingredient.unit,
              department,
              itemType: ItemType.food,
            });
            itemCount++;

            trace = ShoppingList.addTraceEntry({
              trace,
              item: product,
              menueUid,
              recipe: {uid: mealRecipe.recipe.recipeUid, name: mealRecipe.recipe.name},
              planedPortions: mealRecipe.totalPortions,
              quantity: ingredient.quantity,
              unit: ingredient.unit,
              itemType: ItemType.food,
            });
          }
        });

        // Materialien aus dem Rezept skalieren und hinzufügen
        const scaledMaterials = Recipe.scaleMaterials({
          recipe,
          portionsToScale: mealRecipe.totalPortions,
        });

        Object.values(scaledMaterials).forEach((recipeMaterial: RecipeMaterialPosition) => {
          const material = materials.find(
            (m) => m.uid === recipeMaterial.material.uid,
          );
          // Material nicht (mehr) geladen → melden statt still weglassen,
          // sofern Materialien überhaupt in diese Liste gehören
          if (!material) {
            if (isNonFoodSelected(departments, selectedDepartments)) {
              ShoppingList.noteMissingItem({
                missingItems,
                uid: recipeMaterial.material.uid,
                name: recipeMaterial.material.name,
                itemType: ItemType.material,
                recipeName: mealRecipe.recipe.name,
              });
            }
            return;
          }
          const department = departments.find(
            (d) => d.name.toUpperCase() === NON_FOOD_DEPARTMENT_NAME,
          );

          if (
            !department ||
            !selectedDepartments ||
            (material.type === MaterialType.consumable &&
              selectedDepartments.includes(department.uid))
          ) {
            ShoppingList.addItem({
              shoppingListReference: shoppingList,
              item: material,
              quantity: recipeMaterial.quantity,
              unit: "",
              department,
              itemType: ItemType.material,
            });
            itemCount++;

            trace = ShoppingList.addTraceEntry({
              trace,
              item: material,
              menueUid,
              recipe: {uid: mealRecipe.recipe.recipeUid, name: mealRecipe.recipe.name},
              planedPortions: mealRecipe.totalPortions,
              quantity: recipeMaterial.quantity,
              unit: "",
              itemType: ItemType.material,
            });
          }
        });
      });
    });

    return {trace, itemCount};
  }
  /**
   * Fügt Produkte, die direkt im Menüplan eingetragen sind, zur Liste hinzu.
   */
  private static addProductsFromMenuplan(params: {
    shoppingList: ShoppingList;
    trace: ShoppingListTrace;
    missingItems: MissingListItems;
    selectedMenues: Menue["uid"][];
    selectedDepartments: Department["uid"][];
    menueplan: MenuplanData;
    products: Product[];
    departments: Department[];
  }): {trace: ShoppingListTrace; itemCount: number} {
    const {shoppingList, missingItems, selectedMenues, selectedDepartments, menueplan, products, departments} = params;
    let {trace} = params;
    let itemCount = 0;

    selectedMenues.forEach((menueUid) => {
      menueplan.menues[menueUid].productOrder.forEach((productMenuUid) => {
        const menuPlanProductEntry = menueplan.products[productMenuUid];
        const product = products.find((p) => p.uid === menuPlanProductEntry.productUid);
        // Produkt nicht (mehr) geladen → melden statt still weglassen
        if (!product) {
          ShoppingList.noteMissingItem({
            missingItems,
            uid: menuPlanProductEntry.productUid,
            name: menuPlanProductEntry.productName,
            itemType: ItemType.food,
          });
          return;
        }
        const department = departments.find((d) => d.uid === product.department.uid);

        if (!department || selectedDepartments.includes(department.uid)) {
          ShoppingList.addItem({
            shoppingListReference: shoppingList,
            item: product,
            quantity: menuPlanProductEntry.totalQuantity,
            unit: menuPlanProductEntry.unit,
            department,
            itemType: ItemType.food,
          });
          itemCount++;

          trace = ShoppingList.addTraceEntry({
            trace,
            item: product,
            menueUid,
            recipe: {} as {uid: string; name: string},
            quantity: menuPlanProductEntry.totalQuantity,
            unit: menuPlanProductEntry.unit,
            itemType: ItemType.food,
          });
        }
      });
    });

    return {trace, itemCount};
  }
  /**
   * Fügt Materialien, die direkt im Menüplan eingetragen sind, zur Liste hinzu.
   */
  private static addMaterialsFromMenuplan(params: {
    shoppingList: ShoppingList;
    trace: ShoppingListTrace;
    missingItems: MissingListItems;
    selectedMenues: Menue["uid"][];
    selectedDepartments: Department["uid"][];
    menueplan: MenuplanData;
    materials: Material[];
    departments: Department[];
  }): {trace: ShoppingListTrace; itemCount: number} {
    const {shoppingList, missingItems, selectedMenues, selectedDepartments, menueplan, materials, departments} = params;
    let {trace} = params;
    let itemCount = 0;

    selectedMenues.forEach((menueUid) => {
      menueplan.menues[menueUid].materialOrder.forEach((materialMenuUid) => {
        const menuPlanMaterialEntry = menueplan.materials[materialMenuUid];
        const material = materials.find((m) => m.uid === menuPlanMaterialEntry.materialUid);
        // Material nicht (mehr) geladen → melden statt still weglassen,
        // sofern Materialien überhaupt in diese Liste gehören
        if (!material) {
          if (isNonFoodSelected(departments, selectedDepartments)) {
            ShoppingList.noteMissingItem({
              missingItems,
              uid: menuPlanMaterialEntry.materialUid,
              name: menuPlanMaterialEntry.materialName,
              itemType: ItemType.material,
            });
          }
          return;
        }
        const department = departments.find(
          (d) => d.name.toUpperCase() === NON_FOOD_DEPARTMENT_NAME,
        );

        if (
          (!department || selectedDepartments.includes(department.uid)) &&
          material.type === MaterialType.consumable
        ) {
          ShoppingList.addItem({
            shoppingListReference: shoppingList,
            item: material,
            quantity: menuPlanMaterialEntry.totalQuantity,
            unit: menuPlanMaterialEntry.unit,
            department,
            itemType: ItemType.material,
          });
          itemCount++;

          trace = ShoppingList.addTraceEntry({
            trace,
            item: material,
            menueUid,
            recipe: {} as {uid: string; name: string},
            quantity: menuPlanMaterialEntry.totalQuantity,
            unit: menuPlanMaterialEntry.unit,
            itemType: ItemType.material,
          });
        }
      });
    });

    return {trace, itemCount};
  }
  /**
   * Fügt ein Produkt oder Material zur Liste hinzu.
   * Bei gleicher UID + Einheit wird die Menge addiert.
   *
   * @param params - Item-Daten inkl. Referenz auf die Liste
   */
  static addItem = ({
    shoppingListReference,
    item,
    quantity,
    unit,
    department,
    addedManually = false,
    itemType,
  }: AddItemParams) => {
    if (!item) return;

    if (!department) {
      department = {...UNASSIGNED_DEPARTMENT};
    }

    if (
      !Object.prototype.hasOwnProperty.call(
        shoppingListReference.list,
        department.pos,
      )
    ) {
      shoppingListReference.list[department.pos] = {
        departmentUid: department.uid,
        departmentName: department.name,
        items: [],
      };
    }

    let shoppingListItem = shoppingListReference.list[
      department.pos
    ].items.find(
      (listItem: ShoppingListItem) =>
        listItem.item.uid === item!.uid && listItem.unit === unit,
    );

    if (shoppingListItem) {
      shoppingListItem.quantity = shoppingListItem.quantity + quantity;
    } else {
      shoppingListItem = {
        checked: false,
        quantity,
        unit,
        item: {uid: item.uid, name: item.name},
        type: itemType,
        id: crypto.randomUUID(),
      };

      if (addedManually) {
        shoppingListItem.manualAdd = true;
      }

      shoppingListReference.list[department.pos].items.push(shoppingListItem);
    }
  };
  /**
   * Fügt einen Trace-Eintrag für ein Item hinzu.
   * Zeigt, aus welchem Menü/Rezept die Menge stammt.
   *
   * @param params - Trace-Daten
   * @returns Aktualisierte Trace-Map
   */
  static addTraceEntry = ({
    trace,
    item,
    menueUid,
    recipe,
    planedPortions,
    quantity,
    unit,
    addedManually = false,
    itemType,
  }: AddTraceEntryParams): ShoppingListTrace => {
    if (!Object.prototype.hasOwnProperty.call(trace, item.uid)) {
      trace[item.uid] = [];
    }

    const traceEntry: ProductTrace = {
      menueUid,
      recipe,
      quantity,
      unit,
      itemType,
    };
    if (planedPortions) traceEntry.planedPortions = planedPortions;
    if (addedManually) traceEntry.manualAdd = true;

    trace[item.uid].push(traceEntry);
    return trace;
  };
  /**
   * Entfernt den Trace-Eintrag eines Items.
   *
   * @param trace - Aktuelle Trace-Map
   * @param itemUid - UID des zu entfernenden Items
   * @returns Aktualisierte Trace-Map (Kopie)
   */
  static deleteTraceEntry = (
    trace: ShoppingListTrace,
    itemUid: Product["uid"] | Material["uid"],
  ): ShoppingListTrace => {
    const updatedTrace = structuredClone(trace);
    delete updatedTrace[itemUid];
    return updatedTrace;
  };
  /**
   * Entfernt ein Item aus der Liste. Löscht die Abteilung, wenn sie leer ist.
   *
   * Existiert die Abteilung nicht (mehr) — z.B. weil das Item zwischen dem
   * Öffnen des Kontextmenüs und dem Klick auf "Löschen" per Realtime-Update
   * oder einem Doppel-Tap bereits entfernt wurde —, wird die Liste unverändert
   * zurückgegeben.
   *
   * @param params - Item-Identifikation (UID, Einheit, Abteilung)
   * @returns Aktualisierte ShoppingList (Kopie)
   */
  static deleteItem = ({
    shoppingListReference,
    departmentKey,
    unit,
    itemUid,
  }: DeleteItemParams) => {
    const updatedShoppingList = structuredClone(shoppingListReference) as ShoppingList;

    const department = updatedShoppingList.list[departmentKey];
    if (!department) {
      return updatedShoppingList;
    }

    department.items = department.items.filter(
      (item) => item.unit !== unit || item.item.uid !== itemUid,
    );

    if (department.items.length === 0) {
      delete updatedShoppingList.list[departmentKey];
    }
    return updatedShoppingList;
  };

  /**
   * Überträgt stabile Zeilen-IDs von einer vorherigen Liste auf eine frisch
   * generierte.
   *
   * `createNewList` mintet bei jeder Neuberechnung neue IDs für alle
   * generierten Positionen. Ohne diesen Abgleich wäre jede Neuberechnung ein
   * kompletter Austausch aller Zeilen (Realtime-/WAL-Sturm), obwohl sich nur
   * einzelne Mengen geändert haben. Positionen werden über
   * (`item.uid`, `unit`) innerhalb derselben Abteilungsposition abgeglichen;
   * bei einem Treffer übernimmt die neue Position die alte ID, sonst behält
   * sie ihre frisch gemintete.
   *
   * Mutiert `nextList` in-place.
   *
   * @param prevList - Die `list`-Struktur der bisherigen Einkaufsliste.
   * @param nextList - Die frisch generierte Einkaufsliste (wird mutiert).
   */
  static carryOverItemIds = (
    prevList: ShoppingList["list"],
    nextList: ShoppingList,
  ): void => {
    const previousIdByKey = new Map<string, string>();
    Object.entries(prevList).forEach(([departmentPos, department]) => {
      department.items.forEach((item) => {
        previousIdByKey.set(
          `${departmentPos}__${item.item.uid}__${item.unit}`,
          item.id,
        );
      });
    });

    Object.entries(nextList.list).forEach(([departmentPos, department]) => {
      department.items.forEach((item) => {
        const previousId = previousIdByKey.get(
          `${departmentPos}__${item.item.uid}__${item.unit}`,
        );
        if (previousId) {
          item.id = previousId;
        }
      });
    });
  };

  /**
   * Fügt eine Abteilung zur Einkaufsliste hinzu, falls diese noch nicht existiert.
   *
   * @param params.shoppingList - Die Einkaufsliste
   * @param params.departmentUid - Die UID der hinzuzufügenden Abteilung
   * @param params.departments - Alle verfügbaren Abteilungen
   * @returns Die aktualisierte Einkaufsliste
   */
  static addDepartmentToList = ({
    shoppingList,
    departmentUid,
    departments,
  }: {
    shoppingList: ShoppingList;
    departmentUid: Department["uid"];
    departments: Department[];
  }) => {
    if (!shoppingList || !departmentUid) return shoppingList;

    const department = departments.find((d) => d.uid === departmentUid);
    if (!department) return shoppingList;
    if (Object.hasOwn(shoppingList.list, department.pos)) return shoppingList;

    shoppingList.list[department.pos] = {
      departmentUid: department.uid,
      departmentName: department.name,
      items: [],
    };

    return shoppingList;
  };
  /**
   * Fügt pro Abteilung einen leeren Eintrag am Ende hinzu (für den Edit-Modus).
   */
  static createEmptyListEntries = ({shoppingList}: {shoppingList: ShoppingList}) => {
    Object.keys(shoppingList.list).forEach((departmentPos) => {
      const dept = shoppingList.list[Number(departmentPos) as Department["pos"]];
      if (
        dept.items.length === 0 ||
        dept.items[dept.items.length - 1].item.name !== ""
      ) {
        dept.items.push(ShoppingList.createEmptyListItem());
      }
    });
    return shoppingList;
  };

  /**
   * Vergleichsfunktion, die Positionen einer Abteilung alphabetisch nach
   * Artikelnamen sortiert — leere Namen ans Ende. Wird sowohl für die
   * UI-Anzeige (`prepareDepartmentItemsForDisplay`) als auch für den
   * PDF-Export (`formatShoppingList`) verwendet, damit beide dieselbe
   * Reihenfolge zeigen.
   *
   * @param itemA Erste Position.
   * @param itemB Zweite Position.
   * @returns Negativ, wenn `itemA` vor `itemB` einzuordnen ist.
   */
  static compareItemsByName = (
    itemA: ShoppingListItem,
    itemB: ShoppingListItem,
  ): number => {
    if (!itemA.item.name && !itemB.item.name) return 0;
    if (!itemA.item.name) return 1;
    if (!itemB.item.name) return -1;
    return itemA.item.name.localeCompare(itemB.item.name);
  };

  /**
   * Erstellt ein leeres Listenelement für den Edit-Modus.
   */
  static createEmptyListItem = (): ShoppingListItem => ({
    checked: false,
    quantity: 0,
    unit: "",
    item: {uid: Utils.generateUid(10), name: ""},
    type: ItemType.none,
    manualEdit: false,
    manualAdd: true,
    id: crypto.randomUUID(),
  });
  /**
   * Entfernt alle Items ohne Menge, Einheit und Name.
   */
  static deleteEmptyItems = ({shoppingList}: {shoppingList: ShoppingList}) => {
    Object.keys(shoppingList.list).forEach((departmentPos) => {
      shoppingList.list[Number(departmentPos) as Department["pos"]].items =
        shoppingList.list[Number(departmentPos) as Department["pos"]].items.filter(
          (item) =>
            !(item.quantity === 0 && item.unit === "" && item.item.name === ""),
        );
    });
    return shoppingList;
  };
  /**
   * Liefert alle abgehakten Items gruppiert nach Department zurück.
   */
  static getCheckedItemsByDepartment = ({
    shoppingList,
  }: {
    shoppingList: ShoppingList;
  }): ShoppingList["list"] => {
    const result = {} as ShoppingList["list"];

    Object.entries(shoppingList.list).forEach(
      ([departmentPosStr, department]) => {
        const checked = department.items.filter((item) => item.checked);
        if (checked.length === 0) return;

        result[departmentPosStr as unknown as Department["pos"]] = {
          departmentUid: department.departmentUid,
          departmentName: department.departmentName,
          items: checked,
        };
      },
    );

    return result;
  };

  /**
   * Stellt den checked-Status anhand zuvor gespeicherter Items wieder her.
   *
   * @param params.shoppingList - Die Einkaufsliste
   * @param params.checkedItems - Zuvor gespeicherte abgehakte Items
   * @returns Die aktualisierte Einkaufsliste
   */
  static restoreCheckedItems = ({
    shoppingList,
    checkedItems,
  }: {
    shoppingList: ShoppingList;
    checkedItems: ShoppingList["list"];
  }) => {
    Object.entries(checkedItems).forEach(([departmentPosStr, department]) => {
      const departmentPos = Number(departmentPosStr) as Department["pos"];
      const dep = shoppingList.list[departmentPos];
      if (!dep) return;

      department.items.forEach((checkedItem) => {
        dep.items.forEach((item) => {
          if (
            item.item.uid === checkedItem.item.uid &&
            item.unit === checkedItem.unit
          ) {
            item.checked = true;
          }
        });
      });
    });
    return shoppingList;
  };
  /**
   * Extrahiert manuell hinzugefügte und/oder manuell bearbeitete Items
   * aus einer Einkaufsliste. Wird beim Refresh verwendet, um diese Items
   * zu bewahren.
   *
   * @param list - Die aktuelle Einkaufsliste
   * @param keepManuallyAdded - Manuell hinzugefügte Items behalten
   * @param keepManuallyEdited - Manuell bearbeitete Items behalten
   * @returns Gefilterte Liste mit nur manuellen Items
   */
  static preserveManualItems(
    list: ShoppingList["list"],
    keepManuallyAdded: boolean,
    keepManuallyEdited: boolean,
  ): ShoppingList["list"] {
    const preserved = structuredClone(list);

    Object.entries(preserved).forEach(([departmentPos, department]) => {
      department.items = department.items.filter(
        (item) =>
          (keepManuallyAdded && item?.manualAdd === true) ||
          (keepManuallyEdited && item?.manualEdit === true),
      );

      if (department.items.length === 0) {
        delete preserved[departmentPos as unknown as Department["pos"]];
      }
    });

    return preserved;
  }

  /**
   * Merged manuell bewahrte Items in eine neu generierte Liste.
   *
   * - manualEdit-Items: Menge aus der alten Liste beibehalten
   * - manualAdd-Items: Falls UID+Menge identisch → addieren, sonst anhängen
   *
   * @param newList - Die neu generierte Liste (wird mutiert)
   * @param preservedItems - Die zu bewahrenden manuellen Items
   */
  static mergeManualItems(
    newList: ShoppingList,
    preservedItems: ShoppingList["list"],
  ): void {
    Object.entries(preservedItems).forEach(([departmentKey, department]) => {
      department.items.forEach((item) => {
        if (
          !Object.prototype.hasOwnProperty.call(newList.list, departmentKey)
        ) {
          newList.list[departmentKey as unknown as Department["pos"]] = {...department};
          return;
        }

        if (item.manualEdit) {
          // Manuell bearbeiteter Artikel: UID in neuer Liste suchen, Menge übernehmen
          const existing = newList.list[
            departmentKey as unknown as Department["pos"]
          ].items.find(
            (updatedItem: ShoppingListItem) =>
              updatedItem.item.uid === item.item.uid,
          );
          if (existing) {
            existing.quantity = item.quantity;
            existing.manualEdit = true;
          } else {
            newList.list[departmentKey as unknown as Department["pos"]].items.push(item);
          }
        } else {
          // Manuell hinzugefügter Artikel: bei identischem UID+Menge addieren
          const existing = newList.list[
            departmentKey as unknown as Department["pos"]
          ].items.find(
            (updatedItem: ShoppingListItem) =>
              updatedItem.item.uid === item.item.uid &&
              updatedItem.quantity === item.quantity,
          );
          if (existing) {
            existing.quantity += item.quantity;
          } else {
            newList.list[departmentKey as unknown as Department["pos"]].items.push(item);
          }
        }
      });
    });
  }

  /**
   * Merged manuell bewahrte Trace-Einträge in einen neuen Trace.
   *
   * @param newTrace - Der neu generierte Trace (wird mutiert)
   * @param preservedItems - Die bewahrten manuellen Items
   * @param originalTrace - Die originalen Trace-Einträge der alten Liste
   */
  static mergeManualTraceEntries(
    newTrace: ShoppingListTrace,
    preservedItems: ShoppingList["list"],
    originalTrace: ShoppingListTrace,
  ): void {
    Object.values(preservedItems).forEach((department) => {
      department.items.forEach((item) => {
        if (!item.manualAdd) return;
        const traceEntries = originalTrace[item.item.uid];
        if (!traceEntries) return;

        const manualTraceEntries = traceEntries.filter((e) => e.manualAdd);
        if (manualTraceEntries.length === 0) return;

        if (!Object.prototype.hasOwnProperty.call(newTrace, item.item.uid)) {
          newTrace[item.item.uid] = [];
        }
        newTrace[item.item.uid] = newTrace[item.item.uid].concat(manualTraceEntries);
      });
    });
  }
  /**
   * Berechnet den Trace on-demand, indem die Liste intern neu generiert
   * wird (ohne Persistenz). Ergänzt manualAdd- und manualEdit-Einträge
   * aus der bestehenden Liste.
   *
   * @param params - Menüplan, Rezepte, Stammdaten und bestehende Einkaufsliste
   * @returns Berechnete Trace-Map
   */
  static computeTrace(params: {
    selectedMenues: Menue["uid"][];
    selectedDepartments: Department["uid"][];
    menueplan: MenuplanData;
    recipes: {[key: string]: Recipe};
    products: Product[];
    materials: Material[];
    departments: Department[];
    units: Unit[];
    unitConversionBasic: UnitConversionBasic;
    unitConversionProducts: UnitConversionProducts;
    existingList: ShoppingList;
  }): ShoppingListTrace {
    const {existingList, ...createParams} = params;

    // Basis-Trace durch Neugenerierung der Liste ermitteln
    let trace: ShoppingListTrace = {};

    try {
      const result = ShoppingList.createNewList(createParams);
      trace = result.trace;
    } catch {
      // Keine Items gefunden (z.B. leerer Menüplan) — leerer Trace als Basis
    }

    // manualEdit-Items: Trace-Einträge mit manualEdit=true markieren
    Object.values(existingList.list).forEach((department) => {
      department.items.forEach((item) => {
        if (item.manualEdit && trace[item.item.uid]) {
          trace[item.item.uid].forEach((entry) => {
            entry.manualEdit = true;
          });
        }
      });
    });

    // manualAdd-Items: Trace-Eintrag hinzufügen
    Object.values(existingList.list).forEach((department) => {
      department.items.forEach((item) => {
        if (item.manualAdd) {
          trace = ShoppingList.addTraceEntry({
            trace,
            item: item.item as Product,
            menueUid: "",
            recipe: {} as {uid: string; name: string},
            quantity: item.quantity,
            unit: item.unit,
            addedManually: true,
            itemType: item.type,
          });
        }
      });
    });

    return trace;
  }
  /**
   * Zählt die Gesamtanzahl der Items in der Liste.
   */
  static countItems = ({shoppingList}: {shoppingList: ShoppingList}) => {
    let result = 0;
    Object.values(shoppingList.list).forEach(
      (department) => (result += department.items.length),
    );
    return result;
  };

}
