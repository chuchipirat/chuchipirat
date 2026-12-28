/**
 * Unit-Tests für den useCloseOnBack-Hook, zusammen mit dem echten Router.
 */
import React, {useState} from "react";
import {render, renderHook, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {BrowserRouter, useLocation, useNavigate} from "react-router";

import {installOverlayHistory} from "../../components/Navigation/overlayHistory";
import {
  pressBack,
  settleHistory,
} from "../../test/__mocks__/browserHistory.mock";
import {useCloseOnBack} from "../useCloseOnBack";

// Wie in der App: vor dem ersten Rendern, also bevor der Router zuhört
installOverlayHistory();

/** Meldet jedes Mal, wenn der Router eine neue Location liefert. */
const onLocationChange = vi.fn();

const TestDialog = ({onClose}: {onClose: () => void}) => {
  useCloseOnBack({open: true, onBack: onClose});
  return (
    <div role="dialog">
      <button onClick={onClose}>Abbrechen</button>
    </div>
  );
};

const TestPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  React.useEffect(() => {
    onLocationChange(location.pathname);
  }, [location]);

  return (
    <>
      <p>Seite {location.pathname}</p>
      <button onClick={() => navigate("/page")}>Zur Seite</button>
      <button onClick={() => setIsOpen(true)}>Öffnen</button>
      {isOpen && <TestDialog onClose={() => setIsOpen(false)} />}
    </>
  );
};

/** Rendert die Testseite unter `/page`, davor liegt `/before` im Verlauf. */
const renderPage = async () => {
  window.history.pushState(null, "", "/before");
  render(
    <React.StrictMode>
      <BrowserRouter>
        <TestPage />
      </BrowserRouter>
    </React.StrictMode>,
  );
  await userEvent.click(screen.getByRole("button", {name: "Zur Seite"}));
  onLocationChange.mockClear();
};

afterEach(async () => {
  await settleHistory();
});

describe("useCloseOnBack: im Router", () => {
  test("Zurück schliesst den Dialog und lässt die Seite in Ruhe", async () => {
    await renderPage();
    await userEvent.click(screen.getByRole("button", {name: "Öffnen"}));
    await settleHistory();

    await pressBack();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Seite /page")).toBeInTheDocument();
    // Sonst laufen Effekte mit `location` nochmals, zum Beispiel Snackbars
    expect(onLocationChange).not.toHaveBeenCalled();
  });

  test("StrictMode legt keinen zweiten Eintrag an", async () => {
    await renderPage();
    await userEvent.click(screen.getByRole("button", {name: "Öffnen"}));
    await settleHistory();

    await pressBack();
    await pressBack();

    expect(screen.getByText("Seite /before")).toBeInTheDocument();
  });

  test("nach «Abbrechen» verlässt ein Zurück die Seite", async () => {
    await renderPage();
    await userEvent.click(screen.getByRole("button", {name: "Öffnen"}));
    await settleHistory();
    await userEvent.click(screen.getByRole("button", {name: "Abbrechen"}));
    await settleHistory();
    expect(onLocationChange).not.toHaveBeenCalled();

    await pressBack();

    expect(screen.getByText("Seite /before")).toBeInTheDocument();
  });
});

describe("useCloseOnBack: Parameter", () => {
  beforeEach(() => {
    window.history.pushState({idx: 0}, "", "/before");
    window.history.pushState({idx: 1}, "", "/page");
  });

  test("geschlossen: Zurück verlässt die Seite, onBack bleibt still", async () => {
    const onBack = vi.fn();
    renderHook(() => useCloseOnBack({open: false, onBack}));
    await settleHistory();

    await pressBack();

    expect(onBack).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/before");
  });

  test("open wechselt auf false: der Eintrag verschwindet", async () => {
    const onBack = vi.fn();
    const {rerender} = renderHook(({open}) => useCloseOnBack({open, onBack}), {
      initialProps: {open: true},
    });
    await settleHistory();

    rerender({open: false});
    await settleHistory();
    await pressBack();

    expect(onBack).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/before");
  });

  test("ruft immer die neuste Funktion auf", async () => {
    const firstOnBack = vi.fn();
    const latestOnBack = vi.fn();
    const {rerender} = renderHook(
      ({onBack}) => useCloseOnBack({open: true, onBack}),
      {initialProps: {onBack: firstOnBack}},
    );
    rerender({onBack: latestOnBack});
    await settleHistory();

    await pressBack();

    expect(firstOnBack).not.toHaveBeenCalled();
    expect(latestOnBack).toHaveBeenCalledTimes(1);
  });

  test("eine neue Funktion ändert die Reihenfolge der Dialoge nicht", async () => {
    const lowerOnBack = vi.fn();
    const upperOnBack = vi.fn();
    const lower = renderHook(
      ({onBack}) => useCloseOnBack({open: true, onBack}),
      {initialProps: {onBack: () => lowerOnBack()}},
    );
    renderHook(() => useCloseOnBack({open: true, onBack: upperOnBack}));
    lower.rerender({onBack: () => lowerOnBack()});
    await settleHistory();

    await pressBack();

    expect(upperOnBack).toHaveBeenCalledTimes(1);
    expect(lowerOnBack).not.toHaveBeenCalled();
  });
});
