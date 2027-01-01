/**
 * Tests für die Zeilen der Historie: Details je Entscheid und Spalten.
 */
import {ItemDecisionLogDomain} from "../../../Database/Repository/ItemDecisionLogRepository";
import {
  ItemDeactivationReason,
  ItemDecisionEvent,
} from "../../../Product/Matching/productMatching.types";
import {describeDecision, toDecisionLogRows} from "../decisionLogRows";

const log = (
  overrides: Partial<ItemDecisionLogDomain>,
): ItemDecisionLogDomain => ({
  uid: "log-1",
  event: ItemDecisionEvent.QA_CHECKED,
  itemType: "product",
  itemUid: "p-rahm",
  itemName: "Rahm",
  nameBefore: null,
  nameAfter: null,
  targetItemUid: null,
  targetName: null,
  deactivationReason: null,
  deactivationNote: null,
  replacementItemUid: null,
  // Mittag UTC: in jeder Zeitzone Europas derselbe Tag
  createdAt: "2026-12-15T12:00:00Z",
  ...overrides,
});

describe("describeDecision", () => {
  test("zusammengeführt nennt das Ziel", () => {
    expect(
      describeDecision(
        log({event: ItemDecisionEvent.MERGED, targetName: "Vollrahm"}),
      ),
    ).toBe("In «Vollrahm»");
  });

  test("umbenannt nennt alten und neuen Namen", () => {
    expect(
      describeDecision(
        log({
          event: ItemDecisionEvent.RENAMED,
          nameBefore: "Rahm",
          nameAfter: "Vollrahm",
        }),
      ),
    ).toBe("«Rahm» → «Vollrahm»");
  });

  test("deaktiviert nennt den Grund, mit Hinweistext falls vorhanden", () => {
    const deactivated = log({
      event: ItemDecisionEvent.DEACTIVATED,
      deactivationReason: ItemDeactivationReason.BRAND,
    });

    expect(describeDecision(deactivated)).toBe("Marke");
    expect(
      describeDecision({...deactivated, deactivationNote: "Rahm verwenden"}),
    ).toBe("Marke: Rahm verwenden");
  });

  test("als verschieden bestätigt nennt das andere Produkt", () => {
    expect(
      describeDecision(
        log({
          event: ItemDecisionEvent.CONFIRMED_DIFFERENT,
          targetName: "Sauerrahm",
        }),
      ),
    ).toBe("Nicht dasselbe wie «Sauerrahm»");
  });

  test.each([ItemDecisionEvent.QA_CHECKED, ItemDecisionEvent.REACTIVATED])(
    "%s hat keine Details",
    (event) => {
      expect(describeDecision(log({event, targetName: "egal"}))).toBe("");
    },
  );

  test("fehlende Namen ergeben leere Details statt «null»", () => {
    expect(describeDecision(log({event: ItemDecisionEvent.MERGED}))).toBe("");
    expect(
      describeDecision(
        log({event: ItemDecisionEvent.RENAMED, nameBefore: "Rahm"}),
      ),
    ).toBe("");
    expect(describeDecision(log({event: ItemDecisionEvent.DEACTIVATED}))).toBe(
      "",
    );
  });
});

describe("toDecisionLogRows", () => {
  test("Datum, Entscheid, Liste, Eintrag, Details", () => {
    const [row] = toDecisionLogRows([
      log({event: ItemDecisionEvent.MERGED, targetName: "Vollrahm"}),
    ]);

    expect(row).toEqual({
      key: "log-1",
      cells: [
        "15.12.2026",
        "Zusammengeführt",
        "Produkt",
        "Rahm",
        "In «Vollrahm»",
      ],
    });
  });

  test("Material als Liste, Reihenfolge bleibt", () => {
    const rows = toDecisionLogRows([
      log({uid: "log-2", itemType: "material", itemName: "Alufolie"}),
      log({uid: "log-1"}),
    ]);

    expect(rows.map((row) => row.key)).toEqual(["log-2", "log-1"]);
    expect(rows[0].cells.slice(1, 4)).toEqual([
      "Geprüft",
      "Material",
      "Alufolie",
    ]);
  });
});
