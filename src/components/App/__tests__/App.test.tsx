// Polyfill für jsdom (react-router benötigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import {SessionStorageHandler} from "../../Shared/sessionStorageHandler.class";

/** Mock: Utils — Standardwerte für Testumgebung */
vi.mock("../../Shared/utils.class", () => ({
  Utils: {
    isTestEnvironment: vi.fn(() => false),
    isDevEnvironment: vi.fn(() => true),
    isProductionEnvironment: vi.fn(() => false),
    getEnvironment: vi.fn(() => 2),
    isUrl: vi.fn(() => false),
    getDomain: vi.fn(() => ""),
    sortArray: vi.fn(({array}: {array: unknown[]}) => array),
    generateUid: vi.fn(() => "mock-uid"),
  },
  Environment: {
    development: 0,
    test: 1,
    production: 2,
  },
}));

// Mocks müssen vor dem Import der Komponente definiert werden
vi.mock("../../Navigation/navigation", () => ({
  Navigation: () => <div>Navigation</div>,
}));
vi.mock("../../Navigation/scrollToTop", () => ({
  ScrollToTop: () => null,
}));
vi.mock("../../../constants/styles", () => ({
  useCustomStyles: vi.fn(() => ({fabBottom: {}})),
}));
vi.mock("../../Shared/fallbackLoading", () => ({
  FallbackLoading: () => <div>Loading...</div>,
}));
vi.mock("../../Shared/customDialog", () => ({
  CustomDialog: () => null,
}));
vi.mock("../AppRoutes", () => ({
  AppRoutes: () => <div>Routes</div>,
}));
vi.mock("../AppLayout", () => ({
  ConditionalGoBackFab: () => null,
  ConditionalFeedbackFab: () => null,
  ConditionalFooter: () => null,
}));
vi.mock("@sentry/react", () => ({
  feedbackIntegration: () => ({attachTo: vi.fn()}),
}));
vi.mock("../../Shared/sessionStorageHandler.class", () => ({
  SessionStorageHandler: {
    clearAll: vi.fn(),
  },
}));
vi.mock("../../../constants/text", () => ({
  FEEDBACK: {
    title: "Feedback",
    submitButton: "Senden",
    cancelButton: "Abbrechen",
    addScreenshotButton: "Screenshot",
    removeScreenshotButton: "Entfernen",
    namePlaceholder: "Name",
    emailPlaceholder: "E-Mail",
    messageLabel: "Nachricht",
    messagePlaceholder: "Beschreibe...",
    successMessage: "Danke!",
    isRequired: "Pflichtfeld",
  },
}));

import React from "react";
import {render, screen} from "@testing-library/react";
import {App} from "../App";

describe("App", () => {
  test("rendert ohne Absturz (Smoke-Test)", () => {
    render(<App />);
    expect(screen.getByText("Navigation")).toBeInTheDocument();
    expect(screen.getByText("Routes")).toBeInTheDocument();
  });

  test("registriert beforeunload Event-Listener beim Mount", () => {
    const addSpy = vi.spyOn(window, "addEventListener");
    render(<App />);

    expect(addSpy).toHaveBeenCalledWith(
      "beforeunload",
      expect.any(Function)
    );
    addSpy.mockRestore();
  });

  test("entfernt beforeunload Listener beim Unmount", () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const {unmount} = render(<App />);

    unmount();

    expect(removeSpy).toHaveBeenCalledWith(
      "beforeunload",
      expect.any(Function)
    );
    removeSpy.mockRestore();
  });

  test("ruft SessionStorageHandler.clearAll beim beforeunload auf", () => {
    render(<App />);

    // beforeunload-Event simulieren
    window.dispatchEvent(new Event("beforeunload"));

    expect(SessionStorageHandler.clearAll).toHaveBeenCalled();
  });
});
