# Chuchipirat – CLAUDE.md

## Project

Chuchipirat is a free, open-source web app for Swiss youth organizations (scouts, guides) to plan camp kitchens. React/TypeScript frontend with Material UI, Supabase/Postgres backend. Non-profit, volunteer-run.

The app is **multi-user**: multiple cooks collaborate on the same camp (event). This affects every architectural decision — RLS policies, Realtime subscriptions, and state management must account for concurrent access by different users on the same data.

The app is used on **desktop/tablet** during camp preparation and on **mobile** during the camp itself. All UI must be responsive and functional on both.

## Core Principles

1. **Plan first, code second.** Always create a plan before writing code. Discuss the approach, outline the steps, get confirmation. Never jump straight into implementation. **If something goes sideways during implementation, STOP immediately.** Don't push forward with workarounds — switch back to planning and re-plan including verification steps.
2. **Prove it works.** No task is complete without verification. Run tests, check the browser, validate the migration chain. If you can't prove it works, it's not done.
3. **Use subagents for complex tasks.** Offload heavy subtasks (research, testing, refactoring) to subagents to keep the main context clean and focused.
4. **Fix bugs autonomously.** If you encounter a bug during work — fix it. Don't stop to ask, don't wait for instructions. Fix it, test it, move on.
5. **Learn from mistakes.** When something goes wrong, add it to the Anti-Patterns section below so future sessions don't repeat the same error.
6. **Track tech debt.** When you encounter code that violates current conventions during work — don't fix it unless it's part of the current task. Instead, append it to `.claude/docs/tech-debt.md` under the matching category. Include the file path, a short description of the violation, priority (hoch/mittel/tief), and complexity (klein/mittel/gross). If no matching category exists, create one.
7. **Demand elegance, not over-engineering.** For non-trivial changes, pause and ask: "Is there a simpler, more elegant way?" If a fix feels hacky, step back and implement the clean solution. But skip this for obvious, isolated fixes — don't over-engineer simple things.
8. **Minimal impact.** Only touch what's necessary for the current task. No side effects, no "while I'm here" refactors that introduce new bugs. Find root causes instead of temporary fixes.

## Development Workflow

1. Make changes
2. Typecheck: `npx tsc --noEmit`
3. Run tests: `npx vitest run <pattern>` (`npm run test` starts watch mode with coverage). Before writing a test, read `.claude/docs/testing.md`
4. Lint: `npm run lint`
5. Before PR: `npm run lint && npx tsc --noEmit && npx vitest run`

## Environments

Three environments: **DEV / TEST / PROD**.

**NEVER work directly against the PROD environment.** No migrations, no queries, no data changes in production. All work happens in DEV or TEST first.

## TypeScript / React

- Strict mode, no `any` — use `unknown` and narrow
- Prefer `type` over `interface`
- New enums **must** use string values matching the PostgreSQL ENUM labels (e.g. `enum Diet { meat = 'meat', vegetarian = 'vegetarian' }`). Never create numeric enums. Existing numeric enums are migration debt (see `tech-debt.md`).
- Functions: max 20 lines, single responsibility, descriptive names
- Named exports only, no default exports
- JSDoc/TSDoc on all public functions — **in German**
- Data Access Layer (DAL): all Supabase calls go through Repository/DAL functions, never direct in components
- **Material UI only** — do not introduce other UI frameworks (no Tailwind, Chakra, Ant Design, etc.)
- Import MUI by path (`@mui/material/Button`, `@mui/icons-material/Add`), never from the barrel `@mui/material` / `@mui/icons-material` (ESLint enforces it; the barrels slow down every test file)

## Naming

- Component files: camelCase, the component itself PascalCase (`menuPlanCard.tsx` → `MenuPlanCard`)
- Hooks: camelCase with `use` prefix (`useMenuPlan.ts`)
- Utilities: camelCase (`formatQuantity.ts`)
- Classes alone in their file: file named exactly like the class (`ProductRepository.ts`)
- Constants: UPPER_SNAKE_CASE
- Files match their primary export name; topic first, role second (`synonymForm.tsx`, `useSynonymForm.ts`)
- Dot suffixes only `.class.ts`, `.types.ts`, `.reducer.ts`, `.styles.ts`, `.mock.ts`, `.test.ts(x)`; details and folder size in `.claude/docs/architecture.md`
- **No single-letter or cryptic variable names** — not even in arrow functions, lambdas, or short callbacks. Use descriptive names (e.g. `material` not `m`, `recipe` not `r`).

## Anti-Patterns (Fehler, die nicht wiederholt werden dürfen)

