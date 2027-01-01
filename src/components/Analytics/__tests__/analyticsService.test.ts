/**
 * Unit-Tests für den Analytics-Service.
 *
 * Testet `normalizeAnalyticsUrl()`, welche UUID-Segmente aus getrackten
 * URLs entfernt, um die URL-Kardinalität im Umami-Pages-Report gering
 * zu halten, sowie `getAnalyticsRole()`, welche Admin-/Community-Leader-
 * getriebene Aktionen von organischer Nutzung unterscheidbar macht.
 * Dazu die Erkennung der Darstellung (Home-Bildschirm oder Browser) und
 * das Ereignis `app_started`, das `initAnalytics()` nach dem Laden sendet,
 * und die Events, die bis zum Laden des Scripts warten.
 */
import {
  normalizeAnalyticsUrl,
  getAnalyticsRole,
  getDisplayMode,
  initAnalytics,
  trackEvent,
  trackVirtualPageview,
} from "../analyticsService";
import {AnalyticsEvent} from "../analyticsEvents";
import AuthUser from "../../Session/authUser.class";
import {Role} from "../../../constants/roles";

const buildAuthUser = (roles: Role[]): AuthUser => {
  const authUser = new AuthUser();
  authUser.roles = roles;
  return authUser;
};

/** Stellt nach, ob der Browser die Darstellung `standalone` meldet. */
const mockStandaloneQuery = (isStandalone: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: isStandalone && query === "(display-mode: standalone)",
  })) as unknown as typeof window.matchMedia;
};

/** Setzt `navigator.standalone`, das nur Safari auf iOS kennt. */
const mockIosStandalone = (isStandalone: boolean) => {
  Object.defineProperty(window.navigator, "standalone", {
    value: isStandalone,
    configurable: true,
  });
};

const resetDisplayMode = () => {
  Reflect.deleteProperty(window, "matchMedia");
  Reflect.deleteProperty(window.navigator, "standalone");
};

describe("normalizeAnalyticsUrl", () => {
  test("ersetzt ein UUID-Segment im Pfad durch :id", () => {
    expect(
      normalizeAnalyticsUrl(
        "/event/3fa85f64-5717-4562-b3fc-2c963f66afa6/menuplan",
      ),
    ).toBe("/event/:id/menuplan");
  });

  test("ersetzt mehrere UUID-Segmente im selben Pfad", () => {
    expect(
      normalizeAnalyticsUrl(
        "/event/3fa85f64-5717-4562-b3fc-2c963f66afa6/recipe/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed",
      ),
    ).toBe("/event/:id/recipe/:id");
  });

  test("lässt URLs ohne UUID unverändert", () => {
    expect(normalizeAnalyticsUrl("/recipes")).toBe("/recipes");
    expect(normalizeAnalyticsUrl("/")).toBe("/");
  });

  test("erkennt UUIDs unabhängig von Gross-/Kleinschreibung", () => {
    expect(
      normalizeAnalyticsUrl("/event/3FA85F64-5717-4562-B3FC-2C963F66AFA6"),
    ).toBe("/event/:id");
  });
});

describe("trackVirtualPageview", () => {
  afterEach(() => {
    delete (window as {umami?: unknown}).umami;
  });

  test("sendet einen Pageview mit der übergebenen URL über die Callback-Form", () => {
    const track = vi.fn();
    window.umami = {track};

    trackVirtualPageview("/event/:id/materiallist");

    expect(track).toHaveBeenCalledTimes(1);
    const callback = track.mock.calls[0][0] as (
      props: Record<string, unknown>,
    ) => Record<string, unknown>;
    expect(callback({title: "Chuchipirat"})).toEqual({
      title: "Chuchipirat",
      url: "/event/:id/materiallist",
    });
  });

  test("tut nichts, wenn Umami nicht geladen ist", () => {
    expect(() => trackVirtualPageview("/event/:id/materiallist")).not.toThrow();
  });
});

describe("getAnalyticsRole", () => {
  test("gibt 'anonymous' zurück, wenn kein Benutzer angemeldet ist", () => {
    expect(getAnalyticsRole(null)).toBe("anonymous");
    expect(getAnalyticsRole(undefined)).toBe("anonymous");
  });

  test("gibt 'admin' zurück, wenn der Benutzer die Admin-Rolle hat", () => {
    expect(getAnalyticsRole(buildAuthUser([Role.admin]))).toBe("admin");
  });

  test("gibt 'admin' zurück, auch wenn zusätzlich weitere Rollen vorhanden sind", () => {
    expect(
      getAnalyticsRole(buildAuthUser([Role.communityLeader, Role.admin])),
    ).toBe("admin");
  });

  test("gibt 'communityLeader' zurück, wenn keine Admin-Rolle vorhanden ist", () => {
    expect(getAnalyticsRole(buildAuthUser([Role.communityLeader]))).toBe(
      "communityLeader",
    );
  });

  test("gibt 'basic' zurück, wenn nur die Basis-Rolle vorhanden ist", () => {
    expect(getAnalyticsRole(buildAuthUser([Role.basic]))).toBe("basic");
  });
});

