// Polyfill fuer jsdom (react-router benoetigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen, waitFor} from "@testing-library/react";
import {MemoryRouter} from "react-router";

import {DatabaseContext} from "../../Database/DatabaseContext";
import {DatabaseService} from "../../Database/DatabaseService";

/* ===================================================================
// ======================== Mock-Setup ================================
// =================================================================== */

/** Mock-Funktion fuer useNavigate — wird in AuthorizationGuard-Tests verwendet */
const mockNavigate = vi.fn();
vi.mock("react-router", async () => {
  const actual =
    await vi.importActual<typeof import("react-router")>("react-router");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

/** Mock: Sentry — wird fuer die Fehlerbehandlung verwendet */
vi.mock("@sentry/react", () => ({
  captureException: vi.fn(),
}));

/** Mock: ImageRepository — wird von diversen Komponenten indirekt benoetigt */
vi.mock("../../../constants/imageRepository", () => ({
  ImageRepository: {
    getEnvironmentRelatedPicture: () => ({
      SIGN_IN_HEADER: "test-image.png",
    }),
  },
}));

/** Mock-DatabaseService mit minimaler Auth-API */
const mockGetSession = vi.fn();
const mockSignOut = vi.fn().mockResolvedValue(undefined);
const mockDatabase = {
  auth: {
    getSession: mockGetSession,
    onAuthStateChange: vi.fn(),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: mockSignOut,
    resetPassword: vi.fn(),
    updatePassword: vi.fn(),
    getUser: vi.fn(),
    resendConfirmationEmail: vi.fn(),
  },
  users: {},
} as unknown as DatabaseService;

/* ===================================================================
// ======================== Import nach Mocks =========================
// =================================================================== */
import {
  AuthUserContext,
  AuthUserProvider,
  useAuthUser,
  AuthorizationGuard,
  isValidCachedAuthUser,
} from "../authUserContext";
import {GlobalSettingsContext} from "../globalSettingsContext";
import AuthUser from "../../Session/authUser.class";
import {Role} from "../../../constants/roles";
import * as Sentry from "@sentry/react";
import type {AuthChangeEvent, Session} from "@supabase/supabase-js";

/* ===================================================================
// ======================== Hilfs-Funktionen ==========================
// =================================================================== */

/**
 * Erstellt ein AuthUser-Objekt mit anpassbaren Eigenschaften.
 *
 * @param overrides - Partielle AuthUser-Werte zum Ueberschreiben.
 * @returns Ein vollstaendiges AuthUser-Objekt.
 */
const createAuthUser = (overrides: Partial<AuthUser> = {}): AuthUser => ({
  uid: "test-uid-123",
  email: "test@chuchipirat.ch",
  emailVerified: true,
  firstName: "Test",
  lastName: "User",
  roles: [],
  publicProfile: {
    displayName: "Test User",
    motto: "",
    pictureSrc: "",
  },
  ...overrides,
});

/**
 * Hilfskomponente zum Testen von useAuthUser.
 * Gibt den Rueckgabewert als Text aus.
 */
const AuthUserConsumer: React.FC = () => {
  const authUser = useAuthUser();
  return (
    <div data-testid="auth-user-value">{authUser ? authUser.uid : "null"}</div>
  );
};

/**
 * Rendert den AuthorizationGuard mit allen noetigen Context-Providern.
 *
 * @param authUser - Der simulierte AuthUser (oder null).
 * @param condition - Die Bedingungs-Funktion fuer den Guard.
 * @param children - Optionaler Kindinhalt (Standard: "Geschuetzter Inhalt").
 * @param maintenanceMode - Simulierter Wartungsmodus-Status (Standard: false).
 */
const renderGuard = (
  authUser: AuthUser | null,
  condition: (user: AuthUser | null) => boolean,
  children: React.ReactNode = <div>Geschuetzter Inhalt</div>,
  maintenanceMode = false,
) => {
  return render(
    <MemoryRouter>
      <DatabaseContext.Provider value={mockDatabase}>
        <GlobalSettingsContext.Provider value={{maintenanceMode}}>
          <AuthUserContext.Provider value={authUser}>
            <AuthorizationGuard condition={condition}>
              {children}
            </AuthorizationGuard>
          </AuthUserContext.Provider>
        </GlobalSettingsContext.Provider>
      </DatabaseContext.Provider>
    </MemoryRouter>,
  );
};

/* ===================================================================
// ======================== Tests =====================================
// =================================================================== */

beforeEach(() => {
  vi.clearAllMocks();
});

describe("AuthorizationGuard", () => {
  /**
   * Wenn die Bedingung erfuellt ist, sollen die Kinder gerendert werden.
   */
  test("Rendert Kinder wenn die Bedingung erfuellt ist", () => {
    const authUser = createAuthUser();
    const alwaysTrueCondition = () => true;

    renderGuard(authUser, alwaysTrueCondition);

    expect(screen.getByText("Geschuetzter Inhalt")).toBeInTheDocument();
  });

  /**
   * Wenn authUser null ist, aber eine aktive Session existiert,
   * befindet sich der Guard im Ladezustand und rendert nichts.
   * Es wird nicht navigiert, da der AuthUserProvider den User noch laden koennte.
   */
  test("Gibt null zurueck wenn authUser null und Session vorhanden (Ladezustand)", async () => {
    // getSession liefert eine gueltige Session → kein Redirect
    mockGetSession.mockResolvedValueOnce({user: {id: "session-uid"}});
    const conditionRequiresUser = (user: AuthUser | null) => user !== null;

    renderGuard(null, conditionRequiresUser);

    // Guard rendert nichts, da die Bedingung mit null fehlschlaegt
    expect(screen.queryByText("Geschuetzter Inhalt")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(mockGetSession).toHaveBeenCalled();
    });

    // Kein Navigate-Aufruf, da eine Session vorhanden ist
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  /**
   * Wenn authUser null ist und keine Session existiert (Benutzer abgemeldet),
   * soll der Guard zur Anmeldeseite navigieren.
   */
  test("Navigiert zu SIGN_IN wenn keine Session vorhanden (abgemeldet)", async () => {
    // getSession liefert null → Benutzer ist nicht angemeldet
    mockGetSession.mockResolvedValueOnce(null);
    const conditionRequiresUser = (user: AuthUser | null) => user !== null;

    renderGuard(null, conditionRequiresUser);

    // Aktuelle URL wird als "from" mitgegeben, damit SignInPage nach
    // erfolgreichem Login dorthin zurücknavigieren kann.
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/signin", {
        state: {from: "/"},
      });
    });
  });

  /**
   * Wenn authUser vorhanden ist, aber die Bedingung fehlschlaegt,
   * soll der Guard zur NO_AUTH-Seite navigieren.
   */
  test("Navigiert zu NO_AUTH wenn die Bedingung fehlschlaegt", async () => {
    const authUser = createAuthUser();
    const alwaysFalseCondition = () => false;

    renderGuard(authUser, alwaysFalseCondition);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/noauth");
    });
  });

  /**
   * Ein bereits angemeldeter Nicht-Admin muss ausgeloggt werden, sobald der
   * Wartungsmodus aktiviert wird — nicht erst beim naechsten Login (siehe
   * SignInPage.onSignIn, das nur den Login-Zeitpunkt selbst abdeckt).
   */
  test("Loggt Nicht-Admin aus und navigiert zu SIGN_IN, wenn Wartungsmodus waehrend aktiver Session aktiviert wird", async () => {
    const nonAdmin = createAuthUser({roles: [Role.basic]});
    const alwaysTrueCondition = () => true;

    renderGuard(nonAdmin, alwaysTrueCondition, undefined, true);

    // Geschuetzter Inhalt wird nicht gerendert, waehrend der Logout laeuft
    expect(screen.queryByText("Geschuetzter Inhalt")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/signin");
    });
  });

  /**
   * Ein Admin darf trotz aktivem Wartungsmodus weiterhin auf geschuetzte
   * Routen zugreifen.
   */
  test("Admin bleibt trotz aktivem Wartungsmodus angemeldet", async () => {
    const admin = createAuthUser({roles: [Role.admin]});
    const alwaysTrueCondition = () => true;

    renderGuard(admin, alwaysTrueCondition, undefined, true);

    expect(screen.getByText("Geschuetzter Inhalt")).toBeInTheDocument();
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});

