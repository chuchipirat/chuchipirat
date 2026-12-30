/**
 * Unit-Tests für den Artikel im Feed-Eintrag einer neuen Einkaufsliste
 * (formatFeedItem.ts).
 */
import {formatFeedItem} from "../formatFeedItem";

describe("formatFeedItem", () => {
  test("rundet die Menge wie die Einkaufsliste", () => {
    expect(
      formatFeedItem({
        quantity: 26.9375,
        unit: "TL",
        item: {uid: "product-1", name: "Backpulver"},
      }),
    ).toBe("26.94 TL Backpulver");
  });

  test("ganze Mengen bleiben ohne Nachkommastellen", () => {
    expect(
      formatFeedItem({
        quantity: 300,
        unit: "g",
        item: {uid: "product-1", name: "Mozzarella"},
      }),
    ).toBe("300 g Mozzarella");
  });

  test("ohne Einheit steht kein doppelter Abstand", () => {
    expect(
      formatFeedItem({
        quantity: 24,
        unit: "",
        item: {uid: "product-1", name: "Orangen"},
      }),
    ).toBe("24 Orangen");
  });
});
