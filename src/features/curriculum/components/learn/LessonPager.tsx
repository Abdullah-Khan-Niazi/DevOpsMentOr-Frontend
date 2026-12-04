import { Button } from '@/shared/components';

interface PagerTarget {
  title: string;
  to: string;
}

interface LessonPagerProps {
  prev: PagerTarget | null;
  next: PagerTarget | null;
}

/** Previous and next item buttons for a module (router links). Long item titles truncate. */
export function LessonPager({ prev, next }: LessonPagerProps) {
  if (!prev && !next) return null;

  return (
    <nav
      aria-label="Module items"
      className="flex flex-wrap items-center gap-3 [&_.btn]:max-w-full [&_.btn__content]:min-w-0 [&_.btn__label]:min-w-0"
    >
      {prev ? (
        <Button variant="secondary" iconName="arrow-left" href={prev.to}>
          <span className="truncate">{prev.title}</span>
        </Button>
      ) : null}
      {next ? (
        <Button
          variant="secondary"
          iconName="arrow-right"
          iconPosition="right"
          href={next.to}
          className="ml-auto"
        >
          <span className="truncate">{next.title}</span>
        </Button>
      ) : null}
    </nav>
  );
}
