/**
 * Tests für useDeactivationRequest: Abwählen von «verwendbar» fragt erst nach
 * dem Grund, Anwählen gilt sofort.
 */
import {act, renderHook} from "@testing-library/react";

import {useDeactivationRequest} from "../useDeactivationRequest";
import {
  ItemDeactivation,
  ItemDeactivationReason,
} from "../../Matching/productMatching.types";

type TestItem = {
  uid: string;
  name: string;
  usable: boolean;
  deactivation?: ItemDeactivation | null;
};

const ZIMT: TestItem = {uid: "p-zimt", name: "Zimt", usable: true};
const BRAND: ItemDeactivation = {
  reason: ItemDeactivationReason.BRAND,
  note: null,
  replacementUid: "p-frischkaese",
};

const renderRequest = () => {
  const onChange = jest.fn();
  const view = renderHook(() => useDeactivationRequest<TestItem>(onChange));
  return {...view, onChange};
};

describe("useDeactivationRequest", () => {
  test("Abwählen ändert noch nichts, merkt sich aber den Eintrag", () => {
    const {result, onChange} = renderRequest();

    act(() => result.current.toggleUsable(ZIMT, false));

    expect(onChange).not.toHaveBeenCalled();
    expect(result.current.pendingItem).toEqual(ZIMT);
  });

  test("Bestätigen deaktiviert mit Grund und schliesst", () => {
    const {result, onChange} = renderRequest();
    act(() => result.current.toggleUsable(ZIMT, false));

    act(() => result.current.confirm(BRAND));

    expect(onChange).toHaveBeenCalledWith({
      ...ZIMT,
      usable: false,
      deactivation: BRAND,
    });
    expect(result.current.pendingItem).toBeNull();
  });

  test("Abbrechen lässt den Eintrag verwendbar", () => {
    const {result, onChange} = renderRequest();
    act(() => result.current.toggleUsable(ZIMT, false));

    act(() => result.current.cancel());

    expect(onChange).not.toHaveBeenCalled();
    expect(result.current.pendingItem).toBeNull();
  });

  test("Anwählen gilt sofort und leert die Deaktivierung", () => {
    const {result, onChange} = renderRequest();
    const deactivated = {...ZIMT, usable: false, deactivation: BRAND};

    act(() => result.current.toggleUsable(deactivated, true));

    expect(onChange).toHaveBeenCalledWith({
      ...ZIMT,
      usable: true,
      deactivation: null,
    });
    expect(result.current.pendingItem).toBeNull();
  });

  test("Bestätigen ohne offene Anfrage tut nichts", () => {
    const {result, onChange} = renderRequest();

    act(() => result.current.confirm(BRAND));

    expect(onChange).not.toHaveBeenCalled();
  });
});
