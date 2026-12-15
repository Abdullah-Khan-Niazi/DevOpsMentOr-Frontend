import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Button,
  ErrorState,
  Icon,
  IconButton,
  Markdown,
  Textarea,
  usePresence,
} from '@/shared/components';
import { useRetryAfter } from '@/shared/hooks';
import { useOverlayOrigin } from '@/shared/motion';
import { getErrorMessage } from '@/shared/services/apiError';
import { aiMentorService, AiMentorError } from '../services/aiMentorService';
import { MentorOrb, type MentorOrbState } from './MentorOrb';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiMentorDrawerProps {
  /** Defaults to true: callers that mount the modal only while open may omit it. */
  open?: boolean;
  onClose: () => void;
  /** Lesson context (item page). Omit both ids for general mode (personal dashboard). */
  lessonId?: number;
  /** Lab context (lab workspace). */
  labId?: number;
  /** Notifies the host FAB orb whenever the AI Mentor transitions between bot states. */
  onBotStateChange?: (state: MentorOrbState) => void;
}

const MAX_MESSAGE_LENGTH = 2000;
// Keep in sync with --motion-sheet-exit (200ms) in labs.css.
const MODAL_EXIT_MS = 200;
const SUCCESS_HOLD_MS = 1200;

function getQuickPrompts(labId?: number, lessonId?: number): ReadonlyArray<string> {
  if (labId !== undefined) {
    return [
      'Explain what this lab environment is testing',
      'Help me debug why a command failed',
      'Give me a conceptual hint without spoiling it',
    ];
  }
  if (lessonId !== undefined) {
    return [
      'Summarize the key concepts in this lesson',
      'Give me a practical command-line example',
      'Quiz me on what I just read',
    ];
  }
  return [
    'Explain Kubernetes pods vs deployments simply',
    'How do I inspect listening ports on Linux?',
    'Walk me through a clean Docker multi-stage build',
  ];
}

/**
 * Claude-inspired Paper & Ink frontier AI Mentor modal. Used consistently
 * across the Personal Dashboard and Lab Workspace, driving the full 8-state
 * animated MentorOrb lifecycle and rendering sanitized Markdown replies.
 */
