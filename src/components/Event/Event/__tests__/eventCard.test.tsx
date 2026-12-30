/**
 * Unit-Tests fuer EventCard.
 *
 * Testet das optionale countdown-Badge, den Mehrtages-Wetterstreifen und
 * die klickbare Bereitschafts-Checkliste.
 */
import React from "react";
import {render, screen, fireEvent} from "@testing-library/react";
import {getStyleAtWidth} from "../../../../test/responsiveStyle";
import {EventCard, EventCardData, EventCardLoading} from "../eventCard";

/** Mock: ImageRepository */
vi.mock("../../../../constants/imageRepository", () => ({
  ImageRepository: {
    getEnvironmentRelatedPicture: () => ({
      CARD_PLACEHOLDER_MEDIA: "test-placeholder.png",
      SIGN_IN_HEADER: "test-header.png",
    }),
  },
}));

const mockEvent: EventCardData = {
  uid: "evt-1",
  name: "Sommerlager 2027",
  motto: "Abenteuer",
  pictureSrc: "",
  dates: [],
};

describe("EventCard", () => {
  test("zeigt den Platzhalter, wenn sich das Bild nicht laden lässt", () => {
    render(
      <EventCard
        event={{...mockEvent, pictureSrc: "/weg.jpg"}}
        onCardClick={vi.fn()}
      />,
    );
    const image = screen.getByRole("img", {name: mockEvent.name});
    expect(image).toHaveAttribute("src", "/weg.jpg");

    fireEvent.error(image);

    expect(image).toHaveAttribute("src", "test-placeholder.png");
  });

  test("kopiert den Anlass über das Kontextmenü, ohne ihn zu öffnen", () => {
    const onCopyClick = vi.fn();
    const onCardClick = vi.fn();
    render(
      <EventCard
        event={mockEvent}
        onCardClick={onCardClick}
        onCopyClick={onCopyClick}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {name: "Optionen für Sommerlager 2027"}),
    );
    fireEvent.click(screen.getByRole("menuitem", {name: "Anlass kopieren"}));

    expect(onCopyClick).toHaveBeenCalledWith(mockEvent);
    expect(onCardClick).not.toHaveBeenCalled();
  });

  describe("layout", () => {
    const MOBILE = 390;
    const TABLET = 600;
    const DESKTOP = 1440;

    /** Liest die Anordnung von Bild und Text bei einer Fensterbreite. */
    const getDirection = (width: number) =>
      getStyleAtWidth(
        screen.getByTestId("eventCardContent"),
        "flex-direction",
        width,
      );

    test.each([
      {layout: undefined, mobile: "column", desktop: "column"},
      {layout: "card" as const, mobile: "column", desktop: "column"},
      {layout: "row" as const, mobile: "row", desktop: "row"},
      {layout: "rowOnMobile" as const, mobile: "row", desktop: "column"},
    ])(
      "layout $layout: mobil $mobile, Desktop $desktop",
      ({layout, mobile, desktop}) => {
        render(
          <EventCard event={mockEvent} onCardClick={vi.fn()} layout={layout} />,
        );

        expect(getDirection(MOBILE)).toBe(mobile);
        expect(getDirection(TABLET)).toBe(desktop);
        expect(getDirection(DESKTOP)).toBe(desktop);
      },
    );

    test("die Zeile hat dieselben Inhalte wie die Karte, genau einmal", () => {
      const onCardClick = vi.fn();
      render(
        <EventCard
          event={mockEvent}
          onCardClick={onCardClick}
          layout="rowOnMobile"
          countdown={{label: "In 5 Tagen"}}
          weatherDays={[
            {
              date: "2026-08-03",
              condition: "sunny",
              tempMax: 22.4,
              tempMin: 12.1,
            },
          ]}
          readiness={[
            {label: "Einkaufsliste", ready: false, onNavigate: vi.fn()},
          ]}
        />,
      );

      // Das Bild des Anlasses und das Wettersymbol
      expect(screen.getAllByRole("img")).toHaveLength(2);
      expect(screen.getAllByRole("img", {name: "Sonnig"})).toHaveLength(1);
      expect(screen.getAllByText(mockEvent.name)).toHaveLength(1);
      expect(screen.getAllByText("In 5 Tagen")).toHaveLength(1);
      expect(screen.getAllByText("22°/12°")).toHaveLength(1);
      expect(screen.getAllByRole("checkbox")).toHaveLength(1);

      fireEvent.click(screen.getByText(mockEvent.name));
      expect(onCardClick).toHaveBeenCalledTimes(1);
    });

    test("der Countdown verdeckt in der Zeile das kleine Bild nicht", () => {
      render(
        <EventCard
          event={mockEvent}
          onCardClick={vi.fn()}
          layout="rowOnMobile"
          countdown={{label: "In 5 Tagen"}}
        />,
      );
      const countdown = screen.getByTestId("eventCardCountdown");

      expect(getStyleAtWidth(countdown, "position", MOBILE)).toBe("static");
      expect(getStyleAtWidth(countdown, "position", DESKTOP)).toBe("absolute");
    });

    test("der Platzhalter beim Laden hat dieselbe Anordnung", () => {
      const {container} = render(<EventCardLoading layout="rowOnMobile" />);
      const image = container.querySelector(".MuiSkeleton-rectangular")!;

      expect(getDirection(MOBILE)).toBe("row");
      expect(getDirection(DESKTOP)).toBe("column");
      // Ohne Seitenverhältnis hat der Platzhalter des Bilds keine Höhe
      expect(getStyleAtWidth(image, "aspect-ratio", MOBILE)).toBe("1 / 1");
      expect(getStyleAtWidth(image, "aspect-ratio", DESKTOP)).toBe("16 / 9");
    });
  });

  describe("countdown", () => {
    test("rendert kein Countdown-Badge ohne countdown-Prop", () => {
      render(<EventCard event={mockEvent} onCardClick={vi.fn()} />);

      expect(screen.queryByText(/In \d+ Tagen/)).not.toBeInTheDocument();
      expect(screen.queryByText("Heute")).not.toBeInTheDocument();
    });

    test("rendert das Countdown-Label", () => {
      render(
        <EventCard
          event={mockEvent}
          onCardClick={vi.fn()}
          countdown={{label: "In 5 Tagen"}}
        />,
      );

      expect(screen.getByText("In 5 Tagen")).toBeInTheDocument();
    });
  });

  describe("weatherDays", () => {
    test("rendert keinen Wetterstreifen ohne weatherDays-Prop", () => {
      render(<EventCard event={mockEvent} onCardClick={vi.fn()} />);
      expect(screen.queryByText(/°\//)).not.toBeInTheDocument();
    });

    test("rendert keinen Wetterstreifen bei leerem weatherDays-Array", () => {
      render(
        <EventCard event={mockEvent} onCardClick={vi.fn()} weatherDays={[]} />,
      );
      expect(screen.queryByText(/°\//)).not.toBeInTheDocument();
    });

    test("rendert den Mehrtages-Wetterstreifen", () => {
      render(
        <EventCard
          event={mockEvent}
          onCardClick={vi.fn()}
          weatherDays={[
            {
              date: "2026-08-03",
              condition: "sunny",
              tempMax: 22.4,
              tempMin: 12.1,
            },
            {
              date: "2026-08-04",
              condition: "rain",
              tempMax: 15.2,
              tempMin: 8.3,
            },
          ]}
        />,
      );

      expect(screen.getByText("22°/12°")).toBeInTheDocument();
      expect(screen.getByText("15°/8°")).toBeInTheDocument();
    });
  });

  describe("readiness", () => {
    test("rendert keine Checkliste ohne readiness-Prop", () => {
      render(<EventCard event={mockEvent} onCardClick={vi.fn()} />);
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    });

    test("rendert Checklisten-Eintraege als deaktivierte Checkboxen mit Status", () => {
      render(
        <EventCard
          event={mockEvent}
          onCardClick={vi.fn()}
          readiness={[
            {label: "Verwendete Rezepte", ready: true, onNavigate: vi.fn()},
            {label: "Einkaufsliste", ready: false, onNavigate: vi.fn()},
          ]}
        />,
      );

      const checkboxes = screen.getAllByRole("checkbox");
      expect(checkboxes).toHaveLength(2);
      expect(checkboxes[0]).toBeChecked();
      expect(checkboxes[0]).toBeDisabled();
      expect(checkboxes[1]).not.toBeChecked();
      expect(checkboxes[1]).toBeDisabled();
      expect(screen.getByText("Verwendete Rezepte")).toBeInTheDocument();
      expect(screen.getByText("Einkaufsliste")).toBeInTheDocument();
    });

    test("klickt auf einen Checklisten-Eintrag ohne die Karte zu navigieren", () => {
      const onNavigate = vi.fn();
      const onCardClick = vi.fn();

      render(
        <EventCard
          event={mockEvent}
          onCardClick={onCardClick}
          readiness={[{label: "Materialliste", ready: false, onNavigate}]}
        />,
      );

      fireEvent.click(screen.getByText("Materialliste"));

      expect(onNavigate).toHaveBeenCalledTimes(1);
      expect(onCardClick).not.toHaveBeenCalled();
    });
  });
});
