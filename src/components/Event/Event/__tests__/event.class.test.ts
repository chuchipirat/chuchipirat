/**
 * Unit-Tests für Event.defineEventDuration, Event.validateDates und
 * Event.checkEventData.
 *
 * Regressionstests für eine unbefüllte Platzhalter-Zeitscheibe
 * (Von/Bis = 1.1.1970), die fälschlicherweise als 1 Tag mitgezählt wurde,
 * und für ein von Hand eingetipptes, ungültiges Datum, das die Validierung
 * passierte und erst beim Speichern als "NaN-NaN-NaN" scheiterte.
 */
import {
  ERROR_FROM_DATE_INVALID,
  ERROR_TO_DATE_INVALID,
} from "../../../../constants/text/events";
import {FieldValidationError} from "../../../Shared/fieldValidation.error.class";
import {Event, EventDate} from "../event.class";

/**
 * Erstellt eine Zeitscheibe für Testzwecke.
 *
 * @param uid - Eindeutige ID der Zeitscheibe.
 * @param from - Startdatum.
 * @param to - Enddatum.
 * @returns Die erstellte Zeitscheibe.
 */
const createDateSlice = (uid: string, from: Date, to: Date): EventDate => ({
  uid,
  pos: 0,
  from,
  to,
});

/** Platzhalter-Datum, wie es eine noch nicht befüllte Zeitscheibe hat. */
const EPOCH_PLACEHOLDER = new Date(1970, 0, 1);

describe("Event.defineEventDuration", () => {
  test("zählt eine einzelne Zeitscheibe korrekt (inklusive Start- und Endtag)", () => {
    const dates = [
      createDateSlice("date-1", new Date(2026, 6, 1), new Date(2026, 6, 5)),
    ];

    expect(Event.defineEventDuration(dates)).toBe(5);
  });

  test("summiert mehrere echte Zeitscheiben", () => {
    const dates = [
      createDateSlice("date-1", new Date(2026, 6, 1), new Date(2026, 6, 3)),
      createDateSlice("date-2", new Date(2026, 6, 10), new Date(2026, 6, 12)),
    ];

    expect(Event.defineEventDuration(dates)).toBe(6);
  });

  test("überspringt eine Platzhalter-Zeitscheibe (Von/Bis = 1.1.1970)", () => {
    const dates = [
      createDateSlice("date-1", new Date(2026, 6, 1), new Date(2026, 6, 5)),
      createDateSlice("date-2", EPOCH_PLACEHOLDER, EPOCH_PLACEHOLDER),
    ];

    expect(Event.defineEventDuration(dates)).toBe(5);
  });

  test("gibt 0 zurück, wenn nur eine Platzhalter-Zeitscheibe vorhanden ist", () => {
    const dates = [createDateSlice("date-1", EPOCH_PLACEHOLDER, EPOCH_PLACEHOLDER)];

    expect(Event.defineEventDuration(dates)).toBe(0);
  });
});

/** Ungültiges Datum, wie es der DatePicker bei unvollständiger Eingabe liefert. */
const INVALID_DATE = new Date(Number.NaN);

describe("Event.validateDates mit ungültigem Datum", () => {
  test("meldet ein ungültiges Von-Datum am Feld", () => {
    const dates = [createDateSlice("date-1", INVALID_DATE, new Date(2026, 6, 5))];

    expect(Event.validateDates(dates)).toContainEqual(
      expect.objectContaining({
        fieldName: "dateFrom_date-1",
        errorMessage: ERROR_FROM_DATE_INVALID,
      }),
    );
  });

  test("meldet ein ungültiges Bis-Datum am Feld", () => {
    const dates = [createDateSlice("date-1", new Date(2026, 6, 1), INVALID_DATE)];

    expect(Event.validateDates(dates)).toContainEqual(
      expect.objectContaining({
        fieldName: "dateTo_date-1",
        errorMessage: ERROR_TO_DATE_INVALID,
      }),
    );
  });

  test("meldet beide Felder, wenn beide ungültig sind", () => {
    const dates = [createDateSlice("date-1", INVALID_DATE, INVALID_DATE)];
    const fieldNames = Event.validateDates(dates).map((error) => error.fieldName);

    expect(fieldNames).toEqual(
      expect.arrayContaining(["dateFrom_date-1", "dateTo_date-1"]),
    );
  });

  test("meldet keinen Fehler für gültige Daten (Gegenprobe)", () => {
    const dates = [
      createDateSlice("date-1", new Date(2026, 6, 1), new Date(2026, 6, 5)),
      createDateSlice("date-2", EPOCH_PLACEHOLDER, EPOCH_PLACEHOLDER),
    ];

    expect(Event.validateDates(dates)).toEqual([]);
  });
});

describe("Event.checkEventData mit ungültigem Datum", () => {
  test("lässt einen Anlass mit eingetipptem, ungültigem Datum nicht weiter", () => {
    const event = new Event();
    event.name = "Sommerlager";
    event.cooks = [{uid: "cook-1"} as Event["cooks"][number]];
    event.dates = [createDateSlice("date-1", new Date(2026, 6, 1), INVALID_DATE)];

    expect(() => Event.checkEventData(event)).toThrow(FieldValidationError);
  });
});
