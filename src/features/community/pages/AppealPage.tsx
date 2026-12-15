import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Button,
  ErrorState,
  InlineAlert,
  NotionPage,
  NotionPageSkeleton,
  NotionTitle,
  Textarea,
  type ButtonStatus,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { getErrorMessage } from '@/shared/services/apiError';
import { useAppealEligibility, useCreateAppeal } from '../hooks/useCommunity';

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 1000;

/**
 * Appeal page: reached from the "your comment was removed" notification. The author sees what was
 * removed and can ask a moderator to look again, once.
 */
export default function AppealPage() {
  const params = useParams<{ targetType: string; targetId: string }>();
  const targetType = params.targetType === 'review' ? 'review' : 'comment';
  const targetId = Number(params.targetId);
  const eligibility = useAppealEligibility(targetType, targetId);
  const createAppeal = useCreateAppeal(targetType, targetId);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<ButtonStatus>('idle');
  const [failure, setFailure] = useState<string | null>(null);

  const length = message.trim().length;
  const messageError =
    message !== '' && length < MESSAGE_MIN
      ? `Tell the moderator a little more (${MESSAGE_MIN - length} more ${MESSAGE_MIN - length === 1 ? 'character' : 'characters'})`
      : undefined;

  const submit = () => {
    if (length < MESSAGE_MIN) return;
    setFailure(null);
    setStatus('loading');
    createAppeal.mutate(message.trim(), {
      onSuccess: () => setStatus('success'),
      onError: (error) => {
        setStatus('error');
        setFailure(getErrorMessage(error, 'The appeal was not sent. Try again.'));
      },
    });
  };

  if (!Number.isInteger(targetId) || targetId <= 0) {
    return <ErrorState title="This appeal link is not valid" error={new Error('Invalid link')} />;
  }
  if (eligibility.isLoading) return <NotionPageSkeleton label="Loading appeal" />;
  if (eligibility.isError || !eligibility.data) {
    return (
      <ErrorState
        title="We could not find that content"
        error={eligibility.error}
        onRetry={() => void eligibility.refetch()}
        retrying={eligibility.isRefetching}
      />
    );
  }

  const { state, label, excerpt } = eligibility.data;
  const done = status === 'success';

  return (
    <NotionPage>
      <NotionTitle icon="flag" title={`Appeal the removal of your ${label.toLowerCase()}`} />
      {excerpt ? (
        <blockquote className="m-0 border-l-2 border-border pl-4 text-card-foreground [overflow-wrap:anywhere]">
          {excerpt}
        </blockquote>
      ) : null}

      {done || state === 'pending' ? (
        <InlineAlert tone="success">
          {done ? 'Your appeal was sent.' : 'Your appeal is waiting for a moderator.'} You will get
          a notification with the decision.
        </InlineAlert>
      ) : state === 'declined' ? (
        <InlineAlert tone="info">
          This removal was already appealed and the decision stands.
        </InlineAlert>
      ) : state === 'not_removed' ? (
        <InlineAlert tone="info">
          This content is not removed, so there is nothing to appeal.
        </InlineAlert>
      ) : (
        <div className="grid max-w-2xl gap-4">
          <p className="m-0 text-muted">
            A moderator took this down after a report. If you think that was a mistake, explain why.
            A moderator will read it, and each removal can be appealed once.
          </p>
          <Textarea
            label="Why should it be restored?"
            rows={6}
            value={message}
            maxLength={MESSAGE_MAX}
            error={messageError}
            onChange={(event) => setMessage(event.target.value)}
          />
          {failure ? <InlineAlert tone="error">{failure}</InlineAlert> : null}
          <div>
            <Button
              onClick={submit}
              disabled={length < MESSAGE_MIN}
              status={createAppeal.isPending ? 'loading' : status}
              statusLabels={{ loading: 'Sending…', success: 'Sent', error: "Couldn't send" }}
              onStatusSettled={() => setStatus('idle')}
            >
              Send appeal
            </Button>
          </div>
        </div>
      )}

      <p className="m-0 text-sm">
        <Link to={ROUTES.LEARN}>Back to learning</Link>
      </p>
    </NotionPage>
  );
}
