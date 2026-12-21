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
- **Local-first**: no account and no server. Projects are saved in your browser (IndexedDB) and can be exported and imported as JSON files.

![Behavior panel](docs/screenshots/behavior.png)

## What the prompt contains

For the whole project: language and direction rules, stack and workflow guidance for the chosen tool, design tokens as CSS variables, and a site map. For each page: its purpose, the structure from top to bottom (elements drawn inside others are nested), every element's content, style and behavior, the differences between desktop and mobile, navigation, and accessibility requirements. It ends with an acceptance checklist the builder can verify item by item.

![Generated prompt](docs/screenshots/prompt.png)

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

## Development

```bash
npm run dev        # dev server
npm run typecheck  # TypeScript
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end flow: sketch, add behavior, generate (Playwright)
npm run build      # production build in dist/
```

Stack: Vite, React, TypeScript, Konva, Zustand, Dexie, zod and Tailwind CSS. See [INSTRUCTIONS.md](INSTRUCTIONS.md) for the architecture and project conventions, and [CONTRIBUTING.md](CONTRIBUTING.md) to get involved.

## Roadmap

- Optional AI refinement of the prompt with a key the user supplies (never stored on a server)
- Reusable components across pages
- Figma import
- Real-time collaboration

## License

[MIT](LICENSE)