describe("useAuthUser", () => {
  /**
   * Ohne Provider liefert useAuthUser den Standardwert null.
   */
  test("Gibt null zurueck wenn ausserhalb des Providers verwendet", () => {
    render(<AuthUserConsumer />);

    expect(screen.getByTestId("auth-user-value")).toHaveTextContent("null");
  });

  /**
   * Mit AuthUserContext.Provider gibt useAuthUser den bereitgestellten Wert zurueck.
   */
  test("Gibt den AuthUser-Wert aus dem Context zurueck", () => {
    const authUser = createAuthUser({uid: "context-uid-456"});

    render(
      <AuthUserContext.Provider value={authUser}>
        <AuthUserConsumer />
      </AuthUserContext.Provider>,
    );

    expect(screen.getByTestId("auth-user-value")).toHaveTextContent(
      "context-uid-456",
    );
  });
});

/* ===================================================================
// ======================== isValidCachedAuthUser ====================
// =================================================================== */

describe("isValidCachedAuthUser", () => {
  const VALID_UUID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

  /** Erzeugt ein minimales, gecachtes AuthUser-artiges Objekt. */
  const cachedUser = (overrides: Record<string, unknown> = {}): unknown => ({
    uid: VALID_UUID,
    email: "test@chuchipirat.ch",
    publicProfile: {displayName: "Test", motto: "", pictureSrc: ""},
    ...overrides,
  });

  test("akzeptiert ein vollstaendiges Objekt mit gueltiger UUID", () => {
    expect(isValidCachedAuthUser(cachedUser())).toBe(true);
  });

  test("lehnt einen Cache-Eintrag mit Firebase-UID ab", () => {
    expect(
      isValidCachedAuthUser(cachedUser({uid: "e8WxnzFaEnMeo908kVxx1Qgv3hb2"})),
    ).toBe(false);
  });

  test("lehnt einen Cache-Eintrag mit leerer uid ab", () => {
    expect(isValidCachedAuthUser(cachedUser({uid: ""}))).toBe(false);
  });

  test("lehnt ein Objekt ohne email ab", () => {
    expect(isValidCachedAuthUser(cachedUser({email: undefined}))).toBe(false);
  });

  test("lehnt ein Objekt ohne publicProfile ab", () => {
    expect(isValidCachedAuthUser(cachedUser({publicProfile: null}))).toBe(
      false,
    );
  });

  test("lehnt null und primitive Werte ab", () => {
    expect(isValidCachedAuthUser(null)).toBe(false);
    expect(isValidCachedAuthUser("string")).toBe(false);
    expect(isValidCachedAuthUser(undefined)).toBe(false);
  });
});

