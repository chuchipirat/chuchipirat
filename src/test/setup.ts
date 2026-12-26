/**
 * Vitest-Setup: Wird vor jeder Testdatei geladen.
 *
 * - Registriert die DOM-Matcher von `@testing-library/jest-dom`
 *   (zum Beispiel `toBeInTheDocument`) für alle Tests.
 * - Testing Library erkennt Fake-Timer nur über ein globales `jest`-Objekt.
 * - `structuredClone` muss Objekte aus dem Realm des Tests liefern.
 * - Ohne Mock trifft keine Media Query zu (`matchMedia` fehlt).
 */
import "@testing-library/jest-dom/vitest";

// Ohne dieses Objekt wartet `waitFor` bei `vi.useFakeTimers()` auf echte
// Intervalle, die nie ablaufen. Testing Library ruft damit nur
// `jest.advanceTimersByTime` auf, mehr braucht es nicht.
Object.assign(globalThis, {
  jest: {
    advanceTimersByTime: (milliseconds: number) =>
      vi.advanceTimersByTime(milliseconds),
  },
});

// jsdom wertet Media Queries auf einem festen Bildschirm von 1024 px aus; MUI
// zeigt damit das Tablet-Layout. Die Tests gehen davon aus, dass keine Media
// Query zutrifft. Wer eine bestimmte Breite braucht, mockt `matchMedia` im
// Test und entfernt den Mock danach mit `delete window.matchMedia`.
Reflect.deleteProperty(window, "matchMedia");

/**
 * Klont einen Wert wie `structuredClone`, erzeugt aber alle Objekte im
 * aktuellen Realm. Unterstützt Objekte, Arrays, Date, RegExp, Map, Set,
 * Typed Arrays und Zyklen; Klasseninstanzen werden wie im Browser zu
 * einfachen Objekten mit ihren eigenen Feldern.
 *
 * @param value Der zu klonende Wert.
 * @param seen Bereits geklonte Objekte, damit Zyklen erhalten bleiben.
 * @returns Die Kopie.
 * @throws {DOMException} Bei Funktionen und Symbolen, wie das Original.
 * @example
 * cloneInRealm({date: new Date(0)}).date instanceof Date // true
 */
const cloneInRealm = <T>(value: T, seen = new Map<object, unknown>()): T => {
  if (typeof value === "function" || typeof value === "symbol") {
    throw new DOMException(
      `${String(value)} could not be cloned.`,
      "DataCloneError",
    );
  }
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) return seen.get(value) as T;
  return cloneObject(value, seen) as T;
};

/**
 * Klont ein Objekt je nach Typ; Hilfsfunktion von `cloneInRealm`.
 *
 * @param source Das zu klonende Objekt.
 * @param seen Bereits geklonte Objekte.
 * @returns Die Kopie im aktuellen Realm.
 */
const cloneObject = (source: object, seen: Map<object, unknown>): unknown => {
  if (
    source instanceof Date ||
    Object.prototype.toString.call(source) === "[object Date]"
  ) {
    return new Date((source as Date).getTime());
  }
  if (Object.prototype.toString.call(source) === "[object RegExp]") {
    const regExp = source as RegExp;
    return new RegExp(regExp.source, regExp.flags);
  }
  if (ArrayBuffer.isView(source)) {
    const view = source as unknown as {
      constructor: {name: string};
      slice: () => unknown;
    };
    const RealmConstructor = (globalThis as Record<string, unknown>)[
      view.constructor.name
    ] as (new (items: unknown) => unknown) | undefined;
    return RealmConstructor ? new RealmConstructor(view.slice()) : view.slice();
  }
  return cloneContainer(source, seen);
};

/**
 * Klont Map, Set, Array und einfache Objekte rekursiv.
 *
 * @param source Das zu klonende Objekt.
 * @param seen Bereits geklonte Objekte.
 * @returns Die Kopie im aktuellen Realm.
 */
const cloneContainer = (
  source: object,
  seen: Map<object, unknown>,
): unknown => {
  const tag = Object.prototype.toString.call(source);
  if (tag === "[object Map]") {
    const copy = new Map();
    seen.set(source, copy);
    (source as Map<unknown, unknown>).forEach((entry, key) =>
      copy.set(cloneInRealm(key, seen), cloneInRealm(entry, seen)),
    );
    return copy;
  }
  if (tag === "[object Set]") {
    const copy = new Set();
    seen.set(source, copy);
    (source as Set<unknown>).forEach((entry) =>
      copy.add(cloneInRealm(entry, seen)),
    );
    return copy;
  }
  const copy: Record<string, unknown> | unknown[] = Array.isArray(source)
    ? []
    : {};
  seen.set(source, copy);
  for (const [key, entry] of Object.entries(source)) {
    (copy as Record<string, unknown>)[key] = cloneInRealm(entry, seen);
  }
  return copy;
};

// Im Pool `vmThreads` läuft jede Testdatei in einem eigenen Realm, das
// eingebaute `structuredClone` liefert aber Objekte aus dem Realm von Node.
// Dann schlagen `toStrictEqual` und `instanceof Date` fehl, obwohl der Inhalt
// stimmt. Nur in diesem Fall ersetzen; unter `forks` bleibt das Original.
if (Object.getPrototypeOf(structuredClone({})) !== Object.prototype) {
  globalThis.structuredClone = ((value: unknown) =>
    cloneInRealm(value)) as typeof structuredClone;
}
