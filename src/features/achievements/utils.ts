import { pluralize } from '@/shared/utils';
import type { AchievementDto } from './types';

function positiveInt(value: unknown): number | null {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : null;
}

/**
 * Human goal text for an achievement whose author left the description empty, for example
 * "Pass 5 quizzes". The raw trigger type and value are never shown; an unknown or malformed
 * rule yields `null` so the row simply has no description.
 */
export function describeAchievementGoal(
  achievement: Pick<AchievementDto, 'triggerType' | 'triggerValue'>,
): string | null {
  const value = achievement.triggerValue;
  const count = positiveInt(value?.count);
  switch (achievement.triggerType) {
    case 'lesson_completions':
      return count === null ? null : `Complete ${pluralize(count, 'lesson', 'lessons')}`;
    case 'lab_completions':
    case 'lab_complete_count':
      return count === null ? null : `Complete ${pluralize(count, 'lab', 'labs')}`;
    case 'course_completions':
      return count === null ? null : `Complete ${pluralize(count, 'course', 'courses')}`;
    case 'quiz_pass_count':
    case 'quiz_passes':
      return count === null ? null : `Pass ${pluralize(count, 'quiz', 'quizzes')}`;
    case 'streak_days':
      return count === null ? null : `Keep a ${count}-day learning streak`;
    case 'points_balance': {
      const balance = positiveInt(value?.balance);
      return balance === null ? null : `Reach a balance of ${pluralize(balance, 'XP', 'XP')}`;
    }
    case 'module_complete':
      return 'Complete a specific module';
    case 'course_complete':
      return 'Complete a specific course';
    default:
      return null;
  }
}
