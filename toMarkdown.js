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

  return [
    `# ${card.name}`,
    `<${card.url}>`,
    '## Description',
    clean(card.desc) || '_No description_',
    '## Comments',
    comments.length ? comments.join('\n---\n\n') : '_No comments_\n',
  ].join('\n\n');
}

if (typeof module !== 'undefined') module.exports = toMarkdown;
