/**
 * Lässt «Zurück» im Browser den obersten Dialog schliessen, statt die Seite zu
 * verlassen.
 *
 * Jeder offene Dialog (oder jede Schublade) hat einen eigenen Eintrag im
 * Browserverlauf, mit gleicher Adresse und den Daten des Routers. Die Einträge
 * folgen der Liste `overlays`: Fehlt einer, kommt er dazu, ist einer zu viel,
 * wird er entfernt.
 *
 * Bewusst ohne React und Router-Hooks, weil `CustomDialog` ausserhalb des
 * Routers liegt.
 *
 * Bekannte Grenze: Wird wenige Millisekunden nach dem Schliessen navigiert,
 * holt das laufende Entfernen die alte Adresse zurück. Direkt nacheinander
 * (`close(); navigate();`) ist kein Problem.
 */

/**
 * Offener Dialog oder offene Schublade.
 *
 * @property onBack Wird aufgerufen, wenn «Zurück» dieses Element schliessen soll.
 */
type Overlay = {
  onBack: () => void;
};

/** Offene Dialoge, der oberste zuletzt. */
const overlays: Overlay[] = [];
/** Ob ein Abgleich mit dem Verlauf bereits geplant ist. */
let isSyncScheduled = false;
/** Ob der Browser gerade Einträge entfernt, die wir nicht mehr brauchen. */
let isRemovingEntries = false;
/** Seite, zu der die offenen Dialoge gehören (`idx` des Routers). */
let pageIndex: number | undefined;

/** Anzahl Dialog-Einträge bis zur aktuellen Stelle im Verlauf. */
const getEntryDepth = (): number => {
  const state = window.history.state as {overlayDepth?: number} | null;
  return state?.overlayDepth ?? 0;
};

/** Nummer der Seite, die der Router in jeden Eintrag schreibt. */
const getPageIndex = (): number | undefined => {
  return window.history.state?.idx;
};

/** Gleicht die Einträge im Verlauf mit den offenen Dialogen ab. */
const syncHistory = (): void => {
  isSyncScheduled = false;

  // Der Browser ist noch unterwegs, `history.state` zeigt den alten Stand.
  // Danach folgt ein weiterer Abgleich
  if (isRemovingEntries) return;
  pageIndex = getPageIndex();
  const surplus = getEntryDepth() - overlays.length;

  if (surplus > 0) {
    isRemovingEntries = true;
    window.history.go(-surplus);
    return;
  }

  while (getEntryDepth() < overlays.length) {
    window.history.pushState(
      {...window.history.state, overlayDepth: getEntryDepth() + 1},
      "",
    );
  }
};

/**
 * Plant den Abgleich für den nächsten Takt. Mehrere Wechsel im selben Schritt
 * ergeben so nur einen Abgleich, und eine Navigation direkt nach dem Schliessen
 * ist dann schon erfolgt.
 */
const scheduleSync = (): void => {
  if (isSyncScheduled) return;
  isSyncScheduled = true;
  setTimeout(syncHistory, 0);
};

/**
 * Reagiert auf jede Bewegung im Verlauf und entscheidet, ob sie einen Dialog
 * oder den Router betrifft.
 *
 * @param event Ereignis des Browsers.
 */
const handlePopState = (event: PopStateEvent): void => {
  const wasRemovingEntries = isRemovingEntries;
  isRemovingEntries = false;

  // Bleibt der Dialog offen (zum Beispiel wegen einer Rückfrage), bekommt er so
  // seinen Eintrag zurück
  scheduleSync();
  if (wasRemovingEntries) {
    event.stopImmediatePropagation();
    return;
  }

  if (overlays.length === 0) return;
  if (pageIndex !== getPageIndex()) return;

  // Der Router darf nichts merken, sonst laufen Effekte mit `location` nochmals
  event.stopImmediatePropagation();
  // Bei «Vorwärts» wird die Tiefe grösser, dann schliesst nichts
  if (getEntryDepth() < overlays.length) {
    overlays.at(-1)?.onBack();
  }
};

/**
 * Meldet einen offenen Dialog an, damit «Zurück» ihn schliesst.
 *
 * @param onBack Schliesst den Dialog. Darf ihn auch offen lassen.
 * @returns Abmeldung beim Schliessen. Mehrfaches Aufrufen schadet nicht.
 * @example
 * const unregister = registerOverlay(() => closeDialog());
 * unregister();
 */
export const registerOverlay = (onBack: () => void): (() => void) => {
  const overlay: Overlay = {onBack};

  overlays.push(overlay);
  scheduleSync();

  return () => {
    const position = overlays.indexOf(overlay);
    if (position === -1) return;
    overlays.splice(position, 1);
    scheduleSync();
  };
};

/**
 * Beginnt, auf «Zurück» zu hören. Einmal beim Start aufrufen, bevor der Router
 * rendert: Nur wer zuerst zuhört, kann ihm ein Ereignis vorenthalten.
 *
 * Entfernt auch einen Eintrag, der nach dem Neuladen mit offenem Dialog übrig ist.
 */
export const installOverlayHistory = (): void => {
  window.addEventListener("popstate", handlePopState);
  scheduleSync();
};
