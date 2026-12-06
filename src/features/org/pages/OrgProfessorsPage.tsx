import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Button,
  DataTable,
  DataToolbar,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  Pagination,
  SearchInput,
  TabSwitcher,
  type DataTableColumn,
  type TabSwitcherItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useDebounce } from '@/shared/hooks';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useOrgUsersPage } from '../hooks';
import { OrgInviteDrawer, OrgMemberDetailDrawer } from '../components';
import type { OrgUserDto, OrgUserListParams } from '../types';
import { OrgProfessorsPageSkeleton } from './OrgProfessorsPageSkeleton';

type MemberRoleTab = 'ALL' | 'PROFESSOR' | 'ORG_STUDENT' | 'ORG_ADMIN';
type SortColumn = NonNullable<OrgUserListParams['sortBy']>;

const PAGE_SIZE = 20;

const ROLE_FOR_TAB: Record<MemberRoleTab, OrgUserDto['role'] | undefined> = {
  ALL: undefined,
  PROFESSOR: 'professor',
  ORG_STUDENT: 'org_student',
  ORG_ADMIN: 'org_admin',
};

function roleLabel(role: OrgUserDto['role']): string {
  return role === 'org_admin' ? 'Admin' : role === 'professor' ? 'Professor' : 'Student';
}

/**
 * F3 contract §09 SCR-F3-04: Students & Professors directory with
 * role filters, search, sorting, detail inspection, and invite drawer.
 */
export function OrgProfessorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const canInvite = useAuthStore((state) =>
    (state.user?.permissions ?? []).some((p) =>
      ['org:professors:invite', 'org:members:invite', 'org.users.write'].includes(p),
    ),
  );

  const [roleTab, setRoleTab] = useState<MemberRoleTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const search = useDebounce(searchQuery.trim(), 350);
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [sortCol, setSortCol] = useState<SortColumn>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [lastFilterKey, setLastFilterKey] = useState('ALL|');
  const filterKey = `${roleTab}|${search}`;
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setPage(1);
  }

  const orgUsersQuery = useOrgUsersPage({
    page,
    pageSize: PAGE_SIZE,
    role: ROLE_FOR_TAB[roleTab],
    search: search || undefined,
    sortBy: sortCol,
    sortDir,
  });

  const isInviteDrawerOpen = searchParams.get('drawer') === 'invite';

  const openInviteDrawer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('drawer', 'invite');
      return next;
    });
  };

  const closeInviteDrawer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('drawer');
      return next;
    });
  };

  const handleSort = (column: string) => {
    const next = column as SortColumn;
    if (sortCol === next) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(next);
      setSortDir('asc');
    }
    setPage(1);
  };

  const columns: DataTableColumn<OrgUserDto>[] = [
    {
      id: 'name',
      header: 'Member',
      sortable: true,
      render: (member) => (
        <>
          <div className="font-medium text-card-foreground">
            {member.fullName ?? member.username ?? '-'}
          </div>
          <div className="font-mono text-xs text-muted">{member.email}</div>
        </>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      sortable: true,
      nowrap: true,
      className: 'font-mono text-xs',
      render: (member) => (
        <span
          className={
            member.role === 'org_admin'
              ? 'text-muted'
              : member.role === 'professor'
                ? 'font-semibold text-accent'
                : 'text-card-foreground'
          }
        >
          {roleLabel(member.role)}
        </span>
      ),
    },
    {
      id: 'classes',
      header: 'Assigned cohorts',
      sortable: true,
      hideBelow: 'md',
      className: 'font-mono text-xs',
      render: (member) =>
        member.classes.length > 0 ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {member.classes.map((c) => (
              <span key={c.classId}>{c.className}</span>
            ))}
          </div>
        ) : (
          <span className="text-muted">-</span>
        ),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (member) => (
        <IconButton
          icon="visibility"
          label={`View ${member.fullName ?? member.email}`}
          onClick={() => setSelectedUserId(member.userId)}
        />
      ),
    },
  ];

  if (orgUsersQuery.isLoading) return <OrgProfessorsPageSkeleton />;

  const counts = orgUsersQuery.data?.roleCounts;
  const members = orgUsersQuery.data?.data ?? [];
  const filtersActive = searchQuery !== '' || roleTab !== 'ALL';

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <PageHeader
        title="Students & professors"
        backTo={ROUTES.ORG_DASHBOARD}
        actions={
          canInvite ? (
            <Button variant="primary" size="sm" iconName="plus" onClick={openInviteDrawer}>
              Invite member
            </Button>
          ) : undefined
        }
      />

      <DataToolbar>
        <SearchInput
          label="Search member name, email, or username"
          size="sm"
          className="min-w-0 flex-1 basis-56"
          value={searchQuery}
          onValueChange={setSearchQuery}
        />

        <TabSwitcher<MemberRoleTab>
          ariaLabel="Filter organization members by role"
          value={roleTab}
          onChange={setRoleTab}
          className="shrink-0"
          items={
            [
              { id: 'ALL', label: `All (${counts?.all ?? 0})`, icon: 'users' },
              {
                id: 'PROFESSOR',
                label: `Professors (${counts?.professor ?? 0})`,
                icon: 'professors',
              },
              {
                id: 'ORG_STUDENT',
                label: `Students (${counts?.org_student ?? 0})`,
                icon: 'my-class',
              },
              { id: 'ORG_ADMIN', label: `Admins (${counts?.org_admin ?? 0})`, icon: 'shield' },
            ] satisfies ReadonlyArray<TabSwitcherItem<MemberRoleTab>>
          }
        />
      </DataToolbar>

      {orgUsersQuery.isError ? (
        <ErrorState
          error={orgUsersQuery.error}
          onRetry={() => void orgUsersQuery.refetch()}
          retrying={orgUsersQuery.isRefetching}
        />
      ) : members.length === 0 ? (
        <EmptyState
          icon="users"
          title={filtersActive ? 'No matching members found' : 'No members yet'}
        />
      ) : (
        <>
          <DataTable
            label="Organization members"
            rows={members}
            rowKey={(member) => member.userId}
            columns={columns}
            sort={{ column: sortCol, direction: sortDir, onSort: handleSort }}
            onRowClick={(member) => setSelectedUserId(member.userId)}
            busy={orgUsersQuery.isPlaceholderData}
          />
          {orgUsersQuery.data ? (
            <Pagination
              page={orgUsersQuery.data.page}
              pageSize={orgUsersQuery.data.pageSize}
              total={orgUsersQuery.data.total}
              totalPages={orgUsersQuery.data.totalPages}
              onPageChange={setPage}
              isLoading={orgUsersQuery.isPlaceholderData}
            />
          ) : null}
        </>
      )}

      {/* Member Details Drawer */}
      <OrgMemberDetailDrawer
        userId={selectedUserId}
        isOpen={selectedUserId !== null}
        onClose={() => setSelectedUserId(null)}
        onUpdate={() => void orgUsersQuery.refetch()}
      />

      {/* Invite Member Drawer */}
      <OrgInviteDrawer
        isOpen={isInviteDrawerOpen}
        onClose={closeInviteDrawer}
        defaultRole={roleTab === 'PROFESSOR' ? 'professor' : 'student'}
        onSuccess={() => void orgUsersQuery.refetch()}
      />
    </div>
  );
}

export default OrgProfessorsPage;
