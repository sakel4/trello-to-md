# Trello Card to Markdown

A browser extension for Chrome, Edge, Firefox and other Chromium browsers. It copies the open Trello card's title, description, checklists and comments as Markdown.

## What it does

1. Open a Trello card. It works with the card opened over a board and with the full card page.
2. Click the extension icon.
3. Check the Markdown in the popup. You can edit it there, and the eye button switches between the raw Markdown and how it will look.
4. Click **Copy Markdown**.

The output looks like this:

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

## Comments

### Nikos P. — 2026-12-09 15:40 UTC

Probably the 5s fetch timeout.

---

### Maria K. — 2026-12-10 09:12 UTC

Reproduced on staging.
```

Checklists keep the order they have in Trello. A card without checklists has no Checklists section. Comments are listed oldest first. Times are in UTC.

## Install (for development)

**Chrome, Edge, Brave and other Chromium browsers**

1. Open `chrome://extensions` (`edge://extensions` in Edge).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.

**Firefox (140 or later)**

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick `manifest.json`.

Firefox removes temporary add-ons when it restarts. To keep the extension installed, sign it through addons.mozilla.org (AMO).

## How it works

- The popup reads the active tab's URL and only goes ahead on `https://trello.com/c/<id>/...`.
- It runs one `fetch` inside the Trello tab, to Trello's own API (`/1/cards/<id>`). The request uses the session you're already signed in with, so the extension needs no API key and no login. Trello already stores descriptions, checklist items and comments as Markdown, so they come back without conversion.
- Nothing is sent anywhere else, and nothing is stored.

Permissions: `activeTab` and `scripting`, plus host access to `https://trello.com/*`.

## Files

| File | Purpose |
|---|---|
| `manifest.json` | One Manifest V3 file for Chrome and Firefox. There's no background script. |
| `popup.html` | The popup's markup and styles. It follows the system's light or dark mode. |
| `popup.js` | Checks the URL, fetches the card, and handles the preview toggle, the copy button and the About view. |
| `toMarkdown.js` | Turns Trello card JSON into the Markdown shown above. |
| `renderMarkdown.js` | A small Markdown-to-HTML renderer for the preview. It escapes all HTML from the card. |
| `icons/` | Toolbar and store icons (16, 32, 48 and 128 px). |
| `*.test.js` | Tests for the two `.js` modules above, plus a colour contrast check of `popup.html`. |
| `tests/popup.test.js` | Opens the real popup in Chrome and Firefox: accessibility audit, keyboard use, screen-reader names. |
| `package.json` | Test tools only (puppeteer-core, axe-core). Not part of the extension. |

There's no build step, and the extension itself has no dependencies.

## Tests and lint

```sh
npm install                       # once, test tools only
npm test                          # all tests below
npx web-ext lint --source-dir .   # Firefox manifest and code checks
```

`npm test` runs:

- `toMarkdown.test.js` and `renderMarkdown.test.js`: the Markdown output and the preview renderer, including its HTML escaping.
- `contrast.test.js`: WCAG AA colour contrast for every colour pair, light and dark mode.
- `tests/popup.test.js`: the real popup in installed Chrome and Firefox, with fake extension APIs. It runs an axe-core WCAG 2.2 AA audit in every state (card, rendered view, About, not a card, load error) in both colour schemes, checks keyboard use and the names screen readers announce. It uses the usual install paths; set `CHROME_PATH` or `FIREFOX_PATH` if yours differ. A browser that isn't found is skipped.

## Packaging

The zip holds only the files the extension runs, with `manifest.json` at the top level. No tests, no README, no `package.json` or `node_modules`. The same zip works for the Chrome Web Store and for AMO.

```sh
tar -a -cf trello-card-to-md.zip manifest.json popup.html popup.js toMarkdown.js renderMarkdown.js icons
```

`tar` ships with Windows 10+ and macOS. On Linux use `zip -r` with the same file list. When you add a file the extension loads, add it to this list.

```sh
zip -r trello-card-to-md.zip manifest.json popup.html popup.js toMarkdown.js renderMarkdown.js icons
```

## Known limits

- At most 1,000 comments per card, which is Trello's API limit.
- The preview doesn't handle nested lists or tables. They still appear, as plain text. The copied Markdown always contains them unchanged.
- The preview shows images as links and never loads them, so opening it sends nothing to image hosts.
- It only works on `trello.com`. Custom domains aren't supported.
