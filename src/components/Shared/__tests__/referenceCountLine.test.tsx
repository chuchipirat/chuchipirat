/**
 * Tests für ReferenceCountLine: Skeleton beim Laden, Zahl, Strich bei Fehler.
 */
import "@testing-library/jest-dom";
import {render, screen} from "@testing-library/react";
import {ReferenceCountLine} from "../referenceCountLine";

const LABEL = "Referenzen";

describe("ReferenceCountLine", () => {
  test("zeigt beim Laden die Beschriftung und ein Skeleton statt der Zahl", () => {
    render(
      <ReferenceCountLine label={LABEL} referenceCount={{status: "loading"}} />,
    );

    const line = screen.getByText(/Referenzen:/);
    expect(line).toHaveAttribute("aria-busy", "true");
    expect(screen.getByTestId("reference-count-skeleton")).toBeInTheDocument();
  });

  test("zeigt die geladene Anzahl, auch 0", () => {
    render(
      <ReferenceCountLine
        label={LABEL}
        referenceCount={{status: "loaded", count: 0}}
      />,
    );

    expect(screen.getByText("Referenzen: 0")).toHaveAttribute(
      "aria-busy",
      "false",
    );
    expect(
      screen.queryByTestId("reference-count-skeleton"),
    ).not.toBeInTheDocument();
  });

  test("zeigt einen Strich, wenn die Abfrage gescheitert ist", () => {
    render(
      <ReferenceCountLine label={LABEL} referenceCount={{status: "failed"}} />,
    );

    expect(screen.getByText("Referenzen: —")).toBeInTheDocument();
  });
});