- This project uses `npm`. Do NOT suggest switching to bun, yarn, or pnpm.
- Do NOT create Firestore references — all new code targets Supabase/Postgres
- Do NOT skip RLS policies on any new table
- Do NOT use `console.log` for error handling — errors are logged via Sentry. Use proper error boundaries and Sentry captures.
- Do NOT modify migration files that have already been applied
- Do NOT hardcode environment-specific values — use env variables
- Do NOT write English comments in code — comments and JSDoc/TSDoc are in **German**. Code (variable names, function names) is in English. UI strings are in German (Swiss).
- Do NOT write or change user-visible texts (labels, buttons, help and error texts, dialogs, `aria-label`, emails) without following `.claude/docs/ux-writing.md` — tone per situation, «du», glossary, «zum Beispiel» instead of «z.B.», gender star. On contradictions or gaps: ask, don't invent a new style.
- Do NOT use single-letter variable names. Use Clean Code naming conventions. Name things properly and descriptively.
- Do NOT introduce UI libraries other than Material UI
- Do NOT run any operation against the PROD environment
- Do NOT use `new Date("YYYY-MM-DD")` for Postgres `date` columns — it parses as UTC midnight, which in CET/CEST becomes the previous day. Use `parseLocalDate()` from `src/utils/dateUtils.ts` instead.
- Do NOT use `.toISOString().split("T")[0]` to format dates for Postgres — it converts to UTC, shifting the day in CET/CEST. Use `formatLocalDate()` from `src/utils/dateUtils.ts` instead.

## Git

- Branch naming: `feature/`, `fix/`, `refactor/`, `migration/`, `chore/`
- Commit messages: conventional commits (feat, fix, refactor, docs, chore)
- One logical change per commit
- Always rebase on `develop` before PR (`main` only receives release PRs from `develop`, see `.claude/docs/git-workflow.md`)

## Database Migrations

Details (baseline files, adding new migrations, running locally) live in `supabase/CLAUDE.md` and `.claude/docs/database-and-supabase.md`. Never modify baseline files or already-applied migrations.

## Verification

- After schema changes: run `supabase db reset` and verify migration chain
- After UI changes: check in browser, test responsive behavior on **desktop, tablet and mobile viewports**
- After DAL changes: run related integration tests
- After RLS changes: test with different user roles

## Detailed Docs

For deeper context, see `.claude/docs/`:

| File                        | When to consult                                                   |
| --------------------------- | ----------------------------------------------------------------- |
| `architecture.md`           | Creating new features, understanding the 3-layer pattern          |
| `conventions.md`            | Email templates, language rules, error logging                    |
| `mobile.md`                 | Changing UI: mobile top tasks, breakpoints, review criteria       |
| `database-and-supabase.md`  | Creating/modifying tables, writing Repositories, RLS, enums       |
| `tech-debt.md`              | Tracking and reviewing convention violations and cleanup tasks    |
| `testing.md`                | **Every unit/component test**: Vitest setup, mocking, file structure, pitfalls |
| `manual-testcases.md`       | Writing or generating integration test cases                      |
| `refactoring-guidelines.md` | Refactoring code (naming, functions, performance, React patterns) |
| `security-guidelines.md`    | Forms, auth flows, file uploads, RLS, input validation            |
| `git-workflow.md`           | Creating, Branches, Working with Git and commintg                 |
| `sentry-bugfix-workflow.md` | Triaging and fixing Sentry-reported issues (noise vs. real bugs)  |
| `coaching-workflow.md`      | Multi-package features: user codes, Claude plans/tests/reviews (`/coach`) |
| `release-notes.md`          | Writing user-facing Helpcenter release notes for a release batch  |
| `ux-writing.md`             | **Every user-visible text**: tone, address, glossary, gendering, spelling, form/list patterns |

## Helpcenter

The user-facing documentation lives in a **separate repo**, not in this one: `~/Developer/chuchipirat-helpcenter` (Jekyll + Just the Docs, GitHub `chuchipirat/chuchipirat.github.io`, published as `help.chuchipirat.ch` on push to `main`). Its own `CLAUDE.md` holds the writing conventions (German, "du", page structure, callouts) — read it before writing a page.

- Pages: `docs/<subdirectory>/<page>.md` (e.g. `docs/admin/cron_jobs.md`). Images next to them in `images/`.
- App → page mapping: `src/components/Navigation/helpCenter.ts` (`getMatchingHelpPage`, URL = `HELPCENTER_URL/docs/<subdirectory>/<page>`). The `page` name in the mapping must equal the markdown file name.
- New page or feature: add the route mapping + test here **and** the markdown page there. For admin pages also list it in `docs/admin/system.md` (permissions table + link).
- Changelog: `docs/others/release_notes.md` (see `.claude/docs/release-notes.md`).
- The helpcenter repo may have uncommitted work of the user — never touch files you did not change, and never commit there without being asked.

## Commands

Reusable workflows live in `.claude/commands/`. Check there before building new ones.
