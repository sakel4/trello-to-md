<p align="center">
  <img src="icons/icon-128.png" alt="Trello Card to Markdown logo" width="96" height="96">
</p>

<h1 align="center">Trello Card to Markdown</h1>

<p align="center">
  A browser extension that copies a Trello card's title, description, checklists, attachments and comments as clean Markdown.
</p>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/manifest-v3-blue">
  <img alt="Firefox 140+" src="https://img.shields.io/badge/Firefox-140%2B-orange">
  <img alt="No dependencies" src="https://img.shields.io/badge/dependencies-none-lightgrey">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-green"></a>
  <a href="https://ko-fi.com/sakel4"><img alt="Support on Ko-fi" src="https://img.shields.io/badge/support-Ko--fi-FF5E5B?logo=ko-fi&logoColor=white"></a>
</p>

---

## Table of contents

- [Features](#features)
- [Installation](#installation)
- [Usage](#usage)
- [Example output](#example-output)
- [Privacy and permissions](#privacy-and-permissions)
- [How it works](#how-it-works)
- [Development](#development)
- [Packaging](#packaging)
- [Known limitations](#known-limitations)
- [Contributing](#contributing)
- [Support](#support)
- [License](#license)

## Features

- **One click**: copy the open card as Markdown, ready for an issue, a pull request, a doc or an AI prompt.
- **Complete card**: title, link, description, checklists (with done state), attachment links and all comments with author and time.
- **Share link**: the card's short link (`https://trello.com/c/…`), one click to copy.
- **PR name**: the card title in kebab case as a pull request name, one click to copy. `Enchance dashboard page with perfromance metrics` becomes `enchance-dashboard-page-with-perfromance-metrics`; characters such as `/ : ? [ ] ~ ^` and quotes are removed.
- **Edit before copying**: tweak the Markdown in the popup, and switch between raw Markdown and a rendered preview.
- **Private by design**: no API key, no login, no tracking. Nothing leaves your browser except one request to Trello itself.
- **Works everywhere**: Chrome, Edge, Brave and other Chromium browsers, plus Firefox 140+.
- **Accessible**: keyboard friendly, screen-reader labelled, WCAG 2.2 AA tested in light and dark mode.

## Installation

The extension isn't in the browser stores yet. Load it from source:

1. Clone the repository:

   ```sh
   git clone https://github.com/sakel4/trello-to-md.git
   ```

2. Load it in your browser.

   **Chrome, Edge, Brave and other Chromium browsers**

   1. Open `chrome://extensions` (`edge://extensions` in Edge).
   2. Turn on **Developer mode**.
   3. Click **Load unpacked** and select the cloned folder.

   **Firefox (140 or later)**

   1. Open `about:debugging#/runtime/this-firefox`.
   2. Click **Load Temporary Add-on** and select `manifest.json`.

   > Firefox removes temporary add-ons on restart. To keep it installed, sign it through [addons.mozilla.org](https://addons.mozilla.org/developers/).

## Usage

1. Open a Trello card, either as the overlay on a board or as the full card page.
2. Click the extension icon in the toolbar.
3. Need a pull request name? Click the copy icon next to the converted title under the card title. **Copy link**, beside the card title, copies the card's share link.
4. Review the Markdown. Edit it if you like; the eye button toggles the rendered preview.
5. Click **Copy Markdown** and paste it wherever you need it.

## Example output

```md
# Fix login timeout on slow networks

<https://trello.com/c/abc123>

## Description

**Steps**
1. Throttle to 3G
2. Log in

## Checklists

### Fix

- [x] Raise timeout to 15s
- [ ] Retest on 3G

## Attachments

- [network-log.har](https://trello.com/1/cards/abc123/attachments/1/download/network-log.har)

## Comments

### Nikos P. — 2026-12-09 15:40 UTC

Probably the 5s fetch timeout.

---

### Maria K. — 2026-12-10 09:12 UTC

Reproduced on staging.
```

- Checklists keep their Trello order. Cards without checklists have no Checklists section.
- Attachments are listed as links. Uploaded files open only for people signed in to Trello with access to the card. Cards without attachments have no Attachments section.
- Comments are listed oldest first. Times are in UTC.

## Privacy and permissions

| Permission | Why it's needed |
|---|---|
| `activeTab` | Access only the tab you clicked the extension on, and only then: read its URL to find the card ID. |
| `scripting` | Run one request inside the Trello tab, using your existing Trello session. |

The extension has no standing access to any site, so the browser shows no "read and change your data" warning at install. It sends nothing to any other server and stores nothing. It has no background script, so it only runs while the popup is open.

## How it works

1. The popup checks that the active tab is a card URL (`https://trello.com/c/<id>/...`).
2. It runs a single `fetch` inside that tab to Trello's own API (`/1/cards/<id>`), signed in as you.
3. Trello already stores descriptions, checklist items and comments as Markdown, so `toMarkdown.js` only assembles them into one document. Attachments become a list of links.
4. The preview uses a small built-in renderer (`renderMarkdown.js`) that escapes all HTML from the card and never loads images.

### Project structure

| Path | Purpose |
|---|---|
| `manifest.json` | One Manifest V3 file for Chrome and Firefox. |
| `popup.html` | Popup markup and styles; follows the system light or dark mode. |
| `popup.js` | URL check, card fetch, preview toggle, copy buttons and About view. |
| `toMarkdown.js` | Turns Trello card JSON into Markdown, and the card title into a PR name. |
| `renderMarkdown.js` | Minimal, HTML-escaping Markdown renderer for the preview. |
| `icons/` | Toolbar and store icons (16, 32, 48, 128 px). |
| `tests/` | Unit, contrast and real-browser popup tests. |
| `package.json` | Test tooling only (puppeteer-core, axe-core); not part of the extension. |

There's no build step, and the extension itself has no runtime dependencies.

## Development

Requirements: [Node.js](https://nodejs.org/) (for tests only), and Chrome and/or Firefox installed.

```sh
npm install                       # once, installs test tools only
npm test                          # runs the full test suite
npx web-ext lint --source-dir .   # Firefox manifest and code checks
```

`npm test` runs:

- **`tests/toMarkdown.test.js`, `tests/renderMarkdown.test.js`**: Markdown output, PR name conversion and preview rendering, including HTML escaping.
- **`tests/contrast.test.js`**: WCAG AA colour contrast for every colour pair, in light and dark mode.
- **`tests/popup.test.js`**: opens the real popup in installed Chrome and Firefox with mocked extension APIs. It runs an axe-core WCAG 2.2 AA audit in every state (card, rendered view, About, not a card, load error) in both colour schemes, and checks keyboard use and screen-reader names.

The popup test uses the default browser install paths. Set `CHROME_PATH` or `FIREFOX_PATH` if yours differ; a browser that isn't found is skipped.

After changing code, reload the extension from `chrome://extensions` (or `about:debugging` in Firefox) to see the result.

## Packaging

The release zip contains only the files the extension runs, with `manifest.json` at the top level. The same zip works for the Chrome Web Store and AMO.

```sh
# Windows 10+ and macOS
tar -a -cf trello_to_md.zip manifest.json popup.html popup.js toMarkdown.js renderMarkdown.js icons

# Linux
zip -r trello_to_md.zip manifest.json popup.html popup.js toMarkdown.js renderMarkdown.js icons
```

When you add a file the extension loads, add it to this list.

## Known limitations

- At most 1,000 comments per card (Trello API limit).
- Attachments are links only; files are not downloaded or embedded. Square brackets in a file name show as round ones, so the link stays valid.
- The preview doesn't render nested lists or tables; they show as plain text. The copied Markdown always keeps them unchanged.
- The preview shows images as links and never loads them, so opening it contacts no image hosts.
- Only `trello.com` is supported; custom domains are not.

## Contributing

Contributions are welcome.

1. Fork the repository and create a branch from `master`.
2. Make your change and add or update tests where it makes sense.
3. Run `npm test` and `npx web-ext lint --source-dir .` and make sure both pass.
4. Open a pull request describing what changed and why.

For larger changes, please open an issue first so we can agree on the approach.

## Support

<p align="center">
  <a href="https://ko-fi.com/sakel4"><img alt="Buy me a coffee on Ko-fi" src="https://img.shields.io/badge/Ko--fi-Buy%20me%20a%20coffee-FF5E5B?style=for-the-badge&logo=ko-fi&logoColor=white"></a>
  <a href="https://github.com/sakel4/trello-to-md"><img alt="Star on GitHub" src="https://img.shields.io/badge/GitHub-Star%20the%20repo-181717?style=for-the-badge&logo=github&logoColor=white"></a>
</p>

<p align="center"><b>If Trello Card to Markdown saves you time, a coffee or a star keeps it going. Thank you!</b></p>

| Need | Where to go |
|---|---|
| **Bug report** | [Open an issue](https://github.com/sakel4/trello-to-md/issues/new). Include your browser and version, the steps to reproduce, and what you expected. Remove any private card content first. |
| **Feature request** | [Open an issue](https://github.com/sakel4/trello-to-md/issues/new) describing the use case. |
| **Question** | [Open an issue](https://github.com/sakel4/trello-to-md/issues/new). |
| **Security issue** | Don't post it publicly. Use [private vulnerability reporting](https://github.com/sakel4/trello-to-md/security/advisories/new). |

## License

Released under the [MIT License](LICENSE).
