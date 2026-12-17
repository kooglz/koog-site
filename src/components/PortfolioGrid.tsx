import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useReveal } from '../hooks/useReveal';
import ProjectCard from './ProjectCard';
import './portfolio-grid.css';

interface GridWork {
  id: string | number;
  image: string;
  title: string;
  title_en?: string;
  category: string;
  category_en?: string;
}

interface Props {
  works: GridWork[];
  language: 'cn' | 'en';
  featured: boolean;
  onOpen: (id: GridWork['id']) => void;
  onAll: () => void;
}

const filters = [
  { key: 'all', cn: '全部', en: 'All' },
  { key: 'illustration', cn: '插画', en: 'Illustration' },
  { key: 'character', cn: '角色 IP', en: 'Characters' },
  { key: 'story', cn: '绘本与叙事', en: 'Books & Stories' },
  { key: 'design', cn: '品牌 · 空间 · 数字', en: 'Brand · Space · Digital' },
] as const;

type Filter = typeof filters[number]['key'];

// Always classify the source record so switching languages preserves the selection.
function categoryFor({ category, id }: GridWork): Exclude<Filter, 'all'> {
  if (/绘本|漫画|故事|叙事/.test(category) || ['winter-notes', 'shadow-tiger'].includes(String(id))) return 'story';
  if (/品牌|包装|空间|展陈|展览|平面设计|数字艺术|Web Design|UI & UX|KV设计/i.test(category)) return 'design';
  if (/角色|IP|Character/i.test(category) || String(id) === '6') return 'character';
  return 'illustration';
}

export default function PortfolioGrid({ works, language, featured, onOpen, onAll }: Props) {
  const [selected, setSelected] = useState<Filter>('all');
  const cn = language === 'cn';
  const counts = { all: works.length, illustration: 0, character: 0, story: 0, design: 0 };
  const visible = featured ? works.slice(0, 12) : works.filter(work => {
    const group = categoryFor(work);
    counts[group]++;
    return selected === 'all' || group === selected;
  });

  useReveal(featured ? 'featured' : selected, visible.length);

  return (
    <section className={featured ? 'work-index is-featured' : 'work-index'} aria-labelledby="work-index-title">
      <div className="work-index-inner">
        <header className="work-index-header">
          {featured ? (
            <>
              <h2 id="work-index-title">{cn ? '精选作品' : 'Selected Work'}</h2>
              <button type="button" className="work-index-all" onClick={onAll}>
                {cn ? '查看全部' : 'View all'} <span>{works.length}</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <h1 id="work-index-title">{cn ? '作品集' : 'Portfolio'}</h1>
              <div className="work-filters" role="group" aria-label={cn ? '按类别筛选作品' : 'Filter projects by category'}>
                {filters.map(filter => (
                  <button type="button" key={filter.key} aria-pressed={selected === filter.key}
                    onClick={() => setSelected(filter.key)}>
                    {filter[language]} <sup>{counts[filter.key]}</sup>
                  </button>
                ))}
              </div>
              <span className="sr-only" role="status">{cn ? `共 ${visible.length} 个项目` : `${visible.length} projects`}</span>
            </>
          )}
        </header>
        <div className="portfolio-grid">
          {visible.map((work, index) => (
            <ProjectCard
              key={work.id}
              index={index}
              work={{
                image: work.image,
                title: cn ? work.title : work.title_en || work.title,
                category: cn ? work.category : work.category_en || work.category,
              }}
              subtitle={cn ? work.title_en : undefined}
              cn={cn}
              onOpen={() => onOpen(work.id)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
