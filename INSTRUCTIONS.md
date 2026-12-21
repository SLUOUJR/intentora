# Project instructions

Working rules for anyone, human or tool, changing this repository.

## Product principles

1. Behavior intent is the core. Any new element capability must be expressible in the behavior model and reach the generated prompt.
2. Free sketching first; components are suggestions the designer accepts, never forced.
3. Desktop and mobile are two views of the same element, not two copies.
4. Prompts are deterministic: the same project always produces the same text.
5. Arabic and RTL are first-class in both the interface and the output.
6. Local-first: no accounts, no server, no network calls.

## Architecture

```
src/
  model/        zod schemas (source of truth for types and import validation), factories, component heuristics, sample project
  store/        Zustand editor store: project, selection, viewport, tool, undo history
  persistence/  IndexedDB autosave (Dexie) and JSON import/export
  prompt/       layout analysis, behavior descriptions, per-tool profiles, prompt generator
  i18n/         locale registry and one messages file per language
  ui/           React components: top bar, sidebar, canvas (Konva), inspector, prompt dialog
e2e/            Playwright tests for the core flow
```

- Geometry lives in `element.frames.desktop` and `element.frames.mobile`; `null` means hidden on that viewport.
- Every edit goes through `useEditor().mutate`, which clones the project, records undo history, and coalesces rapid edits that share a key.
- Nesting in the prompt is inferred from geometry: an element fully inside a larger rectangle or image becomes its child.

### Canvas library

Konva (MIT) was chosen over the tldraw SDK because tldraw requires a license key in production (the free hobby license is non-commercial and shows a watermark), which conflicts with an MIT project anyone can self-host. Konva also lets the element data model stay entirely ours.

## Adding a language

1. Copy `src/i18n/locales/en.ts` to `<code>.ts` and translate every value; the `Messages` type enforces that every key exists.
2. Register it in `src/i18n/locales/index.ts` with its label and direction.

No component changes are needed. `npm test` checks keys and placeholders across locales.

## Adding a prompt target

Add an entry to `PROMPT_TARGETS` and `TARGET_PROFILES` in `src/prompt/targets.ts`. The shared specification is reused; a profile only changes the intro, stack guidance, workflow and closing lines.

## Code conventions

- TypeScript strict mode; no `any`.
- Names come from the product domain (element, frame, behavior, viewport, page, tokens).
- Comments are rare and explain why, not what.
- No dead code, no unused dependencies, pinned dependency versions.
- Commit messages follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Keep tool or assistant names out of file names, code and commit messages.

## Security rules

- No secrets in the repository. The app needs no environment variables today; if one is added, document it in `.env.example`.
- Imported files are size-limited and validated with the zod schema before reaching the store; stored data is re-validated on load.
- Uploaded images must be PNG, JPEG, WebP or GIF data URLs under 2 MB. SVG is rejected because it can carry scripts.
- User text is rendered through React or the canvas, never as HTML. Do not introduce `dangerouslySetInnerHTML`.
- `public/_headers` sets a strict Content Security Policy for static hosting.

## Before opening a pull request

```bash
npm run typecheck && npm test && npm run build
CHROME_PATH=/path/to/chrome npm run test:e2e   # CHROME_PATH is optional
```
