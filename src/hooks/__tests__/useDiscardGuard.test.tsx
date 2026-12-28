/**
 * Tests für useDiscardGuard: Fragt vor dem Schliessen nach, wenn Eingaben
 * verloren gingen. Geprüft mit den echten Dialogen und dem echten Verlauf.
 */
import React, {useState} from "react";
import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DialogTitle from "@mui/material/DialogTitle";

import {CustomDialog} from "../../components/Shared/customDialog";
import {CustomDialogContextProvider} from "../../components/Shared/customDialogContext";
import {ResponsiveDialog} from "../../components/Shared/dialogs/responsiveDialog";
import {installOverlayHistory} from "../../components/Navigation/overlayHistory";
import * as TEXT from "../../constants/text";
import {
  pressBack,
  settleHistory,
} from "../../test/__mocks__/browserHistory.mock";
import {useDiscardGuard} from "../useDiscardGuard";

/* ===================================================================
// ======================== Test-Helfer ==============================
// =================================================================== */

/**
 * Kleines Formular in einem Dialog. Geändert ist es, sobald das Feld nicht
 * mehr den Startwert enthält.
 *
 * @param onClose Wird zusätzlich zum Schliessen aufgerufen.
 */
const FormDialog = ({onClose}: {onClose: () => void}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [name, setName] = useState("Küche");
  const {requestClose} = useDiscardGuard({
    hasUnsavedChanges: name !== "Küche",
    onClose: () => {
      setIsOpen(false);
      onClose();
    },
  });
  return (
    <ResponsiveDialog open={isOpen} onClose={requestClose}>
      <DialogTitle>Formular</DialogTitle>
      <input
        aria-label="Name"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <button onClick={requestClose}>Abbrechen</button>
      <button
        onClick={() => {
          requestClose();
          requestClose();
        }}
      >
        Doppelt
      </button>
    </ResponsiveDialog>
  );
};

/**
 * Rendert das Formular mit dem gemeinsamen Dialog.
 *
 * @returns Mock, der beim Schliessen des Formulars aufgerufen wird.
 */
const renderForm = async () => {
  const onClose = vi.fn();
  render(
    <CustomDialogContextProvider>
      <>
        <FormDialog onClose={onClose} />
        <CustomDialog />
      </>
    </CustomDialogContextProvider>,
  );
  await settleHistory();
  return onClose;
};

const changeName = () => userEvent.type(screen.getByLabelText("Name"), "!");

const clickButton = async (name: string) => {
  await userEvent.click(screen.getByRole("button", {name}));
  await settleHistory();
};

/** Die Frage, falls sie offen ist. */
const queryQuestion = () =>
  screen.queryByRole("dialog", {name: TEXT.UNSAVED_CHANGES});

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
  await settleHistory();
});

describe("useDiscardGuard: ohne Änderungen", () => {
  test("schliesst sofort, ohne zu fragen", async () => {
    const onClose = await renderForm();

    await clickButton("Abbrechen");

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(queryQuestion()).not.toBeInTheDocument();
  });

  test("fragt nicht, wenn die Änderung zurückgenommen wurde", async () => {
    const onClose = await renderForm();
    await changeName();
    await userEvent.type(screen.getByLabelText("Name"), "{Backspace}");

    await clickButton("Abbrechen");

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(queryQuestion()).not.toBeInTheDocument();
  });
});

describe("useDiscardGuard: mit Änderungen", () => {
  test.each([
    {way: "Abbrechen", close: () => clickButton("Abbrechen")},
    {way: "Zurück", close: () => pressBack()},
    {way: "Esc", close: () => userEvent.keyboard("{Escape}")},
  ])("$way fragt zuerst und schliesst noch nicht", async ({close}) => {
    const onClose = await renderForm();
    await changeName();

    await close();

    expect(queryQuestion()).toBeInTheDocument();
    expect(screen.getByText(TEXT.CONFIRM_CHANGES_ARE_LOST)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/page");
  });

  test("«Verwerfen» schliesst, danach verlässt ein Zurück die Seite", async () => {
    const onClose = await renderForm();
    await changeName();
    await pressBack();

    await clickButton(TEXT.BUTTON_DISCARD);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(queryQuestion()).not.toBeInTheDocument();

    await pressBack();
    expect(window.location.pathname).toBe("/before");
  });

  test("«Weiter bearbeiten» behält die Eingaben", async () => {
    const onClose = await renderForm();
    await changeName();
    await pressBack();

    await clickButton(TEXT.BUTTON_KEEP_EDITING);

    expect(queryQuestion()).not.toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Küche!");
    expect(onClose).not.toHaveBeenCalled();
  });

  test("Zurück während der Frage schliesst nur die Frage, danach fragt es wieder", async () => {
    const onClose = await renderForm();
    await changeName();
    await pressBack();

    await pressBack();
    expect(queryQuestion()).not.toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Küche!");

    await pressBack();
    expect(queryQuestion()).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/page");
  });

  test("Enter direkt nach der Frage verwirft nichts", async () => {
    const onClose = await renderForm();
    await changeName();
    await pressBack();

    await userEvent.keyboard("{Enter}");
    await settleHistory();

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Name")).toHaveValue("Küche!");
  });

  test("zwei Aufrufe nacheinander schliessen nur einmal", async () => {
    const onClose = await renderForm();
    await changeName();

    await clickButton("Doppelt");
    await clickButton(TEXT.BUTTON_DISCARD);

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
