import { formatNumber } from '@/shared/utils';
import { useCountUp } from '@/shared/hooks';

interface AnimatedNumberProps {
  value: number;
  className?: string;
}

/** XP or score figure that ticks to its value when it changes. Reduced motion shows the value at once. */
export function AnimatedNumber({ value, className }: AnimatedNumberProps) {
  const shown = useCountUp(value);
  return <span className={className}>{formatNumber(shown ?? value)}</span>;
}
