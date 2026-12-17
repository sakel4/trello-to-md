// card = Trello API card JSON: { name, desc, url, actions: [commentCard actions, newest first] }
function toMarkdown(card) {
  // Trello tags pasted links as [x](url "smartCard-block"); the title is UI noise outside Trello
  const clean = (text) => (text || '').replace(/\s+"smartCard-[\w-]+"\)/g, ')').trim();
  const comments = (card.actions || [])
    .filter((a) => a.type === 'commentCard')
    .reverse() // API returns newest first; read oldest first
    .map((a) => {
      const who = (a.memberCreator && (a.memberCreator.fullName || a.memberCreator.username)) || 'Unknown';
      const when = a.date.slice(0, 16).replace('T', ' ');
      return `### ${who} — ${when} UTC\n\n${clean(a.data.text)}\n`;
    });

  const byPos = (a, b) => a.pos - b.pos; // API order isn't guaranteed; pos is the order shown in Trello
  const checklists = (card.checklists || []).slice().sort(byPos).map((c) => {
    const items = (c.checkItems || []).slice().sort(byPos)
      .map((it) => `- [${it.state === 'complete' ? 'x' : ' '}] ${clean(it.name)}`);
    return `### ${c.name}\n\n${items.join('\n') || '_No items_'}`;
  });
  const attachments = (card.attachments || []).slice().sort(byPos)
    // brackets in the name end the link text early and spaces end the URL, so neutralise both
    .map((a) => `- [${(a.name || a.url).replace(/\[/g, '(').replace(/\]/g, ')')}](${a.url.replace(/ /g, '%20')})`);

  return [
    `# ${card.name}`,
    `<${card.url}>`,
    '## Description',
    clean(card.desc) || '_No description_',
    // no section on cards without checklists or attachments, which is most of them
    ...(checklists.length ? ['## Checklists', ...checklists] : []),
    ...(attachments.length ? ['## Attachments', attachments.join('\n')] : []),
    '## Comments',
    comments.length ? comments.join('\n---\n\n') : '_No comments_\n',
  ].join('\n\n');
}

// Kebab case: "Fix: login/logout [bug]" -> "fix-login-logout-bug".
// Anything but letters and digits (/, :, quotes, brackets, emoji...) is dropped, so it is safe in a PR or branch name.
function prTitle(name) {
  return name.replace(/['’`]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).join('-').toLowerCase();
}

toMarkdown.prTitle = prTitle; // the popup loads this file as a plain script
if (typeof module !== 'undefined') module.exports = toMarkdown;
