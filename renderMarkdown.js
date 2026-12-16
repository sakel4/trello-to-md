// Minimal Markdown -> HTML for the rendered preview. Card text is untrusted, so every
// character is HTML-escaped first and only http(s)/mailto links are turned into <a>.
// shortcut: no nested lists, tables or setext headings; vendor marked + DOMPurify if cards need them.
function renderMarkdown(src) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;

  const inline = (raw) =>
    esc(raw).split(/(`[^`]+`)/).map((part, i) => {
      if (i % 2) return `<code>${part.slice(1, -1)}</code>`;
      const stash = []; // links are set aside so emphasis rules can't touch their URLs
      const keep = (html) => `\u0000${stash.push(html) - 1}\u0000`;
      return part
        // optional "title" is dropped; Trello adds e.g. "smartCard-block" to pasted links
        .replace(/\[([^\]]+)\]\(((?:https?:|mailto:)[^)\s]+)(?:\s+&quot;.*?&quot;)?\)/gi, (_, t, u) => keep(link(u, t)))
        .replace(/&lt;(https?:\/\/\S+?)&gt;/gi, (_, u) => keep(link(u, u)))
        .replace(/(^|\s)(https?:\/\/[^\s\u0000]+)/gi, (_, pre, u) => pre + keep(link(u, u)))
        .replace(/(\*\*|__)(?=\S)(.+?)\1/g, '<strong>$2</strong>')
        .replace(/~~(?=\S)(.+?)~~/g, '<del>$1</del>')
        .replace(/\*(?=[^\s*])([^*]+?)\*/g, '<em>$1</em>')
        .replace(/(^|\W)_(?=[^\s_])([^_]+?)_(?=\W|$)/g, '$1<em>$2</em>')
        .replace(/\u0000(\d+)\u0000/g, (_, n) => stash[n]);
    }).join('');

  const HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
  const UL = /^\s*[-*+]\s+/;
  const OL = /^\s*\d+[.)]\s+/;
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
    } else if ((m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line))) {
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
      while (i < lines.length && re.test(lines[i])) items += `<li>${inline(lines[i++].replace(re, ''))}</li>`;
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
