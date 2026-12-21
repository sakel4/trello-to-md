// Run: npm test  (or node tests/popup.test.js)
// Opens the real popup.html in installed Chrome and Firefox with fake extension APIs, then checks:
// axe-core WCAG 2.2 AA in every state and colour scheme, keyboard use, and screen-reader names.
// Browser paths: CHROME_PATH / FIREFOX_PATH, else the usual install locations; a missing browser is skipped.
const fs = require('node:fs');
const path = require('node:path');
const puppeteer = require('puppeteer-core');

const POPUP = 'file:///' + path.resolve(__dirname, '..', 'popup.html').replace(/\\/g, '/');
const AXE = require.resolve('axe-core/axe.min.js');
const find = (...paths) => paths.find((p) => p && fs.existsSync(p));
const BROWSERS = {
  chrome: find(process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'),
  firefox: find(process.env.FIREFOX_PATH, 'C:/Program Files/Mozilla Firefox/firefox.exe',
    '/Applications/Firefox.app/Contents/MacOS/firefox', '/usr/bin/firefox'),
};

// Stands in for chrome.* inside the popup. ?mode=card | none | error | symbols | clipboard-fail picks the scenario.
function fakeExtensionApis() {
  const mode = new URLSearchParams(location.search).get('mode') || 'card';
  if (mode === 'clipboard-fail') navigator.clipboard.writeText = async () => { throw new Error('denied'); };
  const card = {
    name: 'Fix login timeout on slow networks', url: 'https://trello.com/c/abc123',
    desc: '**Steps**\n1. Throttle to 3G\n2. Log in\n\nSee [logs](https://x.io) and `fetchUser()`.\n\n> Seen on staging only',
    checklists: [{ name: 'Fix', pos: 1, checkItems: [
      { name: 'Raise timeout to 15s', state: 'complete', pos: 1 },
      { name: 'Retest on 3G', state: 'incomplete', pos: 2 },
    ] }],
    attachments: [{ name: 'network-log.har', url: 'https://trello.com/1/cards/abc123/attachments/1/download/network-log.har', pos: 1 }],
    actions: [
      { type: 'commentCard', date: '2026-12-10T09:12:00Z', memberCreator: { fullName: 'Maria K.' }, data: { text: 'Reproduced on staging.' } },
      { type: 'commentCard', date: '2026-12-09T15:40:00Z', memberCreator: { fullName: 'Nikos P.' }, data: { text: 'Probably the 5s fetch timeout.' } },
    ],
  };
  if (mode === 'symbols') card.name = '🚀 !!!';
  window.chrome = {
    runtime: { getManifest: () => ({ version: '1.0.0' }) },
    tabs: { query: async () => [{ id: 1, url: mode === 'none' ? 'https://trello.com/b/xyz/board' : 'https://trello.com/c/abc123/42' }] },
    scripting: { executeScript: async () => [{ result: mode === 'error' ? { error: 'Trello answered with status 401' } : { card } }] },
  };
}

let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; console.log(`  ${ok ? 'pass' : 'FAIL'}  ${msg}`); };
const settle = () => new Promise((r) => setTimeout(r, 150));

async function openPopup(name, exe, scheme, mode) {
  // Firefox over WebDriver BiDi can't emulate media features, so its colour scheme is a launch pref.
  const browser = await puppeteer.launch({
    browser: name, executablePath: exe, headless: true,
    extraPrefsFirefox: { 'layout.css.prefers-color-scheme.content-override': scheme === 'dark' ? 0 : 1 },
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 440, height: 600 });
  if (name === 'chrome') await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
  await page.evaluateOnNewDocument(fakeExtensionApis);
  await page.goto(`${POPUP}?mode=${mode}`);
  await settle();
  return { browser, page };
}

async function axe(page, label) {
  await page.addScriptTag({ path: AXE });
  const { violations } = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
  check(violations.length === 0, `${label}: axe ${violations.map((v) => `${v.id} at ${v.nodes.map((n) => n.target).join(', ')}`).join('; ') || 'no violations'}`);
}

const focusInfo = (page) => page.evaluate(() => {
  const e = document.activeElement;
  return { id: e.id, text: e.textContent.trim().replace(/\s+/g, ' '), ring: getComputedStyle(e).outlineStyle };
});
const tab = async (page, shift) => {
  if (shift) await page.keyboard.down('Shift');
  await page.keyboard.press('Tab');
  if (shift) await page.keyboard.up('Shift');
  return focusInfo(page);
};

