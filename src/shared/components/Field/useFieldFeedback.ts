import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
} from 'react';
import { lengthIssue } from '@/shared/validation/text';

/** Returns the error message for `value`, or null / undefined when it is valid. */
export type FieldValidator = (value: string) => string | null | undefined;

export interface FieldCounterState {
  length: number;
  limit: number;
  state: 'ok' | 'warn' | 'over';
}

type FieldElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

interface Options<T extends FieldElement> {
  id?: string;
  name?: string;
  error?: string;
  hint?: string;
  validate?: FieldValidator;
  /** `touched` (default): validate on blur first, then on every change. `always`: also before blur (selects). */
  validateTiming?: 'touched' | 'always';
  value?: unknown;
  defaultValue?: unknown;
  maxLength?: number;
  softMaxLength?: number;
  showCount?: boolean;
  onBlur?: (event: FocusEvent<T>) => void;
  onChange?: (event: ChangeEvent<T>) => void;
}

/** The counter turns to a warning at this share of the limit. */
const WARN_AT = 0.9;
/** A shake only follows a form submit this recent. */
const SUBMIT_WINDOW_MS = 4000;

function lengthOf(value: unknown): number {
  return typeof value === 'string' || typeof value === 'number' ? String(value).length : 0;
}

/**
 * Shared behavior of Input, Textarea, Select and PasswordInput.
 *
 * - Validation timing "reward early, punish late": with a `validate` function the field
 *   validates when it loses focus, and from then on on every change, so an error clears the
 *   moment it is fixed. (With react-hook-form use `mode: 'onTouched'`, which is the same
 *   rule, and pass `error` as before.)
 * - `error` (from the form library or the server) always wins over the local `validate` result.
 * - Ids: `id`, else `name`, else a generated one, so labels always associate.
 * - Success: a field that was invalid and becomes valid reports `recovered`.
 * - Shake: when an error appears right after the enclosing form was submitted, `shakeRef`'s
 *   element gets one `is-shaking` animation (none under reduced motion).
 * - Counter for `maxLength` / `softMaxLength` with ok / warn / over states.
 */
export function useFieldFeedback<T extends FieldElement>({
  id,
  name,
  error,
  hint,
  validate,
  validateTiming = 'touched',
  value,
  defaultValue,
  maxLength,
  softMaxLength,
  showCount = false,
  onBlur,
  onChange,
}: Options<T>) {
  const autoId = useId();
  const fieldId = id ?? name ?? autoId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;
  const counterId = `${fieldId}-count`;

  // The elements live in refs that are only read in effects and handlers. Components receive
  // callback refs (`attachControl`, `attachShake`), which are safe to pass during render.
  const controlEl = useRef<T | null>(null);
  const shakeEl = useRef<HTMLDivElement | null>(null);
  const attachControl = useCallback((node: T | null) => {
    controlEl.current = node;
  }, []);
  const attachShake = useCallback((node: HTMLDivElement | null) => {
    shakeEl.current = node;
  }, []);

  const [touched, setTouched] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  // Never punish while typing: while the field has focus, an error that was not already showing
  // when focus arrived is held back. Blur or a submit releases it; an error that was already
  // visible stays live so it can clear the moment the value is fixed.
  const [focused, setFocused] = useState(false);
  const [errorShownAtFocus, setErrorShownAtFocus] = useState(false);
  const [submittedWhileFocused, setSubmittedWhileFocused] = useState(false);
  const [typedLength, setTypedLength] = useState(() => lengthOf(value ?? defaultValue));

  const length = typeof value === 'string' ? value.length : typedLength;
  const limit = softMaxLength ?? maxLength;
  const counter: FieldCounterState | null =
    showCount && limit !== undefined
      ? {
          length,
          limit,
          state: length > limit ? 'over' : length >= Math.ceil(limit * WARN_AT) ? 'warn' : 'ok',
        }
      : null;

  // Past the limit is an error in its own right, with the exact count.
  const overLimitMessage =
    limit !== undefined && length > limit ? lengthIssue('x'.repeat(length), { max: limit }) : null;
  const heldBack = focused && !errorShownAtFocus && !submittedWhileFocused;
  const rawMessage = error || localError || overLimitMessage || undefined;
  const message = heldBack && rawMessage !== overLimitMessage ? undefined : rawMessage;
  const invalid = Boolean(message);

  // Recovered: invalid -> valid. Cleared again when the field is emptied or turns invalid.
  const [previousInvalid, setPreviousInvalid] = useState(invalid);
  const [recovered, setRecovered] = useState(false);
  if (invalid !== previousInvalid) {
    setPreviousInvalid(invalid);
    setRecovered(!invalid && previousInvalid);
  }

  // Shake once when an error appears right after a submit.
  const lastSubmitAt = useRef(0);
  const messageRef = useRef(message);
  useEffect(() => {
    messageRef.current = message;
  });

  const shake = useCallback(() => {
    const element = shakeEl.current ?? controlEl.current;
    if (!element) return;
    element.classList.remove('is-shaking');
    // Force a reflow so the animation restarts when it is already running.
    void element.offsetWidth;
    element.classList.add('is-shaking');
    element.addEventListener('animationend', () => element.classList.remove('is-shaking'), {
      once: true,
    });
  }, []);

  useEffect(() => {
    const form = controlEl.current?.form;
    if (!form) return;
    const onSubmit = () => {
      setSubmittedWhileFocused(true);
      lastSubmitAt.current = Date.now();
      if (messageRef.current) {
        lastSubmitAt.current = 0;
        shake();
      }
    };
    form.addEventListener('submit', onSubmit, true);
    return () => form.removeEventListener('submit', onSubmit, true);
  }, [shake]);

  useEffect(() => {
    if (!message) return;
    if (Date.now() - lastSubmitAt.current < SUBMIT_WINDOW_MS) {
      lastSubmitAt.current = 0;
      shake();
    }
  }, [message, shake]);

  // Focus tracking via listeners on the control, so every Field component gets it without
  // wiring an onFocus prop. `messageRef` holds the message rendered before focus arrived.
  useEffect(() => {
    const element = controlEl.current;
    if (!element) return;
    const onFocus = () => {
      setErrorShownAtFocus(Boolean(messageRef.current));
      setSubmittedWhileFocused(false);
      setFocused(true);
    };
    const onFocusOut = () => setFocused(false);
    if (document.activeElement === element) onFocus();
    element.addEventListener('focus', onFocus);
    element.addEventListener('blur', onFocusOut);
    return () => {
      element.removeEventListener('focus', onFocus);
      element.removeEventListener('blur', onFocusOut);
    };
  }, []);

  const handleBlur = (event: FocusEvent<T>) => {
    setTouched(true);
    if (validate) setLocalError(validate(event.currentTarget.value) ?? null);
    onBlur?.(event);
  };

  const handleChange = (event: ChangeEvent<T>) => {
    const next = event.currentTarget.value;
    setTypedLength(next.length);
    if (validate && (touched || validateTiming === 'always')) {
      setLocalError(validate(next) ?? null);
    }
    if (next === '') setRecovered(false);
    onChange?.(event);
  };

  const describedBy =
    [message ? errorId : hint ? hintId : undefined, counter ? counterId : undefined]
      .filter(Boolean)
      .join(' ') || undefined;

  return {
    fieldId,
    errorId,
    hintId,
    counterId,
    message,
    invalid,
    recovered,
    counter,
    describedBy,
    attachControl,
    attachShake,
    handleBlur,
    handleChange,
  };
}
