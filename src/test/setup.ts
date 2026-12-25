/**
 * Vitest-Setup: Wird vor jeder Testdatei geladen.
 *
 * - Registriert die DOM-Matcher von `@testing-library/jest-dom`
 *   (zum Beispiel `toBeInTheDocument`) für alle Tests.
 * - Testing Library erkennt Fake-Timer nur über ein globales `jest`-Objekt.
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
