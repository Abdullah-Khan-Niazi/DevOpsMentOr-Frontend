import { BreakableEmail } from '../../components/BreakableEmail';
import { formatDate, formatDisplayName, pluralize } from '@/shared/utils';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BlockSkeleton,
  Button,
  Callout,
  ConfirmDialog,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  Fab,
  Icon,
  Input,
  InlineAlert,
  NotionPage,
  NotionPageSkeleton,
  NotionTitle,
  Pagination,
  PropertyList,
  QuickAdd,
  SearchInput,
  Select,
  StatBlocks,
  TabPanel,
  TabSwitcher,
  Textarea,
  ToggleBlock,
  toast,
  type DataTableColumn,
  type FabAction,
  type PropertyItem,
  type TabSwitcherItem,
} from '@/shared/components';
import { useClientTable, useDebounce } from '@/shared/hooks';
import { QUERY_KEYS, ROUTES } from '@/shared/constants';
import { vtName } from '@/shared/motion';
import { getErrorMessage } from '@/shared/services/apiError';
import type { OrgAdminDetailDto } from '@/features/org/types';
import { useAdminOrganizationDetail } from '../hooks';
import type { UpdateOrgPayload } from '../hooks';
import { adminOrgService } from '../services';
import { adminService } from '../../services';
import type { AdminUserListItem, AdminUserListQuery } from '../../types';
import './admin-organizations.css';

const CLASSES_PAGE_SIZE = 20;
const MEMBERS_PAGE_SIZE = 20;
const ADMINS_PAGE_SIZE = 10;
const ADMIN_PICKER_PAGE_SIZE = 8;

type OrgRole = 'org_student' | 'professor' | 'org_admin';

const ROLE_LABELS: Record<string, string> = {
  platform_admin: 'Platform admin',
  org_admin: 'Organization admin',
  professor: 'Professor',
  org_student: 'Student',
  individual_learner: 'Individual learner',
  guest: 'Guest',
};

const ORG_ROLE_OPTIONS: ReadonlyArray<{ value: OrgRole; label: string }> = [
  { value: 'org_student', label: 'Students' },
  { value: 'professor', label: 'Professors' },
  { value: 'org_admin', label: 'Organization admins' },
];

const linkClass =
  'rounded-sm font-medium text-card-foreground outline-none [transition:color_var(--motion-color)] hover:text-brand-600 focus-visible:[box-shadow:var(--focus-ring)]';

const userPath = (userId: number) => ROUTES.ADMIN_USER_DETAIL.replace(':userId', String(userId));

function ExternalLink({ href }: { href: string }) {
  const url = /^https?:\/\//i.test(href) ? href : `https://${href}`;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      className="text-brand-600 hover:underline [overflow-wrap:anywhere]"
    >
      {href}
    </a>
  );
}

function userStatus(user: AdminUserListItem) {
  if (user.deletedAt) return <span className="text-muted">Deleted</span>;
  if (user.isBanned) return <span className="text-error">Banned</span>;
  if (!user.isActive) return <span className="text-muted">Inactive</span>;
  return <span className="text-success">Active</span>;
}

