import type { ReactNode } from 'react';
import { AnimatedMessage } from './AnimatedMessage';
import '../Input/Input.css';
import './Field.css';

interface FieldHintProps {
  id?: string;
  children?: ReactNode;
}

/** Hint under a field. Pass nothing (or hide it while an error shows) and it slides away. */
export function FieldHint({ id, children }: FieldHintProps) {
  return <AnimatedMessage id={id} message={children} className="input-hint" />;
}
