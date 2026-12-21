# Intentora

**Sketch the site. Capture the intent. Ship the prompt.**

Intentora is an open-source web app for planning websites visually. You sketch each page freely, attach *behavior intent* to every element (when it appears, how it moves, what happens on hover and click, its empty, loading and error states), lay out desktop and mobile versions of the same page, and Intentora turns it into a detailed, page-by-page build prompt for AI coding tools such as Claude Code, Cursor, v0 and Lovable.

Arabic and right-to-left layouts are supported from the start, both in the interface and in the generated prompts.

[العربية](README.ar.md)

![Canvas with a sample landing page](docs/screenshots/canvas.png)

## Why

Sketch-to-code tools turn a static picture into markup, but the behavior gets lost on the way: motion, states, interactions and the differences between mobile and desktop. Designers end up rewriting all of that by hand in the prompt. Intentora makes behavior part of the sketch itself, so the intent survives the hand-off.

## Features

- **Behavior panel for every element**: appearance trigger (on load, on scroll, after a delay, on an event), animation with duration and easing, hover effect, click action (navigate to a page, open a modal, toggle, submit, scroll, external link) with feedback, empty/loading/error states, and free notes.
- **Free sketching with smart conversion**: draw rectangles, text, images and lines, then accept a suggested component (navbar, hero, button, input, card, footer and more) or pick one from 14 component types.
- **Desktop and mobile for the same page**: every element carries its behavior across both canvases, with its own position and size per viewport, or hidden on one of them.
- **Prompts tailored per tool**: Claude Code, Cursor, v0 and Lovable each get a structure that suits how they work.
- **Design tokens**: a project palette, fonts and radius, applied on the canvas and emitted as CSS variables in the prompt.
- **Arabic and RTL first**: the interface switches between English and Arabic, and the prompt states language and direction explicitly, including how to mirror layout and motion.
- **Live behavior preview**: press `P` to play the page. Delayed and scroll-triggered elements enter with their real timing and motion, hover effects react, click feedback plays, and navigation buttons move to their target page.
- **Spec check**: a health score and a list of gaps the builder would otherwise guess at: buttons with no action, missing targets, insecure links, missing empty/error states, WCAG text contrast, off-canvas elements, mobile tap targets under 44px, and pages nothing links to. Each item jumps to the element.
- **Behavior patterns**: start an element from a proven pattern (primary call to action, sticky navigation, delayed promo, reveal on scroll, loaded list, form field, modal trigger), or copy one element's behavior onto another.
- **Navigation flow**: page-to-page links become a Mermaid flowchart inside the prompt.
- **Optional AI, any provider**: bring your own key to refine the prompt for the chosen tool, get a UX review of a page, or have a model suggest behavior for an element. Works with OpenAI, Anthropic, Google Gemini, OpenRouter, OpenCode Zen, Groq, Mistral, DeepSeek, xAI, local Ollama or LM Studio, and any OpenAI-compatible endpoint. Everything else works without AI.
- **Build with AI**: turn the whole design into one complete HTML file, every page and behavior included, with a live preview, copy and download. The preview runs in a sandboxed frame with no network access.
- **Works on phones**: under 768px the editor switches to a phone layout with a full-screen canvas, tools at the bottom, slide-up panels for pages, layers and the inspector, and pinch to zoom.
- **Guided tour**: on first visit, callouts with arrows point at each part of the editor. Replay it any time from the help button or *Guide*.
- **Local-first**: no account and no server. Projects are saved in your browser (IndexedDB) and can be exported and imported as JSON files.

![Behavior panel](docs/screenshots/behavior.png)

![Spec check](docs/screenshots/spec-check.png)

![Build with AI](docs/screenshots/build-with-ai.png)

<p>
  <img src="docs/screenshots/mobile-canvas.png" alt="Phone layout" width="240">
  <img src="docs/screenshots/mobile-behavior.png" alt="Behavior panel on a phone" width="240">
  <img src="docs/screenshots/tour-mobile.png" alt="Guided tour on a phone" width="240">
</p>

## What the prompt contains

For the whole project: language and direction rules, stack and workflow guidance for the chosen tool, design tokens as CSS variables, and a site map. For each page: its purpose, the structure from top to bottom (elements drawn inside others are nested), every element's content, style and behavior, the differences between desktop and mobile, navigation, and accessibility requirements. It ends with an acceptance checklist the builder can verify item by item.

![Generated prompt](docs/screenshots/prompt.png)

## AI and your keys

AI features are off until you open **AI** in the top bar and choose a provider, model and key.

- Requests go directly from your browser to the provider you choose; there is no Intentora server in between.
- By default the key lives in this tab's session storage and is cleared when the tab closes. Tick *Remember the key on this device* to keep it in local storage instead. **Forget key** removes it.
- Keys are never written into project files or exports.
- Only `https://` endpoints are accepted, plus `http://localhost` for local models. For Ollama, allow the app's origin with `OLLAMA_ORIGINS`.
- Model replies are treated as untrusted text: behavior suggestions and reviews are validated against a schema before they are used.
- Providers need an API key from their developer console. A chat subscription such as Claude Pro or ChatGPT Plus does not include API access; for Anthropic, create a key at [console.anthropic.com](https://console.anthropic.com/).
- **Build with AI** asks for up to 32,000 output tokens, so use a model that supports long replies. A cut-off reply is reported instead of being shown half-built.

![AI settings](docs/screenshots/ai-settings.png)

## Getting started

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/SLUOUJR/intentora.git
cd intentora
./start.sh   # installs dependencies on first run and serves http://localhost:5173
./stop.sh    # stops the server
```

On Windows, use `start.cmd` and `stop.cmd`, or run `npm ci` and `npm run dev` directly.

### Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Select, rectangle, text, image, line | `V`, `R`, `T`, `I`, `L` |
| Undo / redo | `Ctrl+Z` / `Ctrl+Shift+Z` |
| Duplicate, group, ungroup | `Ctrl+D`, `Ctrl+G`, `Ctrl+Shift+G` |
| Select all, delete | `Ctrl+A`, `Delete` |
| Nudge | Arrow keys (`Shift` for 10px) |
| Zoom | `Ctrl` + scroll |
| Preview behavior | `P` (`Esc` to exit) |

## Development

```bash
npm run dev        # dev server
npm run lint       # ESLint (strict, type-aware)
npm run typecheck  # TypeScript
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end flow: sketch, add behavior, generate (Playwright)
npm run build      # production build in dist/
```

Stack: Vite, React, TypeScript, Konva, Zustand, Dexie, zod and Tailwind CSS. See [INSTRUCTIONS.md](INSTRUCTIONS.md) for the architecture and project conventions, and [CONTRIBUTING.md](CONTRIBUTING.md) to get involved.

## Roadmap

- Reusable components across pages
- Figma import
- Real-time collaboration

## License

[MIT](LICENSE)
