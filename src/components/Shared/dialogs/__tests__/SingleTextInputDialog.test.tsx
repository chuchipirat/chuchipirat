/**
 * Tests für den vorbelegten Text im Texteingabe-Dialog. Er wird wie in der App
 * über den Kontext geöffnet, weil dieser den Dialog ein- und aushängt.
 */
import React from "react";
import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {CustomDialog} from "../../customDialog";
import {
  CustomDialogContextProvider,
  DialogType,
  useCustomDialog,
} from "../../customDialogContext";

/* ===================================================================
// ======================== Test-Helfer ==============================
// =================================================================== */

/**
 * Fragt nacheinander nach mehreren Texten, jeder mit eigenem Vorschlag.
 *
 * @param initialValues Vorschläge in der Reihenfolge der Dialoge.
 * @param onAnswer Erhält jede Antwort.
 */
const AskForTextsButton = ({
  initialValues,
  onAnswer,
}: {
  initialValues: string[];
  onAnswer: (answer: unknown) => void;
}) => {
  const {customDialog} = useCustomDialog();
  const askForTexts = async () => {
    for (const initialValue of initialValues) {
      onAnswer(
        await customDialog({
          dialogType: DialogType.SingleTextInput,
          title: "Mahlzeit",
          singleTextInputProperties: {initialValue, textInputLabel: "Name"},
        }),
      );
    }
  };
  return <button onClick={askForTexts}>Öffnen</button>;
};

/**
 * Rendert den Helfer und öffnet den ersten Dialog.
 *
 * @param initialValues Vorschläge in der Reihenfolge der Dialoge.
 * @returns Mock, der die Antworten erhält.
 */
const openTextDialogs = async (initialValues: string[]) => {
  const onAnswer = vi.fn();
  render(
    <CustomDialogContextProvider>
      <>
        <AskForTextsButton initialValues={initialValues} onAnswer={onAnswer} />
        <CustomDialog />
      </>
    </CustomDialogContextProvider>,
  );
  await userEvent.click(screen.getByRole("button", {name: "Öffnen"}));
  return onAnswer;
};

/* ===================================================================
// ======================== Tests ====================================
// =================================================================== */

describe("SingleTextInputDialog: vorbelegter Text", () => {
  test("zeigt den Vorschlag und gibt ihn beim Bestätigen zurück", async () => {
    const onAnswer = await openTextDialogs(["Zmorge"]);

    expect(screen.getByLabelText("Name")).toHaveValue("Zmorge");
    await userEvent.click(screen.getByRole("button", {name: "OK"}));

    expect(onAnswer).toHaveBeenCalledWith({valid: true, input: "Zmorge"});
  });

  test("zwei Dialoge direkt nacheinander zeigen je ihren Vorschlag", async () => {
    await openTextDialogs(["Zmorge", "Znacht"]);
    await userEvent.type(screen.getByLabelText("Name"), " spät");

    await userEvent.click(screen.getByRole("button", {name: "OK"}));

    expect(await screen.findByLabelText("Name")).toHaveValue("Znacht");
  });

  test("ohne Vorschlag ist das Feld leer und Bestätigen gesperrt", async () => {
    await openTextDialogs([""]);

    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(screen.getByRole("button", {name: "OK"})).toBeDisabled();
  });
});
