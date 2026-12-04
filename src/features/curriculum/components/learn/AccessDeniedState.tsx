import { Button, EmptyState } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import type { CourseAccessDto } from '@/features/curriculum/types';

interface AccessDeniedStateProps {
  reason: CourseAccessDto['reason'] | null;
  onBack: () => void;
}

/** Shown in place of course content when the learner cannot access the course. */
export function AccessDeniedState({ reason, onBack }: AccessDeniedStateProps) {
  if (reason === 'not_entitled') {
    return (
      <EmptyState
        icon="lock"
        title="This course needs a plan"
        action={
          <Button variant="primary" iconName="rocket" href={ROUTES.BILLING}>
            Upgrade
          </Button>
        }
      />
    );
  }

  return (
    <EmptyState
      icon="lock"
      title="You do not have access to this course"
      action={
        <Button variant="secondary" onClick={onBack}>
          Go back
        </Button>
      }
    />
  );
}
