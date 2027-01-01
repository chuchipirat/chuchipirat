// Polyfill für jsdom (react-router benötigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen} from "@testing-library/react";
import {MemoryRouter} from "react-router";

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

// Mock Guards und Komponenten
vi.mock("../../Session/GuardedRoute", () => ({
  GuardedRoute: ({children}: {children: React.ReactNode}) => (
    <div data-testid="guarded-route">{children}</div>
  ),
}));
vi.mock("../../Session/emailVerificationGuard", () => ({
  EmailVerificationGuard: ({children}: {children: React.ReactNode}) => (
    <div data-testid="email-guard">{children}</div>
  ),
}));
vi.mock("../../404/404", () => ({
  NotFoundPage: () => <div data-testid="not-found">404</div>,
}));

// Mock alle eagerly-loaded Komponenten als named exports
vi.mock("../../Landing/Landing", () => ({
  LandingPage: () => <div data-testid="landing">Landing</div>,
}));
vi.mock("../../SignIn/signIn", () => ({
  SignInPage: () => <div data-testid="signin">SignIn</div>,
}));
vi.mock("../../SignUp/signUp", () => ({
  SignUpPage: () => <div data-testid="signup">SignUp</div>,
}));
vi.mock("../../AuthServiceHandler/authServiceHandler", () => ({
  AuthServiceHandlerPage: () => <div>AuthServiceHandler</div>,
}));
vi.mock("../../Session/noAuth", () => ({
  NoAuthPage: () => <div>NoAuth</div>,
}));
vi.mock("../../User/publicProfile", () => ({
  PublicProfilePage: () => <div>PublicProfile</div>,
}));

// Lazy-loaded Module — named exports passend zu routeConfig.ts
vi.mock("../../PasswordChange/passwordChange", () => ({
  PasswordChangePage: () => <div>PasswordChange</div>,
}));
vi.mock("../../Unit/units", () => ({
  UnitsPage: () => <div>Units</div>,
}));
vi.mock("../../Unit/unitConversion", () => ({
  UnitConversionPage: () => <div>UnitConversion</div>,
}));
vi.mock("../../Product/products", () => ({
  ProductsPage: () => <div>Products</div>,
}));
vi.mock("../../Material/materials", () => ({
  MaterialPage: () => <div>Materials</div>,
}));
vi.mock("../../Department/departments", () => ({
  DepartmentsPage: () => <div>Departments</div>,
}));
vi.mock("../../Request/requestOverview", () => ({
  RequestOverviewPage: () => <div>RequestOverview</div>,
}));
vi.mock("../../Home/Home", () => ({
  HomePage: () => <div>Home</div>,
}));
vi.mock("../../User/userProfile", () => ({
  UserProfilePage: () => <div>UserProfile</div>,
}));
vi.mock("../privacyPolicy", () => ({
  PrivacyPolicyPage: () => <div>PrivacyPolicy</div>,
}));
vi.mock("../termOfUse", () => ({
  TermOfUsePage: () => <div>TermOfUse</div>,
}));
vi.mock("../../Event/Event/event", () => ({
  EventPage: () => <div>Event</div>,
}));
vi.mock("../../Event/Event/events", () => ({
  EventsPage: () => <div>Events</div>,
}));
vi.mock("../../Recipe/recipe", () => ({
  RecipePage: () => <div>Recipe</div>,
}));
vi.mock("../../Event/Event/createNewEvent", () => ({
  CreateEventPage: () => <div>CreateNewEvent</div>,
}));
vi.mock("../../Recipe/recipes", () => ({
  RecipesPage: () => <div>Recipes</div>,
}));
vi.mock("../../Donate/DonatePage", () => ({
  DonatePage: () => <div>Donate</div>,
}));
vi.mock("../../Donate/DonationResult", () => ({
  DonationResultPage: () => <div>DonateResult</div>,
}));
vi.mock("../../AuthServiceHandler/passwordReset", () => ({
  PasswordResetPage: () => <div>PasswordReset</div>,
}));
vi.mock("../../Admin/system", () => ({
  __esModule: true,
  default: () => <div>System</div>,
}));
vi.mock("../../Admin/GlobalSettings/globalSettings", () => ({
  __esModule: true,
  default: () => <div>GlobalSettings</div>,
}));
vi.mock("../../Admin/SystemMessage/systemMessageOverview", () => ({
  __esModule: true,
  default: () => <div>SystemMessageOverview</div>,
}));
vi.mock("../../Admin/SystemMessage/systemMessage", () => ({
  __esModule: true,
  default: () => <div>SystemMessage</div>,
}));
vi.mock("../../Admin/whereUsed", () => ({
  __esModule: true,
  default: () => <div>WhereUsed</div>,
}));
vi.mock("../../Admin/mergeItems", () => ({
  __esModule: true,
  default: () => <div>MergeItems</div>,
}));
vi.mock("../../Admin/convertItem", () => ({
  __esModule: true,
  default: () => <div>ConvertItem</div>,
}));
vi.mock("../../Admin/Overview/overviewRecipes", () => ({
  __esModule: true,
  default: () => <div>OverviewRecipes</div>,
}));
vi.mock("../../Admin/Overview/overviewEvents", () => ({
  __esModule: true,
  default: () => <div>OverviewEvents</div>,
}));
vi.mock("../../Admin/Overview/overviewUsers", () => ({
  __esModule: true,
  default: () => <div>OverviewUsers</div>,
}));
vi.mock("../../Admin/overviewMailbox", () => ({
  __esModule: true,
  default: () => <div>OverviewMailbox</div>,
}));
vi.mock("../../Admin/Overview/overviewFeeds", () => ({
  __esModule: true,
  default: () => <div>OverviewFeeds</div>,
}));
vi.mock("../../Admin/Overview/overviewDonations", () => ({
  OverviewDonationsPage: () => <div>OverviewDonations</div>,
}));
vi.mock("../../Admin/activateSupportUser", () => ({
  __esModule: true,
  default: () => <div>ActivateSupportUser</div>,
}));
vi.mock("../../Admin/mailConsole", () => ({
  __esModule: true,
  default: () => <div>MailConsole</div>,
}));
vi.mock("../../Admin/DataIntegrity/dataIntegrity", () => ({
  __esModule: true,
  default: () => <div>DataIntegrity</div>,
}));
vi.mock("../../Admin/CronJobs/cronJobs", () => ({
  __esModule: true,
  default: () => <div>CronJobs</div>,
}));
vi.mock("../../Admin/DonationGoals/donationGoals", () => ({
  DonationGoalsPage: () => <div>DonationGoals</div>,
}));

import {AppRoutes} from "../AppRoutes";

const renderAtPath = (path: string) => {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <React.Suspense fallback={<div>Loading...</div>}>
        <AppRoutes />
      </React.Suspense>
    </MemoryRouter>,
  );
};

describe("AppRoutes", () => {
  test("öffentliche Route /signin rendert ohne Guard", async () => {
    renderAtPath("/signin");
    expect(await screen.findByTestId("signin")).toBeInTheDocument();
    expect(screen.queryByTestId("guarded-route")).not.toBeInTheDocument();
  });

  test("geschützte Route /home wird mit GuardedRoute gewrappt", async () => {
    renderAtPath("/home");
    expect(await screen.findByTestId("guarded-route")).toBeInTheDocument();
  });

  test("Catch-All rendert NotFoundPage", async () => {
    renderAtPath("/diese-route-gibt-es-nicht");
    expect(await screen.findByTestId("not-found")).toBeInTheDocument();
  });
});