/** Paged admin user list that keeps the previous page on screen while the next one loads. */
function usePagedUsers(params: AdminUserListQuery, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.admin.users(JSON.stringify(params)),
    queryFn: () => adminService.listUsers(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** A bounded in-memory list as a sortable, client-paged grid. */
function PagedGrid<R>({
  label,
  rows,
  rowKey,
  columns,
}: {
  label: string;
  rows: R[];
  rowKey: (row: R) => string | number;
  columns: DataTableColumn<R>[];
}) {
  const table = useClientTable(rows, columns);
  return (
    <>
      <DataTable
        label={label}
        rows={table.rows}
        rowKey={rowKey}
        columns={table.columns}
        sort={table.sort}
      />
      <Pagination {...table.pagination} />
    </>
  );
}

/* ─── Members ──────────────────────────────────────────────────────────── */

function MembersSection({ orgId, onInvite }: { orgId: number; onInvite: () => void }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<OrgRole | ''>('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search.trim(), 300);

  const members = usePagedUsers({
    page,
    pageSize: MEMBERS_PAGE_SIZE,
    organizationId: orgId,
    search: debouncedSearch || undefined,
    role: role || undefined,
  });

  const filtersActive = search !== '' || role !== '';
  const rows = members.data?.data ?? [];

  const columns: DataTableColumn<AdminUserListItem>[] = [
    {
      id: 'member',
      header: 'Member',
      render: (user) => (
        <>
          <Link to={userPath(user.userId)} className={linkClass}>
            {user.fullName ?? user.username}
          </Link>
          <div className="font-mono text-xs text-muted">
            <BreakableEmail email={user.email} />
          </div>
        </>
      ),
    },
    {
      id: 'roles',
      header: 'Role',
      hideBelow: 'sm',
      muted: true,
      render: (user) =>
        user.roles.length ? user.roles.map((r) => ROLE_LABELS[r] ?? r).join(', ') : 'None',
    },
    { id: 'status', header: 'Status', hideBelow: 'md', render: userStatus },
    {
      id: 'joined',
      header: 'Joined',
      hideBelow: 'lg',
      align: 'end',
      nowrap: true,
      muted: true,
      render: (user) => formatDate(user.createdAt),
    },
  ];

  return (
    <ToggleBlock title="Members" icon="users" count={members.data?.total} busy={members.isFetching}>
      <div className="grid gap-3">
        <DataToolbar>
          <SearchInput
            label="Search members"
            size="sm"
            className="min-w-0 flex-1 basis-56"
            value={search}
            onValueChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          <Select
            aria-label="Filter by role"
            size="sm"
            inline
            value={role}
            onChange={(e) => {
              setRole(e.target.value as OrgRole | '');
              setPage(1);
            }}
            options={[...ORG_ROLE_OPTIONS]}
            placeholder="All roles"
          />
          {filtersActive ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setRole('');
                setPage(1);
              }}
            >
              Reset
            </Button>
          ) : null}
        </DataToolbar>

        {members.isLoading ? (
          <BlockSkeleton rows={5} />
        ) : members.isError ? (
          <ErrorState compact error={members.error} onRetry={() => void members.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={filtersActive ? 'search' : 'users'}
            title={filtersActive ? 'No members match' : 'No members yet'}
          />
        ) : (
          <>
            <DataTable
              label="Members"
              rows={rows}
              rowKey={(user) => user.userId}
              columns={columns}
              busy={members.isPlaceholderData}
              onRowClick={(user) => navigate(userPath(user.userId))}
            />
            {members.data ? (
              <Pagination
                page={members.data.page}
                pageSize={members.data.pageSize}
                total={members.data.total}
                totalPages={members.data.totalPages}
                onPageChange={setPage}
                isLoading={members.isFetching}
              />
            ) : null}
          </>
        )}
        <QuickAdd label="Invite members" onClick={onInvite} />
      </div>
    </ToggleBlock>
  );
}

/* ─── Organization admins ──────────────────────────────────────────────── */

function AdminsSection({
  org,
  pendingInviteTo,
  onAssign,
}: {
  org: OrgAdminDetailDto;
  pendingInviteTo: string | null;
  onAssign: () => void;
}) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const admins = usePagedUsers({
    page,
    pageSize: ADMINS_PAGE_SIZE,
    organizationId: org.organizationId,
    role: 'org_admin',
  });
  const rows = admins.data?.data ?? [];

  const columns: DataTableColumn<AdminUserListItem>[] = [
    {
      id: 'admin',
      header: 'Administrator',
      render: (user) => (
        <>
          <Link to={userPath(user.userId)} className={linkClass}>
            {user.fullName ?? user.username}
          </Link>
          {user.userId === org.adminUserId ? (
            <span className="ml-2 text-xs text-muted">Primary</span>
          ) : null}
          <div className="font-mono text-xs text-muted">
            <BreakableEmail email={user.email} />
          </div>
        </>
      ),
    },
    { id: 'status', header: 'Status', hideBelow: 'sm', render: userStatus },
    {
      id: 'joined',
      header: 'Joined',
      hideBelow: 'md',
      align: 'end',
      nowrap: true,
      muted: true,
      render: (user) => formatDate(user.createdAt),
    },
  ];

  return (
    <ToggleBlock
      title="Organization admins"
      icon="shield"
      count={admins.data?.total}
      busy={admins.isFetching}
    >
      <div className="grid gap-3">
        {pendingInviteTo ? (
          <Callout icon="email" title="Invitation sent">
            {pendingInviteTo} becomes an organization admin after opening the invitation link.
          </Callout>
        ) : null}
        {admins.isLoading ? (
          <BlockSkeleton rows={2} />
        ) : admins.isError ? (
          <ErrorState compact error={admins.error} onRetry={() => void admins.refetch()} />
        ) : rows.length === 0 ? (
          org.adminUserId && org.adminEmail ? (
            <PropertyList
              items={[
                {
                  label: 'Primary admin',
                  icon: 'person',
                  value: (
                    <Link to={userPath(org.adminUserId)} className="text-brand-600 hover:underline">
                      {org.adminEmail}
                    </Link>
                  ),
                },
              ]}
            />
          ) : (
            <EmptyState icon="shield" title="No organization admin" />
          )
        ) : (
          <>
            <DataTable
              label="Organization admins"
              rows={rows}
              rowKey={(user) => user.userId}
              columns={columns}
              busy={admins.isPlaceholderData}
              onRowClick={(user) => navigate(userPath(user.userId))}
            />
            {admins.data && admins.data.totalPages > 1 ? (
              <Pagination
                page={admins.data.page}
                pageSize={admins.data.pageSize}
                total={admins.data.total}
                totalPages={admins.data.totalPages}
                onPageChange={setPage}
                isLoading={admins.isFetching}
              />
            ) : null}
          </>
        )}
        <QuickAdd label={org.adminUserId ? 'Change admin' : 'Assign admin'} onClick={onAssign} />
      </div>
    </ToggleBlock>
  );
}

/* ─── Classes ──────────────────────────────────────────────────────────── */

type ClassesData = Awaited<ReturnType<typeof adminOrgService.listClasses>>;

