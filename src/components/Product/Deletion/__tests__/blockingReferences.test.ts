import {blockingReferences} from "../blockingReferences";
import {WhereUsedEntry} from "../../../Database/Repository/AdminOperationsRepository";

/* ===================================================================
// ======================== Test-Helfer ==============================
// =================================================================== */

/**
 * Baut eine Fundstelle in der angegebenen Tabelle.
 *
 * @param tableName - Tabelle der Fundstelle.
 * @returns Fundstelle mit Platzhalterwerten.
 */
const entryIn = (tableName: string): WhereUsedEntry => ({
  table_name: tableName,
  column_name: "product_id",
  record_id: `${tableName}-1`,
  parent_id: "parent-1",
  parent_type: "recipe",
  context: tableName,
});

/* ===================================================================
// ======================== Tests ====================================
// =================================================================== */

describe("blockingReferences", () => {
  test("ohne Fundstellen blockiert nichts", () => {
    expect(blockingReferences([])).toEqual([]);
  });

  test.each([
    "recipe_ingredients",
    "recipe_materials",
    "event_menue_products",
    "event_menue_materials",
    "event_shopping_list_items",
    "event_material_list_items",
  ])("%s blockiert das Löschen", (tableName) => {
    const entry = entryIn(tableName);

    expect(blockingReferences([entry])).toEqual([entry]);
  });

  test("Umrechnungen werden mitgelöscht und blockieren nicht", () => {
    const recipe = entryIn("recipe_ingredients");
    const conversion = entryIn("unit_conversion_products");

    expect(blockingReferences([conversion, recipe])).toEqual([recipe]);
  });
});
