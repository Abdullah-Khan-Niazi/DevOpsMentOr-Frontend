import { BreakableEmail } from '../components/BreakableEmail';
import {
  formatDate as formatDateOnly,
  formatDateTime,
  formatDisplayName,
  pluralize,
} from '@/shared/utils';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Callout,
  ConfirmDialog,
  DataTable,
  Drawer,
  ErrorState,
  Fab,
  NotionPage,
  NotionPageSkeleton,
  NotionTitle,
  PropertyList,
  StatBlocks,
  Textarea,
  ToggleBlock,
  toast,
  type DataTableColumn,
  type FabAction,
  type PropertyItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { mutationStatus } from '@/shared/hooks';
import { vtName } from '@/shared/motion';
import { ActivityLogTable, ModuleBreakdownTable } from '@/features/progress/components';
import { useAdminUserProgress } from '@/features/progress/hooks';
import { useAdminUserDetail, useAdminUsers } from '../hooks';
import type { AdminLoginHistoryItem, AdminUserDetail } from '../types';

const ROLE_LABELS: Record<string, string> = {
  platform_admin: 'Platform admin',
  org_admin: 'Organization admin',
  professor: 'Professor',
  org_student: 'Organization student',
  individual_learner: 'Individual learner',
  guest: 'Guest',
};

const RECENT_ACTIVITY = 8;
const BAN_REASON_MIN = 10;

function formatDate(value: string | null, withTime = true): string {
  return withTime ? formatDateTime(value) : formatDateOnly(value);
}

/** Date for a stat block; `Never` when the event has not happened. */
function whenOrNever(value: string | null): string {
  return formatDateTime(value, 'Never');
}

function statusOf(user: AdminUserDetail): { text: string; className: string } {
  if (user.deletedAt) return { text: 'Deleted', className: 'text-error' };
  if (user.isBanned) return { text: 'Banned', className: 'text-error' };
  if (!user.isActive) return { text: 'Inactive', className: 'text-muted' };
  return { text: 'Active', className: 'text-success' };
}

const LOGIN_COLUMNS: DataTableColumn<AdminLoginHistoryItem>[] = [
  {
    id: 'createdAt',
    header: 'Date',
    nowrap: true,
    sortValue: (login) => new Date(login.createdAt).getTime(),
    render: (login) => formatDate(login.createdAt),
  },
  {
    id: 'loginType',
    header: 'Method',
    hideBelow: 'sm',
    muted: true,
    className: 'text-xs',
    render: (login) => login.loginType,
  },
  {
    id: 'ipAddress',
    header: 'IP address',
    hideBelow: 'md',
    muted: true,
    className: 'font-mono text-xs',
    render: (login) => login.ipAddress ?? '-',
  },
  {
    id: 'outcome',
    header: 'Outcome',
    sortValue: (login) => (login.isSuccessful ? 1 : 0),
    render: (login) =>
      login.isSuccessful ? (
        <span className="font-mono font-medium text-card-foreground">Success</span>
      ) : (
        <span className="font-medium text-signal">
          Failed {login.failureReason ? `(${login.failureReason})` : ''}
        </span>
      ),
  },
];

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="text-brand-600 hover:underline [overflow-wrap:anywhere]"
    >
      {children}
    </a>
  );
}