function ClassesSection({
  classesQuery,
  onPageChange,
  onOpenClass,
}: {
  classesQuery: {
    data: ClassesData | undefined;
    isLoading: boolean;
    isError: boolean;
    error: Error | null;
    isPlaceholderData: boolean;
    refetch: () => unknown;
  };
  onPageChange: (page: number) => void;
  onOpenClass: (classId: number) => void;
}) {
  return (
    <ToggleBlock title="Classes" icon="classes" count={classesQuery.data?.total}>
      {classesQuery.isLoading ? (
        <BlockSkeleton rows={4} />
      ) : classesQuery.isError ? (
        <ErrorState
          compact
          error={classesQuery.error}
          onRetry={() => void classesQuery.refetch()}
        />
      ) : !classesQuery.data || classesQuery.data.data.length === 0 ? (
        <EmptyState icon="classes" title="No classes provisioned yet" />
      ) : (
        <div className="grid gap-3">
          <DataTable
            label="Classes"
            rows={classesQuery.data.data}
            rowKey={(cls) => cls.classId}
            busy={classesQuery.isPlaceholderData}
            onRowClick={(cls) => onOpenClass(cls.classId)}
            columns={[
              {
                id: 'className',
                header: 'Class',
                render: (cls) => (
                  <>
                    <button
                      type="button"
                      className={linkClass}
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenClass(cls.classId);
                      }}
                    >
                      {cls.className}
                    </button>
                    {cls.description ? (
                      <div className="text-xs text-muted">{cls.description}</div>
                    ) : null}
                  </>
                ),
              },
              {
                id: 'slug',
                header: 'Slug',
                hideBelow: 'xl',
                muted: true,
                className: 'font-mono text-xs',
                render: (cls) => cls.slug,
              },
              {
                id: 'professor',
                header: 'Professor',
                hideBelow: 'md',
                muted: true,
                render: (cls) => cls.professorName ?? 'Unassigned',
              },
              {
                id: 'capacity',
                header: 'Roster capacity',
                nowrap: true,
                className: 'font-mono text-xs tabular-nums',
                render: (cls) => `${cls.studentCount} / ${cls.maxStudents}`,
              },
              {
                id: 'createdAt',
                header: 'Created',
                hideBelow: 'lg',
                align: 'end',
                nowrap: true,
                muted: true,
                className: 'text-xs',
                render: (cls) => formatDate(cls.createdAt),
              },
            ]}
          />
          <Pagination
            page={classesQuery.data.page}
            pageSize={classesQuery.data.pageSize}
            total={classesQuery.data.total}
            totalPages={classesQuery.data.totalPages}
            onPageChange={onPageChange}
            isLoading={classesQuery.isPlaceholderData}
          />
        </div>
      )}
    </ToggleBlock>
  );
}

/** One class: properties, cohort stats, leaderboard and roster, in a drawer. */
function ClassDrawer({
  orgId,
  classId,
  fallbackTitle,
  onClose,
}: {
  orgId: number;
  classId: number;
  fallbackTitle: string;
  onClose: () => void;
}) {
  const detailQuery = useQuery({
    queryKey: ['admin', 'org', orgId, 'class', classId],
    queryFn: () => adminOrgService.getClassDetail(orgId, classId),
  });
  const data = detailQuery.data;

  return (
    <Drawer open onClose={onClose} title={data?.detail.className ?? fallbackTitle} size="lg">
      {detailQuery.isLoading ? (
        <BlockSkeleton rows={6} />
      ) : detailQuery.isError ? (
        <ErrorState compact error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
      ) : data ? (
        <div className="grid gap-6">
          <PropertyList
            items={[
              {
                label: 'Professor',
                icon: 'professors',
                value: data.professor ? (
                  <Link
                    to={userPath(data.professor.userId)}
                    className="text-brand-600 hover:underline [overflow-wrap:anywhere]"
                  >
                    {data.professor.fullName ?? data.professor.email}
                  </Link>
                ) : (
                  <span className="text-muted">Unassigned</span>
                ),
              },
              {
                label: 'Roster',
                icon: 'users',
                value: `${data.detail.studentCount} of ${pluralize(data.detail.maxStudents, 'seat', 'seats')} filled`,
              },
              {
                label: 'Slug',
                icon: 'link',
                value: <span className="font-mono text-xs">/{data.detail.slug}</span>,
              },
              { label: 'Created', icon: 'calendar', value: formatDate(data.detail.createdAt) },
              ...(data.detail.description
                ? [{ label: 'Description', icon: 'info' as const, value: data.detail.description }]
                : []),
            ]}
          />

          <StatBlocks
            items={[
              { label: 'Average progress', value: `${data.analytics.avgProgress}%` },
              { label: 'Active lab containers', value: data.analytics.activePods },
              { label: 'Average RAM', value: `${data.analytics.avgRam} GB` },
              { label: 'Average CPU', value: `${data.analytics.avgCpu} cores` },
            ]}
          />

          <section className="grid gap-2">
            <h3 className="m-0 text-sm font-semibold text-card-foreground">
              Top performing students
            </h3>
            {data.leaderboard.length === 0 ? (
              <p className="m-0 text-sm text-muted">No student activity recorded yet.</p>
            ) : (
              <PagedGrid
                label="Top performing students"
                rows={data.leaderboard.map((student, idx) => ({ ...student, rank: idx + 1 }))}
                rowKey={(student) => student.userId}
                columns={[
                  {
                    id: 'rank',
                    header: 'Rank',
                    nowrap: true,
                    className: 'font-mono text-xs font-bold text-muted',
                    sortValue: (student) => student.rank,
                    render: (student) => `#${student.rank}`,
                  },
                  {
                    id: 'learner',
                    header: 'Learner',
                    sortValue: (student) => (student.fullName ?? student.email).toLowerCase(),
                    render: (student) => (
                      <>
                        <Link to={userPath(student.userId)} className={linkClass}>
                          {student.fullName ?? student.email}
                        </Link>
                        <div className="font-mono text-xs text-muted">{student.email}</div>
                      </>
                    ),
                  },
                  {
                    id: 'modules',
                    header: 'Modules',
                    hideBelow: 'md',
                    align: 'end',
                    className: 'font-mono text-xs',
                    sortValue: (student) => student.completedModules,
                    render: (student) => student.completedModules,
                  },
                  {
                    id: 'labs',
                    header: 'Labs',
                    hideBelow: 'md',
                    align: 'end',
                    className: 'font-mono text-xs',
                    sortValue: (student) => student.completedLabs,
                    render: (student) => student.completedLabs,
                  },
                  {
                    id: 'score',
                    header: 'Score',
                    align: 'end',
                    nowrap: true,
                    className: 'font-mono text-xs font-bold text-brand-600',
                    sortValue: (student) => student.totalScore,
                    render: (student) => `${student.totalScore} pts`,
                  },
                ]}
              />
            )}
          </section>

          <section className="grid gap-2">
            <h3 className="m-0 text-sm font-semibold text-card-foreground">
              Enrolled students
              <span className="ml-2 font-normal text-muted">{data.roster.length}</span>
            </h3>
            {data.roster.length === 0 ? (
              <p className="m-0 text-sm text-muted">No students enrolled yet.</p>
            ) : (
              <PagedGrid
                label="Enrolled students"
                rows={data.roster}
                rowKey={(st) => st.userId}
                columns={[
                  {
                    id: 'name',
                    header: 'Student',
                    sortValue: (st) => (st.fullName ?? st.email).toLowerCase(),
                    render: (st) => (
                      <>
                        <Link to={userPath(st.userId)} className={linkClass}>
                          {st.fullName ?? st.email}
                        </Link>
                        <div className="font-mono text-xs text-muted">{st.email}</div>
                      </>
                    ),
                  },
                  {
                    id: 'enrolledAt',
                    header: 'Enrolled date',
                    hideBelow: 'sm',
                    align: 'end',
                    nowrap: true,
                    muted: true,
                    className: 'text-xs',
                    sortValue: (st) => new Date(st.enrolledAt).getTime(),
                    render: (st) => formatDate(st.enrolledAt),
                  },
                ]}
              />
            )}
          </section>
        </div>
      ) : null}
    </Drawer>
  );
}

