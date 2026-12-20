import { ArrowUpRight } from 'lucide-react';

interface Props {
  work: { title: string; image: string; category: string };
  id: string;
  cn: boolean;
  priority: 'high' | 'auto' | 'low' | 'defer';
  subtitle?: string;
  onOpen: () => void;
}

export default function ProjectCard({ id, work, cn, subtitle, priority, onOpen }: Props) {
  const view = cn ? '查看项目' : 'View project';
  const secondary = subtitle || work.category;
  return (
    <button type="button" className="project-card" data-work-id={id}
      aria-label={[view, work.title, secondary].join(' · ')} onClick={onOpen}>
      <span className="project-card-art reveal-item" data-reveal>
        {priority !== 'defer' && <img src={work.image} alt={work.title} loading={priority === 'high' ? 'eager' : 'lazy'}
          fetchPriority={priority} decoding="async"
          width={1200} height={1600} className="project-card-image" />}
      </span>
      <span className="project-card-details reveal-item" data-reveal>
        <span className="project-card-caption">
          <span className="project-card-name" title={work.title}>{work.title}</span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </span>
        <span className="project-card-subtitle" title={secondary} lang={subtitle ? (cn ? 'en' : 'zh-CN') : undefined}>
          {secondary}
        </span>
      </span>
    </button>
  );
}
