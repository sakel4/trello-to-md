// Run: node tests/toMarkdown.test.js
const assert = require('node:assert');
const toMarkdown = require('../toMarkdown');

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

// checklists sit between description and comments, both lists and items in Trello's pos order
const cl = toMarkdown({
  name: 'C', url: 'u', desc: 'd', actions: [],
  checklists: [
    { name: 'Release', pos: 2, checkItems: [] },
    { name: 'Dev', pos: 1, checkItems: [
      { name: 'Write tests', state: 'incomplete', pos: 20 },
      { name: 'Fix bug', state: 'complete', pos: 10 },
    ] },
  ],
});
assert.ok(cl.includes('d\n\n## Checklists\n\n### Dev\n\n- [x] Fix bug\n- [ ] Write tests\n\n### Release\n\n_No items_\n\n## Comments'));
assert.ok(!empty.includes('Checklists')); // no section when the card has none

// attachments sit between checklists and comments, in pos order; name falls back to url
const at = toMarkdown({
  name: 'A', url: 'u', desc: 'd', actions: [],
  attachments: [
    { name: 'spec.pdf', url: 'https://trello.com/1/cards/x/attachments/2/download/spec.pdf', pos: 2 },
    { name: '', url: 'https://example.com/page', pos: 1 },
  ],
});
assert.ok(at.includes('d\n\n## Attachments\n\n- [https://example.com/page](https://example.com/page)\n- [spec.pdf](https://trello.com/1/cards/x/attachments/2/download/spec.pdf)\n\n## Comments'));
const odd = toMarkdown({ name: 'O', url: 'u', desc: 'd', actions: [],
  attachments: [{ name: 'report [final].pdf', url: 'https://example.com/a b.pdf', pos: 1 }] });
assert.ok(odd.includes('- [report (final).pdf](https://example.com/a%20b.pdf)'));
assert.ok(!empty.includes('Attachments')); // no section when the card has none

// PR name: kebab case (lowercase words joined with hyphens), with characters unsafe in PR/branch names dropped
const { prTitle } = toMarkdown;
assert.strictEqual(prTitle('Enchance dashboard page with perfromance metrics'), 'enchance-dashboard-page-with-perfromance-metrics');
assert.strictEqual(prTitle('New section for Building Managers Files'), 'new-section-for-building-managers-files');
assert.strictEqual(prTitle('  Fix: user\'s login/logout [bug] #42 — ~^*?\\ "now" '), 'fix-users-login-logout-bug-42-now');
assert.strictEqual(prTitle('Διόρθωση σελίδας πληρωμών'), 'διόρθωση-σελίδας-πληρωμών');
assert.strictEqual(prTitle('Refactor'), 'refactor');
assert.strictEqual(prTitle('!!!'), '');

console.log('ok');
