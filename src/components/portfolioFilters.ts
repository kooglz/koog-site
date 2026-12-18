export const filters = [
  { key: 'all', cn: '全部', en: 'All' },
  { key: 'illustration', cn: '插画', en: 'Illustration' },
  { key: 'character', cn: '角色 IP', en: 'Characters' },
  { key: 'craft', cn: '文创设计', en: 'Merchandise' },
  { key: 'branding', cn: '品牌包装', en: 'Branding' },
  { key: 'event', cn: '活动视觉', en: 'Events' },
  { key: 'print', cn: '平面设计', en: 'Graphics' },
  { key: 'web', cn: '网页设计', en: 'Web' },
  { key: 'film', cn: '视频短片', en: 'Film' },
] as const;
export type Filter = typeof filters[number]['key'] | 'collaboration';
export function isFilter(key: unknown): key is Filter {
  return key === 'collaboration' || filters.some(f => f.key === key);
}

// The studio line is editable in both languages. Labels may be reordered.
export function studioFilter(label: string): Filter | undefined {
  if (/^(商业插画|commercial illustration)$/i.test(label)) return 'illustration';
  if (/^(品牌设计|brand identity|brand design)$/i.test(label)) return 'branding';
  if (/^(角色\s*IP|character design)$/i.test(label)) return 'character';
  return filters.find(f => f.cn === label || f.en.toLowerCase() === label.toLowerCase())?.key;
}

// Use the editor's primary discipline. Older records may have only a free-form category.
export function disciplineFor({ discipline, category }: { discipline?: string; category: string }) {
  if (discipline && discipline !== 'all' && discipline !== 'collaboration' && isFilter(discipline)) return discipline;
  if (/活动|展览|展陈|空间|KV设计/i.test(category)) return 'event';
  if (/短片|视频/.test(category)) return 'film';
  if (/网页|Web Design|UI & UX/i.test(category)) return 'web';
  if (/品牌|包装/.test(category)) return 'branding';
  if (/角色|IP|Character/i.test(category)) return 'character';
  if (/海报|绘本|出版|平面|图文|漫画|故事|叙事/.test(category)) return 'print';
  if (/纹样|文创|纪念品/.test(category)) return 'craft';
  return 'illustration';
}
