import type { StudentProgressDto } from '../types';
import { ProgressBar } from '@/shared/components/ProgressBar';
import {
  DataTable,
  EmptyState,
  Icon,
  IconButton,
  MiddleEllipsis,
  Skeleton,
  Truncate,
  type DataTableColumn,
} from '@/shared/components';
import { formatDate as formatSharedDate } from '@/shared/utils';

export interface SortKey {
  column: 'fullName' | 'progressPercentage' | 'labsCompleted' | 'lastActiveAt' | 'status';
  direction: 'asc' | 'desc';
}

interface StudentProgressTableProps {
  students: StudentProgressDto[];
  isLoading: boolean;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  onSelectStudent?: (userId: number) => void;
  /** A new page is loading: rows dim in place. */
  busy?: boolean;
}

function formatDate(value: string | null): string {
  return formatSharedDate(value, 'Never');
}

type StudentStatusFields = Pick<
  StudentProgressDto,
  'progressPercentage' | 'completedLessonCount' | 'totalLessons'
>;

export type StudentStatus = 'Completed' | 'In progress' | 'Not started';

/** One rule for list, sort and detail: no lessons or no progress is "Not started", never "In progress". */
export function studentStatus(student: StudentStatusFields): StudentStatus {
  if (student.totalLessons > 0 && student.progressPercentage >= 100) return 'Completed';
  if (student.progressPercentage > 0 || student.completedLessonCount > 0) return 'In progress';
  return 'Not started';
}

/** Sort order for the status column: Not started, In progress, Completed. */
export function studentStatusRank(student: StudentStatusFields): number {
  const status = studentStatus(student);
  return status === 'Completed' ? 2 : status === 'In progress' ? 1 : 0;
}

/** Row bones for the progress grid (same columns, no card). */
export function StudentProgressTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="w-full" role="status" aria-label="Loading student progress">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center justify-between gap-4 px-3 py-3">
          <div className="w-1/3 space-y-1.5">
            <Skeleton className="h-3.5 w-36 rounded-xs" />
            <Skeleton className="h-2.5 w-24 rounded-xs" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="hidden h-2 w-28 rounded-full sm:block" />
            <Skeleton className="h-3 w-8 rounded-xs" />
          </div>
          <Skeleton className="hidden h-3 w-16 rounded-xs md:block" />
          <Skeleton className="hidden h-3 w-20 rounded-xs lg:block" />
          <Skeleton className="hidden h-3 w-16 rounded-xs sm:block" />
        </div>
      ))}
    </div>
  );
}

/** SCR-F5-03 / SCR-F5-04: sortable student progress grid. */
export function StudentProgressTable({
  students,
  isLoading,
  sort,
  onSortChange,
  onSelectStudent,
  busy = false,
}: StudentProgressTableProps) {
  if (isLoading) return <StudentProgressTableSkeleton />;

  if (students.length === 0) {
    return <EmptyState title="No students enrolled yet" icon="users" />;
  }

  const handleSort = (column: string) => {
    const next = column as SortKey['column'];
    onSortChange({
      column: next,
      direction: sort.column === next && sort.direction === 'asc' ? 'desc' : 'asc',
    });
  };

  const columns: DataTableColumn<StudentProgressDto>[] = [
    {
      id: 'fullName',
      header: 'Student',
      sortable: true,
      truncate: true,
      render: (student) => (
        <>
          <Truncate as="div" className="font-medium text-card-foreground">
            {student.fullName ?? 'Unnamed student'}
          </Truncate>
          <div className="text-xs text-muted">
            <MiddleEllipsis text={student.email} />
          </div>
        </>
      ),
    },
    {
      id: 'progressPercentage',
      header: 'Progress',
      sortable: true,
      render: (student) => (
        <div className="flex items-center gap-2.5">
          <div className="hidden w-28 sm:block">
            <ProgressBar
              value={student.progressPercentage}
              label={`Progress for ${student.fullName ?? 'student'}`}
              size="sm"
            />
          </div>
          <span className="tnum shrink-0 text-xs font-semibold text-muted-foreground">
            {student.progressPercentage}%
          </span>
        </div>
      ),
    },
    {
      id: 'labsCompleted',
      header: 'Labs',
      sortable: true,
      hideBelow: 'md',
      nowrap: true,
      className: 'tnum',
      render: (student) => (
        <>
          <span className="font-medium text-ink">{student.labsCompleted}</span>{' '}
          <span className="text-xs text-muted">{student.labsCompleted === 1 ? 'lab' : 'labs'}</span>
        </>
      ),
    },
    {
      id: 'lastActiveAt',
      header: 'Last active',
      sortable: true,
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      className: 'tnum',
      render: (student) => formatDate(student.lastActiveAt),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      hideBelow: 'sm',
      nowrap: true,
      render: (student) => (
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
            studentStatus(student) === 'Completed' ? 'text-success' : 'text-muted'
          }`}
        >
          <Icon
            name={studentStatus(student) === 'Completed' ? 'check-circle' : 'pending'}
            size={16}
          />
          {studentStatus(student)}
        </span>
      ),
    },
  ];
  if (onSelectStudent) {
    columns.push({
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (student) => (
        <IconButton
          icon="visibility"
          label={`View progress for ${student.fullName ?? student.email}`}
          onClick={() => onSelectStudent(student.userId)}
        />
      ),
    });
  }

  return (
    <DataTable
      label="Student progress"
      rows={students}
      rowKey={(student) => student.userId}
      columns={columns}
      sort={{ column: sort.column, direction: sort.direction, onSort: handleSort }}
      onRowClick={onSelectStudent ? (student) => onSelectStudent(student.userId) : undefined}
      busy={busy}
    />
  );
}

export default StudentProgressTable;