/* ─── Activity ─────────────────────────────────────────────────────────── */

type OrgAnalytics = Awaited<ReturnType<typeof adminOrgService.getOrgAnalytics>>;

function ActivitySection({
  analytics,
  isLoading,
  error,
  onRetry,
}: {
  analytics: OrgAnalytics | undefined;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  const maxDau = Math.max(1, analytics?.dau.maxDau ?? 1);
  return (
    <ToggleBlock title="Activity, last 14 days" icon="trending" busy={isLoading}>
      {isLoading ? (
        <BlockSkeleton rows={4} />
      ) : error ? (
        <ErrorState compact error={error} onRetry={onRetry} />
      ) : analytics ? (
        <div className="grid gap-6">
          <PropertyList
            items={[
              {
                label: 'Daily active learners',
                icon: 'users',
                value: `${analytics.dau.avgDau} on average, ${analytics.dau.minDau} to ${analytics.dau.maxDau} per day`,
              },
              {
                label: 'Module completions',
                icon: 'module',
                value: analytics.progress.totalModuleCompletions.toLocaleString(),
              },
              {
                label: 'Lab completions',
                icon: 'lab',
                value: analytics.progress.totalLabCompletions.toLocaleString(),
              },
              {
                label: 'CPU per lab container',
                icon: 'server',
                value: `${analytics.compute.avgCpu} cores on average (${analytics.compute.minCpu} to ${analytics.compute.maxCpu})`,
              },
              {
                label: 'RAM per lab container',
                icon: 'container',
                value: `${analytics.compute.avgRam} GB on average (${analytics.compute.minRam} to ${analytics.compute.maxRam} GB)`,
              },
            ]}
          />
          {analytics.dau.dailyTrend.length > 0 ? (
            <figure className="m-0 grid gap-2">
              <figcaption className="text-sm text-muted">Daily active learners</figcaption>
              <div className="admin-org-trend">
                {analytics.dau.dailyTrend.map((pt) => (
                  <div key={pt.date} className="flex flex-col items-center">
                    <div className="flex h-24 w-full items-end justify-center rounded-full bg-secondary/30 p-1">
                      <div
                        className="admin-org-trend__bar bg-brand-600"
                        style={{
                          height: `${Math.max(8, Math.min(100, (pt.activeUsers / maxDau) * 100))}%`,
                        }}
                        title={`${pt.date}: ${pt.activeUsers} active learner(s), ${pt.labCompletions} lab completion(s)`}
                      />
                    </div>
                    <span className="mt-1 font-mono text-xs text-muted">{pt.date}</span>
                    <span className="text-xs font-bold tabular-nums text-card-foreground">
                      {pt.activeUsers}
                    </span>
                  </div>
                ))}
              </div>
            </figure>
          ) : null}
        </div>
      ) : null}
    </ToggleBlock>
  );
}

/* ─── Drawers ──────────────────────────────────────────────────────────── */

function EditOrgDrawer({
  org,
  pending,
  onSave,
  onClose,
}: {
  org: OrgAdminDetailDto;
  pending: boolean;
  onSave: (
    payload: UpdateOrgPayload,
    helpers: { onSuccess: () => void; onError: (error: Error) => void },
  ) => void;
  onClose: () => void;
}) {
  const initial = {
    name: org.name,
    description: org.description ?? '',
    website: org.website ?? '',
    industry: org.industry ?? '',
    billingEmail: org.billingEmail ?? '',
  };
  const [draft, setDraft] = useState(initial);
  const [nameError, setNameError] = useState<string | undefined>();
  const [saveError, setSaveError] = useState<string | null>(null);
  const dirty = (Object.keys(initial) as Array<keyof typeof initial>).some(
    (key) => draft[key] !== initial[key],
  );

  const save = () => {
    if (!draft.name.trim()) {
      setNameError('Enter an organization name, like Acme University');
      return;
    }
    setNameError(undefined);
    setSaveError(null);
    onSave(
      {
        name: draft.name.trim(),
        description: draft.description.trim() || null,
        website: draft.website.trim() || null,
        industry: draft.industry.trim() || null,
        billingEmail: draft.billingEmail.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success('Organization saved');
          onClose();
        },
        onError: (error) =>
          setSaveError(getErrorMessage(error, 'The organization was not saved. Try again.')),
      },
    );
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title="Edit organization"
      dirty={dirty}
      busy={pending}
      footer={(requestClose) => (
        <>
          <Button variant="secondary" onClick={requestClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={save} isLoading={pending} statusLabels={{ loading: 'Saving…' }}>
            Save changes
          </Button>
        </>
      )}
    >
      <div className="grid gap-4">
        {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}
        <Input
          label="Name"
          value={draft.name}
          error={nameError}
          required
          onChange={(e) => {
            setDraft({ ...draft, name: e.target.value });
            setNameError(undefined);
          }}
        />
        <Input label="URL slug" value={org.slug} readOnly />
        <Input
          label="Industry"
          value={draft.industry}
          onChange={(e) => setDraft({ ...draft, industry: e.target.value })}
        />
        <Input
          label="Website"
          value={draft.website}
          placeholder="https://"
          onChange={(e) => setDraft({ ...draft, website: e.target.value })}
        />
        <Input
          label="Billing email"
          type="email"
          value={draft.billingEmail}
          onChange={(e) => setDraft({ ...draft, billingEmail: e.target.value })}
        />
        <Textarea
          id="org-admin-desc"
          label="Description"
          rows={4}
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        />
      </div>
    </Drawer>
  );
}

type AdminMode = 'search' | 'email';

const ADMIN_MODE_TABS: ReadonlyArray<TabSwitcherItem<AdminMode>> = [
  { id: 'search', label: 'Registered user', icon: 'search' },
  { id: 'email', label: 'Invite by email', icon: 'email' },
];

function AssignAdminDrawer({
  org,
  assignPending,
  onAssign,
  onInvited,
  onClose,
}: {
  org: OrgAdminDetailDto;
  assignPending: boolean;
  onAssign: (
    userId: number,
    helpers: { onSuccess: () => void; onError: (error: Error) => void },
  ) => void;
  onInvited: (email: string) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<AdminMode>('search');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState<AdminUserListItem | null>(null);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [actionError, setActionError] = useState<string | null>(null);
  const debouncedSearch = useDebounce(search.trim(), 300);

  const usersQuery = usePagedUsers(
    {
      page,
      pageSize: ADMIN_PICKER_PAGE_SIZE,
      search: debouncedSearch || undefined,
      isActive: 'true',
    },
    mode === 'search',
  );

  const invite = useMutation({
    mutationFn: (target: string | number) =>
      adminOrgService.inviteOrgAdmin(org.organizationId, target),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.admin.organizationDetail(org.organizationId),
      });
      toast.success(`Invitation sent to ${data.email}`);
      onInvited(data.email);
      onClose();
    },
    onError: (err: Error) =>
      setActionError(getErrorMessage(err, 'The admin invitation was not sent. Try again.')),
  });

  const sendInvite = () => {
    setActionError(null);
    if (mode === 'search') {
      if (!selectedUser) {
        setActionError('Select a user from the list to send an invitation.');
        return;
      }
      invite.mutate(selectedUser.userId);
      return;
    }
    const value = email.trim().toLowerCase();
    if (!value || !value.includes('@')) {
      setEmailError('Enter an email address with an "@", like admin@organization.edu');
      return;
    }
    setEmailError(undefined);
    invite.mutate(value);
  };

  const assignNow = () => {
    if (!selectedUser) {
      setActionError('Select a user from the list to assign as organization admin.');
      return;
    }
    setActionError(null);
    onAssign(selectedUser.userId, {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
        toast.success(
          `${selectedUser.fullName ?? selectedUser.username} is now organization admin`,
        );
        onClose();
      },
      onError: (error) =>
        setActionError(getErrorMessage(error, 'The admin was not assigned. Try again.')),
    });
  };

  const busy = invite.isPending || assignPending;
  const users = usersQuery.data?.data ?? [];

  return (
    <Drawer
      open
      onClose={onClose}
      title={org.adminUserId ? 'Change organization admin' : 'Assign organization admin'}
      busy={busy}
      footer={(requestClose) => (
        <>
          <Button variant="secondary" onClick={requestClose} disabled={busy}>
            Cancel
          </Button>
          {mode === 'search' ? (
            <Button
              variant="secondary"
              onClick={assignNow}
              isLoading={assignPending}
              disabled={!selectedUser || invite.isPending}
              statusLabels={{ loading: 'Assigning…' }}
            >
              Assign now
            </Button>
          ) : null}
          <Button
            onClick={sendInvite}
            isLoading={invite.isPending}
            disabled={assignPending || (mode === 'search' && !selectedUser)}
            statusLabels={{ loading: 'Sending…' }}
          >
            Send invitation
          </Button>
        </>
      )}
    >
      <div className="grid gap-4">
        {org.adminEmail ? (
          <PropertyList
            items={[{ label: 'Current admin', icon: 'shield', value: org.adminEmail }]}
          />
        ) : null}
        <TabSwitcher
          items={ADMIN_MODE_TABS}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setSelectedUser(null);
            setActionError(null);
          }}
          ariaLabel="Organization admin assignment method"
          idPrefix="org-admin-mode"
          size="sm"
        />
        {actionError ? <InlineAlert tone="error">{actionError}</InlineAlert> : null}

        <TabPanel idPrefix="org-admin-mode" id="email" active={mode === 'email'}>
          <Input
            label="Recipient email address"
            type="email"
            placeholder="admin@organization.edu"
            value={email}
            error={emailError}
            onChange={(e) => {
              setEmail(e.target.value);
              setEmailError(undefined);
            }}
          />
        </TabPanel>

        <TabPanel idPrefix="org-admin-mode" id="search" active={mode === 'search'}>
          <div className="grid gap-3">
            <p className="m-0 text-sm text-muted">
              Send an invitation the user accepts by email, or assign now to skip the email
              confirmation.
            </p>
            <SearchInput
              label="Search registered users"
              size="sm"
              value={search}
              onValueChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
            />
            {usersQuery.isLoading ? (
              <BlockSkeleton rows={4} />
            ) : usersQuery.isError ? (
              <ErrorState
                compact
                error={usersQuery.error}
                onRetry={() => void usersQuery.refetch()}
              />
            ) : users.length === 0 ? (
              <EmptyState icon="search" title="No registered users found" />
            ) : (
              <div className="grid">
                {users.map((u) => {
                  const isSelected = selectedUser?.userId === u.userId;
                  return (
                    <button
                      key={u.userId}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedUser(isSelected ? null : u)}
                      className="admin-org-user-row state-layer rounded-md"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-card-foreground">
                          {u.fullName ?? u.username}
                        </span>
                        <span className="block truncate font-mono text-xs text-muted">
                          {u.email}
                        </span>
                      </span>
                      <Icon
                        name={isSelected ? 'check-circle' : 'circle'}
                        size={18}
                        className={isSelected ? 'text-brand-600' : 'text-muted'}
                      />
                    </button>
                  );
                })}
              </div>
            )}
            {usersQuery.data && usersQuery.data.totalPages > 1 ? (
              <Pagination
                page={page}
                pageSize={ADMIN_PICKER_PAGE_SIZE}
                total={usersQuery.data.total}
                totalPages={usersQuery.data.totalPages}
                onPageChange={setPage}
              />
            ) : null}
          </div>
        </TabPanel>
      </div>
    </Drawer>
  );
}

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

