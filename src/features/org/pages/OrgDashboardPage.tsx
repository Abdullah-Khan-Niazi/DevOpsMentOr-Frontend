import { useState, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Callout,
  DataToolbar,
  DatabaseView,
  ErrorState,
  Fab,
  MiddleEllipsis,
  NotionPage,
  NotionTitle,
  OrgDashboardSkeleton,
  Pagination,
  ProgressBar,
  PropertyList,
  SearchInput,
  Select,
  StatBlocks,
  ToggleBlock,
  Truncate,
  type DatabaseColumn,
  type FabAction,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useMyOrg, useOrgClasses, useOrgUsers } from '../hooks';
import type { ClassDto, OrgUserDto } from '../types';
import { NewCohortDrawer, OrgInviteDrawer, OrgMemberDetailDrawer } from '../components';
import { formatDate, formatDisplayName, pluralize, safeHttpUrl } from '@/shared/utils';

const MEMBERS_PAGE_SIZE = 10;

const ROLE_FILTER_OPTIONS = [
  { value: 'all', label: 'All roles' },
  { value: 'org_student', label: 'Students' },
  { value: 'professor', label: 'Professors' },
  { value: 'org_admin', label: 'Admins' },
];

const COHORTS_FROM_URL = '/org/dashboard';

/** F3 contract §09 SCR-F3-03: org workspace dashboard with NothingOS aesthetic. */
export function OrgDashboardPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { query } = useMyOrg();
  const classesQuery = useOrgClasses();
  const permissions = useAuthStore((state) => state.user?.permissions ?? []);
  const canManageOrg = permissions.includes('org:manage');
  const canCreateCohort = permissions.some((p) =>
    ['org:manage', 'org:classes:manage', 'class:manage'].includes(p),
  );
  const orgUsersQuery = useOrgUsers(canManageOrg);

  const canInvite = permissions.some((p) =>
    [
      'org:professors:invite',
      'org:students:invite',
      'class:students:invite',
      'org:manage',
    ].includes(p),
  );
  const canViewSettings = canManageOrg;

  // Drawer states bound to search parameters for seamless back button support
  const activeDrawer = searchParams.get('drawer'); // 'cohort' | 'invite' | null
  const selectedUserIdStr = searchParams.get('userId');
  const selectedUserId = selectedUserIdStr ? Number(selectedUserIdStr) : null;

  const openCohortDrawer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('drawer', 'cohort');
      next.delete('userId');
      return next;
    });
  };

  const openInviteDrawer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('drawer', 'invite');
      next.delete('userId');
      return next;
    });
  };

  const openMemberDetail = (userId: number) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('userId', String(userId));
      next.delete('drawer');
      return next;
    });
  };

  const closeDrawer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('drawer');
      next.delete('userId');
      return next;
    });
  };

  // Member search and role filtering state
  const [memberSearch, setMemberSearch] = useState('');
  type MemberRoleFilter = 'all' | 'org_student' | 'professor' | 'org_admin';
  const [memberRoleFilter, setMemberRoleFilter] = useState<MemberRoleFilter>('all');
  const [memberPage, setMemberPage] = useState(1);

  const cohorts = useMemo<ClassDto[]>(
    () => classesQuery.data?.data ?? [],
    [classesQuery.data?.data],
  );

  // Seats are per cohort: a student in two cohorts takes two seats, so utilization is summed
  // over the cohorts (the headline student count above is distinct people).
  const { totalCapacity, seatsTaken, utilizationRate } = useMemo(() => {
    const totalCap = cohorts.reduce((acc: number, c: ClassDto) => acc + (c.maxStudents || 0), 0);
    const taken = cohorts.reduce((acc: number, c: ClassDto) => acc + (c.studentCount || 0), 0);
    const rate = totalCap > 0 ? Math.round((taken / totalCap) * 100) : 0;
    return { totalCapacity: totalCap, seatsTaken: taken, utilizationRate: rate };
  }, [cohorts]);

  const allMembers = useMemo<OrgUserDto[]>(() => orgUsersQuery.data ?? [], [orgUsersQuery.data]);

  const filteredMembers = useMemo(() => {
    return allMembers.filter((m: OrgUserDto) => {
      if (memberRoleFilter !== 'all' && m.role !== memberRoleFilter) return false;
      if (!memberSearch.trim()) return true;
      const term = memberSearch.trim().toLowerCase();
      const matchName = (m.fullName || '').toLowerCase().includes(term);
      const matchEmail = m.email.toLowerCase().includes(term);
      const matchUsername = m.username.toLowerCase().includes(term);
      return matchName || matchEmail || matchUsername;
    });
  }, [allMembers, memberRoleFilter, memberSearch]);

  // One skeleton until the cohort and member lists are in too: swapping a whole page in has no
  // layout shift, while list skeletons that grow into real rows push the sections below them down.
  if (query.isLoading || classesQuery.isLoading || orgUsersQuery.isLoading) {
    return <OrgDashboardSkeleton />;
  }

  if (query.isError || !query.data) {
    return (
      <NotionPage>
        <NotionTitle icon="organization" title="Organization dashboard" />
        <ErrorState
          message={query.error?.message ?? 'Unable to load organization information.'}
          onRetry={() => void query.refetch()}
        />
      </NotionPage>
    );
  }

  const org = query.data;
  const logo = safeHttpUrl(org.logoUrl);
  const openCohort = (c: ClassDto) =>
    navigate(ROUTES.ORG_CLASS_DETAIL.replace(':classId', String(c.classId)), {
      state: { fromUrl: COHORTS_FROM_URL },
    });
  const fillOf = (c: ClassDto) => {
    const percent = c.maxStudents > 0 ? (c.studentCount / c.maxStudents) * 100 : 0;
    return percent >= 100 ? 'full' : percent >= 60 ? 'filling' : 'open';
  };

  const cohortColumns: DatabaseColumn<ClassDto>[] = [
    {
      id: 'name',
      header: 'Cohort',
      sortValue: (c) => c.className,
      render: (c) => (
        <Link
          to={ROUTES.ORG_CLASS_DETAIL.replace(':classId', String(c.classId))}
          state={{ fromUrl: COHORTS_FROM_URL }}
          className="hit-area block min-h-6 font-semibold text-card-foreground"
        >
          <Truncate>{c.className}</Truncate>
        </Link>
      ),
    },
    {
      id: 'professor',
      header: 'Lead professor',
      hideBelow: 'md',
      sortValue: (c) => c.professorName ?? '',
      render: (c) =>
        c.professorName ? (
          <Truncate>{c.professorName}</Truncate>
        ) : (
          <span className="text-muted">Unassigned</span>
        ),
    },
    {
      id: 'capacity',
      header: 'Enrolled capacity',
      sortValue: (c) => c.studentCount,
      render: (c) => (
        <span className="flex items-center gap-3">
          <ProgressBar
            value={
              c.maxStudents > 0
                ? Math.min(100, Math.round((c.studentCount / c.maxStudents) * 100))
                : 0
            }
            label={`Enrolled capacity in ${c.className}`}
            size="sm"
            className="w-28"
          />
          <span className="tnum whitespace-nowrap text-muted">
            {c.studentCount} / {c.maxStudents}
          </span>
        </span>
      ),
    },
    {
      id: 'created',
      header: 'Provisioned',
      hideBelow: 'lg',
      alignEnd: true,
      sortValue: (c) => new Date(c.createdAt).getTime(),
      render: (c) => <span className="tnum">{formatDate(c.createdAt)}</span>,
    },
  ];

  const roleLabel = (role: OrgUserDto['role']) =>
    role === 'org_admin' ? 'Admin' : role === 'professor' ? 'Professor' : 'Student';

  const memberColumns: DatabaseColumn<OrgUserDto>[] = [
    {
      id: 'member',
      header: 'Member',
      sortValue: (m) => m.fullName || m.username,
      render: (m) => (
        <button
          type="button"
          onClick={() => openMemberDetail(m.userId)}
          className="state-layer hit-area relative -mx-1 block max-w-full rounded-sm px-1 py-0.5 text-left"
        >
          <Truncate as="span" className="font-semibold text-card-foreground">
            {m.fullName || m.username}
          </Truncate>
          <span className="block text-xs text-muted">
            <MiddleEllipsis text={m.email} />
          </span>
        </button>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      hideBelow: 'sm',
      sortValue: (m) => m.role,
      render: (m) => roleLabel(m.role),
    },
    {
      id: 'classes',
      header: 'Assigned cohorts',
      hideBelow: 'lg',
      render: (m) => (
        <Truncate>
          {m.classes.length > 0 ? m.classes.map((c) => c.className).join(', ') : '-'}
        </Truncate>
      ),
    },
    {
      id: 'modules',
      header: 'Modules done',
      hideBelow: 'md',
      alignEnd: true,
      sortValue: (m) => m.completedModules,
      render: (m) => <span className="tnum">{m.completedModules}</span>,
    },
    {
      id: 'joined',
      header: 'Joined',
      hideBelow: 'xl',
      alignEnd: true,
      sortValue: (m) => new Date(m.enrolledAt).getTime(),
      render: (m) => <span className="tnum">{formatDate(m.enrolledAt)}</span>,
    },
  ];

  const memberPages = Math.max(1, Math.ceil(filteredMembers.length / MEMBERS_PAGE_SIZE));
  const pagedMembers = filteredMembers.slice(
    (memberPage - 1) * MEMBERS_PAGE_SIZE,
    memberPage * MEMBERS_PAGE_SIZE,
  );
  const openSeats = Math.max(0, totalCapacity - seatsTaken);
  const fabActions: FabAction[] = [
    ...(canCreateCohort
      ? [{ id: 'cohort', label: 'New cohort', icon: 'classes' as const, onClick: openCohortDrawer }]
      : []),
    ...(canInvite
      ? [
          {
            id: 'invite',
            label: 'Invite member',
            icon: 'person-add' as const,
            onClick: openInviteDrawer,
          },
        ]
      : []),
    ...(canViewSettings
      ? [
          {
            id: 'settings',
            label: 'Organization settings',
            icon: 'settings' as const,
            href: ROUTES.ORG_SETTINGS,
          },
        ]
      : []),
  ];

  return (
    <NotionPage>
      <NotionTitle icon="organization" title={formatDisplayName(org.name)} />

      {totalCapacity > 0 && utilizationRate >= 90 ? (
        <Callout icon="warning" tone="warning" title="Seats are almost full">
          <span className="tnum">{utilizationRate}%</span> of cohort seats are taken. Raise a cohort
          limit before inviting more students.
        </Callout>
      ) : null}

      <StatBlocks
        items={[
          {
            label: 'Active cohorts',
            value: org.stats.classCount,
            hint:
              totalCapacity > 0
                ? `${pluralize(totalCapacity, 'seat', 'seats')} in total`
                : undefined,
            href: ROUTES.ORG_CLASSES,
          },
          {
            label: 'Enrolled students',
            value: org.stats.studentCount,
            hint: canManageOrg ? 'Open progress' : undefined,
            href: canManageOrg ? ROUTES.ORG_STUDENTS_PROGRESS : undefined,
          },
          {
            label: 'Professors',
            value: org.stats.professorCount,
            href: canManageOrg ? ROUTES.ORG_PROFESSORS : undefined,
          },
          {
            label: 'Cohort seats filled',
            value: totalCapacity > 0 ? `${utilizationRate}%` : 'No limit',
            hint: totalCapacity > 0 ? `${pluralize(openSeats, 'seat', 'seats')} open` : undefined,
            tone: totalCapacity > 0 && utilizationRate >= 90 ? 'warning' : 'neutral',
          },
        ]}
      />

      <ToggleBlock title="Cohorts" icon="classes" count={cohorts.length}>
        <DatabaseView
          rows={cohorts}
          rowKey={(c) => c.classId}
          columns={cohortColumns}
          onRowClick={openCohort}
          board={{
            columns: [
              { id: 'open', label: 'Open seats' },
              { id: 'filling', label: 'Filling up' },
              { id: 'full', label: 'Full' },
            ],
            groupOf: fillOf,
            renderCard: (c) => (
              <span className="grid gap-1">
                <Truncate className="font-semibold">{c.className}</Truncate>
                <span className="tnum text-muted">
                  {c.studentCount} / {pluralize(c.maxStudents, 'student', 'students')}
                </span>
              </span>
            ),
          }}
          loading={classesQuery.isLoading}
          emptyTitle="No cohorts provisioned yet"
          addLabel={canCreateCohort ? 'New cohort' : undefined}
          onAdd={canCreateCohort ? openCohortDrawer : undefined}
        />
      </ToggleBlock>

      {canManageOrg ? (
        <ToggleBlock title="Members" icon="users" count={allMembers.length}>
          <div className="grid gap-3">
            <DataToolbar>
              <SearchInput
                size="sm"
                className="min-w-0 flex-1 basis-56"
                label="Search member name, email, or username"
                value={memberSearch}
                onValueChange={(next) => {
                  setMemberSearch(next);
                  setMemberPage(1);
                }}
              />
              <Select
                aria-label="Filter by role"
                size="sm"
                inline
                options={ROLE_FILTER_OPTIONS}
                value={memberRoleFilter}
                onChange={(e) => {
                  setMemberRoleFilter(e.target.value as MemberRoleFilter);
                  setMemberPage(1);
                }}
              />
            </DataToolbar>
            <DatabaseView
              rows={pagedMembers}
              rowKey={(m) => m.userId}
              columns={memberColumns}
              onRowClick={(m) => openMemberDetail(m.userId)}
              loading={orgUsersQuery.isLoading}
              emptyTitle={memberSearch ? 'No matching members' : 'No organization members found'}
              addLabel={canInvite ? 'Invite member' : undefined}
              onAdd={canInvite ? openInviteDrawer : undefined}
            />
            <Pagination
              page={memberPage}
              pageSize={MEMBERS_PAGE_SIZE}
              total={filteredMembers.length}
              totalPages={memberPages}
              onPageChange={setMemberPage}
            />
          </div>
        </ToggleBlock>
      ) : null}

      <ToggleBlock title="About this organization" icon="info" defaultOpen={false}>
        <PropertyList
          items={[
            {
              label: 'Verification',
              icon: 'verified',
              value: org.isVerified ? 'Verified' : 'Not verified',
            },
            ...(org.industry
              ? [{ label: 'Industry', icon: 'organization' as const, value: org.industry }]
              : []),
            {
              label: 'Enrollment',
              icon: 'lock',
              value: org.emailDomain ? `Restricted to @${org.emailDomain}` : 'Open enrollment',
            },
            ...(logo
              ? [
                  {
                    label: 'Logo',
                    icon: 'image' as const,
                    value: (
                      <img
                        src={logo}
                        alt={`${org.name} logo`}
                        width={32}
                        height={32}
                        loading="lazy"
                        decoding="async"
                        className="h-8 w-8 object-contain"
                      />
                    ),
                  },
                ]
              : []),
          ]}
        />
      </ToggleBlock>

      <Fab label="Organization actions" actions={fabActions} />

      <NewCohortDrawer
        isOpen={activeDrawer === 'cohort'}
        onClose={closeDrawer}
        onSuccess={() => {
          void classesQuery.refetch();
          void query.refetch();
        }}
      />

      <OrgInviteDrawer
        isOpen={activeDrawer === 'invite'}
        onClose={closeDrawer}
        onSuccess={() => {
          void classesQuery.refetch();
          void orgUsersQuery.refetch();
          void query.refetch();
        }}
      />

      <OrgMemberDetailDrawer
        userId={canManageOrg ? selectedUserId : null}
        isOpen={canManageOrg && Boolean(selectedUserId)}
        onClose={closeDrawer}
        onUpdate={() => {
          void orgUsersQuery.refetch();
          void classesQuery.refetch();
          void query.refetch();
        }}
      />
    </NotionPage>
  );
}

export default OrgDashboardPage;