/* ===================================================================
// ======================== AuthUserProvider =========================
// =================================================================== */

/**
 * Regressionstests für CHUCHIPIRAT-HD: der findOwnProfile()-Aufruf im
 * SIGNED_IN-Zweig des onAuthStateChange-Listeners meldete jeden Fehler
 * unbedingt an Sentry, auch erwartbare vorübergehende Netzfehler/
 * abgelaufene Sitzungen (z.B. direkt nach dem Signup auf Mobilgeräten).
 */
describe("AuthUserProvider — findOwnProfile-Fehlerbehandlung", () => {
  const mockFindOwnProfile = vi.fn();
  let authStateChangeCallback:
    ((event: AuthChangeEvent, session: Session | null) => void) | null = null;

  beforeEach(() => {
    localStorage.clear();
    authStateChangeCallback = null;
    mockDatabase.auth.onAuthStateChange = vi.fn((callback) => {
      authStateChangeCallback = callback;
      return () => {};
    });
    mockDatabase.users.findOwnProfile = mockFindOwnProfile;
  });

  /** Simuliert ein SIGNED_IN-Event und wartet, bis der setTimeout(0)-Aufruf durchgelaufen ist. */
  const triggerSignedIn = async () => {
    // Nur die Felder, die der Listener liest; der Rest einer Session ist hier egal.
    const session = {
      user: {
        id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
        email_confirmed_at: "2026-01-01",
      },
    } as Session;
    authStateChangeCallback?.("SIGNED_IN", session);
    // setTimeout(..., 0) im Listener abwarten
    await new Promise((resolve) => setTimeout(resolve, 0));
  };

  test("meldet einen abgelaufenen JWT nicht an Sentry", async () => {
    mockFindOwnProfile.mockRejectedValue({
      code: "PGRST303",
      details: null,
      hint: null,
      message: "JWT expired",
    });

    render(
      <DatabaseContext.Provider value={mockDatabase}>
        <AuthUserProvider>
          <div />
        </AuthUserProvider>
      </DatabaseContext.Provider>,
    );

    await triggerSignedIn();

    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("meldet einen vorübergehenden Netzfehler nicht an Sentry", async () => {
    mockFindOwnProfile.mockRejectedValue(new TypeError("Failed to fetch"));

    render(
      <DatabaseContext.Provider value={mockDatabase}>
        <AuthUserProvider>
          <div />
        </AuthUserProvider>
      </DatabaseContext.Provider>,
    );

    await triggerSignedIn();

    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("meldet einen unerwarteten Fehler weiterhin an Sentry", async () => {
    mockFindOwnProfile.mockRejectedValue({
      code: "23505",
      details: null,
      hint: null,
      message: "duplicate key value violates unique constraint",
    });

    render(
      <DatabaseContext.Provider value={mockDatabase}>
        <AuthUserProvider>
          <div />
        </AuthUserProvider>
      </DatabaseContext.Provider>,
    );

    await triggerSignedIn();

    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });
});
