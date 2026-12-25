// Polyfill für jsdom (react-router benötigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen} from "@testing-library/react";
import {MemoryRouter} from "react-router";

import {AuthServiceHandlerPage} from "../authServiceHandler";
import * as TEXT from "../../../constants/text";

/** Mock: Utils — Standardwerte für Testumgebung */
vi.mock("../../Shared/utils.class", () => ({
  Utils: {
    isTestEnvironment: vi.fn(() => false),
    isDevEnvironment: vi.fn(() => true),
    isProductionEnvironment: vi.fn(() => false),
    getEnvironment: vi.fn(() => "DEV"),
    isUrl: vi.fn(() => false),
    getDomain: vi.fn(() => ""),
    sortArray: vi.fn(({array}: {array: unknown[]}) => array),
    generateUid: vi.fn(() => "mock-uid"),
  },
}));

/**
 * Mock: VerifyEmail — wird als einfaches div mit data-testid gerendert,
 * um die Kind-Komponente isoliert zu testen.
 */
vi.mock("../verifyEmail", () => ({
  VerifyEmailPage: () => <div data-testid="verify-email" />,
}));

/**
 * Mock: ResetPassword — vereinfachtes div für die Passwort-Zurücksetzen-Ansicht.
 */
vi.mock("../resetPassword", () => ({
  ResetPasswordPage: () => <div data-testid="reset-password" />,
}));

/**
 * Mock: ConfirmEmailChange — vereinfachtes div für die E-Mail-Änderungsbestätigung.
 */
vi.mock("../confirmEmailChange", () => ({
  ConfirmEmailChangePage: () => <div data-testid="confirm-email-change" />,
}));

/** Mock: PageTitle — vereinfacht für Tests */
vi.mock("../../Shared/pageTitle", () => ({
  PageTitle: ({subTitle}: {subTitle?: string}) => (
    <div data-testid="page-title">{subTitle}</div>
  ),
}));

/** Mock: useCustomStyles — leere Styles */
vi.mock("../../../constants/styles", () => ({
  useCustomStyles: vi.fn(() => ({container: {}})),
}));

/**
 * Rendert die AuthServiceHandlerPage mit MemoryRouter und der gegebenen URL.
 *
 * @param url - Die initiale URL, die im MemoryRouter gesetzt wird (inkl. search/hash).
 */