export function AiMentorDrawer({
  open = true,
  onClose,
  lessonId,
  labId,
  onBotStateChange,
}: AiMentorDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [pendingText, setPendingText] = useState('');
  const [recentSuccess, setRecentSuccess] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [lastQuestion, setLastQuestion] = useState<string | null>(null);

  const titleId = useId();
  const historyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const successTimerRef = useRef<number | null>(null);
  const { mounted, closing } = usePresence(open, MODAL_EXIT_MS);
  const modalRef = useRef<HTMLElement>(null);
  // The dialog grows out of the mentor button (or card) that opened it, not from the centre.
  useOverlayOrigin(modalRef, open && mounted);

  const { secondsLeft, blocked } = useRetryAfter(error);
  const rateLimited = error instanceof AiMentorError && error.reason === 'rate_limited';

  const orbState: MentorOrbState = streaming
    ? pendingText.length > 0
      ? 'working'
      : 'thinking'
    : error
      ? 'error'
      : recentSuccess
        ? 'success'
        : draft.trim().length > 0
          ? 'listening'
          : 'rest';

  useEffect(() => {
    onBotStateChange?.(orbState);
  }, [orbState, onBotStateChange]);

  useEffect(() => {
    const history = historyRef.current;
    if (!history) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    history.scrollTo({ top: history.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [messages, pendingText, error]);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      return undefined;
    }
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (successTimerRef.current !== null) {
        window.clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  const clearSuccessTimer = () => {
    if (successTimerRef.current !== null) {
      window.clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
  };

  const runStream = async (content: string, appendUser: boolean) => {
    abortRef.current?.abort();
    clearSuccessTimer();
    setRecentSuccess(false);

    const controller = new AbortController();
    abortRef.current = controller;

    setError(null);
    setLastQuestion(content);
    setStreaming(true);
    setPendingText('');
    if (appendUser) {
      setMessages((prev) => [...prev, { role: 'user', content }]);
    }

    try {
      const reply = await aiMentorService.streamMessage(
        { message: content, lessonId, labId },
        {
          signal: controller.signal,
          onDelta: (text) => setPendingText((prev) => prev + text),
        },
      );
      if (controller.signal.aborted) return;
      if (reply.trim().length > 0) {
        setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
      }
      setRecentSuccess(true);
      successTimerRef.current = window.setTimeout(() => {
        setRecentSuccess(false);
      }, SUCCESS_HOLD_MS);
    } catch (failure) {
      if (controller.signal.aborted) return;
      setError(failure);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setPendingText('');
        setStreaming(false);
      }
    }
  };

  const canSend = !streaming && !blocked && draft.trim().length > 0;

  const submitPrompt = (promptText: string) => {
    const content = promptText.trim();
    if (streaming || blocked || content.length === 0) return;
    setDraft('');
    void runStream(content, true);
  };

  const submit = () => {
    if (!canSend) return;
    submitPrompt(draft);
  };

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    clearSuccessTimer();
    setRecentSuccess(false);
    setPendingText('');
    setStreaming(false);
  };

  const retry = () => {
    if (!lastQuestion || streaming || blocked) return;
    void runStream(lastQuestion, false);
  };

  const clear = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    clearSuccessTimer();
    setRecentSuccess(false);
    setMessages([]);
    setPendingText('');
    setError(null);
    setLastQuestion(null);
    setStreaming(false);
  };

  if (!mounted || typeof document === 'undefined') {
    return null;
  }

  const errorMessage = error
    ? getErrorMessage(error, 'AI Mentor is temporarily unavailable.')
    : null;
  const canRetry =
    lastQuestion !== null &&
    error !== null &&
    !(error instanceof AiMentorError && error.reason === 'forbidden');
  const quickPrompts = getQuickPrompts(labId, lessonId);

  return createPortal(
    <div className="overlay-root">
      <div
        className="ai-mentor-modal-backdrop"
        data-state={closing ? 'closed' : 'open'}
        onClick={onClose}
      >
        <section
          ref={modalRef}
          className="ai-mentor-modal"
          data-testid="ai-mentor-modal"
          data-state={closing ? 'closed' : 'open'}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={(event) => event.stopPropagation()}
        >
          <header className="ai-mentor-modal__header">
            <div className="ai-mentor-modal__identity">
              <MentorOrb state={orbState} size="sm" />
              <h2 id={titleId} className="ai-mentor-modal__title">
                AI Mentor
              </h2>
            </div>
            <div className="ai-mentor-modal__actions">
              {messages.length > 0 && !streaming ? (
                <Button variant="ghost" size="sm" onClick={clear}>
                  New chat
                </Button>
              ) : null}
              <IconButton
                icon="x"
                label="Close AI Mentor"
                size="sm"
                showTooltip={false}
                onClick={onClose}
              />
            </div>
          </header>

          <div ref={historyRef} className="ai-mentor-modal__thread" aria-live="polite">
            {messages.length === 0 && !streaming && !error ? (
              <div className="ai-mentor-modal__empty motion-fade-in">
                <MentorOrb state={orbState} size="lg" />
                <p className="ai-mentor-modal__empty-title">How can I help you today?</p>
                <div className="ai-mentor-modal__prompts">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="ai-mentor-modal__prompt"
                      disabled={blocked}
                      onClick={() => submitPrompt(prompt)}
                    >
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {messages.map((message, index) =>
              message.role === 'user' ? (
                <div
                  key={`user-${index}`}
                  className="ai-mentor-modal__msg-row ai-mentor-modal__msg-row--user motion-fade-in"
                >
                  <div className="ai-mentor-modal__msg--user">{message.content}</div>
                </div>
              ) : (
                <div
                  key={`assistant-${index}`}
                  className="ai-mentor-modal__msg-row ai-mentor-modal__msg-row--assistant motion-fade-in"
                >
                  <span className="ai-mentor-modal__orb-gutter" aria-hidden="true">
                    <MentorOrb state="rest" size="sm" />
                  </span>
                  <div className="ai-mentor-modal__msg--assistant">
                    <Markdown variant="compact" restricted>
                      {message.content}
                    </Markdown>
                  </div>
                </div>
              ),
            )}

            {streaming ? (
              <div
                className="ai-mentor-modal__msg-row ai-mentor-modal__msg-row--assistant"
                aria-label="AI Mentor is replying"
              >
                <span className="ai-mentor-modal__orb-gutter" aria-hidden="true">
                  <MentorOrb state={orbState} size="sm" />
                </span>
                <div className="ai-mentor-modal__msg--assistant">
                  {pendingText.length > 0 ? (
                    <Markdown variant="compact" restricted>
                      {pendingText}
                    </Markdown>
                  ) : (
                    <span className="flex items-center gap-2 text-sm text-muted">
                      <span className="ai-mentor-typing" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      Thinking…
                    </span>
                  )}
                </div>
              </div>
            ) : null}

            {error ? (
              <div className="ai-mentor-modal__msg-row ai-mentor-modal__msg-row--assistant motion-fade-in flex-col gap-1">
                <ErrorState
                  compact
                  error={error}
                  message={errorMessage ?? undefined}
                  onRetry={canRetry && !blocked ? retry : undefined}
                  retrying={streaming}
                />
                {rateLimited && secondsLeft > 0 ? (
                  <p className="text-xs text-muted" role="status">
                    Ready again in {secondsLeft}s.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <footer className="ai-mentor-modal__footer">
            <div className="ai-mentor-modal__composer">
              <Textarea
                ref={inputRef}
                aria-label="Message to the AI Mentor"
                className="ai-mentor-modal__input min-h-0"
                value={draft}
                maxLength={MAX_MESSAGE_LENGTH}
                rows={2}
                placeholder="Ask the AI Mentor anything…"
                disabled={blocked}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    submit();
                  }
                }}
              />
              <div className="ai-mentor-modal__composer-bar">
                <span className="ai-mentor-modal__hint">
                  {blocked ? (
                    <span id="ai-mentor-retry-status" role="status">
                      Too many questions. Ready in {secondsLeft}s.
                    </span>
                  ) : (
                    'The mentor can be wrong, check it against the lesson. Enter to send, Shift+Enter for newline.'
                  )}
                </span>
                <span key={streaming ? 'stop' : 'send'} className="motion-fade-in inline-flex">
                  {streaming ? (
                    <button
                      type="button"
                      aria-label="Stop reply"
                      className="ai-mentor-modal__send-btn"
                      onClick={stop}
                    >
                      <Icon name="stop" size={16} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label="Send message"
                      className="ai-mentor-modal__send-btn"
                      onClick={submit}
                      disabled={!canSend}
                      aria-describedby={blocked ? 'ai-mentor-retry-status' : undefined}
                    >
                      <Icon name="arrow-up" size={16} />
                    </button>
                  )}
                </span>
              </div>
            </div>
          </footer>
        </section>
      </div>
    </div>,
    document.body,
  );
}

export default AiMentorDrawer;
