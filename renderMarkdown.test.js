// Run: node renderMarkdown.test.js
const assert = require('node:assert');
const r = require('./renderMarkdown');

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

console.log('ok');
