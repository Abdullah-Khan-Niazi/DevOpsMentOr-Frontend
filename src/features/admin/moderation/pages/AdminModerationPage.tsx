import '../styles/moderation-admin.css';
import { useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  PageHeader,
  TabPanel,
  TabSwitcher,
  type TabSwitcherItem,
  LoadingState,
  toast,
} from '@/shared/components';
import { useUrlState } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { useAdminComments, useAdminReviews } from '../hooks/useAdminModeration';
import { ModerationStatus } from '../components/ModerationStatus';
import { commentStatus, reviewStatus } from '../components/moderationStatusInfo';
import type { AdminCommentDto, AdminReviewDto } from '../types';

// SCR-F8-11: admin content moderation. Pending review queue with approve
// and delete actions, plus a comments tab with pin and hide controls.

const MODERATION_TAB_IDS = ['reviews', 'comments'] as const;
type ModerationTab = (typeof MODERATION_TAB_IDS)[number];

const MODERATION_TABS: ReadonlyArray<TabSwitcherItem<ModerationTab>> = [
  { id: 'reviews', label: 'Reviews', icon: 'star' },
  { id: 'comments', label: 'Comments', icon: 'chat' },
];

const REVIEW_TAB_IDS = ['pending', 'approved', 'all'] as const;
type ReviewTab = (typeof REVIEW_TAB_IDS)[number];

const REVIEW_TABS: ReadonlyArray<TabSwitcherItem<ReviewTab>> = [
  { id: 'pending', label: 'Pending', icon: 'pending' },
  { id: 'approved', label: 'Approved', icon: 'check-circle' },
  { id: 'all', label: 'All', icon: 'list' },
];

/** Maps one row's mutation state to a button status. Other rows stay idle. */
function rowStatus(mutation: { status: string; variables: unknown }, id: number): ButtonStatus {
  if (mutation.variables !== id) return 'idle';
  if (mutation.status === 'pending') return 'loading';
  if (mutation.status === 'success') return 'success';
  if (mutation.status === 'error') return 'error';
  return 'idle';
}

const ACTION_STATUS_LABELS = {
  loading: 'Saving…',
  success: 'Done',
  error: "Couldn't save",
} as const;

function authorName(author: { fullName: string | null; userId: number }): string {
  return author.fullName ?? `User ${author.userId}`;
}

function RatingStars({ rating }: { rating: number }) {
  return (
    <span
      role="img"
      aria-label={`${rating} of 5 stars`}
      className="inline-flex items-center gap-0.5 text-muted"
    >
      {Array.from({ length: 5 }, (_, index) => (
        <Icon key={index} name="star" size={14} filled={index < rating} />
      ))}
    </span>
  );
}

function ReviewCard({
  review,
  onApprove,
  onDelete,
  isPending,
  approveStatus,
}: {
  review: AdminReviewDto;
  onApprove: (reviewId: number) => void;
  onDelete: (review: AdminReviewDto) => void;
  isPending: boolean;
  approveStatus: ButtonStatus;
}) {
  return (
    <Card className="moderation-item">
      <div className="moderation-item__head">
        <span className="moderation-item__author">{authorName(review.author)}</span>
        <ModerationStatus {...reviewStatus(review.isApproved)} />
      </div>
      <p className="moderation-item__meta flex flex-wrap items-center gap-3">
        <span>
          {review.targetType} #{review.targetId}
        </span>
        <RatingStars rating={review.rating ?? 0} />
        <span>{new Date(review.createdAt).toLocaleString()}</span>
      </p>
      {review.title ? <h4 className="moderation-item__title">{review.title}</h4> : null}
      {review.content ? <p className="moderation-item__content">{review.content}</p> : null}
      <div className="moderation-item__actions">
        {!review.isApproved ? (
          <Button
            size="sm"
            onClick={() => onApprove(review.reviewId)}
            status={approveStatus}
            statusLabels={{ loading: 'Approving…', success: 'Approved', error: "Couldn't approve" }}
            disabled={isPending}
          >
            Approve
          </Button>
        ) : null}
        <Button variant="danger" size="sm" onClick={() => onDelete(review)} disabled={isPending}>
          Delete
        </Button>
      </div>
    </Card>
  );
}

