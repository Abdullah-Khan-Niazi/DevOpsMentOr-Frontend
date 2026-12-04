import { Icon } from '@/shared/components/Icon';
import { AnimatedMessage } from './AnimatedMessage';
import '../Input/Input.css';
import './Field.css';

interface FieldErrorProps {
  id?: string;
  message?: string | null;
}

/**
 * Field-level validation message: error icon plus the exact fix, slides in and out (height
 * animates) and is announced when it appears. Wire it with `aria-errormessage={id}`.
 */
export function FieldError({ id, message }: FieldErrorProps) {
  return (
    <AnimatedMessage
      id={id}
      message={message}
      role="alert"
      className="input-error field-error"
      leading={<Icon name="error" size={14} />}
    />
  );
}