async function run(name, exe) {
  console.log(`\n${name}`);

  for (const scheme of ['light', 'dark']) {
    for (const mode of ['card', 'none', 'error']) {
      const { browser, page } = await openPopup(name, exe, scheme, mode);
      await axe(page, `${scheme} ${mode}`);
      if (mode === 'card') {
        await page.click('#view-toggle'); await settle();
        await axe(page, `${scheme} rendered view`);
        await page.click('#about-toggle'); await settle();
        await axe(page, `${scheme} about`);
      }
      await browser.close();
    }
  }

  // Keyboard only, the way a person moves through it: real Tab presses, no scripted focus.
  const { browser, page } = await openPopup(name, exe, 'light', 'card');
  const order = [];
  for (let i = 0; i < 6; i++) order.push((await tab(page)).id);
  check(order.join() === 'about-toggle,link-copy,pr-copy,view-toggle,md,copy', `tab order ${order.join(' > ')}`);

  let f = await tab(page, true); f = await tab(page, true); // back to the eye button
  check(f.id === 'view-toggle' && f.ring === 'solid', 'eye button has a visible focus ring');
  await page.keyboard.press(' '); await settle();
  check(await page.$eval('#view-toggle', (b) => b.getAttribute('aria-pressed') === 'true' && !document.getElementById('rendered').hidden),
    'Space on the eye button shows the rendered view');
  check((await tab(page)).id === 'rendered', 'rendered view is reachable by keyboard for scrolling');

  await tab(page, true); await tab(page, true); await tab(page, true); await tab(page, true); // back to About
  await page.keyboard.press('Enter'); await settle();
  check(await page.$eval('#about-toggle', (b) => b.getAttribute('aria-expanded') === 'true' && !document.getElementById('about').hidden && document.activeElement === b),
    'Enter on About opens it and keeps focus on the button');
  const links = [];
  for (let i = 0; i < 3; i++) links.push((await tab(page)).text);
  check(links.join() === 'Source code,Report a problem,Buy me a coffee on Ko-fi', `About links by keyboard: ${links.join(' > ')}`);

  check(await page.$eval('#pr-name', (c) => c.textContent) === 'fix-login-timeout-on-slow-networks', 'PR name shown under the title');
  check(await page.$eval('#link-copy', (b) => b.value) === 'https://trello.com/c/abc123', 'share link button beside the title');

  // Live character count follows edits.
  await page.click('#about-toggle'); await page.click('#view-toggle'); await settle();
  await page.click('#md'); await page.keyboard.type('xyz'); await settle();
  const [len, meta] = await page.evaluate(() => [document.getElementById('md').value.length, document.getElementById('meta').textContent]);
  check(meta.includes(`${len.toLocaleString()} characters`), `character count updates while typing (${meta})`);

  if (name === 'chrome') {
    // Screen-reader view: every control has a name, the eye button exposes its pressed state.
    const tree = await page.accessibility.snapshot();
    const nodes = []; (function walk(n) { if (n) { nodes.push(n); (n.children || []).forEach(walk); } })(tree);
    const btn = (n) => nodes.find((x) => x.role === 'button' && x.name === n);
    check(btn('About') && btn('Copy PR name') && btn('Copy link') && btn('Rendered preview') && btn('Copy Markdown'), 'buttons are named for screen readers');
    check(btn('Rendered preview') && btn('Rendered preview').pressed === false, 'eye button is a toggle with pressed state');
    check(nodes.some((x) => x.role === 'textbox' && /Markdown/.test(x.name)), 'Markdown text box is labelled');
  }
  await browser.close();

  // PR name copy: success shows the check, failure shows the alert icon; an all-symbol title hides the row.
  for (const [mode, state] of [['card', 'done'], ['clipboard-fail', 'fail']]) {
    const { browser: b, page: p } = await openPopup(name, exe, 'light', mode);
    if (mode === 'card') await p.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
    await p.click('#pr-copy'); await settle();
    check(await p.$eval('#pr-copy', (btn, s) => btn.classList.contains(s) && getComputedStyle(btn.querySelector(`.i-${s}`)).display === 'block', state),
      `PR name copy shows ${state} state`);
    await p.click('#link-copy'); await settle();
    check(await p.$eval('#link-copy', (btn, s) => btn.classList.contains(s) && btn.innerText.trim() === (s === 'done' ? 'Copied' : 'Copy failed'), state) &&
      (state === 'fail' || await p.evaluate(() => window.copied === 'https://trello.com/c/abc123')), `share link copy shows ${state} state and label`);
    await b.close();
  }
  {
    const { browser: b, page: p } = await openPopup(name, exe, 'light', 'symbols');
    check(await p.$eval('#pr-row', (r) => r.hidden), 'PR name row hidden when the title has no letters or digits');
    await b.close();
  }
}

(async () => {
  for (const [name, exe] of Object.entries(BROWSERS)) {
    if (exe) await run(name, exe);
    else console.log(`\n${name}: not installed, skipped (set ${name.toUpperCase()}_PATH)`);
  }
  console.log(failures ? `\n${failures} check(s) failed` : '\nok');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
