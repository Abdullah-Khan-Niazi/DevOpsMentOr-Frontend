import type { ReactNode } from 'react';
import { Icon } from '@/shared/components/Icon';

export interface QuizHeaderProps {
  title: string;
  /** Right-aligned actions on the title row (timer, Finish quiz, Start quiz ...). */
  actions?: ReactNode;
}

/**
 * Quiz page header: inline quiz icon, title and actions on one row (the Notion title pattern, no
 * description line). The title shrinks and wraps beside the icon instead of dropping below it,
 * so the row also holds at 390 px with a long quiz title.
 */
export function QuizHeader({ title, actions }: QuizHeaderProps) {
  return (
    <header className="notion-title">
      <div className="flex items-center gap-3">
        <span className="notion-title__icon" aria-hidden="true">
          <Icon name="quiz" size={28} />
        </span>
        <h1 className="notion-title__heading min-w-0 flex-1">{title}</h1>
        {actions ? <div className="flex shrink-0 items-center gap-3">{actions}</div> : null}
      </div>
    </header>
  );
}