function CommentCard({
  comment,
  onPin,
  onHide,
  isPending,
  pinStatus,
  hideStatus,
}: {
  comment: AdminCommentDto;
  onPin: (commentId: number) => void;
  onHide: (commentId: number) => void;
  isPending: boolean;
  pinStatus: ButtonStatus;
  hideStatus: ButtonStatus;
}) {
  return (
    <Card className="moderation-item">
      <div className="moderation-item__head">
        <span className="moderation-item__author">{authorName(comment.author)}</span>
        <ModerationStatus {...commentStatus(comment.isHidden)} />
      </div>
      <p className="moderation-item__meta flex flex-wrap items-center gap-3">
        <span>
          {comment.targetType} #{comment.targetId}
        </span>
        {comment.parentCommentId !== null ? <span>Reply to #{comment.parentCommentId}</span> : null}
        <span>{new Date(comment.createdAt).toLocaleString()}</span>
      </p>
      <p className="moderation-item__content">{comment.content}</p>
      <div className="moderation-item__actions">
        <Button
          size="sm"
          onClick={() => onPin(comment.commentId)}
          status={pinStatus}
          statusLabels={ACTION_STATUS_LABELS}
          disabled={isPending}
        >
          {comment.isPinned ? 'Unpin' : 'Pin'}
        </Button>
        <Button
          variant="danger"
          size="sm"
          onClick={() => onHide(comment.commentId)}
          status={hideStatus}
          statusLabels={ACTION_STATUS_LABELS}
          disabled={isPending}
        >
          {comment.isHidden ? 'Unhide' : 'Hide'}
        </Button>
      </div>
    </Card>
  );
}

export function AdminModerationPage() {
  const [tab, setTab] = useUrlState<ModerationTab>('tab', MODERATION_TAB_IDS, 'reviews');
  const [reviewTab, setReviewTab] = useUrlState<ReviewTab>(
    'reviewStatus',
    REVIEW_TAB_IDS,
    'pending',
  );
  const [pendingDelete, setPendingDelete] = useState<AdminReviewDto | null>(null);
  const { query, approve, remove } = useAdminReviews(reviewTab, 1);
  const { query: commentsQuery, pin, hide } = useAdminComments(1);

  // Returns the promise so the dialog shows loading, then success or error. Errors reach onError.
  const deleteReview = (review: AdminReviewDto): Promise<void> =>
    remove.mutateAsync(review.reviewId).then(() => {
      setPendingDelete(null);
      toast.success('Review deleted.');
    });

  return (
    <div className="moderation-admin-page">
      <PageHeader title="Content moderation" />

      <TabSwitcher
        items={MODERATION_TABS}
        value={tab}
        onChange={setTab}
        ariaLabel="Moderation sections"
        idPrefix="moderation"
      />

      <TabPanel idPrefix="moderation" id="reviews" active={tab === 'reviews'}>
        <div className="moderation-admin-page__sub-tabs">
          <TabSwitcher
            items={REVIEW_TABS}
            value={reviewTab}
            onChange={setReviewTab}
            ariaLabel="Review status"
          />
        </div>

        {query.isError ? (
          <ErrorState
            title="Could not load reviews"
            error={query.error}
            onRetry={() => void query.refetch()}
            retrying={query.isRefetching}
          />
        ) : query.isLoading ? (
          <LoadingState label="Loading reviews awaiting moderation" />
        ) : query.data && query.data.data.length > 0 ? (
          <div className="moderation-admin-page__list enter-stagger">
            {query.data.data.map((review) => (
              <ReviewCard
                key={review.reviewId}
                review={review}
                onApprove={(reviewId) =>
                  approve.mutate(reviewId, {
                    onError: (error) =>
                      toast.error(
                        getErrorMessage(error, 'Could not approve the review. Try again.'),
                      ),
                  })
                }
                onDelete={setPendingDelete}
                isPending={approve.isPending || remove.isPending}
                approveStatus={rowStatus(approve, review.reviewId)}
              />
            ))}
          </div>
        ) : (
          <EmptyState title="No reviews in this view." />
        )}
      </TabPanel>

      <TabPanel idPrefix="moderation" id="comments" active={tab === 'comments'}>
        {commentsQuery.isError ? (
          <ErrorState
            title="Could not load comments"
            error={commentsQuery.error}
            onRetry={() => void commentsQuery.refetch()}
            retrying={commentsQuery.isRefetching}
          />
        ) : commentsQuery.isLoading ? (
          <LoadingState label="Loading comments" />
        ) : commentsQuery.data && commentsQuery.data.data.length > 0 ? (
          <div className="moderation-admin-page__list enter-stagger">
            {commentsQuery.data.data.map((comment) => (
              <CommentCard
                key={comment.commentId}
                comment={comment}
                onPin={(commentId) =>
                  pin.mutate(commentId, {
                    onError: (error) =>
                      toast.error(
                        getErrorMessage(error, 'Could not update the comment. Try again.'),
                      ),
                  })
                }
                onHide={(commentId) =>
                  hide.mutate(commentId, {
                    onError: (error) =>
                      toast.error(
                        getErrorMessage(error, 'Could not update the comment. Try again.'),
                      ),
                  })
                }
                isPending={pin.isPending || hide.isPending}
                pinStatus={rowStatus(pin, comment.commentId)}
                hideStatus={rowStatus(hide, comment.commentId)}
              />
            ))}
          </div>
        ) : (
          <EmptyState title="No comments yet." />
        )}
      </TabPanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        tone="danger"
        title="Delete this review?"
        message={
          pendingDelete
            ? `The review by ${authorName(pendingDelete.author)} on ${pendingDelete.targetType} #${pendingDelete.targetId} will be deleted.`
            : ''
        }
        consequence={
          pendingDelete
            ? `The review and its ${pendingDelete.rating ?? 0}-star rating are removed from ${pendingDelete.targetType} #${pendingDelete.targetId}. This can't be undone.`
            : undefined
        }
        confirmLabel="Delete review"
        statusLabels={{ loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete" }}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => (pendingDelete ? deleteReview(pendingDelete) : Promise.resolve())}
        onError={(error) =>
          toast.error(getErrorMessage(error, 'Could not delete the review. Try again.'))
        }
      />
    </div>
  );
}

export default AdminModerationPage;
