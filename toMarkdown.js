// card = Trello API card JSON: { name, desc, url, actions: [commentCard actions, newest first] }
function toMarkdown(card) {
  const comments = (card.actions || [])
    .filter((a) => a.type === 'commentCard')
    .reverse() // API returns newest first; read oldest first
    .map((a) => {
      const who = (a.memberCreator && (a.memberCreator.fullName || a.memberCreator.username)) || 'Unknown';
      const when = a.date.slice(0, 16).replace('T', ' ');
      return `### ${who} — ${when} UTC\n\n${a.data.text.trim()}\n`;
    });

  return [
    `# ${card.name}`,
    `<${card.url}>`,
    '## Description',
    (card.desc || '').trim() || '_No description_',
    '## Comments',
    comments.length ? comments.join('\n---\n\n') : '_No comments_\n',
  ].join('\n\n');
}

if (typeof module !== 'undefined') module.exports = toMarkdown;
