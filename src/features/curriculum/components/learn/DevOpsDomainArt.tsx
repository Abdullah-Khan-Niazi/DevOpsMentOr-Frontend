import { Icon } from '@/shared/components/Icon';
import { cn } from '@/shared/utils';
import { getCourseDomainMeta } from '../../utils/courseDomain';

interface DevOpsDomainArtProps {
  slug?: string | null;
  title?: string | null;
  categoryName?: string | null;
  variant?: 'hero' | 'card' | 'kpi';
  className?: string;
}

/**
 * Multi-shade layered primary-ink DevOps domain artwork. Uses strictly theme tokens
 * and existing Material icons (no inline SVG illustrations, no hardcoded hex).
 */
export function DevOpsDomainArt({
  slug,
  title,
  categoryName,
  variant = 'card',
  className,
}: DevOpsDomainArtProps) {
  const meta = getCourseDomainMeta({ slug, title, categoryName });
  const iconSize = variant === 'hero' ? 30 : variant === 'card' ? 24 : 18;

  return (
    <div
      className={cn('devops-art', `devops-art--${meta.tone}`, `devops-art--${variant}`, className)}
      aria-hidden="true"
    >
      <span className="devops-art__layer devops-art__layer--outer" />
      <span className="devops-art__layer devops-art__layer--mid" />
      <span className="devops-art__layer devops-art__layer--inner" />
      <span className="devops-art__glyph">
        <Icon name={meta.icon} size={iconSize} />
      </span>
      <span className="devops-art__satellite">
        <Icon name={meta.secondaryIcon} size={variant === 'hero' ? 14 : 12} />
      </span>
    </div>
  );
}
