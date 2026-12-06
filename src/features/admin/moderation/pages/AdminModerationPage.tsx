import '../styles/moderation-admin.css';
import { useState } from 'react';
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  PageHeader,
  Pagination,
  TabPanel,
  TabSwitcher,
  type DataTableColumn,
  type TabSwitcherItem,
  toast,
} from '@/shared/components';
import { useUrlState } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { useAdminComments, useAdminReviews } from '../hooks/useAdminModeration';
import { MODERATION_PAGE_SIZE } from '../services';
import { AdminReportsSkeleton } from './AdminReportsSkeleton';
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

/** `embedded`: rendered as a tab inside a hub page, which owns the title. */
export function AdminModerationPage({ embedded = false }: { embedded?: boolean } = {}) {
  const [tab, setTab] = useUrlState<ModerationTab>('tab', MODERATION_TAB_IDS, 'reviews');
  const [reviewTab, setReviewTab] = useUrlState<ReviewTab>(
    'reviewStatus',
    REVIEW_TAB_IDS,
    'pending',
  );
  const [pendingDelete, setPendingDelete] = useState<AdminReviewDto | null>(null);
  const [reviewPage, setReviewPage] = useState(1);
  const [commentPage, setCommentPage] = useState(1);
  const [lastReviewTab, setLastReviewTab] = useState(reviewTab);
  if (lastReviewTab !== reviewTab) {
    setLastReviewTab(reviewTab);
    setReviewPage(1);
  }
  const { query, approve, remove } = useAdminReviews(reviewTab, reviewPage);
  const { query: commentsQuery, pin, hide } = useAdminComments(commentPage);
  const reviewBusy = approve.isPending || remove.isPending;
  const commentBusy = pin.isPending || hide.isPending;

  const commentError = (error: unknown) =>
    toast.error(getErrorMessage(error, 'Could not update the comment. Try again.'));

  const reviewColumns: DataTableColumn<AdminReviewDto>[] = [
    {
      id: 'review',
      header: 'Review',
      render: (review) => (
        <>
          <div className="font-medium text-card-foreground">{authorName(review.author)}</div>
          {review.title ? <div className="text-sm font-medium">{review.title}</div> : null}
          {review.content ? (
            <div className="line-clamp-2 text-xs text-muted">{review.content}</div>
          ) : null}
        </>
      ),
    },
    {
      id: 'target',
      header: 'Target',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      className: 'font-mono text-xs',
      render: (review) => `${review.targetType} #${review.targetId}`,
    },
    {
      id: 'rating',
      header: 'Rating',
      hideBelow: 'md',
      nowrap: true,
      sortValue: (review) => review.rating ?? 0,
      render: (review) => <RatingStars rating={review.rating ?? 0} />,
    },
    {
      id: 'status',
      header: 'Status',
      hideBelow: 'sm',
      render: (review) => <ModerationStatus {...reviewStatus(review.isApproved)} />,
    },
    {
      id: 'createdAt',
      header: 'Posted',
      hideBelow: 'xl',
      nowrap: true,
      muted: true,
      sortValue: (review) => new Date(review.createdAt).getTime(),
      render: (review) => new Date(review.createdAt).toLocaleString(),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      nowrap: true,
      render: (review) => (
        <div className="flex items-center justify-end gap-1">
          {!review.isApproved ? (
            <IconButton
              icon="check-circle"
              label={`Approve review by ${authorName(review.author)}`}
              disabled={reviewBusy}
              isLoading={approve.isPending && approve.variables === review.reviewId}
              onClick={() =>
                approve.mutate(review.reviewId, {
                  onError: (error) =>
                    toast.error(getErrorMessage(error, 'Could not approve the review. Try again.')),
                })
              }
            />
          ) : null}
          <IconButton
            icon="delete"
            tone="danger"
            label={`Delete review by ${authorName(review.author)}`}
            disabled={reviewBusy}
            onClick={() => setPendingDelete(review)}
          />
        </div>
      ),
    },
  ];

  const commentColumns: DataTableColumn<AdminCommentDto>[] = [
    {
      id: 'comment',
      header: 'Comment',
      render: (comment) => (
        <>
          <div className="flex items-center gap-1.5 font-medium text-card-foreground">
            {comment.isPinned ? (
              <Icon name="pin" size={14} title="Pinned" className="text-muted" />
            ) : null}
            {authorName(comment.author)}
          </div>
          <div className="line-clamp-2 text-xs text-muted">{comment.content}</div>
        </>
      ),
    },
    {
      id: 'target',
      header: 'Target',
      hideBelow: 'lg',
      muted: true,
      className: 'font-mono text-xs',
      render: (comment) => (
        <>
          <div className="whitespace-nowrap">
            {comment.targetType} #{comment.targetId}
          </div>
          {comment.parentCommentId !== null ? (
            <div className="whitespace-nowrap">Reply to #{comment.parentCommentId}</div>
          ) : null}
        </>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      hideBelow: 'sm',
      render: (comment) => <ModerationStatus {...commentStatus(comment.isHidden)} />,
    },
    {
      id: 'createdAt',
      header: 'Posted',
      hideBelow: 'xl',
      nowrap: true,
      muted: true,
      sortValue: (comment) => new Date(comment.createdAt).getTime(),
      render: (comment) => new Date(comment.createdAt).toLocaleString(),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      nowrap: true,
      render: (comment) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton
            icon="pin"
            label={comment.isPinned ? 'Unpin comment' : 'Pin comment'}
            pressed={comment.isPinned}
            disabled={commentBusy}
            isLoading={pin.isPending && pin.variables === comment.commentId}
            onClick={() => pin.mutate(comment.commentId, { onError: commentError })}
          />
          <IconButton
            icon={comment.isHidden ? 'visibility' : 'visibility-off'}
            tone={comment.isHidden ? 'default' : 'danger'}
            label={comment.isHidden ? 'Unhide comment' : 'Hide comment'}
            disabled={commentBusy}
            isLoading={hide.isPending && hide.variables === comment.commentId}
            onClick={() => hide.mutate(comment.commentId, { onError: commentError })}
          />
        </div>
      ),
    },
  ];

  // Returns the promise so the dialog shows loading, then success or error. Errors reach onError.
  const deleteReview = (review: AdminReviewDto): Promise<void> =>
    remove.mutateAsync(review.reviewId).then(() => {
      setPendingDelete(null);
      toast.success('Review deleted.');
    });

  return (
    <div className="moderation-admin-page">
      {embedded ? null : <PageHeader title="Content moderation" />}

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
          <AdminReportsSkeleton label="Loading reviews awaiting moderation" />
        ) : query.data && query.data.data.length > 0 ? (
          <>
            <DataTable
              label="Reviews"
              rows={query.data.data}
              rowKey={(review) => review.reviewId}
              columns={reviewColumns}
              busy={query.isPlaceholderData}
            />
            <Pagination
              page={query.data.page}
              pageSize={MODERATION_PAGE_SIZE}
              total={query.data.total}
              totalPages={Math.ceil(query.data.total / MODERATION_PAGE_SIZE)}
              onPageChange={setReviewPage}
              isLoading={query.isPlaceholderData}
            />
          </>
        ) : (
          <EmptyState icon="star" title="No reviews in this view" />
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
          <AdminReportsSkeleton label="Loading comments" />
        ) : commentsQuery.data && commentsQuery.data.data.length > 0 ? (
          <>
            <DataTable
              label="Comments"
              rows={commentsQuery.data.data}
              rowKey={(comment) => comment.commentId}
              columns={commentColumns}
              busy={commentsQuery.isPlaceholderData}
            />
            <Pagination
              page={commentsQuery.data.page}
              pageSize={MODERATION_PAGE_SIZE}
              total={commentsQuery.data.total}
              totalPages={Math.ceil(commentsQuery.data.total / MODERATION_PAGE_SIZE)}
              onPageChange={setCommentPage}
              isLoading={commentsQuery.isPlaceholderData}
            />
          </>
        ) : (
          <EmptyState icon="chat" title="No comments yet" />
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
