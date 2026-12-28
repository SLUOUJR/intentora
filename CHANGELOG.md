# Changelog

All notable changes to Intentora are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [0.0.4] - 2026-12-27

### Added

- Pen: draw directly on the page with a pen, notes, an eraser and colors, by mouse, finger or stylus. Circles, arrows and notes are read into the generated prompt and by Ora, which can turn arrows and named frames into links and pages. The app does not recognize handwriting itself; a connected model that accepts pictures can read it.
- Export a site as a `.zip` of separate pages, styles, scripts and images that works on any static host.
- A search title and description for each page.
- Codex as a prompt target.

### Security

- Two-step sign-in with any authenticator app, with recovery codes. Each code works once.
- Account page: see every signed-in device and recent sign-ins, sign devices out, and export your data.
- An installation has one owner. Creating the owner account from another device needs a setup code from the server's log.
- Easily guessed passwords are refused, and sign-in attempts are limited per account as well as per address. A successful sign-in no longer clears earlier failed attempts from the same address.
- Release archives are built and attested on GitHub, and an installed release reports files that differ from its list. See [SECURITY.md](SECURITY.md).
- Only the account that runs the server can read the data folder (on Windows, the folder's own permissions apply). Previews and password checks have memory limits.
- Code scanning, dependency checks and workflow actions pinned to exact commits.

### Changed

- The license is now AGPL-3.0 instead of MIT. Anyone who distributes a modified version, or offers one over a network, must share its source, and may not use the Intentora name or logo for it. Sites and prompts you make stay yours. See [NOTICE.md](NOTICE.md). Version 0.0.3 and earlier keep the MIT License.
- The database upgrades itself on the first start. Version 0.0.3 cannot open it afterwards, so copy the `data` folder first if you may go back.
- `npm run reset-password` also turns off two-step sign-in.

## [0.0.3] - 2026-12-22

### Added

- Ora, the built-in assistant: ask in English or Arabic to build a site, add pages and sections, change the look, add motion or fix gaps. It works offline with no key; a free local model or your own key is optional. Each request is one undo step.
- Run site: the design runs as a real site at desktop, tablet and phone sizes, with every page and behavior, and exports as one HTML file without AI.
- Drawing tools: circles, typing straight on the canvas, gradients, shadows, opacity, font weight, text alignment and line height.
- Alignment guides (can be turned off in Settings), align and distribute, copy, cut and paste, bring to front and send to back.
- Page height, with a button that makes the page longer. Colors can be typed as hex, and font names are suggested.
- Change prompts: save versions and get a prompt with only what changed.
- Section library with behavior included, plus your own saved sections.
- Motion timeline with page styles.
- Palettes from a color or an image that keep text readable.
- One-click left-to-right / right-to-left flip.
- Command palette (`Ctrl+K`).
- Settings for appearance, canvas, prompts, new projects and shortcuts, stored with the account: four interface themes (Spectrum, Aurora, Ember, Graphite), sliders for glass opacity, blur and hologram light, and snap to grid.
- Holographic glass theme across every screen, with a new sign-in page. Its colors, blur and opacity are CSS custom properties in `src/index.css`.
- Device frames: desktop pages show in a browser window and mobile pages in a phone, with a guide at the end of the first screen. Switching device moves each element from one layout to the other.
- The preview scrolls the page inside the device at its real screen size.
- A live view of the other device in the side panel.
- Automatic mobile layout: new pages rearrange themselves for the phone after every desktop edit, until something is moved on mobile. *Match desktop* turns it back on.
- Accounts: a sign-in page backed by a built-in SQLite database that runs with the app. The first start creates the owner account; passwords are hashed with scrypt and sessions use HttpOnly, SameSite=Strict cookies.
- Projects page to create, search, duplicate, export and delete projects. Projects are stored on the server, so they open on every device that signs in.
- A project that was saved in the browser before this version is copied to the account on first sign-in; the browser copy is kept.
- Change password from the account menu; other devices are signed out. `npm run reset-password` recovers a forgotten one.
- Separate font size for mobile per element, used on the canvas and in the prompt.
- Build previews are served by the app under their own sandbox policy, so their scripts run even under the strict editor policy.

### Changed

- Node.js 22.13 or newer is required.
- The server listens on the local computer only unless `HOST` is set.
- The app now runs as a Node server (`npm start`, or `start.cmd` / `start.sh`) that serves the built interface and the API; `npm run dev` runs both with hot reload.
- On phones, the first tap on an element selects it and a swipe scrolls the canvas, so elements are no longer dragged by accident.
- The example project fits the phone screen and passes the spec check.
- Elements stay inside the site. Drawing, moving and resizing stop at its edges, a page grows when something is dropped below its end, and elements left outside by older versions are brought back in when the project opens.
- Component labels show on hover only, and behavior marks sit inside their element.
- Tablets and windows narrower than 1024px use the touch layout, and the side panels are slimmer on small laptops, so the canvas always has room.
- Every dialog shares the same header with a close button and a footer layout that stays tidy on phones.
- The editor loads the project's fonts from Google Fonts, so text wraps on the canvas as it does on the site. This is a new outside request; without a connection the bundled font is used.
- On mobile, overlapping shapes stay one picture and columns are read one at a time.
- A navigation bar that names a page now counts as a link to it in the spec check.
- Numbers always use Latin digits, whatever the device language.

### Fixed

- The exit button of the behavior preview was squashed on phones.
- Half-typed numbers and cleared names no longer jump back while editing.
- The contrast check reads the shape under the text.
- A dialog's close button is no longer covered by its content.
- Keyboard shortcuts work on Arabic keyboards.
- The editor is ready the moment it appears: a first shortcut or drawing is no longer lost, and the first edit is always saved.
- A font that finishes loading no longer interrupts a drag or a double click.
- Pinch to zoom no longer stops when a finger lands on an element.
- The zoom control no longer covers the top of the page on phones.

## [0.0.2] - 2026-12-21

### Added

- Mobile layout: the platform now works on phones, with a full-screen canvas, a bottom tool bar, slide-up panels for pages, layers and the inspector, and two-finger pinch to zoom and pan.
- Guided tour: callouts with arrows that point at each part of the editor, shown on first visit and available again from the help button.
- Build with AI: turns the whole design into a complete, single-file website with a sandboxed live preview, copy and download.
- What's new dialog that appears once after an update.

### Changed

- Copy buttons fall back to a manual copy where the clipboard API is unavailable, such as plain HTTP on a private network.

## [0.0.1] - 2026-12-21

### Added

- Sketch canvas with rectangles, text, images, lines, layers, grouping, undo and redo.
- Behavior panel for appearance, animation, hover, click, states and notes.
- Desktop and mobile frames per element, component suggestions and design tokens.
- Prompt generator for Claude Code, Cursor, v0 and Lovable.
- English and Arabic interface with right-to-left layout.
- Optional bring-your-own-key AI with any provider, spec check, live behavior preview and behavior patterns.