const renderWithUrl = (url: string) => {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <AuthServiceHandlerPage />
    </MemoryRouter>,
  );
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("AuthServiceHandlerPage", () => {
  describe("Supabase Implicit Flow (Hash-Fragment)", () => {
    test("Hash #type=recovery rendert ResetPassword", () => {
      renderWithUrl("/action#type=recovery");

      expect(screen.getByTestId("reset-password")).toBeInTheDocument();
      // Andere Komponenten dürfen nicht angezeigt werden
      expect(screen.queryByTestId("verify-email")).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("confirm-email-change"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE_TITLE),
      ).not.toBeInTheDocument();
    });

    test("Hash #type=signup rendert VerifyEmail", () => {
      renderWithUrl("/action#type=signup");

      expect(screen.getByTestId("verify-email")).toBeInTheDocument();
      expect(screen.queryByTestId("reset-password")).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("confirm-email-change"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE_TITLE),
      ).not.toBeInTheDocument();
    });

    test("Hash #type=email_change rendert ConfirmEmailChange", () => {
      renderWithUrl("/action#type=email_change");

      expect(screen.getByTestId("confirm-email-change")).toBeInTheDocument();
      expect(screen.queryByTestId("verify-email")).not.toBeInTheDocument();
      expect(screen.queryByTestId("reset-password")).not.toBeInTheDocument();
      expect(
        screen.queryByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE_TITLE),
      ).not.toBeInTheDocument();
    });
  });

  describe("Supabase PKCE Flow (Query-Parameter mit code)", () => {
    test("Query ?code=abc123 rendert VerifyEmail", () => {
      renderWithUrl("/action?code=abc123");

      expect(screen.getByTestId("verify-email")).toBeInTheDocument();
      expect(screen.queryByTestId("reset-password")).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("confirm-email-change"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE_TITLE),
      ).not.toBeInTheDocument();
    });

    test("Query ?code=abc123&type=email_change rendert ConfirmEmailChange", () => {
      renderWithUrl("/action?code=abc123&type=email_change");

      expect(screen.getByTestId("confirm-email-change")).toBeInTheDocument();
      expect(screen.queryByTestId("verify-email")).not.toBeInTheDocument();
      expect(screen.queryByTestId("reset-password")).not.toBeInTheDocument();
      expect(
        screen.queryByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE_TITLE),
      ).not.toBeInTheDocument();
    });
  });

  describe("Alte Firebase-Query-Parameter (mode/oobCode) werden nicht mehr erkannt", () => {
    test("Query ?mode=resetPassword&oobCode=abc zeigt generische Fehlermeldung", () => {
      renderWithUrl("/action?mode=resetPassword&oobCode=abc");

      expect(screen.queryByTestId("reset-password")).not.toBeInTheDocument();
      expect(screen.queryByTestId("verify-email")).not.toBeInTheDocument();
      expect(
        screen.getByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE_TITLE),
      ).toBeInTheDocument();
    });
  });

  describe("Fehlende oder unbekannte Parameter", () => {
    test("Keine Parameter zeigt generische Fehlermeldung", () => {
      renderWithUrl("/action");

      expect(
        screen.getByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE_TITLE),
      ).toBeInTheDocument();
      expect(
        screen.getByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE),
      ).toBeInTheDocument();
      // Keine Auth-Komponente darf angezeigt werden
      expect(screen.queryByTestId("verify-email")).not.toBeInTheDocument();
      expect(screen.queryByTestId("reset-password")).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("confirm-email-change"),
      ).not.toBeInTheDocument();
      expect(screen.queryByTestId("recover-email")).not.toBeInTheDocument();
    });

    test("Unbekannter Hash-Typ zeigt generische Fehlermeldung", () => {
      renderWithUrl("/action#type=unknown_type");

      expect(
        screen.getByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE_TITLE),
      ).toBeInTheDocument();
      expect(
        screen.getByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE),
      ).toBeInTheDocument();
    });
  });

  describe("Abgelaufene oder ungültige Links", () => {
    test("Query ?error=access_denied zeigt Expired-Link-Meldung", () => {
      renderWithUrl(
        "/action?error=access_denied&error_description=Email+link+is+invalid+or+has+expired&error_code=otp_expired",
      );

      expect(
        screen.getByText(TEXT.AUTH_SERVICE_HANDLER_EXPIRED_LINK_TITLE),
      ).toBeInTheDocument();
      expect(
        screen.getByText(TEXT.AUTH_SERVICE_HANDLER_EXPIRED_LINK_TEXT),
      ).toBeInTheDocument();
      // Keine Auth-Komponente darf angezeigt werden
      expect(screen.queryByTestId("verify-email")).not.toBeInTheDocument();
      expect(screen.queryByTestId("reset-password")).not.toBeInTheDocument();
    });

    test("Hash #error=access_denied zeigt Expired-Link-Meldung", () => {
      renderWithUrl(
        "/action#error=access_denied&error_description=Email+link+is+invalid+or+has+expired",
      );

      expect(
        screen.getByText(TEXT.AUTH_SERVICE_HANDLER_EXPIRED_LINK_TITLE),
      ).toBeInTheDocument();
      expect(
        screen.getByText(TEXT.AUTH_SERVICE_HANDLER_EXPIRED_LINK_TEXT),
      ).toBeInTheDocument();
    });

    test("Expired-Link zeigt NICHT die generische Fehlermeldung", () => {
      renderWithUrl(
        "/action?error=access_denied&error_description=Email+link+is+invalid+or+has+expired",
      );

      expect(
        screen.queryByText(TEXT.AUTH_SERVICE_HANDLER_NO_MODE_TITLE),
      ).not.toBeInTheDocument();
    });
  });
});
