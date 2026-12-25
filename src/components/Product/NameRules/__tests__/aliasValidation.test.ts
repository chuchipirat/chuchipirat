/**
 * Tests für findAliasProblem: dieselben Regeln wie die DB, vor dem Speichern.
 * Die Prüfung kennt nur die Einträge der gewählten Liste.
 */
import {AliasProblem, findAliasProblem} from "../aliasValidation";

const ITEMS = [
  {name: "Zimt", usable: true},
  {name: "Zimt alt", usable: false},
];

const check = (name: string, targetUid: string | null = "p-1") =>
  findAliasProblem({
    name,
    targetUid,
    aliasNames: ["Philadelphia"],
    items: ITEMS,
  });

describe("findAliasProblem", () => {
  test.each([
    ["", AliasProblem.EMPTY],
    ["   ", AliasProblem.EMPTY],
    ["x".repeat(201), AliasProblem.TOO_LONG],
    ["  PHILADELPHIA ", AliasProblem.ALREADY_ALIAS],
    ["zimt", AliasProblem.ACTIVE_NAME],
  ])("«%s» → %s", (name, problem) => {
    expect(check(name)).toBe(problem);
  });

  test("ohne Produkt", () => {
    expect(check("Cannelle", null)).toBe(AliasProblem.NO_TARGET);
  });

  test("Name eines deaktivierten Produkts ist erlaubt", () => {
    expect(check("Zimt alt")).toBeNull();
  });

  test("Name eines Eintrags der anderen Liste ist erlaubt (nur die gewählte Liste zählt)", () => {
    const problem = findAliasProblem({
      name: "Alufolie",
      targetUid: "p-1",
      aliasNames: [],
      items: [{name: "Zimt", usable: true}],
    });

    expect(problem).toBeNull();
  });

  test("200 Zeichen sind erlaubt, gezählt ohne Rand-Leerzeichen", () => {
    expect(check(` ${"x".repeat(200)} `)).toBeNull();
  });
});
