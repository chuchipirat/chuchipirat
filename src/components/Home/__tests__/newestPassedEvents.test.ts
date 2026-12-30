/**
 * Unit-Tests für getNewestPassedEvents.
 */
import {getNewestPassedEvents} from "../newestPassedEvents";
import {EventDomain} from "../../Database/Repository/EventRepository";

/** Erzeugt einen Anlass, dessen Zeitscheiben an den angegebenen Tagen enden. */
const createEvent = (uid: string, ...endDates: Date[]): EventDomain => ({
  uid,
  name: uid,
  motto: "",
  location: "",
  pictureSrc: "",
  cooks: [],
  dates: endDates.map((endDate, index) => ({
    uid: `${uid}-${index}`,
    sortOrder: index,
    dateFrom: endDate,
    dateTo: endDate,
  })),
  createdAt: new Date(2024, 0, 1),
  createdBy: null,
  updatedAt: new Date(2024, 0, 1),
  updatedBy: null,
});

const january = createEvent("january", new Date(2025, 0, 10));
const march = createEvent("march", new Date(2025, 2, 10));
const may = createEvent("may", new Date(2025, 4, 10));
const july = createEvent("july", new Date(2025, 6, 10));

describe("getNewestPassedEvents", () => {
  test("liefert die neuesten Anlässe nach Enddatum, den neuesten zuerst", () => {
    const events = [march, july, january, may];

    expect(getNewestPassedEvents(events, 3)).toEqual([july, may, march]);
  });

  test("zählt bei mehreren Zeitscheiben das letzte Ende", () => {
    const twoSlices = createEvent(
      "twoSlices",
      new Date(2025, 0, 5),
      new Date(2025, 7, 5),
    );

    expect(getNewestPassedEvents([july, twoSlices], 1)).toEqual([twoSlices]);
  });

  test("liefert alle, wenn es weniger sind als gewünscht", () => {
    expect(getNewestPassedEvents([january], 3)).toEqual([january]);
  });

  test("verändert die übergebene Liste nicht", () => {
    const events = [january, july];

    getNewestPassedEvents(events, 3);

    expect(events).toEqual([january, july]);
  });
});
