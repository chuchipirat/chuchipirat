// Polyfill fuer jsdom (react-router benoetigt TextEncoder/TextDecoder)
import type {Mock} from "vitest";
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen} from "@testing-library/react";
/* ===================================================================
// ======================== Mock-Setup ================================
// =================================================================== */

/**
 * Mock fuer AuthorizationGuard — rendert standardmaessig die Kinder durch.
 * Kann in einzelnen Tests ueberschrieben werden.
 */
vi.mock("../authUserContext", () => ({
  AuthorizationGuard: vi.fn(
    ({children}: {children: React.ReactNode}) => <>{children}</>,
  ),
}));

/**
 * Mock fuer EmailVerificationGuard — rendert standardmaessig die Kinder durch.
 */
vi.mock("../emailVerificationGuard", () => ({
  EmailVerificationGuard: vi.fn(
    ({children}: {children: React.ReactNode}) => <>{children}</>,
  ),
}));

/* ===================================================================
// ======================== Import nach Mocks =========================
// =================================================================== */
import {GuardedRoute} from "../GuardedRoute";
import {AuthorizationGuard} from "../authUserContext";

/* ===================================================================
// ======================== Tests =====================================
// =================================================================== */

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GuardedRoute", () => {
  /**
   * Wenn beide Guards (AuthorizationGuard und EmailVerificationGuard) die
   * Kinder durchlassen, sollen die geschuetzten Inhalte gerendert werden.
   */
  test("Rendert Kinder wenn beide Guards durchlassen", () => {
    const alwaysAllowCondition = () => true;

    render(
      <GuardedRoute condition={alwaysAllowCondition}>
        <div>Geschuetzter Inhalt</div>
      </GuardedRoute>,
    );

    expect(screen.getByText("Geschuetzter Inhalt")).toBeInTheDocument();
  });

  /**
   * Wenn AuthorizationGuard die Kinder blockiert (null zurueckgibt),
   * duerfen die geschuetzten Inhalte nicht sichtbar sein.
   */
  test("Blockiert Kinder wenn AuthorizationGuard blockiert", () => {
    // AuthorizationGuard so ueberschreiben, dass er nichts rendert
    (AuthorizationGuard as Mock).mockImplementation(() => null);

    const alwaysAllowCondition = () => true;

    render(
      <GuardedRoute condition={alwaysAllowCondition}>
        <div>Geschuetzter Inhalt</div>
      </GuardedRoute>,
    );

    expect(
      screen.queryByText("Geschuetzter Inhalt"),
    ).not.toBeInTheDocument();
  });
});
