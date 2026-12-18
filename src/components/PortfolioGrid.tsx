import { filters, disciplineFor, type Filter } from './portfolioFilters';
import { ArrowRight, Handshake } from 'lucide-react';
import { useReveal } from '../hooks/useReveal';
import ProjectCard from './ProjectCard';
import './portfolio-grid.css';

interface GridWork {
  id: string | number;
  image: string;
  title: string;
  title_en?: string;
  discipline?: string;
  collaboration?: boolean;
  category: string;
  category_en?: string;
}

interface Props {
  works: GridWork[];
  language: 'cn' | 'en';
  featured: boolean;
  onOpen: (id: GridWork['id']) => void;
  selected: Filter;
  onSelect: (value: Filter) => void;
  onAll: () => void;
}

export default function PortfolioGrid({ works, language, featured, onOpen, selected, onSelect, onAll }: Props) {
  const cn = language === 'cn';
  const counts = new Map<Filter, number>([['all', works.length]]);
  const visible = featured ? works.slice(0, 12) : works.filter(work => {
    const group = disciplineFor(work);
    counts.set(group, (counts.get(group) || 0) + 1);
    if (work.collaboration) counts.set('collaboration', (counts.get('collaboration') || 0) + 1);
    return selected === 'all' || (selected === 'collaboration' ? work.collaboration : group === selected);
  });

  useReveal(featured ? 'featured' : selected, visible.length);

  return (
    <section className={featured ? 'work-index is-featured' : 'work-index'} aria-labelledby="work-index-title">
      <div className="work-index-inner">
        <header className="work-index-header">
          {featured ? (
            <>
              <h2 id="work-index-title">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                  {[0, 45, 90, 135].map(angle => (
                    <rect key={angle} x="10" y="0" width="4" height="24" rx=".8" transform={'rotate(' + angle + ' 12 12)'} />
                  ))}
                </svg>
                {cn ? '精选作品' : 'Selected Work'}
              </h2>
              <button type="button" className="work-index-all" onClick={onAll}>
                {cn ? '查看全部' : 'View all'} <span>{works.length}</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <h1 id="work-index-title">{cn ? '作品集' : 'Portfolio'}</h1>
              <button type="button" className="work-partners" aria-pressed={selected === 'collaboration'}
                onClick={() => onSelect(selected === 'collaboration' ? 'all' : 'collaboration')}>
                <Handshake size={18} aria-hidden="true" />
                {cn ? '合作项目' : 'Collaborations'} <span>{counts.get('collaboration') || 0}</span>
              </button>
              <div className="work-filters" role="group" aria-label={cn ? '按类别筛选作品' : 'Filter projects by category'}>
                {filters.map(filter => (
                  <button type="button" key={filter.key} aria-pressed={selected === filter.key}
                    disabled={!counts.get(filter.key)} onClick={() => onSelect(filter.key)}>
                    {filter[language]} <sup>{counts.get(filter.key) || 0}</sup>
                  </button>
                ))}
              </div>
              <span className="sr-only" role="status">{cn ? `共 ${visible.length} 个项目` : `${visible.length} projects`}</span>
            </>
          )}
        </header>
        <div className="portfolio-grid">
          {visible.map(work => (
            <ProjectCard
              key={work.id}
              id={String(work.id)}
              work={{
                image: work.image,
                title: cn ? work.title : work.title_en || work.title,
                category: cn ? work.category : work.category_en || work.category,
              }}
              subtitle={cn ? work.title_en : work.title}
              cn={cn}
              onOpen={() => onOpen(work.id)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
