import '../styles/community.css';
import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  InlineAlert,
  LoadingState,
  Textarea,
  toast,
  type ButtonStatus,
} from '@/shared/components';
import { precise } from '@/shared/validation';

import { asApiError, describeAuthFailure } from '@/shared/utils';
import { useAuthStore } from '@/features/auth';
import {
  useComments,
  useCreateComment,
  useDeleteComment,
  useLike,
  useUnlike,
} from '../hooks/useCommunity';
import { relativeTime } from '@/features/notifications';
import { ReportModal } from './ReportModal';
import type { CommentDto } from '../types';

// SCR-F8-06: embedded comment thread for course/lab/news pages. Max depth
// 2 (top-level + one reply level); likes and replies are session-scoped.

const COMMENT_LIMIT = 2000;
const commentCheck = precise.validator(precise.requiredText('Comment', { max: COMMENT_LIMIT }));

interface CommentThreadProps {
  targetType: CommentDto['targetType'];
  targetId: number;
}

function CommentRow({
  comment,
  onReply,
  onLike,
  onUnlike,
  onDelete,
  isDeleting,
  isReply,
}: {
  comment: CommentDto;
  onReply: (comment: CommentDto) => void;
  onLike: (commentId: number) => void;
  onUnlike: (commentId: number) => void;
  onDelete: (commentId: number) => void;
  isDeleting: boolean;
  isReply?: boolean;
}) {
  const user = useAuthStore((state) => state.user);
  const [reportOpen, setReportOpen] = useState(false);
  const [liked, setLiked] = useState(false);

  const isOwn = user?.userId === comment.author.userId;

  const handleLike = () => {
    if (liked) {
      setLiked(false);
      onUnlike(comment.commentId);
    } else {
      setLiked(true);
      onLike(comment.commentId);
    }
  };

  return (
    <div className={`comment-row${isReply ? ' comment-row--reply' : ''}`}>
      <div className="comment-row__head">
        <span className="comment-row__author">
          {comment.author.fullName ?? `User ${comment.author.userId}`}
        </span>
        {comment.isPinned ? (
          <span className="comment-row__pinned" title="Pinned by moderator">
            <Icon name="pin" size={12} />
          </span>
        ) : null}
        <span className="comment-row__time">{relativeTime(comment.createdAt)}</span>
      </div>
      <p className="comment-row__content">{comment.content}</p>
      <div className="comment-row__actions">
        {user ? (
          <Button
            variant="ghost"
            size="sm"
            iconName="award"
            aria-pressed={liked}
            onClick={handleLike}
          >
            {comment.likesCount + (liked ? 1 : 0)}
          </Button>
        ) : null}
        {!isReply ? (
          <Button variant="ghost" size="sm" onClick={() => onReply(comment)}>
            Reply
          </Button>
        ) : null}
        {isOwn ? (
          <Button
            variant="ghost"
            size="sm"
            status={isDeleting ? 'loading' : 'idle'}
            statusLabels={{ loading: 'Deleting…' }}
            disabled={isDeleting}
            onClick={() => onDelete(comment.commentId)}
          >
            Delete
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" iconName="flag" onClick={() => setReportOpen(true)}>
          Report
        </Button>
      </div>
      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="comment"
        targetId={comment.commentId}
      />
    </div>
  );
}

export function CommentThread({ targetType, targetId }: CommentThreadProps) {
  const user = useAuthStore((state) => state.user);
  const { data, isLoading, isError, error, refetch, isRefetching } = useComments(
    targetType,
    targetId,
  );
  const createComment = useCreateComment(targetType, targetId);
  const deleteComment = useDeleteComment(targetType, targetId);
  const like = useLike('comment');
  const unlike = useUnlike('comment');
  const [draft, setDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<CommentDto | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [postStatus, setPostStatus] = useState<ButtonStatus>('idle');
  const [postFailure, setPostFailure] = useState<string | null>(null);
  const [replyStatus, setReplyStatus] = useState<ButtonStatus>('idle');
  const [replyFailure, setReplyFailure] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CommentDto | null>(null);
  const draftError = draft.trim() === '' ? null : commentCheck(draft);
  const replyError = replyDraft.trim() === '' ? null : commentCheck(replyDraft);

  const comments = data?.data ?? [];
  const topLevel = comments.filter((comment) => comment.parentCommentId === null);
  const replies = (parentId: number) =>
    comments.filter((comment) => comment.parentCommentId === parentId);

  const submitTopLevel = () => {
    if (!draft.trim() || draftError) return;
    setPostFailure(null);
    setPostStatus('loading');
    createComment.mutate(
      { targetType, targetId, content: draft.trim() },
      {
        onSuccess: () => {
          setPostStatus('success');
          setDraft('');
        },
        onError: (error) => {
          setPostStatus('error');
          setPostFailure(describeAuthFailure(asApiError(error), 'post the comment'));
        },
      },
    );
  };

  const submitReply = () => {
    if (!replyingTo || !replyDraft.trim() || replyError) return;
    setReplyFailure(null);
    setReplyStatus('loading');
    createComment.mutate(
      { targetType, targetId, content: replyDraft.trim(), parentCommentId: replyingTo.commentId },
      {
        onSuccess: () => {
          setReplyStatus('success');
          setReplyDraft('');
          setReplyingTo(null);
        },
        onError: (error) => {
          setReplyStatus('error');
          setReplyFailure(describeAuthFailure(asApiError(error), 'post the reply'));
        },
      },
    );
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteComment.mutateAsync(pendingDelete.commentId);
      setPendingDelete(null);
    } catch (error) {
      const apiError = asApiError(error);
      toast.error(describeAuthFailure(apiError, 'delete the comment'));
      throw error;
    }
  };

  return (
    <section className="comment-thread" aria-label="Comments">
      <h2 className="comment-thread__heading">Comments</h2>

      {user ? (
        <div className="comment-thread__composer">
          <Textarea
            aria-label="New comment"
            placeholder="Share your thoughts…"
            rows={3}
            showCount
            softMaxLength={COMMENT_LIMIT}
            validate={commentCheck}
            error={draftError ?? undefined}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setPostStatus('idle');
            }}
          />
          {postFailure ? (
            <InlineAlert tone="error" title="Comment not posted">
              {postFailure}
            </InlineAlert>
          ) : null}
          <div className="comment-thread__composer-actions">
            <Button
              size="sm"
              onClick={submitTopLevel}
              status={postStatus}
              statusLabels={{ loading: 'Posting…', success: 'Posted', error: "Couldn't post" }}
              onStatusSettled={() => setPostStatus('idle')}
              disabled={Boolean(draftError)}
            >
              Post comment
            </Button>
          </div>
        </div>
      ) : (
        <p className="comment-thread__hint">
          <Icon name="users" size={14} /> Sign in to join the discussion.
        </p>
      )}

      {isError ? (
        <ErrorState
          title="Could not load comments"
          error={error}
          onRetry={() => void refetch()}
          retrying={isRefetching}
          compact
        />
      ) : isLoading ? (
        <LoadingState label="Loading comments" />
      ) : topLevel.length === 0 ? (
        <EmptyState title="No comments yet." icon="chat" className="py-6" />
      ) : (
        <ul className="comment-thread__list enter-stagger">
          {topLevel.map((comment) => (
            <li key={comment.commentId}>
              <CommentRow
                comment={comment}
                isReply={false}
                onReply={setReplyingTo}
                onLike={(id) => like.mutate(id)}
                onUnlike={(id) => unlike.mutate(id)}
                onDelete={() => setPendingDelete(comment)}
                isDeleting={
                  deleteComment.isPending && deleteComment.variables === comment.commentId
                }
              />
              {replies(comment.commentId).map((reply) => (
                <CommentRow
                  key={reply.commentId}
                  comment={reply}
                  isReply
                  onReply={setReplyingTo}
                  onLike={(id) => like.mutate(id)}
                  onUnlike={(id) => unlike.mutate(id)}
                  onDelete={() => setPendingDelete(reply)}
                  isDeleting={
                    deleteComment.isPending && deleteComment.variables === reply.commentId
                  }
                />
              ))}
            </li>
          ))}
        </ul>
      )}

      {replyingTo ? (
        <div className="comment-thread__reply-box">
          <p className="comment-thread__reply-target">
            Replying to {replyingTo.author.fullName ?? `User ${replyingTo.author.userId}`}
          </p>
          <Textarea
            aria-label="Reply"
            placeholder="Write a reply…"
            rows={2}
            showCount
            softMaxLength={COMMENT_LIMIT}
            validate={commentCheck}
            error={replyError ?? undefined}
            value={replyDraft}
            onChange={(event) => {
              setReplyDraft(event.target.value);
              setReplyStatus('idle');
            }}
          />
          {replyFailure ? (
            <InlineAlert tone="error" title="Reply not posted">
              {replyFailure}
            </InlineAlert>
          ) : null}
          <div className="comment-thread__composer-actions">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setReplyingTo(null)}
              disabled={createComment.isPending}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={submitReply}
              status={replyStatus}
              statusLabels={{ loading: 'Posting…', success: 'Posted', error: "Couldn't post" }}
              onStatusSettled={() => setReplyStatus('idle')}
              disabled={Boolean(replyError)}
            >
              Post reply
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this comment?"
        message="Your comment will be removed from the thread."
        consequence="Everyone will see it as deleted. Replies to it stay visible. This can't be undone."
        tone="danger"
        confirmLabel="Delete comment"
        statusLabels={{ loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete" }}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

export default CommentThread;
