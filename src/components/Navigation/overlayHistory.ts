/**
 * Lässt «Zurück» im Browser den obersten Dialog schliessen, statt die Seite zu
 * verlassen.
 *
 * Alle offenen Dialoge und Schubladen teilen sich einen Eintrag im
 * Browserverlauf, mit gleicher Adresse und den Daten des Routers. Bleibt nach
 * «Zurück» ein Dialog offen, wird dieser Eintrag mit «Vorwärts» zurückgeholt und
 * nicht neu angelegt: Chrome überspringt bei «Zurück» alle Einträge der App,
 * sobald einer ohne Klick oder Taste entstanden ist.
 *
 * Bewusst ohne React und Router-Hooks, weil `CustomDialog` ausserhalb des
 * Routers liegt.
 *
 * Bekannte Grenze: Wird wenige Millisekunden nach dem Schliessen navigiert,
 * holt das laufende Entfernen die alte Adresse zurück. Direkt nacheinander
 * (`close(); navigate();`) ist kein Problem. Öffnet sich ein Dialog ohne Klick
 * oder Taste, kann Chrome seinen Eintrag überspringen.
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
/** Ob sich der Browser gerade in unserem Auftrag im Verlauf bewegt. */
let isMovingInHistory = false;
/** Seite, zu der die offenen Dialoge gehören (`idx` des Routers). */
let pageIndex: number | undefined;
/** Ob unser Eintrag nach «Zurück» direkt vor der aktuellen Stelle liegt. */
let canRestoreEntry = false;

/** Ob die aktuelle Stelle im Verlauf der Eintrag für offene Dialoge ist. */
const hasOverlayEntry = (): boolean => {
  return window.history.state?.isOverlay ?? false;
};

/** Nummer der Seite, die der Router in jeden Eintrag schreibt. */
const getPageIndex = (): number | undefined => {
  return window.history.state?.idx;
};

/**
 * Bewegt den Browser im Verlauf. Das geschieht verzögert, `handlePopState`
 * erkennt am Merker, dass die Bewegung von uns kommt.
 *
 * @param steps Anzahl Schritte, negativ für zurück.
 */
const moveInHistory = (steps: number) => {
  isMovingInHistory = true;
  window.history.go(steps);
};

/** Sorgt dafür, dass es genau dann einen Eintrag gibt, wenn ein Dialog offen ist. */
const syncHistory = (): void => {
  isSyncScheduled = false;

  // Der Browser ist noch unterwegs, `history.state` zeigt den alten Stand.
  // Danach folgt ein weiterer Abgleich
  if (isMovingInHistory) return;

  // Nach einem Seitenwechsel führt «Vorwärts» nicht mehr zu unserem Eintrag
  const isRestorable = canRestoreEntry && pageIndex === getPageIndex();
  canRestoreEntry = false;
  pageIndex = getPageIndex();
  const needsEntry = overlays.length > 0;

  if (hasOverlayEntry() === needsEntry) return;

  if (!needsEntry) {
    // Kein Dialog mehr offen, aber der Eintrag ist noch da: entfernen
    moveInHistory(-1);
  } else if (isRestorable) {
    // Dialog ist nach «Zurück» noch offen: den bestehenden Eintrag zurückholen
    moveInHistory(1);
  } else {
    // Dialog wurde gerade geöffnet: neuen Eintrag anlegen
    window.history.pushState({...window.history.state, isOverlay: true}, "");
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
  const wasMovingInHistory = isMovingInHistory;
  isMovingInHistory = false;

  // Bleibt der Dialog offen (zum Beispiel wegen einer Rückfrage), bekommt er so
  // seinen Eintrag zurück
  scheduleSync();
  if (wasMovingInHistory) {
    event.stopImmediatePropagation();
    return;
  }

  if (overlays.length === 0) return;
  if (pageIndex !== getPageIndex()) return;

  // Der Router darf nichts merken, sonst laufen Effekte mit `location` nochmals
  event.stopImmediatePropagation();
  // Der verlassene Eintrag liegt jetzt direkt vor uns. Bleibt ein Dialog offen,
  // holt ihn der Abgleich zurück
  canRestoreEntry = true;
  overlays.at(-1)?.onBack();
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
