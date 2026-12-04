import { useState, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  OrgDashboardSkeleton,
  ProgressBar,
  SearchInput,
  Select,
  Skeleton,
  PageHeader,
  Icon,
  TabPanel,
  TabSwitcher,
  type TabSwitcherItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useCountUp, useUrlState } from '@/shared/hooks';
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

/** Row clicks skip presses on a nested link or button, which navigate on their own. */
function isNestedControl(target: EventTarget) {
  return target instanceof Element && target.closest('a, button') !== null;
}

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
      <div className="space-y-6">
        <PageHeader title="Organization dashboard" />
        <ErrorState
          message={query.error?.message ?? 'Unable to load organization information.'}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const org = query.data;

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      <PageHeader
        title="Organization dashboard"
        actions={
          <div className="flex items-center gap-2">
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
          </div>
        }
      />

      {/* Organization Identity Strip */}
      <Card className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {safeHttpUrl(org.logoUrl) ? (
              <img
                src={safeHttpUrl(org.logoUrl) ?? undefined}
                alt={`${org.name} logo`}
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="h-12 w-12 border border-border object-contain shrink-0"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center border border-border bg-surface text-lg font-bold text-card-foreground shrink-0 font-mono">
                {org.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-card-foreground truncate">{org.name}</h2>
                {org.isVerified ? (
                  <Icon
                    name="verified"
                    size={16}
                    title="Verified organization"
                    className="text-muted shrink-0"
                  />
                ) : null}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-muted font-mono">
                {org.industry ? <span>{org.industry}</span> : null}
                <span>
                  {org.emailDomain ? `@${org.emailDomain} restricted` : 'Open enrollment'}
                </span>
              </div>
            </div>
          </div>
          {canViewSettings ? (
            <Button
              variant="ghost"
              size="sm"
              iconName="arrow-right"
              iconPosition="right"
              className="shrink-0"
              href={ROUTES.ORG_SETTINGS}
            >
              Organization settings
            </Button>
          ) : null}
        </div>
      </Card>

      {/* Organization vitals: DB-driven metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <OrgKpiTile
          label="Active cohorts"
          value={org.stats.classCount}
          onActivate={() => setActiveTab('cohorts')}
        />
        <OrgKpiTile
          label="Enrolled students"
          value={org.stats.studentCount}
          onActivate={
            canManageOrg
              ? () => {
                  setActiveTab('members');
                  setMemberRoleFilter('org_student');
                }
              : undefined
          }
        />
        <OrgKpiTile
          label="Students & professors"
          value={org.stats.professorCount}
          onActivate={
            canManageOrg
              ? () => {
                  setActiveTab('members');
                  setMemberRoleFilter('professor');
                }
              : undefined
          }
        />
        <OrgKpiTile
          label="Seat utilization"
          value={totalCapacity > 0 ? `${utilizationRate}%` : 'Nominal'}
        />
      </div>

      <TabSwitcher
        items={tabs}
        value={activeTab}
        onChange={setActiveTab}
        ariaLabel="Organization dashboard sections"
        idPrefix="org-dashboard"
      />

      {/* ─── TAB 1: Cohorts Workspaces ─── */}
      <TabPanel idPrefix="org-dashboard" id="cohorts" active={activeTab === 'cohorts'}>
        <Card className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-card-foreground">Cohorts</h3>
            </div>
            <Button
              variant="secondary"
              size="sm"
              iconName="arrow-right"
              iconPosition="right"
              href={ROUTES.ORG_CLASSES}
            >
              View all cohorts
            </Button>
          </div>

          {classesQuery.isLoading ? (
            <div>
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex items-center justify-between py-3.5 px-4">
                  <div className="space-y-1.5 w-1/3">
                    <Skeleton className="h-4 w-36 rounded-xs" />
                    <Skeleton className="h-3 w-24 rounded-xs" />
                  </div>
                  <Skeleton className="h-4 w-28 rounded-xs" />
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-2 w-28 rounded-xs" />
                    <Skeleton className="h-3 w-16 rounded-xs" />
                  </div>
                  <Skeleton className="h-3 w-20 rounded-xs" />
                </div>
              ))}
            </div>
          ) : cohorts.length === 0 ? (
            <EmptyState title="No cohorts provisioned yet" />
          ) : (
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="text-xs text-muted font-mono">
                    <th className="px-4 py-3 font-medium">Cohort</th>
                    <th className="px-4 py-3 font-medium">Lead professor</th>
                    <th className="px-4 py-3 font-medium">Enrolled capacity</th>
                    <th className="px-4 py-3 font-medium text-right">Provisioned</th>
                  </tr>
                </thead>
                <tbody className="enter-stagger">
                  {cohorts.map((c: ClassDto) => {
                    const percent =
                      c.maxStudents > 0
                        ? Math.min(100, Math.round((c.studentCount / c.maxStudents) * 100))
                        : 0;
                    const detailPath = ROUTES.ORG_CLASS_DETAIL.replace(
                      ':classId',
                      String(c.classId),
                    );
                    return (
                      <tr
                        key={c.classId}
                        onClick={(e) => {
                          if (!isNestedControl(e.target)) {
                            navigate(detailPath, { state: { fromUrl: COHORTS_FROM_URL } });
                          }
                        }}
                        className="cursor-pointer [transition:background-color_var(--motion-color)] hover:bg-(--surface-hover) active:bg-(--surface-pressed) focus-within:bg-(--surface-focus)"
                      >
                        <td className="px-4 py-3.5">
                          <Link
                            to={detailPath}
                            state={{ fromUrl: COHORTS_FROM_URL }}
                            className="block"
                          >
                            <span className="font-semibold text-card-foreground block">
                              {c.className}
                            </span>
                            <span className="text-xs text-muted font-mono">{c.slug}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-card-foreground">
                          {c.professorName ?? (
                            <span className="text-muted italic font-mono">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <ProgressBar
                              value={percent}
                              label={`Enrolled capacity in ${c.className}`}
                              size="sm"
                              className="w-28"
                            />
                            <span className="text-xs text-muted font-mono whitespace-nowrap">
                              {c.studentCount} / {c.maxStudents}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs text-muted font-mono">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </TabPanel>

      {/* ─── TAB 2: Organization Members & Telemetry (org admins only) ─── */}
      <TabPanel idPrefix="org-dashboard" id="members" active={activeTab === 'members'}>
        <Card className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-card-foreground">Organization members</h3>
          </div>

          {/* Member Search and Role Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="grow max-w-md">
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

          {orgUsersQuery.isLoading ? (
            <div>
              {Array.from({ length: 6 }, (_, j) => (
                <div key={j} className="flex items-center justify-between py-3 px-4">
                  <div className="flex items-center gap-3 w-1/3">
                    <Skeleton variant="circular" className="h-8 w-8 shrink-0" />
                    <div className="space-y-1.5 flex-1">
                      <Skeleton className="h-4 w-32 rounded-xs" />
                      <Skeleton className="h-3 w-40 rounded-xs" />
                    </div>
                  </div>
                  <Skeleton className="h-4 w-20 rounded-xs" />
                  <Skeleton className="h-4 w-28 rounded-xs" />
                  <Skeleton className="h-4 w-12 rounded-xs" />
                  <Skeleton className="h-3 w-20 rounded-xs" />
                </div>
              ))}
            </div>
          ) : filteredMembers.length === 0 ? (
            <EmptyState
              title={memberSearch ? 'No matching members' : 'No organization members found'}
            />
          ) : (
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="text-xs text-muted font-mono">
                    <th className="px-4 py-3 font-medium">Member</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Assigned cohorts</th>
                    <th className="px-4 py-3 font-medium text-center">Modules done</th>
                    <th className="px-4 py-3 font-medium text-right">Joined</th>
                  </tr>
                </thead>
                <tbody className="enter-stagger">
                  {filteredMembers.map((m: OrgUserDto) => {
                    const roleLabel =
                      m.role === 'org_admin'
                        ? 'Org admin'
                        : m.role === 'professor'
                          ? 'Professor'
                          : 'Student';

                    return (
                      <tr
                        key={m.userId}
                        data-selected={selectedUserId === m.userId ? 'true' : undefined}
                        onClick={(e) => {
                          if (!isNestedControl(e.target)) openMemberDetail(m.userId);
                        }}
                        className="cursor-pointer [transition:background-color_var(--motion-color)] data-[selected=true]:bg-(--surface-selected) [&[data-selected=true]:hover]:bg-(--surface-selected-hover) [&[data-selected=true]:active]:bg-(--surface-selected-pressed) hover:bg-(--surface-hover) active:bg-(--surface-pressed) focus-within:bg-(--surface-focus)"
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => openMemberDetail(m.userId)}
                            className="state-layer -mx-1 flex items-center gap-3 rounded-sm px-1 py-0.5 text-left"
                          >
                            <span className="flex h-8 w-8 items-center justify-center border border-border bg-surface text-xs font-bold font-mono text-card-foreground shrink-0">
                              {(m.fullName || m.username || 'U').charAt(0).toUpperCase()}
                            </span>
                            <span className="min-w-0">
                              <span className="font-semibold text-card-foreground block text-sm">
                                {m.fullName || m.username}
                              </span>
                              <span className="text-xs text-muted font-mono truncate block">
                                {m.email}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs text-card-foreground font-mono">
                          {roleLabel}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted font-mono">
                          {m.classes.length > 0 ? (
                            m.classes.map((c) => c.className).join(', ')
                          ) : (
                            <span className="text-muted/60">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-card-foreground font-mono text-center">
                          {m.completedModules}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-muted font-mono">
                          {new Date(m.enrolledAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </TabPanel>

      {/* ─── SLIDE-OVER DRAWERS ─── */}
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
    </div>
  );
}

/** KPI tile. Pass `onActivate` to make it a button; omit it for a read-only tile. */
function OrgKpiTile({
  label,
  value,
  onActivate,
}: {
  label: string;
  value: string | number;
  onActivate?: () => void;
}) {
  const counted = useCountUp(typeof value === 'number' ? value : null);
  const shown = typeof value === 'number' ? (counted ?? value) : value;
  return (
    <Card
      interactive={onActivate !== undefined}
      role={onActivate ? 'button' : undefined}
      tabIndex={onActivate ? 0 : undefined}
      onClick={onActivate}
      onKeyDown={
        onActivate
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onActivate();
              }
            }
          : undefined
      }
      className="flex flex-col justify-between p-5"
    >
      <div>
        <p className="text-xs font-medium text-muted font-mono">{label}</p>
        <p className="mt-1.5 text-3xl font-bold tracking-tight text-card-foreground font-mono">
          {typeof shown === 'number' ? Math.round(shown).toLocaleString() : shown}
        </p>
      </div>
    </Card>
  );
}

export default OrgDashboardPage;
