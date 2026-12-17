import { ArrowUpRight } from 'lucide-react';

interface Props {
  work: { title: string; image: string; category: string };
  index: number;
  cn: boolean;
  subtitle?: string;
  onOpen: () => void;
}

export default function ProjectCard({ work, index, cn, subtitle, onOpen }: Props) {
  const view = cn ? '查看项目' : 'View project';
  return (
    <button type="button" className="project-card reveal-item" data-reveal data-reveal-index={index}
      aria-label={view + ' · ' + work.title} onClick={onOpen}>
      <span className="project-card-art">
        <img src={work.image} alt={work.title} loading="lazy" decoding="async"
          width={1200} height={1600} className="project-card-image" />
        <span className="project-card-action" aria-hidden="true"><ArrowUpRight size={16}/><span>{view}</span></span>
      </span>
      <span className="project-card-details">
        <span className="project-card-caption">
          <span className="project-card-name"><span className="project-card-title">{work.title}</span></span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </span>
        <span className="project-card-subtitle" lang={subtitle ? 'en' : undefined}>
          {subtitle || work.category}
        </span>
      </span>
    </button>
  );
}
