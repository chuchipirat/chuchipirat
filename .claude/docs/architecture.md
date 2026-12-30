# Application Architecture

Consult this file when creating new features, components, or repositories.

## 3-Layer Pattern

```
UI Component  →  Domain Service (.class.ts)  →  Repository
   (tsx)         (pure business logic)           (persistence/CRUD)
```

**The UI never calls the Repository directly.** It accesses data through the `DatabaseContext` (`useDatabase()`) which exposes Repository methods, and calls Domain Service classes for business logic (validation, transformations, scaling).

### Layer Responsibilities

| Layer              | Location                                     | Responsibility                                          | DB Access?          |
| ------------------ | -------------------------------------------- | ------------------------------------------------------- | ------------------- |
| **Repository**     | `src/components/Database/Repository/`        | CRUD, `toRow()`/`toDomain()` mapping, query filters     | Yes                 |
| **Domain Service** | `src/components/<Feature>/<entity>.class.ts` | Validation, transformations, computed values, factories | **No**              |
| **UI Component**   | `src/components/<Feature>/<component>.tsx`   | Rendering, user interaction, state management           | Via `useDatabase()` |

## Folder Size

A folder should stay easy to scan. Count the files **directly** in a folder; `__tests__/`, `__mocks__/` and sub-folders don't count.

| Files in the folder | What to do                                                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------- |
| up to ~15           | Fine.                                                                                                       |
| 15–20               | Before adding the next file, look for a group of files that changes together and could become a sub-folder. |
| more than 20        | Split it the next time you work in this folder, unless it is one of the exceptions below.                   |

Check this when you add a file to a folder and at the end of every story (review before the PR).

### How to split

Split **by sub-topic, not by file type** (no `types/`, `classes/`, `hooks/`, `ui/` folders): files that change together live together, and the suffix (`.class.ts`, `.types.ts`, `.tsx`) already shows the kind of file. A hook belongs next to the component that uses it, a validation next to its form.

- The entry point stays at the top level: the page or dialog component, its reducer and its data hook. Name it after the folder (`NameRules/dialogNameRules.tsx`), so it is obvious where to start reading.
- Sub-folders are PascalCase and named after the sub-topic (`Synonyms/`, `RuleTester/`), like the feature folders above them.
- `__tests__/` and `__mocks__/` move into the sub-folder with their files.
- No barrel files (`index.ts`) per folder: they hide where code lives, make circular imports likely and slow down the tests. Import from the file itself.
- Stay flat below that: a feature with more than two levels of sub-folders is usually two features.

Example 1 (`src/components/Event/ExpenseTracking/`, split before Epic 7 of the expense tracking):

```
ExpenseTracking/
  expenseTracking.tsx, expenseTracking.reducer.ts, useExpenseTrackingData.ts
  Budget/      budget.class.ts, budget.types.ts, budgetCard.tsx, …
  Expense/     expense.class.ts, expense.types.ts, expenseList.tsx, …
  Evaluation/  expenseStatistics.class.ts, expenseEvaluation.tsx, charts, …
```

Example 2 (`src/components/Product/NameRules/`, one dialog with four tabs, 26 files → 10 at the top):

```
NameRules/
  dialogNameRules.tsx, useNameRulesEditor.ts, saveNameRulesChanges.ts, diffNameRules.ts, nameRules.types.ts, …
  Synonyms/    synonymsTab.tsx, synonymForm.tsx, synonymListItem.tsx, useSynonymForm.ts
  Words/       nameWordsTab.tsx, nameWordForm.tsx, nameWordListItem.tsx, useNameWordForm.ts
  Aliases/     aliasesTab.tsx, aliasValidation.ts, useAliasForm.ts, useAliasMaterials.ts
  RuleTester/  ruleTesterTab.tsx, useRuleTester.ts, compareRuleResults.ts, toHintRows.ts
```

### Exceptions

- **Folders of one uniform kind** stay flat, even when large: `Database/Repository/` holds one `<Entity>Repository.ts` per table, and you find them by name. Sub-folders would only add a level to click through.
- **`Shared/`** has no feature to group by. Group it by topic instead (`dialogs/`, `utils/`, and for example `Pdf/` or `Storage/`).

### Moving files

Do the split as a pure move (`git mv` + updated imports, no behaviour change) in its own commit, for example `refactor(product): NameRules nach Tabs gliedern`. Don't restructure folders you are not working in; move them when a story touches them anyway.

