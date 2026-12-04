import { useState, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Button,
  Callout,
  DatabaseView,
  ErrorState,
  NotionPage,
  NotionTitle,
  OrgDashboardSkeleton,
  ProgressBar,
  PropertyList,
  SearchInput,
  Select,
  StatBlocks,
  TabPanel,
  TabSwitcher,
  type DatabaseColumn,
  type TabSwitcherItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useUrlState } from '@/shared/hooks';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useMyOrg, useOrgClasses, useOrgUsers } from '../hooks';
import type { ClassDto, OrgUserDto } from '../types';
import { NewCohortDrawer, OrgInviteDrawer, OrgMemberDetailDrawer } from '../components';
import { safeHttpUrl } from '@/shared/utils';

const TAB_IDS = ['cohorts', 'members'] as const;
type OrgDashboardTab = (typeof TAB_IDS)[number];

const TABS: ReadonlyArray<TabSwitcherItem<OrgDashboardTab>> = [
  { id: 'cohorts', label: 'Cohorts', icon: 'classes' },
  { id: 'members', label: 'Organization members', icon: 'users' },
];

const ROLE_FILTER_OPTIONS = [
  { value: 'all', label: 'All roles' },
  { value: 'org_student', label: 'Students' },
  { value: 'professor', label: 'Professors' },
  { value: 'org_admin', label: 'Admins' },
];

