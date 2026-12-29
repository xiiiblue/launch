// 同一套分词规则用于案例筛选和站内搜索。不把用户输入当成正则表达式。
export function terms(query) {
  return [...new Set(query.normalize('NFKC').toLowerCase().trim().split(/[\s、,，]+/).filter(Boolean))];
}

export function matches(text, words) {
  const haystack = text.normalize('NFKC').toLowerCase();
  return words.every(word => haystack.includes(word));
}

export function lookup(entries, query, scope = '') {
  const words = terms(query);
  const list = [];
  for (const item of entries) {
    if (scope && item.kind !== scope) continue;
    if (!words.length && item.href.includes('#') && item.kind === '手册') continue;
    const name = item.title.toLowerCase();
    const chapter = item.chapter.toLowerCase();
    const body = item.body.toLowerCase();
    const tags = (item.tags || '').toLowerCase();
    if (!matches([name, chapter, body, tags].join(' '), words)) continue;
    let score = 0;
    for (const word of words) {
      score += name.includes(word) ? 10 : tags.includes(word) ? 6 : chapter.includes(word) ? 4 : 1;
    }
    if (words.length && item.kind === '排障') score += 2;
    if (words.length && name === query.trim().toLowerCase()) score += 20;
    list.push({ item, score });
  }
  return list.sort((a, b) => b.score - a.score).map(x => x.item);
}
