import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Button,
  DataToolbar,
  ErrorState,
  NotionTitle,
  PageSkeleton,
  Pagination,
  SearchInput,
  Skeleton,
} from '@/shared/components';
import { useDebounce } from '@/shared/hooks';
import { useMyOrg } from '@/features/org/hooks';
import { OrgMemberDetailDrawer } from '@/features/org/components';
import {
  StudentProgressTable,
  StudentProgressTableSkeleton,
  type SortKey,
} from '../components/StudentProgressTable';
import { useOrgStudentsPage } from '../hooks';

const PAGE_SIZE = 20;

/** Positive integer from `?courseId=`, or null when absent or invalid. */
function readCourseId(raw: string | null): number | null {
  const value = Number(raw);
  return raw !== null && Number.isInteger(value) && value > 0 ? value : null;
}

function OrgStudentsProgressSkeleton() {
  return (
    <PageSkeleton label="Loading student progress">
      <Skeleton className="h-8 w-56 rounded-md" />
      <Skeleton className="h-8 w-full rounded-sm" />
      <StudentProgressTableSkeleton rows={8} />
    </PageSkeleton>
  );
}

/** SCR-F5-04: org-admin aggregate student analytics (F5-API-11), paged on the server. */
export function OrgStudentsProgressPage() {
  const org = useMyOrg();
  const orgId = org.query.data?.organizationId ?? null;
  const [searchParams] = useSearchParams();
  const courseId = readCourseId(searchParams.get('courseId'));

  const [sort, setSort] = useState<SortKey>({ column: 'fullName', direction: 'asc' });
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 350);
  const [lastSearch, setLastSearch] = useState('');
  if (lastSearch !== debouncedSearch) {
    setLastSearch(debouncedSearch);
    setPage(1);
  }

  const studentsQuery = useOrgStudentsPage(
    orgId,
    {
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearch || undefined,
      sortBy: sort.column,
      sortDir: sort.direction,
    },
    courseId,
  );

  if (org.query.isLoading || studentsQuery.isLoading) {
    return <OrgStudentsProgressSkeleton />;
  }

  if (org.query.isError || studentsQuery.isError) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
        <NotionTitle icon="chart" title="Student progress" />
        <ErrorState
          error={org.query.error ?? studentsQuery.error}
          onRetry={() => {
            void org.query.refetch();
            void studentsQuery.refetch();
          }}
        />
      </div>
    );
  }

  const data = studentsQuery.data;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <NotionTitle icon="chart" title="Student progress" />

      <DataToolbar>
        <SearchInput
          label="Search student name or email"
          size="sm"
          className="min-w-0 flex-1 basis-56"
          value={search}
          onValueChange={setSearch}
        />
        {search ? (
          <Button variant="ghost" size="sm" onClick={() => setSearch('')}>
            Reset
          </Button>
        ) : null}
      </DataToolbar>

      <StudentProgressTable
        students={data?.data ?? []}
        isLoading={false}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          setPage(1);
        }}
        onSelectStudent={setSelectedUserId}
        busy={studentsQuery.isPlaceholderData}
      />
      {data ? (
        <Pagination
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          totalPages={data.totalPages}
          onPageChange={setPage}
          isLoading={studentsQuery.isPlaceholderData}
        />
      ) : null}

      <OrgMemberDetailDrawer
        userId={selectedUserId}
        isOpen={selectedUserId !== null}
        onClose={() => setSelectedUserId(null)}
      />
    </div>
  );
}

export default OrgStudentsProgressPage;
