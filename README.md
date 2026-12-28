# Intentora

**Sketch the site. Capture the intent. Ship the prompt.**

[![CI](https://github.com/SLUOUJR/intentora/actions/workflows/ci.yml/badge.svg)](https://github.com/SLUOUJR/intentora/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.0.4-informational.svg)](CHANGELOG.md)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.13-339933.svg)](https://nodejs.org/)

Intentora is an open-source web app for planning websites visually. You sketch each page freely, attach *behavior intent* to every element (when it appears, how it moves, what happens on hover and click, its empty, loading and error states), lay out desktop and mobile versions of the same page, and Intentora turns it into a detailed, page-by-page build prompt for AI coding tools such as Claude Code, Codex, Cursor, v0 and Lovable.

Arabic and right-to-left layouts are supported from the start, both in the interface and in the generated prompts.

[العربية](README.ar.md)

![Canvas with a sample landing page](docs/screenshots/canvas.png)

## Contents

- [Why Intentora](#why-intentora)
- [How it works](#how-it-works)
- [Features](#features)
- [Screenshots](#screenshots)
- [What the prompt contains](#what-the-prompt-contains)
- [Getting started](#getting-started)
- [AI and your keys](#ai-and-your-keys)
- [Security and privacy](#security-and-privacy)
- [Development](#development)
- [Project status](#project-status)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

## Why Intentora

AI coding tools build what they are told, and a picture of a page tells them only how it looks. Sketch-to-code tools turn a static layout into markup, but the behavior gets lost on the way: motion, timing, interaction, empty and error states, and the differences between mobile and desktop. Designers end up writing all of that by hand in a long prompt, and whatever they forget, the tool guesses.

Intentora makes behavior part of the sketch itself. Every element carries its own intent, a spec check points out what is still missing, and the prompt is generated from the design, so the intent survives the hand-off and the builder has less to guess.

It is built for designers who hand work to AI builders, for developers who want a precise brief before they generate code, and for anyone building Arabic or bilingual sites, where direction and mirroring are usually an afterthought.

## How it works

1. **Sketch** each page on a free canvas, or start from the section library or a description to Ora, the built-in assistant.
2. **Describe behavior** on every element: how it enters, how it moves, what hover and click do, and what it shows when empty, loading or failing.
3. **Check** the design with the spec check, which lists the gaps a builder would otherwise guess at, and play it with the live preview.
4. **Generate** a prompt tailored to Claude Code, Codex, Cursor, v0 or Lovable, or run the design as a real site and export it as one HTML file. After later edits, a change prompt carries only what changed.

## Features

### Design

- **Free sketching with smart conversion**: draw rectangles, circles, text, images and lines, type straight on the canvas, line things up with guides, add gradients and shadows, then accept a suggested component (navbar, hero, button, input, card, footer and more) or pick one from 14 component types.
- **Pen**: draw on the page by mouse, finger or stylus, with notes, an eraser and colors. Circles, arrows and typed notes are read into the prompt. Handwriting is read only by a connected model that accepts pictures.
- **Section library**: ten ready sections with desktop and mobile layouts and their behavior written, plus your own saved sections.
- **Design tokens**: a project palette, fonts and radius, applied on the canvas and emitted as CSS variables in the prompt.
- **Palettes and mirroring**: build a palette from one color or an image with text held to 4.5:1 contrast, and flip the whole site between LTR and RTL.
- **Everything stays inside the site**: drawing, moving and resizing stop at the edges, and the page grows when you place something below its end.
- **Command palette and settings**: `Ctrl+K` runs any command. Appearance, canvas, prompt defaults, house rules, new-project defaults and every command shortcut can be changed.

### Behavior

- **Behavior panel for every element**: appearance trigger (on load, on scroll, after a delay, on an event), animation with duration and easing, hover effect, click action (navigate to a page, open a modal, toggle, submit, scroll, external link) with feedback, empty/loading/error states, and free notes.
- **Behavior patterns**: start an element from a proven pattern (primary call to action, sticky navigation, delayed promo, reveal on scroll, loaded list, form field, modal trigger), or copy one element's behavior onto another.
- **Motion timeline**: drag when each element enters and for how long, play the whole page, or apply one consistent motion style.
- **Live behavior preview**: press `P` to play the page. Delayed and scroll-triggered elements enter with their real timing and motion, the page scrolls inside its device, hover effects react, click feedback plays, and navigation buttons move to their target page.
- **Spec check**: a health score and a list of gaps the builder would otherwise guess at: buttons with no action, missing targets, insecure links, missing empty/error states, WCAG text contrast, off-canvas elements, mobile tap targets under 44px, and pages nothing links to. Each item jumps to the element.

### Devices and languages

- **Desktop and mobile for the same page**: the desktop view sits in a browser window and the mobile view in a phone, both at true screen size. The mobile page arranges itself from the desktop design until you move something on it, and one button lets it follow desktop again. Every element keeps its behavior on both, and can be hidden on one of them.
- **Arabic and RTL first**: the interface switches between English and Arabic, and the prompt states language and direction explicitly, including how to mirror layout and motion.
- **Works on phones and tablets**: under 1024px the editor switches to a phone layout with a full-screen canvas, tools at the bottom, slide-up panels for pages, layers and the inspector, and pinch to zoom.
- **Guided tour**: on first visit, callouts with arrows point at each part of the editor. Replay it any time from the help button or *Guide*.

### Output

- **Prompts tailored per tool**: Claude Code, Codex, Cursor, v0 and Lovable each get a structure that suits how they work.
- **Change prompts**: Intentora keeps a version each time you copy the full prompt. Edit the design later and get a prompt with only what changed, so the builder updates the site instead of regenerating it.
- **Navigation flow**: page-to-page links become a Mermaid flowchart inside the prompt.
- **Run the site**: the design runs as a real site at desktop, tablet and phone sizes and exports as one HTML file or a zip of separate pages for any static host, with no AI. Each page can have its own search title and description. Forms validate and show a result but do not deliver messages.

### Optional AI

- **Ora, the built-in assistant**: ask in English or Arabic to build a full site, add pages and sections, change the look, add motion or fix gaps. It works offline with no key; a free local model (Ollama, LM Studio) or your own key adds open conversation.
- **Any provider, your own key**: refine the prompt for the chosen tool, get a UX review of a page, or have a model suggest behavior for an element. Works with OpenAI, Anthropic, Google Gemini, OpenRouter, OpenCode Zen, Groq, Mistral, DeepSeek, xAI, local Ollama or LM Studio, and any OpenAI-compatible endpoint. Everything else works without AI.
- **Build with AI**: turn the whole design into one complete HTML file, every page and behavior included, with a live preview, copy and download. The preview runs in a sandboxed frame with no network access.

### Self-hosted

- **Accounts and projects on your own machine**: sign in and keep every project in a SQLite database that ships with the app, so the same work opens on your computer and your phone. No external service is involved beyond Google Fonts for the font names you pick, and projects can be exported and imported as JSON files.

## Screenshots

| | |
| --- | --- |
| ![Behavior panel](docs/screenshots/behavior.png) | ![Spec check](docs/screenshots/spec-check.png) |
| Behavior panel | Spec check |
| ![The same page in the phone frame](docs/screenshots/device-mobile.png) | ![Arabic interface](docs/screenshots/arabic-rtl.png) |
| Desktop and mobile | Arabic and RTL |
| ![Ora, the built-in assistant](docs/screenshots/assistant.png) | ![Running the site inside Intentora](docs/screenshots/run-site.png) |
| Ora, the built-in assistant | Run the site |
| ![Section library in the studio](docs/screenshots/studio.png) | ![Projects page](docs/screenshots/projects.png) |
| Section library | Projects |
| ![Settings](docs/screenshots/settings.png) | ![Guided tour](docs/screenshots/tour-desktop.png) |
| Settings | Guided tour |

<p>
  <img src="docs/screenshots/mobile-canvas.png" alt="Phone layout" width="240">
  <img src="docs/screenshots/mobile-behavior.png" alt="Behavior panel on a phone" width="240">
  <img src="docs/screenshots/tour-mobile.png" alt="Guided tour on a phone" width="240">
</p>

## What the prompt contains

For the whole project: language and direction rules, stack and workflow guidance for the chosen tool, design tokens as CSS variables, and a site map. For each page: its purpose, the structure from top to bottom (elements drawn inside others are nested), every element's content, style and behavior, the differences between desktop and mobile, navigation, and accessibility requirements. It ends with an acceptance checklist the builder can verify item by item.

![Generated prompt](docs/screenshots/prompt.png)

## Getting started

Requirements: Node.js 22.13 or newer. There is no database to install; Intentora uses the SQLite engine built into Node.js.

```bash
git clone https://github.com/SLUOUJR/intentora.git
cd intentora
./start.sh   # installs dependencies on first run, builds, and serves http://localhost:5173
./stop.sh    # stops the server
```

On Windows, use `start.cmd` and `stop.cmd`.

The first visit asks you to create the owner account, so open it yourself before sharing the address. From another device it also asks for the setup code, which is in the server window or in `.intentora.log`. A project saved in the browser by an earlier version is copied to your account the first time you sign in from that browser.

### Data and configuration

Accounts and projects live in `data/intentora.db`. To back up, stop the server and copy the `data` folder.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5173` | Port to listen on |
| `HOST` | `127.0.0.1` | Interface to listen on |
| `INTENTORA_DATA_DIR` | `data` | Folder that holds the database |
| `INTENTORA_TRUST_PROXY` | off | Set to `1` behind your own proxy, so sign-in limits count each visitor instead of the proxy |
| `INTENTORA_SECRET_KEY` | `data/secret.key` | 32 random bytes in base64 that encrypt two-step sign-in secrets. Without it, a key file is created |

The server listens on this computer only. To use it from a phone, put a private proxy in front of it, such as `tailscale serve`, rather than opening it to the whole network. It speaks plain HTTP, so anything beyond a trusted, encrypted network needs an HTTPS proxy.

Forgot the password? Run `npm run reset-password` on the computer that runs Intentora, after it has been started at least once. It resets the owner's password and turns off two-step sign-in.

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

## AI and your keys

AI features are off until you open **AI** in the top bar and choose a provider, model and key.

- Requests go directly from your browser to the provider you choose; they do not pass through the Intentora server.
- By default the key lives in this tab's session storage and is cleared when the tab closes. Tick *Remember the key on this device* to keep it in local storage instead. **Forget key** removes it.
- Keys are never written into project files or exports.
- Only `https://` endpoints are accepted, plus `http://localhost` for local models. For Ollama, allow the app's origin with `OLLAMA_ORIGINS`.
- Model replies are treated as untrusted text: behavior suggestions and reviews are validated against a schema before they are used.
- Providers need an API key from their developer console. A chat subscription such as Claude Pro or ChatGPT Plus does not include API access; for Anthropic, create a key at [console.anthropic.com](https://console.anthropic.com/).
- **Build with AI** asks for up to 32,000 output tokens, so use a model that supports long replies. A cut-off reply is reported instead of being shown half-built.

![AI settings](docs/screenshots/ai-settings.png)

## Security and privacy

- The server listens on `127.0.0.1` by default. Reaching it from other devices is an explicit choice, and anything beyond a trusted, encrypted network needs an HTTPS proxy.
- Passwords are hashed with scrypt, easily guessed ones are refused, and sessions use HttpOnly, SameSite=Strict cookies.
- Two-step sign-in works with any authenticator app. The Account page lists every signed-in device and recent sign-ins, and can sign devices out.
- An installation has one owner, and nobody can claim it from another device without the setup code.
- Release archives built from 0.0.4 on carry a record signed by GitHub, so an altered copy can be told apart from the original. [SECURITY.md](SECURITY.md) explains how to check one and how to report a vulnerability.
- AI keys stay in the browser and are never sent to the Intentora server or written into projects or exports.
- Sites built with AI are previewed in a sandboxed frame with no network access, and behavior suggestions and reviews from a model are validated against a schema before use.
- Projects stay in your own database. The only outside request the editor makes on its own is to Google Fonts for the fonts you choose.

## Development

```bash
npm run dev        # interface and API with hot reload
npm run lint       # ESLint (strict, type-aware)
npm run typecheck  # TypeScript
npm test           # unit and API tests (Vitest)
npm run test:e2e   # end-to-end tests against a production build (Playwright)
npm run build      # interface in dist/, server in build/
npm start          # run the production build
```

Stack: Vite, React, TypeScript, Konva, Zustand, zod, Tailwind CSS, and a small Node.js server on `node:http` and `node:sqlite`. See [INSTRUCTIONS.md](INSTRUCTIONS.md) for the architecture and project conventions, and [CONTRIBUTING.md](CONTRIBUTING.md) to get involved.

## Project status

Intentora is in early, active development. The current version is **0.0.4** (2026-12-27). Version 0.0.3 shipped on 2026-12-22, and versions 0.0.1 and 0.0.2 shipped on 2026-12-21. Every change is recorded in the [changelog](CHANGELOG.md) following Keep a Changelog and Semantic Versioning.

Every push and pull request runs the [CI workflow](.github/workflows/ci.yml): linting, type checking, unit and API tests, a production build and end-to-end tests in Chromium.

Intentora is maintained by [SLUOUJR](https://github.com/SLUOUJR). Bug reports and feature requests are welcome in [issues](https://github.com/SLUOUJR/intentora/issues).

## Roadmap

- Reusable components across pages
- Figma import
- Real-time collaboration

## Contributing

Contributions are welcome: bug reports with steps to reproduce, prompt-profile improvements backed by a sketch and the result it produced, new AI provider presets, and translations. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup and pull request guidelines, and [INSTRUCTIONS.md](INSTRUCTIONS.md) for the architecture and project conventions.

## License

Copyright (C) 2026 SLUOUJR. Intentora is licensed under the [GNU Affero General Public License v3.0](LICENSE).

- You may use, study, change and share it. If you distribute a modified version, or let others use one over a network, you must offer them its source code under the same license and keep the copyright notices.
- The Intentora name and logo are not licensed for modified versions.
- Sites and prompts you make with Intentora are yours.

[NOTICE.md](NOTICE.md) has the exact terms. Version 0.0.3 and earlier were released under the MIT License.
