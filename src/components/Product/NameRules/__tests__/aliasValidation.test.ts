/**
 * Tests für findAliasProblem: dieselben Regeln wie die DB, vor dem Speichern.
 */
import {AliasProblem, findAliasProblem} from "../aliasValidation";

const PRODUCTS = [
  {name: "Zimt", usable: true},
  {name: "Zimt alt", usable: false},
];

const check = (name: string, targetUid: string | null = "p-1") =>
  findAliasProblem({
    name,
    targetUid,
    aliasNames: ["Philadelphia"],
    products: PRODUCTS,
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

  test("200 Zeichen sind erlaubt, gezählt ohne Rand-Leerzeichen", () => {
    expect(check(` ${"x".repeat(200)} `)).toBeNull();
  });
});
