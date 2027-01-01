/**
 * Unit-Tests für EventGroupConfigRepository.saveGroupConfig.
 *
 * Regression: Das Speichern löschte alles, was in der übergebenen
 * Konfiguration fehlte. Kannte das Formular den Stand der Datenbank nicht
 * (nach dem Neuladen der Seite), gingen dadurch alle Gruppen verloren und mit
 * ihnen die Portionen im Menüplan, die auf diese Gruppen verweisen.
 */
import {SupabaseClient} from "@supabase/supabase-js";

import {
  EventGroupConfigRepository,
  GroupConfigDomain,
} from "../EventGroupConfigRepository";
import {AuthUser} from "../../../Session/authUser.class";

const DIETS_TABLE = "event_groupconfiguration_diets";
const INTOLERANCES_TABLE = "event_groupconfiguration_intolerances";
const PORTIONS_TABLE = "event_groupconfiguration_portions";

type Row = {id: string; [column: string]: unknown};

/**
 * Erzeugt einen Supabase-Client, der Zeilen im Speicher hält. So prüfen die
 * Tests, was nach dem Speichern noch da ist, und nicht einzelne Aufrufe.
 *
 * @param tables Zeilen je Tabelle, werden verändert.
 * @returns Client mit select, upsert, delete, eq, in und order.
 */
const createInMemoryClient = (tables: Record<string, Row[]>) => {
  const from = (table: string) => {
    let isDelete = false;
    let affectedRows: Row[] | null = null;
    const filters: ((row: Row) => boolean)[] = [];
    const query = {
      select: () => query,
      order: () => query,
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value);
        return query;
      },
      in: (column: string, values: unknown[]) => {
        filters.push((row) => values.includes(row[column]));
        return query;
      },
      delete: () => {
        isDelete = true;
        return query;
      },
      upsert: (rows: Row[]) => {
        affectedRows = rows.map((row) => ({
          ...row,
          id: row.id ?? crypto.randomUUID(),
        }));
        const savedIds = affectedRows.map(({id}) => id);
        tables[table] = [
          ...tables[table].filter(({id}) => !savedIds.includes(id)),
          ...affectedRows,
        ];
        return query;
      },
      then: (resolve: (result: {data: Row[]; error: null}) => void) => {
        const matches = (row: Row) => filters.every((filter) => filter(row));
        const data = affectedRows ?? tables[table].filter(matches);
        if (isDelete) {
          tables[table] = tables[table].filter((row) => !matches(row));
        }
        resolve({data, error: null});
      },
    };
    return query;
  };
  return {from} as unknown as SupabaseClient;
};

const createRow = (id: string, name: string, sortOrder: number): Row => ({
  id,
  event_id: "event-1",
  name,
  sort_order: sortOrder,
});

const createTables = (): Record<string, Row[]> => ({
  [DIETS_TABLE]: [
    createRow("diet-meat", "Fleisch", 0),
    createRow("diet-vegan", "Vegan", 10),
  ],
  [INTOLERANCES_TABLE]: [
    createRow("intolerance-none", "Ohne Unverträglichkeit", 0),
    createRow("intolerance-lactose", "Laktose", 10),
  ],
  [PORTIONS_TABLE]: [],
});

const getIds = (rows: Row[]) => rows.map(({id}) => id).sort();

const createConfig = (
  dietIds: string[],
  intoleranceIds: string[],
): GroupConfigDomain => {
  const toItem = (uid: string, index: number) => ({
    uid,
    name: uid,
    sortOrder: index * 10,
  });
  return {
    eventId: "event-1",
    diets: dietIds.map(toItem),
    intolerances: intoleranceIds.map(toItem),
    portions: [],
  };
};

const ALL_IDS = [
  "diet-meat",
  "diet-vegan",
  "intolerance-none",
  "intolerance-lactose",
];

describe("EventGroupConfigRepository.saveGroupConfig", () => {
  test("löscht keine Gruppen, die das Formular nie geladen hat", async () => {
    const tables = createTables();
    const repository = new EventGroupConfigRepository(
      createInMemoryClient(tables),
    );

    await repository.saveGroupConfig(
      createConfig(["diet-new"], []),
      new AuthUser(),
      [],
    );

    expect(getIds(tables[DIETS_TABLE])).toEqual([
      "diet-meat",
      "diet-new",
      "diet-vegan",
    ]);
    expect(getIds(tables[INTOLERANCES_TABLE])).toEqual([
      "intolerance-lactose",
      "intolerance-none",
    ]);
  });

  test("behält eine Gruppe, die jemand anderes inzwischen hinzugefügt hat", async () => {
    const tables = createTables();
    tables[DIETS_TABLE].push(createRow("diet-other-cook", "Pescetarisch", 20));
    const repository = new EventGroupConfigRepository(
      createInMemoryClient(tables),
    );

    await repository.saveGroupConfig(
      createConfig(
        ["diet-meat", "diet-vegan"],
        ["intolerance-none", "intolerance-lactose"],
      ),
      new AuthUser(),
      ALL_IDS,
    );

    expect(getIds(tables[DIETS_TABLE])).toContain("diet-other-cook");
  });

  test("löscht Gruppen, die geladen waren und entfernt wurden", async () => {
    const tables = createTables();
    const repository = new EventGroupConfigRepository(
      createInMemoryClient(tables),
    );

    await repository.saveGroupConfig(
      createConfig(["diet-meat"], ["intolerance-none"]),
      new AuthUser(),
      ALL_IDS,
    );

    expect(getIds(tables[DIETS_TABLE])).toEqual(["diet-meat"]);
    expect(getIds(tables[INTOLERANCES_TABLE])).toEqual(["intolerance-none"]);
  });
});
