# Project instructions

Working rules for anyone, human or tool, changing this repository.

## Product principles

1. Behavior intent is the core. Any new element capability must be expressible in the behavior model and reach the generated prompt.
2. Free sketching first; components are suggestions the designer accepts, never forced.
3. Desktop and mobile are two views of the same element, not two copies.
4. Prompts are deterministic: the same project always produces the same text.
5. Arabic and RTL are first-class in both the interface and the output.
6. Self-contained: the server and its SQLite database run with the app, with no external service. The only outside network calls are Google Fonts, for the font names chosen in a project, and optional AI requests the user configures. Without a connection the canvas falls back to the bundled font.
7. AI is an assistant, never a requirement: every feature that uses a model has a deterministic path without one.

## Architecture

```
server/         Node server: accounts, plans, admin, sessions, projects, build previews, static files
scripts/        release archive and its file list
src/
  model/        zod schemas (source of truth for types and import validation), factories, component heuristics, sample project
  store/        Zustand editor store: project, selection, viewport, tool, undo history
  api/          typed client for the server API and the auth store
  persistence/  autosave to the server, JSON import/export, and the pre-0.0.3 IndexedDB store (read once to migrate)
  prompt/       layout analysis, behavior descriptions, per-tool profiles, prompt generator
  sketch/       pen drawings: stroke geometry, reading marks and arrows, wording and pictures
  quality/      deterministic spec check (gaps, contrast, tap targets) and health score
  ai/           provider presets, fetch-based client for three wire protocols, key storage, AI tasks
  studio/       section library, motion timeline, palettes, mirroring and change prompts (pure functions, no UI)
  settings/     settings schema shared with the server, and the store that syncs it
  commands/     command registry used by shortcuts and the command palette
  i18n/         locale registry and one messages file per language
  ui/           React components: auth and projects pages, editor, canvas (Konva), inspector, dialogs
e2e/            Playwright tests, run against a production build with a temporary database
```

- Geometry lives in `element.frames.desktop` and `element.frames.mobile`; `null` means hidden on that viewport.
- Every edit goes through `useEditor().mutate`, which clones the project, records undo history, and coalesces rapid edits that share a key.
- `settleProject` (`src/model/bounds.ts`) runs after every edit and on load: it keeps each frame inside its viewport and grows the page to fit. Canvas gestures use `limitMove` and `containFrame` from the same file, so what is dragged matches what is stored.
- `page.mobileLayout` is `auto` or `custom`. On `auto`, `arrangeMobile` (`src/model/responsive.ts`) rebuilds the mobile frames from desktop after each edit. Moving or resizing something on mobile sets `custom`, and `matchDesktop()` sets it back. Files saved before this field existed load as `custom`, so their mobile layout is never overwritten.
- On the way to mobile, shapes that overlap are treated as one picture and scaled together, and columns are read one at a time (`src/model/responsive.ts`).
- Style rules shared by the canvas, the running site and the prompt (gradient, shadow, opacity, weight, alignment) live in `src/model/appearance.ts`, so the three cannot drift apart. A new style field needs a default in the schema, an entry in `src/studio/changes.ts` and a line in the prompt.
- Text is typed on the canvas in `src/ui/canvas/TextEditor.tsx`, and `fitTextFrame` keeps its box as tall as the words. Alignment guides and align/distribute are pure functions in `src/model/guides.ts` and `src/model/arrange.ts`.
- Nesting in the prompt is inferred from geometry: an element fully inside a larger rectangle or image becomes its child.

### Server

- `node:http` and `node:sqlite` only, so installing needs no native build. `npm run build` compiles `server/` to `build/`; in development `vite.config.ts` mounts the same handler inside Vite.
- Schema changes are appended to `MIGRATIONS` in `server/db.ts` and never edited once released.
- SQLite has no row-level security, so every project query filters by `user_id`. Keep that true for any new table that holds user data.
- State-changing requests need the `x-intentora` header and a JSON body, which a cross-site form cannot send.
- Setup only works while there are no accounts. The server binds to loopback by default, and a visitor who is not on this computer needs the setup code from the log (`isLocalRequest`, `assertMaySetUp`). A unique index allows one owner.
- `app.ts` routes and serves projects; `authRoutes.ts`, `accountRoutes.ts` and `adminRoutes.ts` hold the rest, with their shared guards in `context.ts`. Changes that could lock someone out go through `confirmIdentity`.
- Project ids are assigned by the server, and a stored project is validated with the same zod schema the editor uses.

