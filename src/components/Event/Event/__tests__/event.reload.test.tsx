/**
 * Tests für das Neuladen der Anlass-Seite auf einem bestimmten Tab.
 *
 * Regression: Beim Neuladen auf «Mengenberechnung» oder «Infos zum Anlass»
 * erschien das Formular, bevor die Daten geladen waren, und blieb danach leer.
 */
// Polyfill für jsdom (react-router benötigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import {AdapterDayjs} from "@mui/x-date-pickers/AdapterDayjs";
import {LocalizationProvider} from "@mui/x-date-pickers/LocalizationProvider";
import {act, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {SupabaseClient} from "@supabase/supabase-js";
import {MemoryRouter} from "react-router";

import {EventPage} from "../event";
import {event as mockEvent} from "../__mocks__/event.mock";
import {AuthUser} from "../../../Session/authUser.class";
import {
  EventGroupConfigRepository,
  GroupConfigDomain,
} from "../../../Database/Repository/EventGroupConfigRepository";
import {createEmptyMenuplan} from "../../Menuplan/menuplanService";
import {MenuplanData} from "../../Menuplan/menuplan.types";

const {mockCustomDialog, mockDatabase} = vi.hoisted(() => ({
  mockCustomDialog: vi.fn(),
  mockDatabase: {} as Record<string, unknown>,
}));

vi.mock("@sentry/react", () => ({
  captureException: vi.fn(),
  setContext: vi.fn(),
  addBreadcrumb: vi.fn(),
}));

vi.mock("../../../Database/DatabaseContext", async () => ({
  ...(await vi.importActual<typeof import("../../../Database/DatabaseContext")>(
    "../../../Database/DatabaseContext",
  )),
  useDatabase: () => mockDatabase,
}));

vi.mock("../../../Session/authUserContext", async () => ({
  ...(await vi.importActual<typeof import("../../../Session/authUserContext")>(
    "../../../Session/authUserContext",
  )),
  useAuthUser: () => mockAuthUser,
}));

vi.mock("../../../Shared/customDialogContext", async () => ({
  ...(await vi.importActual<
    typeof import("../../../Shared/customDialogContext")
  >("../../../Shared/customDialogContext")),
  useCustomDialog: () => ({customDialog: mockCustomDialog}),
}));

const mockAuthUser = new AuthUser();

const GROUP_CONFIG: GroupConfigDomain = {
  eventId: mockEvent.uid,
  diets: [
    {uid: "diet-meat", name: "Fleisch", sortOrder: 0},
    {uid: "diet-vegan", name: "Vegan", sortOrder: 10},
  ],
  intolerances: [
    {uid: "intolerance-none", name: "Ohne Unverträglichkeit", sortOrder: 0},
  ],
  portions: [
    {
      uid: "portion-1",
      dietId: "diet-meat",
      intoleranceId: "intolerance-none",
      servings: 12,
    },
  ],
};

/**
 * Erzeugt ein Promise, das der Test selbst erfüllt. So lässt sich prüfen, was
 * die Seite zeigt, solange die Daten noch unterwegs sind.
 *
 * @returns Promise und Funktion zum Erfüllen.
 */
const createDeferred = <Value,>() => {
  let resolve: (value: Value) => void = () => undefined;
  const promise = new Promise<Value>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return {promise, resolve};
};

const createSubscription = () => ({unsubscribe: vi.fn(), reconnect: vi.fn()});

/**
 * Öffnet den Anlass direkt auf einem Tab, wie nach dem Neuladen im Browser.
 *
 * @param tab Wert des Query-Parameters `tab`.
 * @param menuplanRequest Antwort auf das Laden des Menüplans.
 * @returns Funktionen, die das Laden abschliessen, und das gemockte Speichern.
 */
const renderReloadedPage = (
  tab: string,
  menuplanRequest: Promise<MenuplanData> = Promise.resolve({
    ...createEmptyMenuplan(),
    uid: mockEvent.uid,
  }),
) => {
  const eventRequest = createDeferred<object>();
  const groupConfigRequest = createDeferred<GroupConfigDomain>();
  const repository = new EventGroupConfigRepository({} as SupabaseClient);
  const saveGroupConfig = vi.fn().mockResolvedValue(GROUP_CONFIG);

  Object.assign(mockDatabase, {
    events: {
      getEvent: () => eventRequest.promise,
      eventDomainToUi: () => structuredClone(mockEvent),
      subscribeToEvent: createSubscription,
    },
    eventGroupConfig: {
      getGroupConfig: () => groupConfigRequest.promise,
      subscribeToGroupConfig: createSubscription,
      groupConfigDomainToUi: repository.groupConfigDomainToUi.bind(repository),
      groupConfigUiToDomain: repository.groupConfigUiToDomain.bind(repository),
      saveGroupConfig,
    },
    menuplan: {
      getMenuplanForUi: () => menuplanRequest,
      subscribeToMenuplan: createSubscription,
      saveMenuplanFromUi: vi.fn().mockResolvedValue(undefined),
    },
    donations: {getEventDonations: () => Promise.resolve([])},
    products: {getAllProducts: () => Promise.resolve([])},
    unitConversionBasic: {getAllConversions: () => Promise.resolve([])},
    unitConversionProducts: {getAllConversions: () => Promise.resolve([])},
  });

  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <MemoryRouter initialEntries={[`/event/${mockEvent.uid}?tab=${tab}`]}>
        <EventPage />
      </MemoryRouter>
    </LocalizationProvider>,
  );
  return {
    finishEvent: () => act(async () => eventRequest.resolve({})),
    finishGroupConfig: () =>
      act(async () => groupConfigRequest.resolve(GROUP_CONFIG)),
    saveGroupConfig,
  };
};

