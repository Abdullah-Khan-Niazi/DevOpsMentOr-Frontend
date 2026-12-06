import { useState, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  DataTable,
  DataToolbar,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  ProgressBar,
  SearchInput,
  type DataTableColumn,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useDebounce } from '@/shared/hooks';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useOrgClasses } from '../hooks';
import type { ClassDto } from '../types';
import { NewCohortDrawer, OrgInviteDrawer } from '../components';
import { OrgClassesPageSkeleton } from './OrgClassesPageSkeleton';

const PAGE_SIZE = 20;

function detailPath(cohort: ClassDto): string {
  return ROUTES.ORG_CLASS_DETAIL.replace(':classId', String(cohort.classId));
}

const columns: DataTableColumn<ClassDto>[] = [
  {
    id: 'cohort',
    header: 'Cohort',
    sortValue: (cohort) => cohort.className.toLowerCase(),
    render: (cohort) => (
      <Link
        to={detailPath(cohort)}
        state={{ fromUrl: ROUTES.ORG_CLASSES }}
        className="block rounded-sm outline-none focus-visible:[box-shadow:var(--focus-ring)]"
      >
        <span className="block font-medium text-card-foreground">{cohort.className}</span>
        <span className="font-mono text-xs text-muted">{cohort.slug}</span>
      </Link>
    ),
  },
  {
    id: 'professor',
    header: 'Lead professor',
    hideBelow: 'md',
    sortValue: (cohort) => (cohort.professorName ?? '').toLowerCase(),
    render: (cohort) =>
      cohort.professorName ? (
        <span className="font-medium">{cohort.professorName}</span>
      ) : (
        <span className="font-mono text-xs italic text-muted">Unassigned</span>
      ),
  },
  {
    id: 'students',
    header: 'Enrolled students',
    sortValue: (cohort) => cohort.studentCount,
    render: (cohort) => {
      const percent =
        cohort.maxStudents > 0
          ? Math.min(100, Math.round((cohort.studentCount / cohort.maxStudents) * 100))
          : 0;
      return (
        <div className="flex items-center gap-3">
          <ProgressBar
            value={percent}
            label={`Enrolled students in ${cohort.className}`}
            size="sm"
            className="hidden w-28 sm:block"
          />
          <span className="whitespace-nowrap font-mono text-xs text-muted">
            {cohort.studentCount} / {cohort.maxStudents}
          </span>
        </div>
      );
    },
  },
  {
    id: 'createdAt',
    header: 'Creation date',
    hideBelow: 'lg',
    align: 'end',
    nowrap: true,
    muted: true,
    className: 'font-mono text-xs',
    sortValue: (cohort) => new Date(cohort.createdAt).getTime(),
    render: (cohort) => new Date(cohort.createdAt).toLocaleDateString(),
  },
];

/** F3 contract §09 SCR-F3-05: Cohort workspace list and governance. */
export function OrgClassesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 350);
  const [page, setPage] = useState(1);
  const [inviteTargetCohortId, setInviteTargetCohortId] = useState<number | undefined>(undefined);

  const canManage = useAuthStore((state) =>
    state.user?.permissions?.some((permission) =>
      ['org:classes:manage', 'class:manage'].includes(permission),
    ),
  );
  const canInvite = useAuthStore((state) =>
    state.user?.permissions?.some((permission) =>
      ['org:professors:invite', 'org:students:invite', 'org:manage'].includes(permission),
    ),
  );

  const drawerParam = searchParams.get('drawer');
  const isCohortDrawerOpen = drawerParam === 'cohort';
  const isInviteDrawerOpen = drawerParam === 'invite';

  const openCohortDrawer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('drawer', 'cohort');
      return next;
    });
  };

  const openInviteDrawer = (cohortId?: number) => {
    setInviteTargetCohortId(cohortId);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('drawer', 'invite');
      return next;
    });
  };

  const closeDrawer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('drawer');
      return next;
    });
  };

  const { data, isLoading, isError, error, refetch, isRefetching, isPlaceholderData } =
    useOrgClasses({
      search: debouncedSearch || undefined,
      page,
      pageSize: PAGE_SIZE,
    });

  const cohorts = useMemo<ClassDto[]>(() => data?.data ?? [], [data?.data]);

  if (isLoading) return <OrgClassesPageSkeleton />;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <PageHeader
        title="Cohorts"
        backTo={ROUTES.ORG_DASHBOARD}
        actions={
          <div className="flex items-center gap-2">
            {canManage ? (
              <Button variant="primary" size="sm" iconName="plus" onClick={openCohortDrawer}>
                New cohort
              </Button>
            ) : null}
            {canInvite ? (
              <Button variant="secondary" size="sm" onClick={() => openInviteDrawer()}>
                Invite users
              </Button>
            ) : null}
          </div>
        }
      />

      <DataToolbar>
        <SearchInput
          label="Search by cohort name or slug"
          size="sm"
          className="min-w-0 flex-1 basis-56"
          value={search}
          onValueChange={(next) => {
            setSearch(next);
            setPage(1);
          }}
        />
      </DataToolbar>

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
      ) : cohorts.length === 0 ? (
        <EmptyState
          icon="classes"
          title={search ? 'No matching cohorts found' : 'No cohorts provisioned yet'}
        />
      ) : (
        <>
          <DataTable
            label="Cohorts"
            rows={cohorts}
            rowKey={(cohort) => cohort.classId}
            columns={columns}
            onRowClick={(cohort) =>
              navigate(detailPath(cohort), { state: { fromUrl: ROUTES.ORG_CLASSES } })
            }
            busy={isPlaceholderData}
          />
          {data ? (
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              totalPages={data.totalPages}
              onPageChange={setPage}
              isLoading={isPlaceholderData}
            />
          ) : null}
        </>
      )}

      {/* Slide-over Drawers */}
      <NewCohortDrawer
        isOpen={isCohortDrawerOpen}
        onClose={closeDrawer}
        onSuccess={() => void refetch()}
      />

      <OrgInviteDrawer
        isOpen={isInviteDrawerOpen}
        onClose={closeDrawer}
        defaultClassId={inviteTargetCohortId}
        onSuccess={() => void refetch()}
      />
    </div>
  );
}

export default OrgClassesPage;