### Members and plans

- Roles are `owner`, `admin` and `member`. `requireManageable` decides who may act on whom: nobody manages the owner or themselves, and only the owner manages admins, plans and the sign-up mode. Admin answers never include project content.
- Sign-up is by invitation unless the owner opens it. Invitations and password resets are rows in `access_links`: hashed, single use, with an end date.
- Limits come from `currentPlan` (`server/plans.ts`): a subscription that has not ended, otherwise the default plan. The owner has only the ceilings. Check a limit in the same synchronous block as the write, with no `await` between them.
- A limit stops additions and never deletes. Anything that stores user text calls `assertStorage` and counts in `usageOf`.
- There is no payment provider. Members request a plan and an admin approves it with an end date. A provider would call `assignPlan` from a verified webhook.
- Record security-relevant changes with `record` (`server/audit.ts`), add the action to both `AuditAction` lists and give it an `event.*` message. Never put project names or secrets in `detail`.

### Pen drawings

- Ink lives in `page.sketch.desktop` and `page.sketch.mobile`, apart from `elements`. It explains the design and is never part of it: the running site and exports ignore it.
- `readSketch` (`src/sketch/read.ts`) turns ink into facts: circled elements, arrows between elements, shapes, notes and leftover strokes. It is deterministic. `describeFact` words those facts for the prompt and the assistant, so both say the same thing.
- Handwriting is not recognized. Typed notes are read exactly; handwritten words only reach a connected model that accepts pictures, through `renderSketch`. `completeWithPictures` tries again without the picture when a model refuses it.
- `actionsFromSketch` (`src/sketch/toActions.ts`) turns named frames into pages and arrows into behaviors. It runs only when the user applies the reading.
- Pointer input is in `src/ui/canvas/usePen.ts`. One finger draws and two fingers move the page; once a stylus is seen, touch no longer draws.

### Studio, settings and commands

- A change prompt compares two stored projects by page and element id (`src/studio/changes.ts`). Anything new in the element schema must be added there, or edits to it will be missing from the prompt.
- Copying the prompt for all pages saves a version automatically. Each project keeps 40 versions; automatic ones are dropped first.
- Settings fields use `.catch(default)`, so a new field needs a default and never a migration.
- A new command is one entry in `src/commands/commands.ts`; it then appears in the command palette and in the shortcut settings.
- Files the server imports from `src/` use `.js` import extensions and are listed in `tsconfig.server.json`.

### Canvas library

Konva (MIT) was chosen over the tldraw SDK because tldraw requires a license key in production (the free hobby license is non-commercial and shows a watermark), which conflicts with an open-source project anyone can self-host. Konva also lets the element data model stay entirely ours.

## AI layer

- Three wire protocols cover every provider: OpenAI Chat Completions (OpenAI, OpenRouter, OpenCode Zen, Groq, Mistral, DeepSeek, xAI, Ollama, LM Studio, custom), Anthropic Messages and Gemini `generateContent`. A new OpenAI-compatible provider is one entry in `src/ai/providers.ts`.
- No SDKs: `src/ai/client.ts` uses `fetch` with a timeout, cancellation, `credentials: 'omit'` and no referrer.
- Keys live in `sessionStorage` (default) or `localStorage` when the user opts in, under `intentora.ai.key`, separate from project data. Never log a key, put it in a URL, or include it in an error message.
- Treat model output as untrusted: parse structured replies with zod (`src/ai/tasks.ts`) and render text through React only.
- Built sites (`buildSite`) are previewed only through `SiteFrame` (`src/ui/site/SiteFrame.tsx`) in an iframe with `sandbox="allow-scripts"` and no `allow-same-origin`. The injected policy comes first in the document and blocks all network access. The page is served from `/preview/:id` under its own policy, because a `srcdoc` frame inherits the editor's CSP and its scripts would not run. Previews are kept in memory for an hour and only their owner can open them.

