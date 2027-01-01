# Testing (Vitest)

Unit and component tests run with **Vitest** on the same Vite config as the app (`vite.config.ts`, block `test`), with jsdom and React Testing Library. Read this before writing a test or changing the test setup.

## Commands

| Command                      | What it does                                                    |
| ---------------------------- | --------------------------------------------------------------- |
| `npx vitest run <pattern>`   | Run matching test files once (the default while working)        |
| `npx vitest run`             | Whole suite, about 30 s locally                                 |
| `npm run test`               | Watch mode with coverage                                        |
| `npm run test:coverage`      | One run with coverage (v8)                                      |
| `npm run test:ui`            | Vitest UI in the browser (watch mode)                           |
| `npm run test:report`        | One run, then serves the HTML report from `.vitest`             |

Coverage is measured with v8 since the switch from Jest (istanbul); the numbers are not comparable with older ones. Baseline 2026-12-25: statements 64.3 %, branches 54.4 %, functions 63.4 %, lines 64.9 %.

CI (`.github/workflows/ci.yml`) splits the suite into three parallel parts (`--shard`). The job **«Tests»** merges their blob reports and computes the coverage; it is a required check in the ruleset, do not rename it.

## Setup

- `globals: true`: `describe`, `test`, `expect`, `vi` need no import.
- `src/test/setup.ts` runs before every file: loads jest-dom matchers, a small `jest` object so Testing Library detects fake timers, and a realm-safe `structuredClone` (see Pool below). Do not import `@testing-library/jest-dom` in test files.
- `VITE_*` values are fixed in `test.env`; `.env` files are not loaded in tests.
- Every import ending in `/supabaseClient` resolves to `src/components/Database/__mocks__/supabaseClient.ts` (`test.alias`), so no test creates a real Supabase client.
- `window.matchMedia` is removed in the setup file, so no media query matches (jsdom would evaluate them on a fixed 1024 px screen, which is MUI's tablet layout). A test that needs a specific width mocks `window.matchMedia` and removes the mock afterwards with `delete window.matchMedia` (example: `src/components/Product/NameCheck/__tests__/nameHints.test.tsx`).

## Files

- Tests live in `__tests__/` next to the code, named `<topic>.test.ts(x)`. **Every file in `__tests__/` runs as a test suite**, so shared test data and helpers go into `__mocks__/<topic>.mock.ts(x)` next to it (example: `src/components/Event/ExpenseTracking/__mocks__/expenseTrackingPage.mock.tsx`).
- Keep a single test file fast. Tests inside one file run one after another, so a file that takes 20 s or more alone sets the floor for the whole run. Split it by topic (`expenseTracking.test.tsx`, `expenseTracking.expenses.test.tsx`, `expenseTracking.report.test.tsx`).
- `vi.mock` calls stay in each test file, also when files share fixtures: Vitest hoists them only within the file that contains them.

## Imports (also in app code)

- **Import MUI by path, never from the barrel**: `import Button from "@mui/material/Button"`, `import AddIcon from "@mui/icons-material/Add"`, theme helpers from `@mui/material/styles`. The barrel `@mui/icons-material` loads every icon, which cost about 2.6 s per test file (a path import: 0.17 s); `@mui/material` about 0.7 s. ESLint (`no-restricted-imports`) rejects barrel imports; type-only imports are allowed.
- To mock a MUI hook, mock the path the component imports from (for example `vi.mock("@mui/material/styles", …)` for `useTheme`).

## Mocking

- Mock only what the test needs to control (database, network, Sentry, time). Do not mock a module just because it is imported indirectly: Vitest loads ESM packages such as `@react-pdf/renderer` directly.

- `vi.mock` factories are hoisted above the imports. Use file variables in them only lazily (`(...args) => mockFn(...args)`) or create them with `vi.hoisted`.
- A factory must return an object with the named exports (`() => ({useCustomStyles: () => ({})})`), never a bare function or `undefined`.
- Partial mocks: `vi.mock(path, async () => ({...(await vi.importActual<typeof import("…")>("…")), override}))`. To get a mocked module inside a test: `await import("…")`.
- Mocks called with `new` (classes, `IntersectionObserver`) need `vi.fn(function () {…})`, not an arrow function.
- `vi.clearAllMocks()` only clears the call history, not `mockImplementation`/`mockResolvedValue` or `...Once` queues. Reset those with `mockReset()` in `beforeEach`.
- Hooks with a block body: `beforeEach(() => { mock.mockReset(); })`. An expression body returns the mock, and Vitest calls a returned function as cleanup after the test.
- Spies without an implementation need one: `vi.spyOn(window, "open").mockImplementation(() => null)`.
- Some older `useDatabase` mocks return a hardcoded `{}` and ignore the `DatabaseContext.Provider` value; check before testing against real repository methods.

## Pool `vmThreads`

Every test file runs in its own VM context inside one process. That makes module loading fast, but objects created by Node APIs come from a different realm:

- `instanceof` and `toStrictEqual` fail for them although the content is equal (for example `Buffer`, output of `TextEncoder` from `util`).
- `structuredClone` is replaced in `src/test/setup.ts` with a clone in the test's realm; do not add another polyfill.
- `isolate: false` (sharing modules between files) was tried and hangs; do not enable it without checking which tests rely on fresh modules.

## Environment pitfalls

- Fake timers: `vi.useFakeTimers()`; for timers that should advance on their own, `vi.useFakeTimers({shouldAdvanceTime: true})`. `waitFor` works with fake timers through the shim in the setup file.
- `process.env.TZ` really changes the time zone. Restore it with `delete process.env.TZ` when it was `undefined` before; assigning `undefined` sets the string `"undefined"` (= UTC) for all following tests.
- `window.location` and `window.location.reload` cannot be mocked in jsdom (neither `Object.defineProperty` nor `vi.spyOn`). Test the visible logic (the button appears), not the `reload()` call.
- `document.visibilityState` can be overridden: `Object.defineProperty(document, "visibilityState", {configurable: true, value: "visible"})`.
- `expect.fail("…")` instead of Jest's `fail()`.

## Changing the test setup

When changing `vite.config.ts` (`test`), the setup file, the pool or dependencies such as jsdom: compare **test counts per file** before and after (`npx vitest run --reporter=json --outputFile=<file>`), not only the totals. A file that fails to load disappears silently from the totals.
