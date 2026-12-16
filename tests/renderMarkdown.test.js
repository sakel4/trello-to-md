// Run: node tests/renderMarkdown.test.js
const assert = require('node:assert');
const r = require('../renderMarkdown');

// security: raw HTML is escaped, unsafe link schemes are not linked
assert.strictEqual(r('<img src=x onerror=alert(1)>'), '<p>&lt;img src=x onerror=alert(1)&gt;</p>');
assert.ok(!r('[x](javascript:alert(1))').includes('<a'));
assert.ok(!r('[x](https://a.com/"onmouseover=alert(1))').includes('"onmouseover'));

// blocks
assert.strictEqual(r('# Title\n\n## Sub'), '<h1>Title</h1><h2>Sub</h2>');
assert.strictEqual(r('- a\n- b\n\n1. x\n2. y'), '<ul><li>a</li><li>b</li></ul><ol><li>x</li><li>y</li></ol>');
assert.strictEqual(r('```\n<b>**no**</b>\n```'), '<pre><code>&lt;b&gt;**no**&lt;/b&gt;</code></pre>');
assert.strictEqual(r('line1\nline2\n\n---\n\n> quote'), '<p>line1<br>line2</p><hr><blockquote><p>quote</p></blockquote>');

// inline
assert.strictEqual(r('**b** *i* _i_ ~~s~~ `**c**`'), '<p><strong>b</strong> <em>i</em> <em>i</em> <del>s</del> <code>**c**</code></p>');
assert.strictEqual(r('snake_case_name'), '<p>snake_case_name</p>');
assert.strictEqual(
  r('<https://t.co/a_b_c> and https://x.io/__y__'),
  '<p><a href="https://t.co/a_b_c" target="_blank" rel="noopener noreferrer">https://t.co/a_b_c</a> and ' +
    '<a href="https://x.io/__y__" target="_blank" rel="noopener noreferrer">https://x.io/__y__</a></p>'
);
assert.strictEqual(r('[docs](https://d.io?a=1&b=2)'), '<p><a href="https://d.io?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">docs</a></p>');
// Trello smart links carry a title: [url](url "smartCard-block")
const g = 'https://docs.google.com/spreadsheets/d/1p4U/edit?usp=sharing';
assert.strictEqual(r(`[${g}](${g} "smartCard-block")`), `<p><a href="${g}" target="_blank" rel="noopener noreferrer">${g}</a></p>`);

// headings keep a trailing # that belongs to a word; only a spaced closing run is dropped
assert.strictEqual(r('# Upgrade to C#'), '<h1>Upgrade to C#</h1>');
assert.strictEqual(r('## Title ##'), '<h2>Title</h2>');

// bare URLs don't swallow trailing punctuation
const a = (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`;
assert.strictEqual(r('Logs: https://x.io/run/42.'), `<p>Logs: ${a('https://x.io/run/42')}.</p>`);
assert.strictEqual(r('(see https://x.io/a)'), `<p>(see ${a('https://x.io/a')})</p>`);
assert.strictEqual(r('see https://x.io".'), `<p>see ${a('https://x.io')}&quot;.</p>`);
assert.strictEqual(r('a https://x.io?q=1&b=2 b'), `<p>a ${a('https://x.io?q=1&amp;b=2')} b</p>`);

// emphasis inside link text, but never inside the address
assert.strictEqual(
  r('[**docs**](https://x.io/a_b_c)'),
  '<p><a href="https://x.io/a_b_c" target="_blank" rel="noopener noreferrer"><strong>docs</strong></a></p>'
);

// one level of brackets inside a link address
assert.strictEqual(
  r('[wiki](https://en.wikipedia.org/wiki/Foo_(bar))'),
  '<p><a href="https://en.wikipedia.org/wiki/Foo_(bar)" target="_blank" rel="noopener noreferrer">wiki</a></p>'
);

// __bold__ only at word edges, like _italic_
assert.strictEqual(r('MAX__RETRY__COUNT is 3'), '<p>MAX__RETRY__COUNT is 3</p>');
assert.strictEqual(r('a __b__ c'), '<p>a <strong>b</strong> c</p>');

// images are links, never <img>: no "!" left over, empty alt shows the URL
const img = 'https://trello.com/1/cards/abc/attachments/def/download/shot.png';
assert.strictEqual(r(`See ![shot.png](${img}) here`), `<p>See <a href="${img}" target="_blank" rel="noopener noreferrer">shot.png</a> here</p>`);
assert.strictEqual(r(`![](${img})`), `<p><a href="${img}" target="_blank" rel="noopener noreferrer">${img}</a></p>`);
assert.strictEqual(r('Wow! [x](https://x.io)'), '<p>Wow! <a href="https://x.io" target="_blank" rel="noopener noreferrer">x</a></p>');

// checklist items become read-only checkboxes; text is still escaped and formatted
assert.strictEqual(
  r('- [x] **done**\n- [ ] <b>todo</b>\n- plain'),
  '<ul><li class="task"><label><input type="checkbox" disabled checked> <strong>done</strong></label></li>'
  + '<li class="task"><label><input type="checkbox" disabled> &lt;b&gt;todo&lt;/b&gt;</label></li><li>plain</li></ul>'
);

console.log('ok');
