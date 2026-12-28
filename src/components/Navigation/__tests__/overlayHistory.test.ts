/**
 * Unit-Tests für overlayHistory.
 *
 * Geprüft wird, was jemand am Browser merkt: Was schliesst bei «Zurück»,
 * auf welcher Seite landet man, und erfährt der Router davon. Wie die Einträge
 * im Verlauf aussehen, ist Sache der Umsetzung.
 */
import {
  pressBack,
  pressForward,
  settleHistory,
} from "../../../test/__mocks__/browserHistory.mock";
import {installOverlayHistory, registerOverlay} from "../overlayHistory";

/** Steht für den Router: hört wie er auf `popstate`, aber nach uns registriert. */
const routerListener = vi.fn();

/** Zähler für `idx`, den der Router pro Seite hochzählt. */
let pageIndex = 0;

/**
 * Wechselt die Seite so, wie es der Router tut: neuer Eintrag mit eigenem `idx`.
 *
 * @param path Pfad der neuen Seite.
 */
const navigateTo = (path: string) => {
  pageIndex += 1;
  window.history.pushState({idx: pageIndex, key: `key-${pageIndex}`}, "", path);
};

/** Abmeldungen, die ein Test offen lässt. */
let openOverlays: Array<() => void> = [];

/**
 * Öffnet einen Dialog, der sich bei «Zurück» schliesst.
 *
 * @returns `onBack` zum Prüfen und `close` für das Schliessen per Button.
 */
const openDialog = () => {
  const unregister = registerOverlay(() => onBack());
  const onBack = vi.fn(unregister);
  openOverlays.push(unregister);
  return {onBack, close: unregister};
};

beforeAll(() => {
  installOverlayHistory();
  window.addEventListener("popstate", routerListener);
});

beforeEach(() => {
  navigateTo("/before");
  navigateTo("/page");
  routerListener.mockClear();
});

afterEach(async () => {
  openOverlays.forEach((close) => close());
  openOverlays = [];
  await settleHistory();
});

describe("overlayHistory: Zurück mit offenem Dialog", () => {
  test("schliesst den Dialog, die Seite bleibt", async () => {
    const dialog = openDialog();
    await settleHistory();

    await pressBack();

    expect(dialog.onBack).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/page");
  });

  test("der Router erfährt nichts davon", async () => {
    openDialog();
    await settleHistory();

    await pressBack();

    expect(routerListener).not.toHaveBeenCalled();
  });

  test("das nächste Zurück verlässt die Seite", async () => {
    openDialog();
    await settleHistory();

    await pressBack();
    await pressBack();

    expect(window.location.pathname).toBe("/before");
    expect(routerListener).toHaveBeenCalledTimes(1);
  });

  test("bei zwei Dialogen schliesst nur der oberste", async () => {
    const lower = openDialog();
    await settleHistory();
    const upper = openDialog();
    await settleHistory();

    await pressBack();
    expect(upper.onBack).toHaveBeenCalledTimes(1);
    expect(lower.onBack).not.toHaveBeenCalled();

    await pressBack();
    expect(lower.onBack).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/page");
  });

  test("lässt die Daten des Routers im Verlauf stehen", async () => {
    openDialog();
    await settleHistory();

    expect(window.history.state).toMatchObject({
      idx: pageIndex,
      key: `key-${pageIndex}`,
    });
  });
});

describe("overlayHistory: Dialog bleibt nach Zurück offen", () => {
  test("jedes weitere Zurück fragt den Dialog wieder", async () => {
    // Zum Beispiel, weil eine Rückfrage erscheint oder das Speichern läuft
    const onBack = vi.fn();
    openOverlays.push(registerOverlay(onBack));
    await settleHistory();

    await pressBack();
    await pressBack();

    expect(onBack).toHaveBeenCalledTimes(2);
    expect(window.location.pathname).toBe("/page");
    expect(routerListener).not.toHaveBeenCalled();
  });

  test("erscheint dabei eine Rückfrage, entsteht kein neuer Eintrag", async () => {
    // Chrome überspringt bei «Zurück» alle Einträge der App, sobald einer ohne
    // Klick oder Taste entstanden ist. jsdom kennt diese Regel nicht, darum
    // prüft der Test, dass nach «Zurück» nichts Neues entsteht
    let question: ReturnType<typeof openDialog> | undefined;
    openOverlays.push(
      registerOverlay(() => {
        question = openDialog();
      }),
    );
    await settleHistory();
    const pushState = vi.spyOn(window.history, "pushState");

    await pressBack();
    expect(question?.onBack).not.toHaveBeenCalled();
    await pressBack();
    expect(question?.onBack).toHaveBeenCalledTimes(1);
    await pressBack();

    expect(pushState).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/page");
    pushState.mockRestore();
  });

  test("wechselt er dabei die Seite, gilt Zurück auch dort zuerst ihm", async () => {
    const onBack = vi.fn(() => navigateTo("/next"));
    openOverlays.push(registerOverlay(onBack));
    await settleHistory();

    await pressBack();
    expect(window.location.pathname).toBe("/next");

    onBack.mockImplementation(() => undefined);
    await pressBack();
    expect(onBack).toHaveBeenCalledTimes(2);
    expect(window.location.pathname).toBe("/next");
  });
});

