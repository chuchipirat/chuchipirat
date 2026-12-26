# Conventions

Consult this file for project-wide conventions that don't fit into architecture, database, or security docs.

## Language

- Code (variable names, function names, class names): **English**
- Comments, JSDoc/TSDoc documentation: **German**
- UI strings, user-facing text, email content: **German (Swiss)**
- Documentation in `.claude/docs/`: English (except Obsidian testcase docs which are German)
- Commit messages: English (conventional commits)

## UI Framework

- **Material UI (MUI) only** — do not introduce other UI frameworks
- Import MUI components, hooks and icons by path (`import Button from "@mui/material/Button"`, `import {useTheme} from "@mui/material/styles"`, `import AddIcon from "@mui/icons-material/Add"`), never from the barrels `@mui/material` / `@mui/icons-material`. They load every component or icon, in every test file and in the dev server. ESLint rejects them; type-only imports are fine.
- All components must be responsive: desktop/tablet for camp preparation, mobile for on-site use during the camp

## JSX

- Fragments: use the short form `<>…</>` in new code. Use `<React.Fragment key={…}>` only where a `key` is needed (fragments inside `.map()`), since the short form cannot take one.
- Existing `React.Fragment` without a `key` is not migration debt; leave it unless the surrounding code is being rewritten anyway.

## UI Texts

All user-visible texts live in `src/constants/text/` (wording rules: `ux-writing.md`). Every text file is re-exported by the barrel `src/constants/text/index.ts`.

**Import them as one namespace from the barrel**, not as single names with an alias:

```tsx
// ✅ new code
import * as TEXT from "../../constants/text";

<Button>{TEXT.SAVE}</Button>;

// ❌ old style, don't add new ones
import {SAVE as TEXT_SAVE} from "../../constants/text";
```

- **Size and speed are the same.** Vite only bundles the texts that are used; `TEXT.SAVE` is a fixed access just like a named import. Measured on 2026-12-25: unused texts are not in the bundle, and switching `products.tsx` to `TEXT.X` changed the bundle by 0 bytes.
- **Never use `TEXT` dynamically**: no `TEXT[key]`, `Object.keys(TEXT)`, `{...TEXT}`, and don't pass `TEXT` as a whole to a function. Then the bundler can no longer tell which texts are used and includes all of them. For a value → text lookup, use a mapping object from `mappings.ts` (for example `DIET_TYPES[diet]`).
- **Always the barrel**, never a single text file (`constants/text/productQa`). Then a text can move to another text file without touching any component.
- **Names stay unique across all text files.** The barrel re-exports everything into one namespace; TypeScript reports a clash as an error.
- **Existing imports** with `X as TEXT_X` are not changed on their own. Switch a file to `TEXT.X` when you work in it anyway, in the same commit.

### Text files

- One text file per page or feature (`nameRules.ts`, `expenseTracking.ts`), named like the feature folder. A large file is fine as long as it belongs to one feature.
- General terms that appear in many places (buttons, field labels like «Einheit» or «Alle») live in `buttons.ts` and `fields.ts`. Before adding a text, search whether the same wording already exists and reuse it, instead of a second constant with the same value.
- New texts never go into the grab-bag files `shared.ts`, `mappings.ts` or `admin.ts` if they belong to one feature. When you work on a feature whose texts live there, move that section into the feature's own text file (one commit, no wording change).

## Error Logging

- All error logging goes through **Sentry**
- Do NOT use `console.log` / `console.error` for production error handling
- Use proper error boundaries in React for UI errors
- Use Sentry captures for async/backend errors

## Email Templates

Templates live in `supabase/volumes/auth/templates/`.

- **Font**: `'Roboto', 'Helvetica Neue', Arial, sans-serif`
- **Primary color**: `#006064` (teal) for header background, buttons, and accent links
- **Header image**: Always include the Chuchipirat logo:
  ```
  https://chuchipirat.ch/images/email/mail-header-white.png
  ```
  Use `width="220"` and `max-width: 220px`
- **Language**: All email text in German
- **Footer**: Include `hallo@chuchipirat.ch` as contact
