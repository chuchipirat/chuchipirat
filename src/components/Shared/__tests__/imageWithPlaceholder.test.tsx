/**
 * Unit-Tests für das Bild mit Platzhalter (imageWithPlaceholder.tsx).
 */
import {fireEvent, render, screen} from "@testing-library/react";

import {ImageWithPlaceholder} from "../imageWithPlaceholder";

vi.mock("../../../constants/imageRepository", () => ({
  ImageRepository: {
    getEnvironmentRelatedPicture: () => ({
      CARD_PLACEHOLDER_MEDIA: "/placeholder.png",
    }),
  },
}));

/** Liefert das gerenderte Bild. */
const getImage = () => screen.getByRole("img", {name: "Zopf"});

describe("ImageWithPlaceholder", () => {
  test("zeigt das Bild", () => {
    render(<ImageWithPlaceholder src="/zopf.jpg" alt="Zopf" />);
    expect(getImage()).toHaveAttribute("src", "/zopf.jpg");
  });

  test("lädt das Bild erst, wenn es in die Nähe des Bildschirms kommt", () => {
    render(<ImageWithPlaceholder src="/zopf.jpg" alt="Zopf" />);
    expect(getImage()).toHaveAttribute("loading", "lazy");
  });

  test("ohne Bild steht der Platzhalter", () => {
    render(<ImageWithPlaceholder src="" alt="Zopf" />);
    expect(getImage()).toHaveAttribute("src", "/placeholder.png");
  });

  test("lässt sich das Bild nicht laden, steht der Platzhalter", () => {
    render(<ImageWithPlaceholder src="/weg.jpg" alt="Zopf" />);
    fireEvent.error(getImage());
    expect(getImage()).toHaveAttribute("src", "/placeholder.png");
  });

  test("nach einem Fehler wird ein neues Bild wieder versucht", () => {
    const {rerender} = render(
      <ImageWithPlaceholder src="/weg.jpg" alt="Zopf" />,
    );
    fireEvent.error(getImage());
    rerender(<ImageWithPlaceholder src="/neu.jpg" alt="Zopf" />);
    expect(getImage()).toHaveAttribute("src", "/neu.jpg");
  });
});