describe("overlayHistory: Schliessen per Button", () => {
  test("ein Zurück genügt danach, um die Seite zu verlassen", async () => {
    const dialog = openDialog();
    await settleHistory();

    dialog.close();
    await settleHistory();
    expect(window.location.pathname).toBe("/page");
    expect(routerListener).not.toHaveBeenCalled();

    await pressBack();
    expect(dialog.onBack).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/before");
  });

  test("zwei Dialoge gleichzeitig schliessen räumt beide Einträge weg", async () => {
    const lower = openDialog();
    const upper = openDialog();
    await settleHistory();

    upper.close();
    lower.close();
    await settleHistory();
    await pressBack();

    expect(window.location.pathname).toBe("/before");
  });

  test("wird der untere Dialog zuerst geschlossen, bleibt der obere bedienbar", async () => {
    const lower = openDialog();
    const upper = openDialog();
    await settleHistory();

    lower.close();
    await settleHistory();
    await pressBack();

    expect(upper.onBack).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/page");
  });

  test("doppeltes Abmelden schliesst keinen fremden Dialog", async () => {
    const lower = openDialog();
    const upper = openDialog();
    await settleHistory();

    upper.close();
    upper.close();
    await settleHistory();
    await pressBack();

    expect(lower.onBack).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/page");
  });
});

describe("overlayHistory: Wechsel im selben Schritt", () => {
  test("ein Dialog löst den anderen ab", async () => {
    const first = openDialog();
    await settleHistory();

    first.close();
    const second = openDialog();
    await settleHistory();

    await pressBack();
    expect(second.onBack).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/page");

    await pressBack();
    expect(window.location.pathname).toBe("/before");
  });

  test("öffnen und sofort schliessen hinterlässt nichts", async () => {
    openDialog().close();
    await settleHistory();

    await pressBack();

    expect(window.location.pathname).toBe("/before");
  });

  test("ein Dialog öffnet, während der Eintrag des letzten noch verschwindet", async () => {
    const first = openDialog();
    await settleHistory();

    first.close();
    // Genau so lange, bis der Abgleich gestartet, aber noch nicht fertig ist
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = openDialog();
    await settleHistory();
    await pressBack();

    expect(second.onBack).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/page");
  });

  test("zwei Dialoge schliessen kurz nacheinander: die Seite bleibt", async () => {
    const lower = openDialog();
    const upper = openDialog();
    await settleHistory();

    upper.close();
    await new Promise((resolve) => setTimeout(resolve, 0));
    lower.close();
    await settleHistory();
    expect(window.location.pathname).toBe("/page");

    await pressBack();
    expect(window.location.pathname).toBe("/before");
  });
});

describe("overlayHistory: Navigation", () => {
  test("schliessen und gleich weiter: die neue Seite bleibt", async () => {
    const dialog = openDialog();
    await settleHistory();

    dialog.close();
    navigateTo("/next");
    await settleHistory();

    expect(window.location.pathname).toBe("/next");
  });

  test("danach braucht es für jede Seite nur ein Zurück", async () => {
    const dialog = openDialog();
    await settleHistory();
    dialog.close();
    navigateTo("/next");
    await settleHistory();

    await pressBack();
    expect(window.location.pathname).toBe("/page");
    expect(routerListener).toHaveBeenCalledTimes(1);

    await pressBack();
    expect(window.location.pathname).toBe("/before");
  });

  test("Zurück über mehrere Einträge zu einer anderen Seite gehört dem Router", async () => {
    const dialog = openDialog();
    await settleHistory();

    await pressBack(2);

    expect(window.location.pathname).toBe("/before");
    expect(routerListener).toHaveBeenCalledTimes(1);
    expect(dialog.onBack).not.toHaveBeenCalled();
  });

  test("ohne Dialog hört der Router jedes Zurück", async () => {
    await pressBack();

    expect(window.location.pathname).toBe("/before");
    expect(routerListener).toHaveBeenCalledTimes(1);
  });

  test("Vorwärts nach dem Schliessen öffnet nichts und stört das nächste Zurück nicht", async () => {
    const dialog = openDialog();
    await settleHistory();
    await pressBack();

    await pressForward();
    expect(window.location.pathname).toBe("/page");
    expect(dialog.onBack).toHaveBeenCalledTimes(1);

    await pressBack();
    expect(window.location.pathname).toBe("/before");
  });

  test("ein Dialog nach der Rückkehr auf die Seite bleibt auf dieser Seite", async () => {
    openDialog();
    await settleHistory();
    await pressBack();
    navigateTo("/next");
    await pressBack();

    openDialog();
    await settleHistory();

    expect(window.location.pathname).toBe("/page");
  });

  test("Vorwärts lässt einen offenen Dialog offen", async () => {
    const lower = openDialog();
    await settleHistory();
    openDialog();
    await settleHistory();
    await pressBack();

    await pressForward();
    expect(lower.onBack).not.toHaveBeenCalled();

    await pressBack();
    expect(lower.onBack).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/page");
  });
});

describe("overlayHistory: Installation", () => {
  test("mehrfaches Installieren schliesst trotzdem nur einen Dialog", async () => {
    installOverlayHistory();
    const lower = openDialog();
    const upper = openDialog();
    await settleHistory();

    await pressBack();

    expect(upper.onBack).toHaveBeenCalledTimes(1);
    expect(lower.onBack).not.toHaveBeenCalled();
  });
});
