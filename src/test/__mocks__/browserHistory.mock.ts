/**
 * Bedient den Browserverlauf in Tests. jsdom bewegt sich wie ein echter
 * Browser erst verzögert, darum warten alle Helfer, bis der Verlauf ruht.
 */
import {act} from "@testing-library/react";

/** Reicht für mehrere verzögerte Schritte nacheinander (Schliessen, Abgleich, Zurück). */
const SETTLE_TIME_MS = 40;

/**
 * Wartet, bis alle verzögerten Bewegungen im Verlauf abgeschlossen sind.
 *
 * @returns Promise, das danach aufgelöst wird.
 */
export const settleHistory = (): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_TIME_MS));
  });

/**
 * Drückt im Browser «Zurück», auf Wunsch über mehrere Einträge.
 *
 * @param steps Anzahl Einträge.
 * @example
 * await pressBack();
 * expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
 */
export const pressBack = async (steps = 1): Promise<void> => {
  window.history.go(-steps);
  await settleHistory();
};

/** Drückt im Browser «Vorwärts». */
export const pressForward = async (): Promise<void> => {
  window.history.forward();
  await settleHistory();
};
