const $ = (id) => document.getElementById(id);
const md = $('md');
const copyBtn = $('copy');

// Runs inside the Trello tab so the request carries the user's Trello session.
// shortcut: max 1000 comments per card (API limit), paginate with `before=` if that is ever hit.
async function fetchCard(shortLink) {
  const res = await fetch(`/1/cards/${shortLink}?fields=name,desc,url&actions=commentCard&actions_limit=1000&checklists=all&attachments=true&attachment_fields=name,url,pos`, {
    credentials: 'include',
  });
  if (!res.ok) return { error: `Trello answered with status ${res.status}` };
  return { card: await res.json() };
}

function showEmpty(msg, hint) {
  $('empty-msg').textContent = msg;
  $('empty-hint').textContent = hint;
  $('empty').hidden = false;
}

async function load() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const m = /^https:\/\/trello\.com\/c\/([A-Za-z0-9]+)/.exec((tab && tab.url) || '');
  if (!m) return showEmpty('No Trello card is open.', 'Open a card on trello.com, then click the extension again.');
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: fetchCard, args: [m[1]] });
    if (!result || result.error) throw new Error(result ? result.error : 'the page did not respond');
    const { card } = result;
    $('card-title').textContent = card.name;
    $('pr-name').textContent = $('pr-copy').value = toMarkdown.prTitle(card.name);
    $('pr-row').hidden = !$('pr-name').textContent; // a title of only symbols or emoji has no PR name
    $('link-copy').value = `https://trello.com/c/${m[1]}`; // the short link Trello's Share dialog gives
    $('link-copy').title = `Copy share link: ${$('link-copy').value}`;
    md.value = toMarkdown(card);
    const showMeta = () => { $('meta').textContent = `${md.value.length.toLocaleString()} characters`; };
    showMeta();
    md.addEventListener('input', showMeta);
    $('loaded').hidden = false;
  } catch (e) {
    showEmpty(`Couldn't read this card: ${e.message}.`, 'Check that you are signed in to Trello, then reload the tab.');
  }
}

copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(md.value);
    copyBtn.textContent = 'Copied';
    copyBtn.classList.add('done');
    $('status').textContent = 'Markdown copied to clipboard';
    setTimeout(() => { copyBtn.textContent = 'Copy Markdown'; copyBtn.classList.remove('done'); }, 1800);
  } catch (e) {
    copyBtn.textContent = 'Copy failed, try again';
    $('status').textContent = `Copy failed: ${e.message}`;
  }
});

// Small copy buttons: value holds the text to copy, data-what names it for the status.
for (const btn of document.querySelectorAll('[data-what]')) btn.addEventListener('click', async () => {
  let state = 'done';
  try {
    await navigator.clipboard.writeText(btn.value);
    $('status').textContent = `${btn.dataset.what} copied to clipboard`;
  } catch (err) {
    state = 'fail';
    $('status').textContent = `Copy failed: ${err.message}`;
  }
  btn.classList.add(state);
  setTimeout(() => btn.classList.remove(state), 1800);
});

$('about-toggle').addEventListener('click', (e) => {
  const open = e.currentTarget.getAttribute('aria-expanded') !== 'true';
  e.currentTarget.setAttribute('aria-expanded', String(open));
  e.currentTarget.textContent = open ? 'Back' : 'About';
  $('about').hidden = !open;
  $('preview').hidden = open;
});

$('view-toggle').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  const rendered = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', String(rendered)); // name stays fixed; screen readers announce pressed/not pressed
  btn.title = rendered ? 'Show raw Markdown' : 'Show rendered preview';
  // renderMarkdown escapes all card HTML; DOMParser keeps any stray markup inert (no scripts run)
  if (rendered) $('rendered').replaceChildren(...new DOMParser().parseFromString(renderMarkdown(md.value), 'text/html').body.childNodes);
  $('rendered').hidden = !rendered;
  md.hidden = rendered;
});

$('version').textContent = `Version ${chrome.runtime.getManifest().version}`;
load();