function InviteMembersDrawer({ org, onClose }: { org: OrgAdminDetailDto; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<OrgRole>('org_student');
  const [emails, setEmails] = useState('');
  const [emailsError, setEmailsError] = useState<string | undefined>();
  const [csvError, setCsvError] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [csvParsedCount, setCsvParsedCount] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const inviteMembers = useMutation({
    mutationFn: (payload: { emails: string[]; role: OrgRole }) =>
      adminService.inviteUsers({
        emails: payload.emails,
        type: 'organization',
        organizationId: org.organizationId,
        role: payload.role,
      }),
    onSuccess: (res) => {
      if (res.failed > 0) {
        const first = res.failures?.[0];
        setInviteError(
          `${res.sent} sent, ${res.failed} not sent${first ? `: ${first.email} (${first.reason})` : ''}. Fix those addresses and send again.`,
        );
        setEmails((res.failures ?? []).map((f) => f.email).join('\n'));
        return;
      }
      toast.success(`${res.sent} member invitation(s) sent.`);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'org', org.organizationId, 'analytics'],
      });
      onClose();
    },
    onError: (err: Error) =>
      setInviteError(getErrorMessage(err, 'The invitations were not sent. Try again.')),
  });

  const downloadSampleCsv = () => {
    const content =
      'email,role,fullName\n' +
      'student1@example.com,student,Alice Johnson\n' +
      'student2@example.com,student,Bob Martinez\n' +
      'prof1@example.com,professor,Dr. Mark Vance\n' +
      'admin1@example.com,admin,Elena Rostova\n';
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `sample_${org.slug}_members.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setCsvError(null);
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const parsed: string[] = [];
      for (const line of lines) {
        if (/^email\s*,/i.test(line)) continue;
        const candidate = line.split(',')[0]?.trim();
        if (candidate && EMAIL_PATTERN.test(candidate)) {
          parsed.push(candidate.toLowerCase());
        } else {
          const matches = line.match(new RegExp(EMAIL_PATTERN.source, 'gi')) ?? [];
          for (const m of matches) parsed.push(m.toLowerCase());
        }
      }
      const extracted = Array.from(new Set(parsed));
      if (extracted.length === 0) {
        setCsvParsedCount(null);
        setCsvError(
          `No valid email addresses were found in ${file.name}. Check that the first column holds emails.`,
        );
        return;
      }
      setEmails((prev) => {
        const existing = prev
          .split(/[\n,]+/)
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean);
        return Array.from(new Set([...existing, ...extracted])).join('\n');
      });
      setEmailsError(undefined);
      setCsvParsedCount(extracted.length);
    } catch {
      setCsvParsedCount(null);
      setCsvError(`${file.name} could not be read. Choose a valid CSV file.`);
    }
  };

  const send = () => {
    const list = emails
      .split(/[\n,]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.length > 0 && e.includes('@'));
    if (list.length === 0) {
      setEmailsError('Enter at least one email address with an "@", like student@acme.edu');
      return;
    }
    setEmailsError(undefined);
    setInviteError(null);
    inviteMembers.mutate({ emails: list, role });
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={`Invite to ${org.name}`}
      size="lg"
      dirty={emails.trim() !== ''}
      busy={inviteMembers.isPending}
      footer={(requestClose) => (
        <>
          <Button variant="secondary" onClick={requestClose} disabled={inviteMembers.isPending}>
            Cancel
          </Button>
          <Button
            onClick={send}
            isLoading={inviteMembers.isPending}
            statusLabels={{ loading: 'Sending invitations…' }}
          >
            Send invitations
          </Button>
        </>
      )}
    >
      <div className="grid gap-6">
        <Select
          id="drawer-org-role"
          label="Role in organization"
          value={role}
          onChange={(e) => setRole(e.target.value as OrgRole)}
          options={[
            { value: 'org_student', label: 'Student' },
            { value: 'professor', label: 'Professor' },
            { value: 'org_admin', label: 'Organization admin' },
          ]}
        />

        <div className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="input-label">Import from CSV file</span>
            <Button variant="ghost" size="sm" iconName="download" onClick={downloadSampleCsv}>
              Download sample CSV
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => void handleCsvFile(e.target.files)}
          />
          <button
            type="button"
            className="admin-org-dropzone state-layer"
            data-dragging={isDragging || undefined}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleCsvFile(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
          >
            <span className="text-xs font-medium text-card-foreground">
              Drag and drop a CSV file here, or{' '}
              <span className="text-brand-600 underline">browse</span>
            </span>
            {csvParsedCount !== null ? (
              <span className="flex items-center justify-center gap-1.5 text-xs font-medium text-card-foreground">
                <Icon name="check" size={14} />
                Imported {csvParsedCount} email(s) from CSV
              </span>
            ) : null}
          </button>
        </div>

        {csvError ? <InlineAlert tone="error">{csvError}</InlineAlert> : null}

        <Textarea
          id="drawer-org-emails"
          label="Email addresses"
          error={emailsError}
          rows={5}
          mono
          placeholder={'student1@acme.edu\nstudent2@acme.edu, professor@acme.edu'}
          value={emails}
          onChange={(e) => {
            setEmails(e.target.value);
            setEmailsError(undefined);
          }}
        />
        {inviteError ? <InlineAlert tone="error">{inviteError}</InlineAlert> : null}
      </div>
    </Drawer>
  );
}

/* ─── Page ─────────────────────────────────────────────────────────────── */

type DrawerId = 'edit' | 'invite' | 'admin';

interface OrgDetailViewProps {
  org: OrgAdminDetailDto;
  detail: ReturnType<typeof useAdminOrganizationDetail>;
}

function OrgDetailView({ org, detail }: OrgDetailViewProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawer, setDrawer] = useState<DrawerId | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [pendingInviteTo, setPendingInviteTo] = useState<string | null>(null);
  const [classesPage, setClassesPage] = useState(1);

  const classParam = Number(searchParams.get('classId'));
  const selectedClassId = Number.isInteger(classParam) && classParam > 0 ? classParam : null;

  const setSelectedClassId = (classId: number | null) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (classId !== null) next.set('classId', String(classId));
        else next.delete('classId');
        return next;
      },
      { replace: true },
    );

  const classesQuery = useQuery({
    queryKey: ['admin', 'org', org.organizationId, 'classes', classesPage],
    queryFn: () =>
      adminOrgService.listClasses(org.organizationId, {
        page: classesPage,
        pageSize: CLASSES_PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  });

  const analyticsQuery = useQuery({
    queryKey: ['admin', 'org', org.organizationId, 'analytics'],
    queryFn: () => adminOrgService.getOrgAnalytics(org.organizationId),
  });
  const analytics = analyticsQuery.data;

  const unavailable = analyticsQuery.isError ? '—' : 0;
  const stats = [
    {
      label: 'Members',
      value: analytics?.members.totalMembers ?? unavailable,
      hint: analytics
        ? `${pluralize(analytics.members.studentsCount, 'student', 'students')}, ${pluralize(analytics.members.professorsCount, 'professor', 'professors')}, ${pluralize(analytics.members.adminsCount, 'admin', 'admins')}`
        : undefined,
    },
    {
      label: 'Classes',
      value: classesQuery.data?.total ?? (classesQuery.isError ? '—' : 0),
    },
    {
      label: 'Daily active learners',
      value: analytics?.dau.avgDau ?? unavailable,
      hint: analytics ? `Average over 14 days, peak ${analytics.dau.maxDau}` : undefined,
    },
    {
      label: 'Running lab containers',
      value: analytics?.compute.activePods ?? unavailable,
    },
    {
      label: 'Plan',
      value: analytics?.revenue.subscriptionPlan ?? '—',
      hint: analytics
        ? `${analytics.revenue.activeSubscriptions} active subscription(s)`
        : undefined,
    },
    {
      label: 'Revenue',
      value: analytics ? `$${analytics.revenue.totalRevenue.toLocaleString()}` : '—',
      hint: analytics ? `${analytics.revenue.paidOrdersCount} paid order(s)` : undefined,
    },
  ];

  const properties: PropertyItem[] = [
    {
      label: 'Organization admin',
      icon: 'shield',
      value:
        org.adminUserId && org.adminEmail ? (
          <Link
            to={userPath(org.adminUserId)}
            className="text-brand-600 hover:underline [overflow-wrap:anywhere]"
          >
            {org.adminEmail}
          </Link>
        ) : (
          <span className="text-muted">Not assigned</span>
        ),
    },
    {
      label: 'Verified',
      icon: 'verified',
      value: org.isVerified ? 'Verified' : <span className="text-muted">Not verified</span>,
    },
    { label: 'Slug', icon: 'link', value: <span className="font-mono text-xs">{org.slug}</span> },
    {
      label: 'Industry',
      icon: 'organization',
      value: org.industry ?? <span className="text-muted">Not set</span>,
    },
    {
      label: 'Website',
      icon: 'globe',
      value: org.website ? (
        <ExternalLink href={org.website} />
      ) : (
        <span className="text-muted">Not set</span>
      ),
    },
    {
      label: 'Billing email',
      icon: 'payments',
      value: org.billingEmail ? (
        <a
          href={`mailto:${org.billingEmail}`}
          className="text-brand-600 hover:underline [overflow-wrap:anywhere]"
        >
          {org.billingEmail}
        </a>
      ) : (
        <span className="text-muted">Not set</span>
      ),
    },
    { label: 'Created', icon: 'calendar', value: formatDate(org.createdAt) },
    ...(org.description
      ? [{ label: 'Description', icon: 'info' as const, value: org.description }]
      : []),
  ];

  const actions: FabAction[] = [
    {
      id: 'invite',
      label: 'Invite members',
      icon: 'person-add',
      onClick: () => setDrawer('invite'),
    },
    { id: 'edit', label: 'Edit details', icon: 'edit', onClick: () => setDrawer('edit') },
    {
      id: 'admin',
      label: org.adminUserId ? 'Change admin' : 'Assign admin',
      icon: 'shield',
      onClick: () => setDrawer('admin'),
    },
    {
      id: 'delete',
      label: 'Delete organization',
      icon: 'delete',
      tone: 'danger',
      onClick: () => setIsDeleteOpen(true),
    },
  ];

  const selectedClassName =
    classesQuery.data?.data.find((cls) => cls.classId === selectedClassId)?.className ?? 'Class';

  return (
    <NotionPage>
      <div style={vtName('org', org.organizationId)}>
        <NotionTitle icon="organization" title={formatDisplayName(org.name)} />
      </div>

      {!org.adminUserId ? (
        <Callout
          icon="warning"
          tone="warning"
          title="No organization admin"
          action={
            <Button variant="secondary" size="sm" onClick={() => setDrawer('admin')}>
              Assign admin
            </Button>
          }
        >
          Nobody can manage this organization's members and classes from the organization side until
          an admin is assigned.
        </Callout>
      ) : null}

      <StatBlocks items={stats} loading={analyticsQuery.isLoading} />

      <ToggleBlock title="Details" icon="info">
        <PropertyList items={properties} />
      </ToggleBlock>

      <AdminsSection
        org={org}
        pendingInviteTo={pendingInviteTo}
        onAssign={() => setDrawer('admin')}
      />

      <MembersSection orgId={org.organizationId} onInvite={() => setDrawer('invite')} />

      <ClassesSection
        classesQuery={classesQuery}
        onPageChange={setClassesPage}
        onOpenClass={setSelectedClassId}
      />

      <ActivitySection
        analytics={analytics}
        isLoading={analyticsQuery.isLoading}
        error={analyticsQuery.error}
        onRetry={() => void analyticsQuery.refetch()}
      />

      <Fab actions={actions} label="Organization actions" icon="more-vertical" />

      {selectedClassId !== null ? (
        <ClassDrawer
          orgId={org.organizationId}
          classId={selectedClassId}
          fallbackTitle={selectedClassName}
          onClose={() => setSelectedClassId(null)}
        />
      ) : null}

      {drawer === 'edit' ? (
        <EditOrgDrawer
          org={org}
          pending={detail.update.isPending}
          onSave={(payload, helpers) => detail.update.mutate(payload, helpers)}
          onClose={() => setDrawer(null)}
        />
      ) : null}

      {drawer === 'admin' ? (
        <AssignAdminDrawer
          org={org}
          assignPending={detail.assignAdmin.isPending}
          onAssign={(userId, helpers) => detail.assignAdmin.mutate(userId, helpers)}
          onInvited={setPendingInviteTo}
          onClose={() => setDrawer(null)}
        />
      ) : null}

      {drawer === 'invite' ? (
        <InviteMembersDrawer org={org} onClose={() => setDrawer(null)} />
      ) : null}

      <ConfirmDialog
        open={isDeleteOpen}
        tone="danger"
        title="Delete organization?"
        message={`Permanently delete "${org.name}".`}
        consequence="This permanently deletes the organization, all of its classes, rosters, invitations and active join codes. Organization role assignments and scopes are cleaned up. This cannot be undone."
        confirmText={org.name}
        confirmTextLabel={`Type "${org.name}" to confirm`}
        confirmLabel="Delete organization"
        isLoading={detail.remove.isPending}
        statusLabels={{ loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete" }}
        onCancel={() => setIsDeleteOpen(false)}
        onConfirm={() =>
          detail.remove.mutateAsync(undefined).then((result) => {
            toast.success(`${result.name} was deleted.`);
            setIsDeleteOpen(false);
            navigate(ROUTES.ADMIN_ORGANIZATIONS);
          })
        }
        onError={(error) =>
          toast.error(getErrorMessage(error, 'Could not delete the organization. Try again.'))
        }
      />
    </NotionPage>
  );
}

/** Platform admin org detail page (contract SCR-F3-02). */
export function AdminOrganizationDetailPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const detail = useAdminOrganizationDetail(orgId);
  const { query } = detail;

  if (query.isError && !query.data) {
    return (
      <NotionPage>
        <NotionTitle icon="organization" title="Organization" />
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      </NotionPage>
    );
  }

  if (!query.data) {
    return <NotionPageSkeleton label="Loading organization" stats={6} sections={4} />;
  }

  return <OrgDetailView key={query.data.organizationId} org={query.data} detail={detail} />;
}

export default AdminOrganizationDetailPage;
