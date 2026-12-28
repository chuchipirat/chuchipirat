/**
 * Tests für «Zurück» in den vier gemeinsamen Dialogen: Es wirkt wie
 * «Abbrechen», damit kein Aufrufer auf eine Antwort wartet, die nie kommt.
 */
import React from "react";
import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {dialogClasses} from "@mui/material/Dialog";

import {
  pressBack,
  settleHistory,
} from "../../../test/__mocks__/browserHistory.mock";
import {
  mockViewportWidth,
  resetViewportWidth,
} from "../../../test/__mocks__/viewport.mock";
import {installOverlayHistory} from "../../Navigation/overlayHistory";
import {CustomDialog} from "../customDialog";
import {
  CustomDialogContextProvider,
  DialogType,
  useCustomDialog,
} from "../customDialogContext";

/* ===================================================================
// ======================== Test-Helfer ==============================
// =================================================================== */

type DialogOptions = Parameters<
  ReturnType<typeof useCustomDialog>["customDialog"]
>[0];

/** Ein Beispiel pro Dialogart. `closesOnEscape`/`closesOnBackdrop`: Verhalten am Desktop. */
const DIALOGS: Array<{
  name: string;
  options: DialogOptions;
  cancelAnswer: unknown;
  closesOnEscape: boolean;
  closesOnBackdrop: boolean;
}> = [
  {
    name: "Bestätigung",
    options: {
      dialogType: DialogType.Confirm,
      title: "Titel des Dialogs",
      text: "Wirklich?",
    },
    cancelAnswer: false,
    closesOnEscape: true,
    closesOnBackdrop: false,
  },
  {
    name: "Bestätigung mit Eingabe",
    options: {
      dialogType: DialogType.ConfirmSecure,
      title: "Titel des Dialogs",
      text: "Bitte tippe",
      deletionDialogProperties: {confirmationString: "Zimt"},
    },
    cancelAnswer: false,
    closesOnEscape: true,
    closesOnBackdrop: true,
  },
  {
    name: "Auswahl",
    options: {
      dialogType: DialogType.SelectOptions,
      title: "Titel des Dialogs",
      text: "Was tun?",
      options: [{key: "keep", text: "Behalten"}],
    },
    cancelAnswer: false,
    closesOnEscape: true,
    closesOnBackdrop: true,
  },
  {
    name: "Texteingabe",
    options: {
      dialogType: DialogType.SingleTextInput,
      title: "Titel des Dialogs",
      text: "Name",
      singleTextInputProperties: {initialValue: "", textInputLabel: "Name"},
    },
    cancelAnswer: {valid: false, input: ""},
    closesOnEscape: false,
    closesOnBackdrop: false,
  },
];

const OpenDialogButton = ({
  options,
  onAnswer,
}: {
  options: DialogOptions;
  onAnswer: (answer: unknown) => void;
}) => {
  const {customDialog} = useCustomDialog();
  return (
    <button onClick={async () => onAnswer(await customDialog(options))}>
      Öffnen
    </button>
  );
};

/**
 * Rendert den Dialog über den Kontext und öffnet ihn.
 *
 * @param options Optionen für `customDialog`.
 * @returns Mock, der die Antwort des Dialogs erhält.
 */
const openCustomDialog = async (options: DialogOptions) => {
  const onAnswer = vi.fn();
  render(
    <CustomDialogContextProvider>
      <>
        <OpenDialogButton options={options} onAnswer={onAnswer} />
        <CustomDialog />
      </>
    </CustomDialogContextProvider>,
  );
  await userEvent.click(screen.getByRole("button", {name: "Öffnen"}));
  await settleHistory();
  return onAnswer;
};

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

describe.each(DIALOGS)(
  "customDialog «$name»",
  ({options, cancelAnswer, closesOnEscape, closesOnBackdrop}) => {
    test("Zurück antwortet wie «Abbrechen», die Seite bleibt", async () => {
      const onAnswer = await openCustomDialog(options);

      await pressBack();

      expect(onAnswer.mock.calls).toEqual([[cancelAnswer]]);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(window.location.pathname).toBe("/page");
    });

    test("nach «Abbrechen» verlässt ein Zurück die Seite", async () => {
      const onAnswer = await openCustomDialog(options);
      await userEvent.click(screen.getByRole("button", {name: "Abbrechen"}));
      await settleHistory();

      await pressBack();

      expect(onAnswer.mock.calls).toEqual([[cancelAnswer]]);
      expect(window.location.pathname).toBe("/before");
    });

    test("bleibt auf dem Handy ein kleines Fenster", async () => {
      mockViewportWidth(390);
      await openCustomDialog(options);

      expect(screen.getByRole("dialog")).not.toHaveClass(
        dialogClasses.paperFullScreen,
      );
    });

    test("heisst für Screenreader wie sein Titel", async () => {
      await openCustomDialog(options);

      expect(
        screen.getByRole("dialog", {name: /^Titel des Dialogs/}),
      ).toBeInTheDocument();
    });

    test("Esc und Klick daneben wirken wie bisher", async () => {
      const onAnswer = await openCustomDialog(options);

      const container = document.querySelector(`.${dialogClasses.container}`);
      await userEvent.click(container as Element);
      expect(onAnswer).toHaveBeenCalledTimes(closesOnBackdrop ? 1 : 0);

      if (closesOnBackdrop) {
        await userEvent.click(screen.getByRole("button", {name: "Öffnen"}));
        onAnswer.mockClear();
      }
      await userEvent.keyboard("{Escape}");
      expect(onAnswer).toHaveBeenCalledTimes(closesOnEscape ? 1 : 0);
    });
  },
);
