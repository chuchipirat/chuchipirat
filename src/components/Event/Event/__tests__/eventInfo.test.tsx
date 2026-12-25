/**
 * Unit-Tests fuer EventInfoPage.
 *
 * Testet das Rendering der Basisfelder (Name, Motto, Ort),
 * die Koch-Team-Karte, Feldaenderungen, Validierungsfehler und die Prüfung
 * des ausgewählten Bildes.
 */
// Polyfill fuer jsdom (react-router benoetigt TextEncoder/TextDecoder)
import {TextEncoder, TextDecoder} from "util";
Object.assign(global, {TextEncoder, TextDecoder});

import React from "react";
import {render, screen, fireEvent, waitFor} from "@testing-library/react";
import * as Sentry from "@sentry/react";
import {EventInfoPage} from "../eventInfo";
import {IMAGE_FORMAT_NOT_SUPPORTED} from "../../../../constants/text/events";
import {canDecodeImage} from "../../../Shared/imageResize";

/** Mock: Lesbarkeit des Bildes steuert der jeweilige Test */
vi.mock("../../../Shared/imageResize", () => ({
  canDecodeImage: vi.fn(),
}));

vi.mock("@sentry/react", () => ({
  captureException: vi.fn(),
}));

/** Mock: Utils — Standardwerte für Testumgebung */
vi.mock("../../../Shared/utils.class", () => ({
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

/** Mock: useCustomStyles — gibt ein leeres Styles-Objekt zurueck. */
vi.mock("../../../../constants/styles", () => ({
  useCustomStyles: vi.fn(() => ({})),
}));

/** Mock: useCustomDialog */
vi.mock("../../../Shared/customDialogContext", async () => ({
  ...(await vi.importActual<
    typeof import("../../../Shared/customDialogContext")
  >("../../../Shared/customDialogContext")),
  useCustomDialog: () => ({customDialog: vi.fn()}),
  DialogType: {Confirm: "Confirm"},
}));

/** Mock: NavigationValuesContext */
vi.mock("../../../Navigation/navigationContext", async () => {
  const ReactMock = await vi.importActual<typeof import("react")>("react");
  return {
    NavigationValuesContext: ReactMock.createContext({
      setNavigationValues: vi.fn(),
    }),
    NavigationObject: {eventSettings: "eventSettings"},
  };
});

/** Mock: ImageRepository */
vi.mock("../../../../constants/imageRepository", () => ({
  ImageRepository: {
    getEnvironmentRelatedPicture: () => ({
      CARD_PLACEHOLDER_MEDIA: "test-placeholder.png",
    }),
  },
}));

/** Mock: DialogAddUser – als leere Komponente */
vi.mock("../../../User/dialogAddUser", () => ({
  DialogAddUser: () => null,
}));

/** Mock: Event-Klasse (statische Methoden) */
vi.mock("../event.class", async () => {
  const actual =
    await vi.importActual<typeof import("../event.class")>("../event.class");
  return {
    ...actual,
    Event: {
      ...(actual.Event || {}),
      validateDates: vi.fn().mockReturnValue([]),
      createDateEntry: vi.fn().mockReturnValue({
        uid: "new-date",
        pos: 0,
        from: new Date(0),
        to: new Date(0),
      }),
      deletePicture: vi.fn().mockResolvedValue(undefined),
      addCookToEvent: vi.fn().mockResolvedValue([]),
      removeCookFromEvent: vi.fn().mockResolvedValue([]),
    },
  };
});

/** Mock: User-Klasse */
vi.mock("../../../User/user.class", () => ({
  __esModule: true,
  default: {getPublicProfile: vi.fn()},
}));

/** Mock: @react-pdf/renderer */
vi.mock("@react-pdf/renderer", () => ({
  StyleSheet: {create: vi.fn((styles: unknown) => styles)},
  Document: "Document",
  Page: "Page",
  View: "View",
  Text: "Text",
  Image: "Image",
  Font: {register: vi.fn()},
  pdf: vi.fn(),
}));

/** Mock: file-saver */
vi.mock("file-saver", () => ({
  saveAs: vi.fn(),
}));

/** Mock: getImageUrl */
vi.mock("../../../Shared/imageUrl", () => ({
  getImageUrl: vi.fn((url: string) => url),
  ImageSize: {AVATAR: "avatar"},
}));

/** Mock: DatePicker – vereinfachte Input-Komponente */
vi.mock("@mui/x-date-pickers", () => ({
  DatePicker: (props: any) => (
    <input
      data-testid={`datepicker-${props.label}`}
      value={props.value ? props.value.toISOString() : ""}
      onChange={() => props.onChange?.(new Date())}
    />
  ),
}));

/** Testdaten: Ein Event mit einem Koch und einer Datumsperiode. */
const mockEvent = {
  uid: "evt-1",
  name: "Sommerlager",
  motto: "Abenteuer",
  location: "Pfadiheim",
  dates: [
    {
      uid: "date-1",
      pos: 1,
      from: new Date("2027-06-15"),
      to: new Date("2027-06-20"),
    },
  ],
  cooks: [
    {
      uid: "user-123",
      displayName: "Max Muster",
      motto: "Kochen ist toll",
      pictureSrc: "",
    },
  ],
  pictureSrc: "",
};

const mockDatabase = {
  donations: {
    getEventDonations: vi.fn().mockResolvedValue([]),
  },
} as any;
const mockAuthUser = {uid: "user-123", roles: []} as any;
const mockOnUpdateEvent = vi.fn();
const mockOnUpdatePicture = vi.fn();
const mockOnFormValidationUpdate = vi.fn();
const mockOnError = vi.fn();

/**
 * Rendert die EventInfoPage mit Standard-Props.
 * Optionale Overrides koennen uebergeben werden.
 *
 * @param overrides Partielle Props, die die Standardwerte ueberschreiben.
 * @returns Das Render-Ergebnis von @testing-library/react.
 */
const renderEventInfoPage = (overrides: Record<string, any> = {}) => {
  const defaultProps = {
    event: mockEvent as any,
    localPicture: null,
    database: mockDatabase,
    authUser: mockAuthUser,
    formValidation: [],
    onUpdateEvent: mockOnUpdateEvent,
    onUpdatePicture: mockOnUpdatePicture,
    onFormValidationUpdate: mockOnFormValidationUpdate,
    onError: mockOnError,
  };

  return render(<EventInfoPage {...defaultProps} {...overrides} />);
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("EventInfoPage", () => {
  test("zeigt das Namensfeld mit dem Event-Namen an", () => {
    renderEventInfoPage();

    const nameField = screen.getByDisplayValue("Sommerlager");
    expect(nameField).toBeInTheDocument();
  });

  test("zeigt das Motto-Feld mit dem Event-Motto an", () => {
    renderEventInfoPage();

    const mottoField = screen.getByDisplayValue("Abenteuer");
    expect(mottoField).toBeInTheDocument();
  });

  test("zeigt das Ort-Feld mit dem Event-Ort an", () => {
    renderEventInfoPage();

    const locationField = screen.getByDisplayValue("Pfadiheim");
    expect(locationField).toBeInTheDocument();
  });

  test("zeigt die Kuechenteam-Karte an", () => {
    renderEventInfoPage();

    expect(screen.getByText("Küchen-Crew")).toBeInTheDocument();
  });

  test("ruft onUpdateEvent beim Aendern des Namensfeldes auf", () => {
    renderEventInfoPage();

    const nameField = screen.getByDisplayValue("Sommerlager");
    fireEvent.change(nameField, {target: {name: "name", value: "Herbstlager"}});

    expect(mockOnUpdateEvent).toHaveBeenCalledTimes(1);
    expect(mockOnUpdateEvent).toHaveBeenCalledWith(
      expect.objectContaining({name: "Herbstlager"}),
    );
  });

  test("zeigt Validierungsfehler fuer das Namensfeld an", () => {
    const formValidation = [
      {
        priority: 1,
        fieldName: "name",
        errorMessage: "Name darf nicht leer sein",
      },
    ];

    renderEventInfoPage({formValidation});

    expect(screen.getByText("Name darf nicht leer sein")).toBeInTheDocument();
  });

  test("zeigt den Koch in der Kochliste an", () => {
    renderEventInfoPage();

    expect(screen.getByText("Max Muster")).toBeInTheDocument();
  });
});

describe("EventInfoPage: Laden der Event-Spende", () => {
  test("meldet einen unerwarteten Fehler mit Kontext an Sentry", async () => {
    const error = {code: "23505", message: "duplicate key"};
    mockDatabase.donations.getEventDonations.mockRejectedValueOnce(error);

    renderEventInfoPage();

    await waitFor(() =>
      expect(Sentry.captureException).toHaveBeenCalledWith(error, {
        extra: {context: "Event-Spende laden"},
      }),
    );
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });

  test("meldet einen abgelaufenen Login (JWT expired) nicht an Sentry", async () => {
    mockDatabase.donations.getEventDonations.mockRejectedValueOnce({
      code: "PGRST303",
      message: "JWT expired",
    });

    renderEventInfoPage();

    await waitFor(() =>
      expect(mockDatabase.donations.getEventDonations).toHaveBeenCalled(),
    );
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});

describe("EventInfoPage: Bild auswählen", () => {
  /**
   * Wählt im Bild-Bereich eine Datei aus.
   *
   * @param container Container des gerenderten EventInfoPage.
   * @param file Die auszuwählende Datei.
   */
  const selectPicture = (container: HTMLElement, file: File) => {
    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    fireEvent.change(fileInput, {target: {files: [file]}});
  };

  test("übernimmt ein JPEG nicht, das der Browser nicht lesen kann", async () => {
    vi.mocked(canDecodeImage).mockResolvedValue(false);
    const {container} = renderEventInfoPage();

    selectPicture(
      container,
      new File(["kaputt"], "cover.jpg", {type: "image/jpeg"}),
    );

    await waitFor(() =>
      expect(mockOnError).toHaveBeenCalledWith(
        new Error(IMAGE_FORMAT_NOT_SUPPORTED),
      ),
    );
    expect(mockOnUpdatePicture).not.toHaveBeenCalled();
  });

  test("übernimmt ein lesbares JPEG (Gegenprobe)", async () => {
    vi.mocked(canDecodeImage).mockResolvedValue(true);
    const {container} = renderEventInfoPage();
    const picture = new File(["ok"], "cover.jpg", {type: "image/jpeg"});

    selectPicture(container, picture);

    await waitFor(() =>
      expect(mockOnUpdatePicture).toHaveBeenCalledWith(picture),
    );
    expect(mockOnError).not.toHaveBeenCalled();
  });
});
