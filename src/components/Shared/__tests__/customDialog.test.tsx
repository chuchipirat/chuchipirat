import React from "react";
import {render, screen, within} from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";

import {CustomDialog} from "../customDialog";
import {
  CustomDialogContextProvider,
  DialogType,
  useCustomDialog,
} from "../customDialogContext";

/* ===================================================================
// ======================== Test-Helfer ==============================
// =================================================================== */

/**
 * Öffnet per Klick einen Bestätigungsdialog mit nur einem Button.
 *
 * @param onAnswer - Erhält die Antwort des Dialogs.
 */
const OpenDialogButton = ({
  onAnswer,
}: {
  onAnswer: (answer: unknown) => void;
}) => {
  const {customDialog} = useCustomDialog();
  const openDialog = async () => {
    onAnswer(
      await customDialog({
        dialogType: DialogType.Confirm,
        title: "«Zimt» wird noch verwendet",
        text: "Erst zusammenführen.",
        buttonTextConfirm: "Schliessen",
        hideCancel: true,
      }),
    );
  };
  return <button onClick={openDialog}>Öffnen</button>;
};

/* ===================================================================
// ======================== Tests ====================================
// =================================================================== */

describe("customDialog", () => {
  test("reicht hideCancel an den Bestätigungsdialog weiter", async () => {
    const onAnswer = jest.fn();
    render(
      <CustomDialogContextProvider>
        <React.Fragment>
          <OpenDialogButton onAnswer={onAnswer} />
          <CustomDialog />
        </React.Fragment>
      </CustomDialogContextProvider>,
    );

    await userEvent.click(screen.getByRole("button", {name: "Öffnen"}));
    const dialog = screen.getByRole("dialog");

    expect(within(dialog).getAllByRole("button")).toHaveLength(1);
    await userEvent.click(
      within(dialog).getByRole("button", {name: "Schliessen"}),
    );
    expect(onAnswer).toHaveBeenCalledWith(true);
  });
});