## File Names

| Kind of file                           | Name                                  | Example                                      |
| -------------------------------------- | ------------------------------------- | -------------------------------------------- |
| Component                              | camelCase, export PascalCase          | `dialogProduct.tsx` → `DialogProduct`        |
| Hook                                   | `use` + PascalCase, one hook per file | `useSynonymForm.ts`                          |
| Function or utility                    | camelCase, named after its export     | `toHintRows.ts` → `toHintRows`               |
| Class whose file holds only that class | exactly the class name                | `ProductRepository.ts`, `DatabaseService.ts` |
| Domain service                         | `<entity>.class.ts`                   | `recipe.class.ts`                            |

- **One main export per file**, and the file is named after it (apart from case for components).
- **Topic first, role second** (`synonymForm.tsx`, `synonymListItem.tsx`, `useSynonymForm.ts`), so related files sit next to each other in the explorer. The established `dialog<Thing>.tsx` for dialogs stays.
- **Only these dot suffixes**, each with a fixed meaning: `.class.ts` (domain service), `.types.ts`, `.reducer.ts`, `.styles.ts`, `.mock.ts` (in `__mocks__/`), `.test.ts` / `.test.tsx` (in `__tests__/`). No other dots in file names (`menuplan.menucard.tsx` → `menuCard.tsx`).

### File header

Every new source file starts with a short German `/** … */` comment above the imports: what the file is for, where it is used, and what it leaves to other files. It does not repeat the JSDoc of the component or function below. Example: `src/components/Product/NameCheck/nameHints.tsx`.

Existing files without a header get one when you work on them.

### Where styles live

- Styles used in one component stay in its `sx`, or as a constant above the component.
- A `.styles.ts` file goes into **`src/constants/styles/`**, not next to the component, and is named after the topic (`eventCard.styles.ts`). Create one when the styles are shared by several components or would hide the structure of the JSX.
- When a component has several layouts, keep both values of a property side by side (see `byLayout` in `eventCard.styles.ts`) instead of writing two style objects that drift apart. The rules for mobile and desktop are in `mobile.md`.

Existing files that don't follow the naming:

- **Dot names** (`menuplan.menucard.tsx`, `menuplan.headerRow.tsx`, …): rename when you work in that folder, as part of the pure-move commit described above.
- **PascalCase component files** (`Home.tsx`, `AlertMessage.tsx`, …): leave them. Only the case would change, and a case-only rename is error-prone on macOS (case-insensitive file system, while CI on Linux is case-sensitive).

## Repository Architecture

The Supabase persistence layer follows this structure:

```
DatabaseContext (useDatabase() hook)
  └── DatabaseService (singleton, bundles all repositories)
        └── BaseRepository (abstract CRUD with caching)
              └── Concrete Repository (toRow/toDomain mapping)
                    └── Supabase client → Postgres
```

**Key files:**

- `src/components/Database/DatabaseContext.tsx` — React Context + `useDatabase()` hook
- `src/components/Database/DatabaseService.ts` — Central entry point, exposes all repositories
- `src/components/Database/Repository/BaseRepository.ts` — Abstract base with `insert`, `findById`, `findMany`, `update`, `patch`, `upsert`, `increment`, `remove`, `subscribe`

## When to Keep a Domain Service vs. Domain Interface

- **Keep `.class.ts`** if the entity has **business logic** (validation, scaling, transformations, factory methods). Strip all DB/Firebase code — it becomes a **pure logic service**.
  - Examples: `Recipe` (~19 business logic methods), `Product` (merging, conversion), `Event`, `Material`
- **Use only a Domain Interface** (defined in the Repository file) if the entity is a **simple data structure** with no business logic beyond what the Repository handles.
  - Examples: `GlobalSettings` (just two booleans), `SystemMessage` (only validTo normalization, handled in Repository)

## Admin Client

The `DatabaseService` exposes an `admin` namespace with service-role client instances (bypasses RLS), used only for data migration. It is `null` if `REACT_APP_SUPABASE_SERVICE_ROLE_KEY` is not configured.

- Use the **regular Supabase client** for reads and writes from authenticated users — ensures `auth.uid()` is available in defaults and triggers
- Only use the **admin client** for operations that genuinely need to bypass RLS (e.g. data migration, cross-user operations)
- `BaseRepository` accepts `authUser` in CRUD methods for API consistency, but audit columns are populated **automatically by the database** via defaults and triggers — the app does **not** set them manually
