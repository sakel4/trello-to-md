// Minimal Markdown -> HTML for the rendered preview. Card text is untrusted, so every
// character is HTML-escaped first and only http(s)/mailto links are turned into <a>.
// shortcut: no nested lists, tables or setext headings; vendor marked + DOMPurify if cards need them.
function renderMarkdown(src) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;

  // All inline rules run on escaped text: quotes and angle brackets appear as &quot; &lt; &gt;.
  // (?=\S) after an opening marker keeps "** not bold**" and "2 * 3 * 4" as written.
  const emphasis = (s) => s
    // **bold**
    .replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>')
    // __bold__ only at word edges, so MAX__RETRY__COUNT stays plain
    .replace(/(^|\W)__(?=\S)(.+?)__(?=\W|$)/g, '$1<strong>$2</strong>')
    // ~~strike~~
    .replace(/~~(?=\S)(.+?)~~/g, '<del>$1</del>')
    // *italic*, after bold so "**" is already gone
    .replace(/\*(?=[^\s*])([^*]+?)\*/g, '<em>$1</em>')
    // _italic_ only at word edges, so snake_case_names stay plain
    .replace(/(^|\W)_(?=[^\s_])([^_]+?)_(?=\W|$)/g, '$1<em>$2</em>');

  const inline = (raw) =>
    // splitting on `code` puts the code spans at odd indexes; their text gets no formatting
    esc(raw).split(/(`[^`]+`)/).map((part, i) => {
      if (i % 2) return `<code>${part.slice(1, -1)}</code>`;
      const stash = []; // links are set aside as \u0000N\u0000 so emphasis rules can't touch their URLs
      const keep = (html) => `\u0000${stash.push(html) - 1}\u0000`;
      return emphasis(part
        // [text](url "title"): url must be http(s)/mailto (no javascript:) and may hold one (...) pair,
        // as in wiki/Foo_(bar). The "title" is dropped; Trello adds e.g. "smartCard-block" to pasted links.
        // ![alt](url) images become plain links too: loading them would leak the reader's IP to any URL
        // a commenter adds. Empty text or alt shows the URL.
        .replace(/!?\[([^\]]*)\]\(((?:https?:|mailto:)(?:[^()\s]|\([^()\s]*\))+)(?:\s+&quot;.*?&quot;)?\)/gi, (_, t, u) => keep(link(u, t ? emphasis(t) : u)))
        // <https://...> autolink
        .replace(/&lt;(https?:\/\/\S+?)&gt;/gi, (_, u) => keep(link(u, u)))
        // bare https://... at line start or after a space. The lazy match stops before trailing
        // punctuation and escaped chars (&quot; &gt;), so "see https://x.io"." doesn't cut &quot; in half.
        .replace(/(^|\s)(https?:\/\/[^\s\u0000]+?)(?=(?:[.,;:!?)]|&\w+;)*(?:[\s\u0000]|$))/gi, (_, pre, u) => pre + keep(link(u, u))))
        // put the stashed links back: \u0000N\u0000 -> stash[N]
        .replace(/\u0000(\d+)\u0000/g, (_, n) => stash[n]);
    }).join('');

  // ---, *** or _ _ _: three or more of the same char, spaces allowed
  const HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
  // "- item", "* item", "+ item"
  const UL = /^\s*[-*+]\s+/;
  // "1. item" or "1) item"
  const OL = /^\s*\d+[.)]\s+/;
  // a line that starts a new block also ends the paragraph above it
  const startsBlock = (l) => /^(```|#{1,6}\s|>)/.test(l) || HR.test(l) || UL.test(l) || OL.test(l);

  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  let html = '';
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('```')) {
      const buf = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) buf.push(lines[i]);
      i++; // closing fence
      html += `<pre><code>${esc(buf.join('\n'))}</code></pre>`;
    // "## Title ##": closing #s are dropped only after a space, so "# Upgrade to C#" keeps its #
    } else if ((m = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/.exec(line))) {
      html += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`;
      i++;
    } else if (HR.test(line)) {
      html += '<hr>';
      i++;
    } else if (line.startsWith('>')) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^>\s?/, ''));
      html += `<blockquote>${renderMarkdown(buf.join('\n'))}</blockquote>`;
    } else if (UL.test(line) || OL.test(line)) {
      const re = UL.test(line) ? UL : OL;
      const tag = re === UL ? 'ul' : 'ol';
      let items = '';
      while (i < lines.length && re.test(lines[i])) {
        const text = lines[i++].replace(re, '');
        // "[x] done" / "[ ] todo": a read-only checkbox, labelled by its text for screen readers
        const task = /^\[([ xX])\]\s+(.*)$/.exec(text);
        items += task
          ? `<li class="task"><label><input type="checkbox" disabled${task[1] === ' ' ? '' : ' checked'}> ${inline(task[2])}</label></li>`
          : `<li>${inline(text)}</li>`;
      }
      html += `<${tag}>${items}</${tag}>`;
    } else {
      const buf = [];
      do buf.push(inline(lines[i++])); while (i < lines.length && lines[i].trim() && !startsBlock(lines[i]));
      html += `<p>${buf.join('<br>')}</p>`;
    }
  }
  return html;
}

if (typeof module !== 'undefined') module.exports = renderMarkdown;