export function AdminUserDetailPage() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const id = Number(userId);
  const validId = Number.isInteger(id) && id > 0;

  const { query, ban, unban, remove, restore } = useAdminUserDetail(validId ? id : 0, validId);
  const progressQuery = useAdminUserProgress(validId ? String(id) : '');
  // The list endpoint resolves the user's primary organization; the detail endpoint does not.
  const membership = useAdminUsers(
    { page: 1, pageSize: 5, search: query.data?.email ?? '' },
    Boolean(query.data?.email),
  );

  const [banOpen, setBanOpen] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [confirm, setConfirm] = useState<'ban' | 'delete' | null>(null);

  if (!validId) {
    return (
      <ErrorState
        message="This user link is not valid."
        onRetry={() => navigate(ROUTES.ADMIN_USERS)}
      />
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        message={query.error?.message ?? 'User not found.'}
        onRetry={() => void query.refetch()}
        retrying={query.isRefetching}
      />
    );
  }

  if (query.isLoading || !query.data) {
    return <NotionPageSkeleton label="Loading user" stats={5} sections={3} />;
  }

  const user = query.data;
  const name = user.fullName ?? user.username;
  const isAdmin = user.roles.includes('platform_admin');
  const status = statusOf(user);
  const progressHref = ROUTES.ADMIN_USER_PROGRESS.replace(':userId', String(user.userId));
  const lastLogin = user.loginHistory.find((login) => login.isSuccessful)?.createdAt ?? null;
  const failedLogins = user.loginHistory.filter((login) => !login.isSuccessful).length;
  const listRow = membership.data?.data.find((row) => row.userId === user.userId);

  const progress = progressQuery.data;
  const attempts = progress?.quizAttempts ?? [];
  const passed = attempts.filter((attempt) => attempt.isPassed).length;
  const activity = progress?.activity ?? [];
  const lastActivity = activity[0]?.createdAt ?? null;

  const trimmedReason = banReason.trim();
  const reasonShort = trimmedReason.length < BAN_REASON_MIN;
  const reasonError =
    trimmedReason.length > 0 && reasonShort
      ? `Add ${BAN_REASON_MIN - trimmedReason.length} more character${BAN_REASON_MIN - trimmedReason.length === 1 ? '' : 's'} (${BAN_REASON_MIN} minimum)`
      : undefined;

  const handleBan = () =>
    ban.mutateAsync(trimmedReason, {
      onSuccess: () => {
        setBanReason('');
        setConfirm(null);
        setBanOpen(false);
      },
      onError: (error) => toast.error(error),
    });

  const handleUnban = () =>
    unban.mutate(undefined, {
      onSuccess: () => toast.success(`${name} is unbanned`),
      onError: (error) => toast.error(error),
    });

  const handleDelete = () =>
    remove.mutateAsync(undefined, {
      onSuccess: () => {
        setConfirm(null);
      },
      onError: (error) => toast.error(error),
    });

  const handleRestore = () =>
    restore.mutate(undefined, {
      onSuccess: () => toast.success(`${name} is restored`),
      onError: (error) => toast.error(error),
    });

  const actions: FabAction[] = [
    { id: 'progress', label: 'View progress', icon: 'chart', href: progressHref },
  ];
  if (user.isBanned) {
    actions.push({
      id: 'unban',
      label: 'Unban user',
      icon: 'lock-open',
      onClick: handleUnban,
      status: mutationStatus(unban),
      keepOpen: true,
    });
  } else if (!isAdmin && !user.deletedAt) {
    actions.push({
      id: 'ban',
      label: 'Ban user',
      icon: 'block',
      tone: 'danger',
      onClick: () => setBanOpen(true),
    });
  }
  if (user.deletedAt) {
    actions.push({
      id: 'restore',
      label: 'Restore account',
      icon: 'undo',
      onClick: handleRestore,
      status: mutationStatus(restore),
      keepOpen: true,
    });
  } else {
    actions.push({
      id: 'delete',
      label: 'Delete user',
      icon: 'delete',
      tone: 'danger',
      onClick: () => setConfirm('delete'),
    });
  }

  const organization: PropertyItem = {
    label: 'Organization',
    icon: 'organization',
    value: listRow?.organizationId ? (
      <Link
        to={ROUTES.ADMIN_ORGANIZATION_DETAIL.replace(':orgId', String(listRow.organizationId))}
        className="text-brand-600 hover:underline"
      >
        {listRow.organizationName
          ? formatDisplayName(listRow.organizationName)
          : `Organization ${listRow.organizationId}`}
      </Link>
    ) : membership.isLoading ? (
      <span className="text-muted">Checking…</span>
    ) : (
      <span className="text-muted">None</span>
    ),
  };

  const profile = user.profile;
  const accountItems: PropertyItem[] = [
    {
      label: 'Status',
      icon: 'info',
      value: <span className={status.className}>{status.text}</span>,
    },
    {
      label: 'Roles',
      icon: 'shield',
      value: user.roles.length
        ? user.roles.map((role) => ROLE_LABELS[role] ?? role).join(', ')
        : 'None',
    },
    organization,
    {
      label: 'Email',
      icon: 'email',
      value: (
        <span className="[overflow-wrap:anywhere]">
          <BreakableEmail email={user.email} />{' '}
          <span className="text-muted">{user.isVerified ? '(verified)' : '(not verified)'}</span>
        </span>
      ),
    },
    { label: 'Username', icon: 'person', value: `@${user.username}` },
    { label: 'Joined', icon: 'calendar', value: formatDate(user.createdAt, false) },
    ...(profile?.country
      ? [{ label: 'Country', icon: 'globe' as const, value: profile.country.countryName }]
      : []),
    ...(profile?.occupation || profile?.company
      ? [
          {
            label: 'Work',
            icon: 'person' as const,
            value: [profile.occupation, profile.company].filter(Boolean).join(' at '),
          },
        ]
      : []),
    ...(profile?.website
      ? [
          {
            label: 'Website',
            icon: 'link' as const,
            value: <ExternalLink href={profile.website}>{profile.website}</ExternalLink>,
          },
        ]
      : []),
    ...(profile?.githubUrl
      ? [
          {
            label: 'GitHub',
            icon: 'code' as const,
            value: <ExternalLink href={profile.githubUrl}>{profile.githubUrl}</ExternalLink>,
          },
        ]
      : []),
    ...(profile
      ? [
          {
            label: 'Profile',
            icon: 'visibility' as const,
            value: profile.isPublic ? 'Public' : 'Private',
          },
        ]
      : []),
  ];

  return (
    <NotionPage>
      <div style={vtName('user', user.userId)}>
        <NotionTitle icon="person" title={name} />
      </div>

      {user.deletedAt ? (
        <Callout icon="delete" tone="danger" title={`Deleted on ${formatDate(user.deletedAt)}`}>
          Sign-ins are blocked and the account is hidden from lists. Restore it from the action
          button at any time.
        </Callout>
      ) : user.isBanned ? (
        <Callout icon="block" tone="danger" title="This account is banned">
          {user.banReason ? `Reason: ${user.banReason}` : 'No reason was recorded.'}
        </Callout>
      ) : failedLogins >= 3 ? (
        <Callout icon="warning" tone="warning" title={`${failedLogins} failed sign-ins recently`}>
          Check the sign-in history below for unfamiliar IP addresses.
        </Callout>
      ) : null}

      <StatBlocks
        loading={progressQuery.isLoading}
        items={[
          {
            label: 'Course progress',
            value: progress?.course ? `${Math.round(progress.course.progressPercentage)}%` : '-',
            hint: progress?.course
              ? `${progress.course.completedLessonCount} of ${pluralize(progress.course.totalLessons, 'lesson', 'lessons')} · ${progress.course.courseTitle}`
              : 'No course started',
            href: progressHref,
          },
          {
            label: 'Quiz attempts',
            value: attempts.length,
            hint: attempts.length ? `${passed} passed` : undefined,
          },
          {
            label: 'Last learning activity',
            value: whenOrNever(lastActivity),
          },
          {
            label: 'Last sign-in',
            value: whenOrNever(lastLogin),
            hint: failedLogins ? `${failedLogins} failed recently` : undefined,
            tone: failedLogins >= 3 ? 'warning' : 'neutral',
          },
          {
            label: 'Followers',
            value: user.followersCount,
            hint: `Following ${user.followingCount} · reputation ${profile?.reputationScore ?? 0}`,
          },
        ]}
      />

      <ToggleBlock title="Account" icon="person">
        <div className="grid gap-3">
          <PropertyList items={accountItems} />
          {user.bio ? <p className="m-0 text-sm text-muted">{user.bio}</p> : null}
        </div>
      </ToggleBlock>

      {user.skills.length > 0 ? (
        <ToggleBlock title="Skills" icon="star" count={user.skills.length} defaultOpen={false}>
          <PropertyList
            items={user.skills.map((skill) => ({
              label: skill.skillName,
              value: (
                <span className="text-muted">
                  {skill.proficiencyLevel}
                  {skill.yearsExperience ? ` · ${skill.yearsExperience} yrs` : ''}
                  {skill.isVerified ? ' · verified' : ''}
                </span>
              ),
            }))}
          />
        </ToggleBlock>
      ) : null}

      <ToggleBlock title="Learning progress" icon="course" busy={progressQuery.isLoading}>
        {progressQuery.isError ? (
          <ErrorState
            compact
            message={progressQuery.error?.message ?? 'Could not load learning progress.'}
            onRetry={() => void progressQuery.refetch()}
          />
        ) : (
          <div className="grid gap-3">
            <ModuleBreakdownTable
              modules={progress?.modules ?? []}
              isLoading={progressQuery.isLoading}
            />
            <Link
              to={progressHref}
              className="hit-area w-fit text-sm text-brand-600 hover:underline"
            >
              Open full progress, quiz attempts and activity
            </Link>
          </div>
        )}
      </ToggleBlock>

      <ToggleBlock
        title="Recent activity"
        icon="history"
        count={activity.length}
        busy={progressQuery.isLoading}
        defaultOpen={false}
      >
        <div className="grid gap-3">
          <ActivityLogTable
            items={activity.slice(0, RECENT_ACTIVITY)}
            isLoading={progressQuery.isLoading}
          />
          {activity.length > RECENT_ACTIVITY ? (
            <Link to={progressHref} className="text-sm text-brand-600 hover:underline">
              See all {activity.length} activity entries
            </Link>
          ) : null}
        </div>
      </ToggleBlock>

      <ToggleBlock title="Sign-in history" icon="login" count={user.loginHistory.length}>
        {user.loginHistory.length === 0 ? (
          <p className="m-0 text-sm text-muted">No recorded sign-ins yet.</p>
        ) : (
          <DataTable
            label="Sign-in history"
            rows={user.loginHistory}
            rowKey={(login) => login.loginId}
            columns={LOGIN_COLUMNS}
          />
        )}
      </ToggleBlock>

      <Fab actions={actions} label="User actions" icon="more-vertical" />

      <Drawer
        open={banOpen}
        onClose={() => setBanOpen(false)}
        title={`Ban ${name}`}
        dirty={banReason.length > 0}
        busy={ban.isPending}
        footer={(requestClose) => (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={requestClose}>
              Cancel
            </Button>
            <Button variant="danger" disabled={reasonShort} onClick={() => setConfirm('ban')}>
              Ban user
            </Button>
          </div>
        )}
      >
        <div className="grid gap-4">
          <p className="m-0 text-sm text-muted">
            A banned user cannot sign in until an administrator unbans the account. The reason is
            stored with the account and in the audit log.
          </p>
          <Textarea
            id="ban-reason"
            label="Reason"
            rows={4}
            placeholder="What happened, with links to reports if any"
            value={banReason}
            onChange={(event) => setBanReason(event.target.value)}
            error={reasonError}
          />
        </div>
      </Drawer>

      <ConfirmDialog
        open={confirm === 'ban'}
        tone="danger"
        title="Ban this user?"
        message={`${name} will be blocked from the platform.`}
        consequence="They cannot sign in until an administrator unbans the account."
        confirmLabel="Ban user"
        statusLabels={{ loading: 'Banning…', success: 'Banned', error: "Couldn't ban" }}
        onConfirm={handleBan}
        onCancel={() => setConfirm(null)}
      />

      <ConfirmDialog
        open={confirm === 'delete'}
        tone="danger"
        title="Delete this user?"
        message={`${name} will be removed from the platform.`}
        consequence="Their sign-ins stop working and the account is hidden from lists. You can restore the account from this page at any time."
        confirmText={user.username}
        confirmLabel="Delete user"
        statusLabels={{ loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete" }}
        onConfirm={handleDelete}
        onCancel={() => setConfirm(null)}
      />
    </NotionPage>
  );
}

export default AdminUserDetailPage;