describe("getDisplayMode", () => {
  afterEach(resetDisplayMode);

  test("gibt 'standalone' zurück, wenn die Media Query zutrifft", () => {
    mockStandaloneQuery(true);
    expect(getDisplayMode()).toBe("standalone");
  });

  test("gibt 'standalone' zurück, wenn nur navigator.standalone gesetzt ist", () => {
    mockStandaloneQuery(false);
    mockIosStandalone(true);
    expect(getDisplayMode()).toBe("standalone");
  });

  test("gibt 'browser' zurück, wenn beides nicht zutrifft", () => {
    mockStandaloneQuery(false);
    mockIosStandalone(false);
    expect(getDisplayMode()).toBe("browser");
  });

  test("gibt 'browser' zurück, wenn der Browser beides nicht kennt", () => {
    expect(getDisplayMode()).toBe("browser");
  });
});

describe("initAnalytics", () => {
  const findScripts = () =>
    document.head.querySelectorAll("script[data-website-id]");

  beforeEach(() => {
    vi.stubEnv("VITE_UMAMI_HOST", "https://umami.example.com");
    vi.stubEnv("VITE_UMAMI_WEBSITE_ID", "test-website");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    findScripts().forEach((script) => script.remove());
    resetDisplayMode();
    delete window.umami;
    delete window.chuchipiratUmamiBeforeSend;
  });

  test.each([
    {isStandalone: true, displayMode: "standalone"},
    {isStandalone: false, displayMode: "browser"},
  ])(
    "meldet nach dem Laden genau einmal app_started mit '$displayMode'",
    ({isStandalone, displayMode}) => {
      mockStandaloneQuery(isStandalone);
      const track = vi.fn();
      window.umami = {track};

      initAnalytics();
      expect(findScripts()).toHaveLength(1);
      expect(track).not.toHaveBeenCalled();

      findScripts()[0].dispatchEvent(new Event("load"));
      expect(track.mock.calls).toEqual([["app_started", {displayMode}]]);
    },
  );

  test("sendet Events von vor dem Laden danach einmal und in Reihenfolge", () => {
    initAnalytics();
    trackEvent(AnalyticsEvent.DONATION_SUCCESS_VIEWED);
    trackEvent(AnalyticsEvent.RECIPE_SCALED, {portions: 20});

    const track = vi.fn();
    window.umami = {track};
    findScripts()[0].dispatchEvent(new Event("load"));

    expect(track.mock.calls).toEqual([
      ["app_started", {displayMode: "browser"}],
      ["donation_success_viewed", undefined],
      ["recipe_scaled", {portions: 20}],
    ]);

    trackEvent(AnalyticsEvent.RECIPE_CREATED);
    expect(track).toHaveBeenCalledTimes(4);
  });

  test("verwirft wartende Events, wenn das Script nicht lädt", () => {
    initAnalytics();
    trackEvent(AnalyticsEvent.RECIPE_CREATED);
    findScripts()[0].dispatchEvent(new Event("error"));
    trackEvent(AnalyticsEvent.RECIPE_DELETED);

    const track = vi.fn();
    window.umami = {track};
    findScripts()[0].dispatchEvent(new Event("load"));

    expect(track.mock.calls).toEqual([
      ["app_started", {displayMode: "browser"}],
    ]);
  });

  test("merkt sich ohne Konfiguration keine Events", () => {
    vi.stubEnv("VITE_UMAMI_HOST", "");
    initAnalytics();
    trackEvent(AnalyticsEvent.RECIPE_CREATED);

    vi.stubEnv("VITE_UMAMI_HOST", "https://umami.example.com");
    initAnalytics();
    const track = vi.fn();
    window.umami = {track};
    findScripts()[0].dispatchEvent(new Event("load"));

    expect(track.mock.calls).toEqual([
      ["app_started", {displayMode: "browser"}],
    ]);
  });

  test.each(["VITE_UMAMI_HOST", "VITE_UMAMI_WEBSITE_ID"])(
    "tut ohne %s nichts",
    (variableName) => {
      vi.stubEnv(variableName, "");

      expect(() => initAnalytics()).not.toThrow();
      expect(findScripts()).toHaveLength(0);
    },
  );
});
