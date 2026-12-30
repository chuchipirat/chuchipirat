/**
 * Unit-Tests für HomeStats: drei Kennzahlen, die übrigen auf Knopfdruck.
 */
import {render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {HomeStats} from "../homeStats";
import {Kpi} from "../../Database/Repository/StatsRepository";

vi.mock("../../../constants/styles", () => ({
  useCustomStyles: () => ({card: {}, centerCenter: {}, button: {}}),
}));

const SHOW_ALL = "Alle Zahlen anzeigen";
const SHOW_LESS = "Weniger anzeigen";

/** Reihenfolge wie aus der Datenbank, also anders als auf der Startseite. */
const stats: Kpi[] = [
  {id: "noUsers", value: 128, caption: "User", group: "Plattform"},
  {
    id: "noRecipesPublic",
    value: 87,
    caption: "Öffentliche Rezepte",
    group: "Rezepte",
  },
  {id: "noEvents", value: 15, caption: "Anlässe", group: "Anlässe"},
  {
    id: "noParticipants",
    value: 1623,
    caption: "Bekochte Personen",
    group: "Anlässe",
  },
];

describe("HomeStats", () => {
  test("zeigt zuerst nur Anlässe, bekochte Personen und öffentliche Rezepte", () => {
    render(<HomeStats stats={stats} isLoadingStats={false} />);

    expect(
      screen
        .getAllByText(/^(Anlässe|Bekochte Personen|Öffentliche Rezepte)$/)
        .map((caption) => caption.textContent),
    ).toEqual(["Anlässe", "Bekochte Personen", "Öffentliche Rezepte"]);
    expect(screen.getByText("15")).toBeInTheDocument();
    expect(
      screen.getByText((1623).toLocaleString("de-CH")),
    ).toBeInTheDocument();
    expect(screen.getByText("87")).toBeInTheDocument();
    expect(screen.queryByText("User")).not.toBeInTheDocument();
  });

  test("zeigt nach dem Klick die übrigen Zahlen nach Themen unter den dreien", async () => {
    render(<HomeStats stats={stats} isLoadingStats={false} />);

    await userEvent.click(screen.getByRole("button", {name: SHOW_ALL}));

    expect(screen.getByText("Plattform")).toBeInTheDocument();
    expect(screen.getByText("128")).toBeInTheDocument();
    expect(screen.getByText("Bekochte Personen")).toBeInTheDocument();
  });

  test("wiederholt die drei Kennzahlen in den Themen nicht", async () => {
    render(<HomeStats stats={stats} isLoadingStats={false} />);

    await userEvent.click(screen.getByRole("button", {name: SHOW_ALL}));

    expect(screen.getAllByText("87")).toHaveLength(1);
    // Das Thema «Rezepte» enthielte nur die Kennzahl, die schon oben steht
    expect(screen.queryByText("Rezepte")).not.toBeInTheDocument();
  });

  test("klappt die übrigen Zahlen mit «Weniger anzeigen» wieder zu", async () => {
    render(<HomeStats stats={stats} isLoadingStats={false} />);
    await userEvent.click(screen.getByRole("button", {name: SHOW_ALL}));

    const showLess = screen.getByRole("button", {name: SHOW_LESS});
    expect(showLess).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(showLess);

    // Beim Zuklappen verschwinden die Zahlen erst nach der Animation
    await waitFor(() =>
      expect(screen.queryByText("128")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("button", {name: SHOW_ALL})).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  test("lädt mit drei Platzhaltern und ohne Knopf", () => {
    const {container} = render(<HomeStats stats={[]} isLoadingStats={true} />);

    expect(container.querySelectorAll(".MuiSkeleton-root")).toHaveLength(3);
    expect(screen.queryByText(SHOW_ALL)).not.toBeInTheDocument();
  });

  test("bietet keinen Knopf an, wenn die Zahlen fehlen", () => {
    render(<HomeStats stats={[]} isLoadingStats={false} />);

    expect(screen.getByText("Statistik")).toBeInTheDocument();
    expect(screen.queryByText(SHOW_ALL)).not.toBeInTheDocument();
  });
});
