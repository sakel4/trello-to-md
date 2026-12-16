// Run: node toMarkdown.test.js
const assert = require('node:assert');
const toMarkdown = require('./toMarkdown');

// empty card
const empty = toMarkdown({ name: 'Fix login', desc: '', url: 'https://trello.com/c/abc/1-fix-login', actions: [] });
assert.strictEqual(
  empty,
  '# Fix login\n\n<https://trello.com/c/abc/1-fix-login>\n\n## Description\n\n_No description_\n\n## Comments\n\n_No comments_\n'
);

// comments come newest-first from the API, output must be oldest-first; multiline text preserved
const out = toMarkdown({
  name: 'Bug',
  desc: '**steps**\n1. a\n2. b\n',
  url: 'https://trello.com/c/x',
  actions: [
    { type: 'commentCard', date: '2026-02-02T10:30:00.000Z', memberCreator: { fullName: 'Bob' }, data: { text: 'second' } },
    { type: 'commentCard', date: '2026-01-01T09:05:00.000Z', memberCreator: { username: 'alice' }, data: { text: 'line1\nline2' } },
  ],
});
assert.ok(out.includes('## Description\n\n**steps**\n1. a\n2. b\n\n## Comments'));
assert.ok(out.indexOf('### alice — 2026-01-01 09:05 UTC\n\nline1\nline2') < out.indexOf('### Bob — 2026-02-02 10:30 UTC\n\nsecond'));
assert.ok(out.includes('line2\n\n---\n\n### Bob'));

// smart-link titles are stripped from description and comments
const g = 'https://docs.google.com/spreadsheets/d/1p4U/edit?usp=sharing';
const smart = toMarkdown({
  name: 'S', url: 'u', desc: `See [${g}](${g} "smartCard-block")`,
  actions: [{ type: 'commentCard', date: '2026-01-01T00:00:00Z', memberCreator: { fullName: 'A' }, data: { text: `[doc](${g} "smartCard-inline")` } }],
});
assert.ok(smart.includes(`See [${g}](${g})`));
assert.ok(smart.includes(`[doc](${g})`));
assert.ok(!smart.includes('smartCard'));

console.log('ok');