## Assistant and running sites

- `src/site/compile.ts` turns a project into one HTML file that runs every behavior. It is deterministic and needs no model. Project text is escaped, links are limited to http(s), mail and phone, and the preview uses the same sandbox as built sites. Add new behavior types there and in `runtime.ts`.
- `compileSiteFiles` produces the same site as separate pages, styles, scripts and images for the `.zip` export (`src/site/zip.ts`). Links between pages are relative, so the folder works on any static host and from disk.
- Search titles and descriptions come from `page.seo`; an empty title falls back to the page and project names.
- `src/ai/assistant/actions.ts` lists everything the assistant can do. Built-in skills (`skills.ts`) and connected models (`model.ts`) both produce these actions, `apply.ts` runs them on a draft, and one request is one undo step.
- Teach the assistant new wording by adding the sentence to `REQUESTS` in `skills.test.ts` first, then the words to `skills.ts`. Words are stored in the form `normalizeName` returns.
- `KNOWLEDGE` in `model.ts` must stay small: it shares an 8k-token window with the design and the answer on local models.
- The assistant's name lives in `identity.ts`.

## Theme

- There are two materials. Glass (`glass`, `glass-strong` over the canvas, `glass-menu` for a menu opened from other glass) is for surfaces. Foil (`foil`) is for the one primary action on a screen and the active tool, nothing else. `lit` marks a selected row or tab, and `field` styles inputs.
- Colors, blur, opacity and backdrop are custom properties on `:root` in `src/index.css`. Components use them through the classes above or the Tailwind color tokens, never as literal values.
- Konva cannot read custom properties, so canvas colors live in `src/ui/canvas/theme.ts`.
- `ink-600` to `ink-850` are translucent. Anything that must hide what is behind it needs a glass class or `ink-950`.
- Motion respects `prefers-reduced-motion`.

## Layout and onboarding

- `useCompactLayout()` (max-width 1023px, the same value as the `md` breakpoint in `src/index.css`) switches to the phone shell: `MobileNav` and `Sheet` replace the side panels, and the toolbar moves to the bottom. Panel content (`PagesPanel`, `LayersPanel`, `InspectorContent`) is shared between both layouts.
- Tour targets are `data-tour` attributes; steps whose target is not rendered are skipped. Onboarding flags live in `src/ui/onboarding/flags.ts`. End-to-end tests start through `resetApp` in `e2e/support.ts`, which marks onboarding as seen unless the test is about it.
- The version shown in the UI comes from `package.json` through `__APP_VERSION__`. Every release adds a `CHANGELOG.md` entry and updates the What's new highlights.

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

- No secrets in the repository. The app needs none; its optional settings (`PORT`, `HOST`, `INTENTORA_DATA_DIR`, `INTENTORA_TRUST_PROXY`, `INTENTORA_SECRET_KEY`) are listed in the README. `data/` holds accounts and projects and is never committed.
- Passwords are hashed with scrypt and only the hash of a session token is stored. Error responses stay generic; details go to the server log.
- Imported files are size-limited and validated with the zod schema before reaching the store; stored data is re-validated on load.
- Uploaded images must be PNG, JPEG, WebP or GIF data URLs under 2 MB. SVG is rejected because it can carry scripts.
- User text is rendered through React or the canvas, never as HTML. Do not introduce `dangerouslySetInnerHTML`.
- `server/app.ts` sends a strict Content Security Policy; `connect-src` allows HTTPS and loopback so user-chosen AI endpoints work, and Google Fonts is the only other host allowed for styles and fonts.
- AI base URLs must be HTTPS or loopback; URLs with credentials, query strings or fragments are rejected.

## Releasing

1. Bump `package.json`, add the `CHANGELOG.md` entry and update the What's new highlights.
2. After the merge, push a `v<version>` tag. `.github/workflows/release.yml` checks it, builds the archive, attests it and drafts a release to review and publish.

Workflow actions are pinned to a commit; Dependabot proposes updates.

## Before opening a pull request

```bash
npm run lint && npm run typecheck && npm test && npm run build
CHROME_PATH=/path/to/chrome npm run test:e2e   # CHROME_PATH is optional
```
