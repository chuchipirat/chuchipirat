/**
 * Unit-Tests für EventCompletionDonation (Spendenabschnitt nach dem Erstellen
 * eines Anlasses).
 */
// Polyfill für jsdom (react-router benötigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(globalThis, {TextEncoder, TextDecoder});

import {fireEvent, render, screen} from "@testing-library/react";

vi.mock("../../Session/authUserContext", () => ({
  useAuthUser: () => ({uid: "user-1"}),
}));

vi.mock("../useDonationGoalData", () => ({
  useDonationGoalData: () => ({sections: [], stats: null, isLoading: false}),
}));

import {EventCompletionDonation} from "../EventCompletionDonation";
import * as TEXT from "../../../constants/text";

describe("EventCompletionDonation", () => {
  test("eigener Betrag öffnet auf dem Handy die Zahlentastatur", () => {
    render(
      <EventCompletionDonation
        eventName="Sommeranlass"
        returnPath="/event/event-1"
        onSkip={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {name: TEXT.DONATION_CUSTOM_AMOUNT}),
    );

    expect(
      screen.getByPlaceholderText(TEXT.DONATION_CUSTOM_PLACEHOLDER),
    ).toHaveAttribute("inputmode", "decimal");
  });
});