beforeEach(() => {
  mockCustomDialog.mockReset();
});

describe("EventPage — Neuladen auf «Mengenberechnung»", () => {
  test("lässt nichts erfassen, solange die Gruppen laden", async () => {
    const {finishEvent, finishGroupConfig} = renderReloadedPage(
      "quantitycalculation",
    );
    await finishEvent();

    expect(
      screen.queryByRole("button", {name: "Diät hinzufügen"}),
    ).not.toBeInTheDocument();

    await finishGroupConfig();
    expect(
      screen.getByRole("button", {name: "Diät hinzufügen"}),
    ).toBeInTheDocument();
  });

  test("zeigt danach die gespeicherten Gruppen und Portionen", async () => {
    const {finishEvent, finishGroupConfig} = renderReloadedPage(
      "quantitycalculation",
    );
    await finishEvent();
    await finishGroupConfig();

    expect(screen.getByText("Fleisch")).toBeInTheDocument();
    expect(screen.getByText("Vegan")).toBeInTheDocument();
    // Das Total zeigt dieselbe Zahl, darum gezielt das Eingabefeld prüfen
    expect(
      document.getElementById("portions_diet-meat_intolerance-none"),
    ).toHaveValue(12);
  });

  test("behält beim Speichern einer neuen Gruppe die bestehenden", async () => {
    mockCustomDialog.mockResolvedValue({valid: true, input: "Pescetarisch"});
    const {finishEvent, finishGroupConfig, saveGroupConfig} =
      renderReloadedPage("quantitycalculation");
    await finishEvent();
    await finishGroupConfig();

    fireEvent.click(screen.getByRole("button", {name: "Diät hinzufügen"}));
    fireEvent.click(await screen.findByRole("button", {name: /^Speichern/}));

    await waitFor(() => expect(saveGroupConfig).toHaveBeenCalledTimes(1));
    const [savedConfig, , knownIds] = saveGroupConfig.mock.calls[0];
    expect(savedConfig.diets.map((diet: {name: string}) => diet.name)).toEqual([
      "Fleisch",
      "Vegan",
      "Pescetarisch",
    ]);
    expect([...knownIds].sort()).toEqual([
      "diet-meat",
      "diet-vegan",
      "intolerance-none",
    ]);
  });
});

describe("EventPage — Neuladen auf «Infos zum Anlass»", () => {
  test("füllt das Formular, sobald der Anlass geladen ist", async () => {
    const {finishEvent, finishGroupConfig} = renderReloadedPage("eventinfo");
    await finishGroupConfig();

    expect(screen.queryAllByRole("textbox")).toHaveLength(0);

    await finishEvent();
    expect(screen.getByDisplayValue(mockEvent.name)).toBeInTheDocument();
  });
});

describe("EventPage — Menüplan lässt sich nicht laden", () => {
  // Beide Formulare speichern den Menüplan mit. Ohne geladenen Menüplan
  // würde ein leerer den bestehenden überschreiben.
  test.each(["quantitycalculation", "eventinfo"])(
    "zeigt auf dem Tab %s kein Formular",
    async (tab) => {
      const {finishEvent, finishGroupConfig} = renderReloadedPage(
        tab,
        Promise.reject(new TypeError("Failed to fetch")),
      );
      await finishEvent();
      await finishGroupConfig();

      expect(screen.getByText(/Failed to fetch/)).toBeInTheDocument();
      expect(screen.queryAllByRole("textbox")).toHaveLength(0);
      expect(
        screen.queryByRole("button", {name: "Diät hinzufügen"}),
      ).not.toBeInTheDocument();
    },
  );
});
