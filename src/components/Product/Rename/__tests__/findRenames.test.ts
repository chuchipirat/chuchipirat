/**
 * Tests für findRenames: welche Einträge beim Speichern umbenannt wurden.
 */
import {findRenames} from "../findRenames";

const BEFORE = [
  {uid: "p-1", name: "Zimt, gemahlen"},
  {uid: "p-2", name: "Tomaten"},
  {uid: "p-3", name: "Rahm"},
];

describe("findRenames", () => {
  test("liefert alten und neuen Namen der umbenannten", () => {
    expect(
      findRenames(BEFORE, [
        {uid: "p-1", name: "Zimt"},
        {uid: "p-3", name: "Vollrahm"},
      ]),
    ).toEqual([
      {uid: "p-1", oldName: "Zimt, gemahlen", newName: "Zimt"},
      {uid: "p-3", oldName: "Rahm", newName: "Vollrahm"},
    ]);
  });

  test("geänderte Einträge mit gleichem Namen sind keine Umbenennung", () => {
    expect(findRenames(BEFORE, [{uid: "p-2", name: "Tomaten"}])).toEqual([]);
  });

  test.each(["tomaten", "  Tomaten ", "TOMATEN"])(
    "nur andere Schreibweise («%s») ist keine Umbenennung",
    (name) => {
      expect(findRenames(BEFORE, [{uid: "p-2", name}])).toEqual([]);
    },
  );

  test("neue Einträge ohne alten Stand fallen weg", () => {
    expect(findRenames(BEFORE, [{uid: "p-neu", name: "Avocado"}])).toEqual([]);
  });
});