const COHORTS_FROM_URL = '/org/dashboard?tab=cohorts';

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

  // Active tab lives in the URL. Professors do not receive the org-directory
  // tab; only org admins may see organization members.
  const [urlTab, setUrlTab] = useUrlState<OrgDashboardTab>('tab', TAB_IDS, 'cohorts');
  const activeTab: OrgDashboardTab = canManageOrg ? urlTab : 'cohorts';
  const tabs = canManageOrg ? TABS : TABS.slice(0, 1);

  const setActiveTab = (tabId: OrgDashboardTab) => {
    if (tabId === 'members' && !canManageOrg) return;
    setUrlTab(tabId);
  };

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

  const cohorts = useMemo<ClassDto[]>(
    () => classesQuery.data?.data ?? [],
    [classesQuery.data?.data],
  );

  const { totalCapacity, utilizationRate } = useMemo(() => {
    const totalCap = cohorts.reduce((acc: number, c: ClassDto) => acc + (c.maxStudents || 0), 0);
    const totalEnrolled = query.data?.stats.studentCount ?? 0;
    const rate = totalCap > 0 ? Math.round((totalEnrolled / totalCap) * 100) : 0;
    return { totalCapacity: totalCap, utilizationRate: rate };
  }, [cohorts, query.data]);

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

  if (query.isLoading) {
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
          className="font-semibold text-card-foreground"
        >
          {c.className}
        </Link>
      ),
    },
    {
      id: 'professor',
      header: 'Lead professor',
      sortValue: (c) => c.professorName ?? '',
      render: (c) => c.professorName ?? <span className="text-muted">Unassigned</span>,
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
          <span className="whitespace-nowrap text-muted">
            {c.studentCount} / {c.maxStudents}
          </span>
        </span>
      ),
    },
    {
      id: 'created',
      header: 'Provisioned',
      alignEnd: true,
      sortValue: (c) => new Date(c.createdAt).getTime(),
      render: (c) => new Date(c.createdAt).toLocaleDateString(),
    },
  ];

  const roleLabel = (role: OrgUserDto['role']) =>
    role === 'org_admin' ? 'Org admin' : role === 'professor' ? 'Professor' : 'Student';

  const memberColumns: DatabaseColumn<OrgUserDto>[] = [
    {
      id: 'member',
      header: 'Member',
      sortValue: (m) => m.fullName || m.username,
      render: (m) => (
        <button
          type="button"
          onClick={() => openMemberDetail(m.userId)}
          className="state-layer -mx-1 block rounded-sm px-1 py-0.5 text-left"
        >
          <span className="block font-semibold text-card-foreground">
            {m.fullName || m.username}
          </span>
          <span className="block truncate text-xs text-muted">{m.email}</span>
        </button>
      ),
    },
    { id: 'role', header: 'Role', sortValue: (m) => m.role, render: (m) => roleLabel(m.role) },
    {
      id: 'classes',
      header: 'Assigned cohorts',
      render: (m) => (m.classes.length > 0 ? m.classes.map((c) => c.className).join(', ') : '-'),
    },
    {
      id: 'modules',
      header: 'Modules done',
      alignEnd: true,
      sortValue: (m) => m.completedModules,
      render: (m) => m.completedModules,
    },
    {
      id: 'joined',
      header: 'Joined',
      alignEnd: true,
      sortValue: (m) => new Date(m.enrolledAt).getTime(),
      render: (m) => new Date(m.enrolledAt).toLocaleDateString(),
    },
  ];

  return (
    <NotionPage>
      <NotionTitle
        icon="organization"
        title={org.name}
        description={[
          org.industry,
          org.emailDomain ? `@${org.emailDomain} restricted` : 'Open enrollment',
        ]
          .filter(Boolean)
          .join(', ')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canCreateCohort ? (
              <Button variant="primary" size="sm" iconName="plus" onClick={openCohortDrawer}>
                New cohort
              </Button>
            ) : null}
            {canInvite ? (
              <Button variant="secondary" size="sm" onClick={openInviteDrawer}>
                Invite users
              </Button>
            ) : null}
            {canViewSettings ? (
              <Button variant="ghost" size="sm" href={ROUTES.ORG_SETTINGS}>
                Organization settings
              </Button>
            ) : null}
          </div>
        }
      />

      <PropertyList
        items={[
          {
            label: 'Verification',
            icon: 'verified',
            value: org.isVerified ? 'Verified' : 'Not verified',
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

      <StatBlocks
        items={[
          {
            label: 'Active cohorts',
            value: org.stats.classCount,
            onClick: () => setActiveTab('cohorts'),
          },
          {
            label: 'Enrolled students',
            value: org.stats.studentCount,
            onClick: canManageOrg
              ? () => {
                  setActiveTab('members');
                  setMemberRoleFilter('org_student');
                }
              : undefined,
          },
          {
            label: 'Professors',
            value: org.stats.professorCount,
            onClick: canManageOrg
              ? () => {
                  setActiveTab('members');
                  setMemberRoleFilter('professor');
                }
              : undefined,
          },
          {
            label: 'Seat utilization',
            value: totalCapacity > 0 ? `${utilizationRate}%` : 'Nominal',
          },
        ]}
      />

      {totalCapacity > 0 && utilizationRate >= 90 ? (
        <Callout icon="warning" tone="warning" title="Seats are almost full">
          {utilizationRate}% of cohort seats are taken. Raise a cohort limit before inviting more
          students.
        </Callout>
      ) : null}

      <TabSwitcher
        items={tabs}
        value={activeTab}
        onChange={setActiveTab}
        ariaLabel="Organization dashboard sections"
        idPrefix="org-dashboard"
      />

      <TabPanel idPrefix="org-dashboard" id="cohorts" active={activeTab === 'cohorts'}>
        <DatabaseView
          title="Cohorts"
          icon="classes"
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
                <span className="font-semibold">{c.className}</span>
                <span className="text-muted">
                  {c.studentCount} / {c.maxStudents} students
                </span>
              </span>
            ),
          }}
          loading={classesQuery.isLoading}
          emptyTitle="No cohorts provisioned yet"
          addLabel={canCreateCohort ? 'New cohort' : undefined}
          onAdd={canCreateCohort ? openCohortDrawer : undefined}
        />
      </TabPanel>

      <TabPanel idPrefix="org-dashboard" id="members" active={activeTab === 'members'}>
        <div className="grid gap-4">
          <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <div className="max-w-md grow">
              <SearchInput
                label="Search members"
                placeholder="Search member name, email, or username…"
                value={memberSearch}
                onValueChange={setMemberSearch}
              />
            </div>
            <Select
              aria-label="Filter by role"
              size="sm"
              inline
              options={ROLE_FILTER_OPTIONS}
              value={memberRoleFilter}
              onChange={(e) => setMemberRoleFilter(e.target.value as MemberRoleFilter)}
            />
          </div>
          <DatabaseView
            title="Organization members"
            icon="users"
            rows={filteredMembers}
            rowKey={(m) => m.userId}
            columns={memberColumns}
            onRowClick={(m) => openMemberDetail(m.userId)}
            loading={orgUsersQuery.isLoading}
            emptyTitle={memberSearch ? 'No matching members' : 'No organization members found'}
            addLabel={canInvite ? 'Invite users' : undefined}
            onAdd={canInvite ? openInviteDrawer : undefined}
          />
        </div>
      </TabPanel>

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
