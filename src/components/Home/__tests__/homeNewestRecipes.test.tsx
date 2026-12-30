/**
 * Unit-Tests für HomeNewestRecipes: Raster beim Laden und danach.
 */
import {render, screen} from "@testing-library/react";

import {HomeNewestRecipes} from "../homeNewestRecipes";
import {FeedDomain} from "../../Database/Repository/FeedRepository";
import {FeedType} from "../../Shared/feed.class";

vi.mock("../../../constants/styles", () => ({
  useCustomStyles: () => ({card: {}, cardMedia: {}, cardContent: {}}),
}));

/** Erzeugt den Feed-Eintrag eines veröffentlichten Rezepts. */
const createRecipeFeed = (name: string): FeedDomain => ({
  uid: `feed-${name}`,
  feedType: FeedType.recipePublished,
  visibility: "basic",
  title: "Neues Rezept",
  text: "",
  user: {uid: "user-1", displayName: "Koch Anna", pictureSrc: ""},
  sourceObject: {type: "recipe", uid: `recipe-${name}`, name, pictureSrc: ""},
  createdAt: new Date(2026, 2, 1),
});

const defaultProps = {
  recipes: [],
  isLoadingRecipes: false,
  error: null,
  onCardClick: vi.fn(),
};

/** Liefert die Spaltenbreiten, die für das Rasterfeld eines Elements gelten. */
const getGridSizes = (element: Element) =>
  element.closest(".MuiGrid-root")!.className.match(/MuiGrid-grid-\w+-\d+/g);

/** Halbe Breite, unabhängig von der Fenstergrösse. */
const HALF_WIDTH = ["MuiGrid-grid-xs-6"];

describe("HomeNewestRecipes", () => {
  test("zeigt auf jeder Breite zwei Rezepte nebeneinander", () => {
    render(
      <HomeNewestRecipes
        {...defaultProps}
        recipes={[createRecipeFeed("Zopf"), createRecipeFeed("Rösti")]}
      />,
    );

    expect(getGridSizes(screen.getByText("Zopf"))).toEqual(HALF_WIDTH);
    expect(getGridSizes(screen.getByText("Rösti"))).toEqual(HALF_WIDTH);
  });

  test("lädt mit sechs Platzhaltern im gleichen Raster wie die Rezepte", () => {
    const {container} = render(
      <HomeNewestRecipes {...defaultProps} isLoadingRecipes={true} />,
    );

    const placeholders = [...container.querySelectorAll(".MuiCard-root")];
    expect(placeholders).toHaveLength(6);
    placeholders.forEach((placeholder) =>
      expect(getGridSizes(placeholder)).toEqual(HALF_WIDTH),
    );
  });
});
