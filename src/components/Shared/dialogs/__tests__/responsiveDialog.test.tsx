/**
 * Unit-Tests für ResponsiveDialog: Darstellung auf dem Handy und die Wege,
 * ihn zu schliessen (Zurück, Esc, Klick daneben).
 */
import React, {useState} from "react";
import {act, render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import {dialogClasses} from "@mui/material/Dialog";

import {
  pressBack,
  settleHistory,
} from "../../../../test/__mocks__/browserHistory.mock";
import {
  mockViewportWidth,
  resetViewportWidth,
} from "../../../../test/__mocks__/viewport.mock";
import {installOverlayHistory} from "../../../Navigation/overlayHistory";
import {ResponsiveDialog, ResponsiveDialogProps} from "../responsiveDialog";

/* ===================================================================
// ======================== Hilfsfunktionen ==========================
// =================================================================== */

/**
 * Rendert einen offenen Dialog mit Titel und einem Eingabefeld.
 *
 * @param props Abweichende Props.
 * @returns `onClose` und `rerenderDialog`, um Props zu ändern.
 */
const renderDialog = (props: Partial<ResponsiveDialogProps> = {}) => {
  const onClose = vi.fn();
  const getDialog = (currentProps: Partial<ResponsiveDialogProps>) => (
    <ResponsiveDialog open onClose={onClose} {...currentProps}>
      <DialogTitle>Budget</DialogTitle>
      <DialogContent>
        <input aria-label="Name" />
      </DialogContent>
    </ResponsiveDialog>
  );
  const {rerender} = render(getDialog(props));
  return {
    onClose,
    rerenderDialog: (nextProps: Partial<ResponsiveDialogProps>) =>
      rerender(getDialog(nextProps)),
  };
};

/** Klickt neben den Dialog. */
const clickBackdrop = async () => {
  const container = document.querySelector(`.${dialogClasses.container}`);
  await userEvent.click(container as Element);
};

/** Ob der Dialog den ganzen Bildschirm füllt. */
const isFullScreen = () =>
  screen.getByRole("dialog").classList.contains(dialogClasses.paperFullScreen);

/* ===================================================================
// ======================== Tests ====================================
// =================================================================== */

beforeAll(() => {
  installOverlayHistory();
});

beforeEach(() => {
  window.history.pushState({idx: 1}, "", "/before");
  window.history.pushState({idx: 2}, "", "/page");
});

afterEach(async () => {
  resetViewportWidth();
  await settleHistory();
});

describe("ResponsiveDialog: Darstellung", () => {
  test("füllt auf dem Handy den Bildschirm", () => {
    mockViewportWidth(390);
    renderDialog();

    expect(isFullScreen()).toBe(true);
  });

  test("bleibt ab 600 px ein Fenster", () => {
    mockViewportWidth(600);
    renderDialog();

    expect(isFullScreen()).toBe(false);
  });

  test("bleibt mit mobileLayout «window» auch auf dem Handy ein Fenster", () => {
    mockViewportWidth(390);
    renderDialog({mobileLayout: "window"});

    expect(isFullScreen()).toBe(false);
  });

  test("behält die Eingaben, wenn das Handy gedreht wird", async () => {
    mockViewportWidth(390);
    renderDialog();
    await userEvent.type(screen.getByLabelText("Name"), "Küche");

    act(() => mockViewportWidth(844));

    expect(isFullScreen()).toBe(false);
    expect(screen.getByLabelText("Name")).toHaveValue("Küche");
  });

  test("heisst für Screenreader wie sein Titel", () => {
    renderDialog();

    expect(screen.getByRole("dialog", {name: "Budget"})).toBeInTheDocument();
  });

  test("reicht die übrigen Props an den MUI-Dialog weiter", () => {
    // So wird ein Dialog zum Formular, das Enter absendet
    renderDialog({
      maxWidth: "xs",
      slotProps: {paper: {component: "form"} as object},
    });

    const dialog = screen.getByRole("dialog");
    expect(dialog.tagName).toBe("FORM");
    expect(dialog).toHaveClass(dialogClasses.paperWidthXs);
  });
});

describe("ResponsiveDialog: Schliessen", () => {
  test.each([
    {closeOn: undefined, onEscape: 1, onBackdrop: 1},
    {closeOn: "escapeAndBackdrop", onEscape: 1, onBackdrop: 1},
    {closeOn: "escape", onEscape: 1, onBackdrop: 0},
    {closeOn: "buttonsOnly", onEscape: 0, onBackdrop: 0},
  ] as const)(
    "closeOn $closeOn: Esc schliesst $onEscape-mal, Klick daneben $onBackdrop-mal",
    async ({closeOn, onEscape, onBackdrop}) => {
      const {onClose} = renderDialog({closeOn});

      await userEvent.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledTimes(onEscape);

      onClose.mockClear();
      await clickBackdrop();
      expect(onClose).toHaveBeenCalledTimes(onBackdrop);
    },
  );

  test.each(["escapeAndBackdrop", "escape", "buttonsOnly"] as const)(
    "closeOn %s: Zurück schliesst immer, die Seite bleibt",
    async (closeOn) => {
      const {onClose} = renderDialog({closeOn});
      await settleHistory();

      await pressBack();

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(window.location.pathname).toBe("/page");
    },
  );

  test("Zurück schliesst auch am Desktop", async () => {
    mockViewportWidth(1440);
    const {onClose} = renderDialog();
    await settleHistory();

    await pressBack();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("onClose erhält keine Argumente", async () => {
    // Aufrufer geben hier oft eine Funktion mit optionalem Parameter an
    const {onClose} = renderDialog();
    await settleHistory();

    await userEvent.keyboard("{Escape}");
    await clickBackdrop();
    await pressBack();

    expect(onClose.mock.calls).toEqual([[], [], []]);
  });

  test("geschlossen gehört Zurück der Seite", async () => {
    const {onClose} = renderDialog({open: false});
    await settleHistory();

    await pressBack();

    expect(onClose).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/before");
  });
});

describe("ResponsiveDialog: isCloseBlocked", () => {
  test("Zurück, Esc und Klick daneben tun nichts", async () => {
    const {onClose} = renderDialog({isCloseBlocked: true});
    await settleHistory();

    await userEvent.keyboard("{Escape}");
    await clickBackdrop();
    await pressBack();
    await pressBack();

    expect(onClose).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/page");
  });

  test("danach schliesst Zurück wieder", async () => {
    const {onClose, rerenderDialog} = renderDialog({isCloseBlocked: true});
    await settleHistory();
    await pressBack();

    rerenderDialog({isCloseBlocked: false});
    await pressBack();

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("ResponsiveDialog: übereinander", () => {
  const StackedDialogs = () => {
    const [isLowerOpen, setIsLowerOpen] = useState(true);
    const [isUpperOpen, setIsUpperOpen] = useState(false);
    return (
      <>
        <ResponsiveDialog
          open={isLowerOpen}
          onClose={() => setIsLowerOpen(false)}
        >
          <DialogTitle>Unten</DialogTitle>
          <button onClick={() => setIsUpperOpen(true)}>Weiter</button>
        </ResponsiveDialog>
        <ResponsiveDialog
          open={isUpperOpen}
          onClose={() => setIsUpperOpen(false)}
        >
          <DialogTitle>Oben</DialogTitle>
        </ResponsiveDialog>
      </>
    );
  };

  test("Zurück schliesst einen Dialog nach dem anderen", async () => {
    render(<StackedDialogs />);
    await userEvent.click(screen.getByRole("button", {name: "Weiter"}));
    await settleHistory();
    expect(screen.getByRole("dialog", {name: "Oben"})).toBeInTheDocument();

    await pressBack();
    expect(
      await screen.findByRole("dialog", {name: "Unten"}),
    ).toBeInTheDocument();

    await pressBack();
    expect(window.location.pathname).toBe("/page");

    await pressBack();
    expect(window.location.pathname).toBe("/before");
  });
});
