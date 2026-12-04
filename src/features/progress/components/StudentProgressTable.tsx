import type { StudentProgressDto } from '../types';
import { ProgressBar } from '@/shared/components/ProgressBar';
import { Button } from '@/shared/components/Button';
import { EmptyState, Icon, Skeleton, SortableHeader } from '@/shared/components';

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
}

function formatDate(value: string | null): string {
  if (!value) return 'Never';
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function studentStatus(student: Pick<StudentProgressDto, 'progressPercentage'>): string {
  return student.progressPercentage >= 100 ? 'Completed' : 'In progress';
}

function SkeletonRows() {
  return (
    <tbody className="enter-stagger">
      {Array.from({ length: 6 }, (_, index) => (
        <tr key={index}>
          <td className="px-4 py-3.5">
            <Skeleton className="h-3.5 w-36 rounded-xs" />
            <Skeleton className="mt-1.5 h-2.5 w-24 rounded-xs" />
          </td>
          <td className="px-4 py-3.5">
            <div className="flex items-center gap-2">
              <Skeleton className="h-2 w-28 rounded-full" />
              <Skeleton className="h-3 w-8 rounded-xs" />
            </div>
          </td>
          <td className="px-4 py-3.5">
            <Skeleton className="h-3 w-16 rounded-xs" />
          </td>
          <td className="px-4 py-3.5">
            <Skeleton className="h-3 w-20 rounded-xs" />
          </td>
          <td className="px-4 py-3.5">
            <Skeleton className="h-3 w-16 rounded-xs" />
          </td>
          <td className="px-4 py-3.5">
            <Skeleton className="h-7 w-20 rounded-md" />
          </td>
        </tr>
      ))}
    </tbody>
  );
}

/** SCR-F5-03 / SCR-F5-04: sortable student progress table. */
export function StudentProgressTable({
  students,
  isLoading,
  sort,
  onSortChange,
  onSelectStudent,
}: StudentProgressTableProps) {
  if (isLoading) {
    return (
      <div
        className="w-full max-w-full overflow-x-auto rounded-lg border border-border/80 bg-pearl-100 shadow-sm"
        role="status"
        aria-label="Loading student progress"
      >
        <table className="w-full text-left text-sm" aria-hidden="true">
          <thead>
            <tr className="text-xs text-muted">
              <th className="px-4 py-3 font-medium">Student</th>
              <th className="px-4 py-3 font-medium">Progress</th>
              <th className="px-4 py-3 font-medium">Labs</th>
              <th className="px-4 py-3 font-medium">Last active</th>
              <th className="px-4 py-3 font-medium">Status</th>
              {onSelectStudent ? <th className="px-4 py-3 font-medium">Actions</th> : null}
            </tr>
          </thead>
          <SkeletonRows />
        </table>
      </div>
    );
  }

  if (students.length === 0) {
    return <EmptyState title="No students enrolled yet." icon="users" />;
  }

  const handleSort = (column: SortKey['column']) => {
    onSortChange({
      column,
      direction: sort.column === column && sort.direction === 'asc' ? 'desc' : 'asc',
    });
  };

  return (
    <div className="w-full max-w-full overflow-x-auto rounded-lg border border-border/80 bg-pearl-100 shadow-sm">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="bg-pearl-200/50 text-xs text-muted">
            <SortableHeader<SortKey['column']>
              column="fullName"
              activeColumn={sort.column}
              direction={sort.direction}
              onSort={handleSort}
              className="px-4 py-3 font-medium text-xs text-muted"
            >
              Student
            </SortableHeader>
            <SortableHeader<SortKey['column']>
              column="progressPercentage"
              activeColumn={sort.column}
              direction={sort.direction}
              onSort={handleSort}
              className="px-4 py-3 font-medium text-xs text-muted"
            >
              Progress
            </SortableHeader>
            <SortableHeader<SortKey['column']>
              column="labsCompleted"
              activeColumn={sort.column}
              direction={sort.direction}
              onSort={handleSort}
              className="px-4 py-3 font-medium text-xs text-muted"
            >
              Labs
            </SortableHeader>
            <SortableHeader<SortKey['column']>
              column="lastActiveAt"
              activeColumn={sort.column}
              direction={sort.direction}
              onSort={handleSort}
              className="px-4 py-3 font-medium text-xs text-muted"
            >
              Last active
            </SortableHeader>
            <SortableHeader<SortKey['column']>
              column="status"
              activeColumn={sort.column}
              direction={sort.direction}
              onSort={handleSort}
              className="px-4 py-3 font-medium text-xs text-muted"
            >
              Status
            </SortableHeader>
            {onSelectStudent ? (
              <th className="px-4 py-3 font-medium text-xs text-muted">Actions</th>
            ) : null}
          </tr>
        </thead>
        <tbody className="enter-stagger">
          {students.map((student) => (
            <tr
              key={student.userId}
              className="transition-colors duration-(--duration-fast) hover:bg-surface-hover cursor-default"
            >
              <td className="px-4 py-3">
                <div className="font-medium text-card-foreground">
                  {student.fullName ?? 'Unnamed student'}
                </div>
                <div className="text-xs text-muted">{student.email}</div>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-28">
                    <ProgressBar
                      value={student.progressPercentage}
                      label={`Progress for ${student.fullName ?? 'student'}`}
                      size="sm"
                    />
                  </div>
                  <span className="shrink-0 tabular-nums text-xs font-semibold text-muted-foreground">
                    {student.progressPercentage}%
                  </span>
                </div>
              </td>
              <td className="px-4 py-3 tabular-nums text-muted-foreground">
                <span className="font-medium text-ink">{student.labsCompleted}</span>{' '}
                <span className="text-xs text-muted">
                  {student.labsCompleted === 1 ? 'lab' : 'labs'}
                </span>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {formatDate(student.lastActiveAt)}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    student.progressPercentage >= 100 ? 'text-success' : 'text-muted'
                  }`}
                >
                  <Icon
                    name={student.progressPercentage >= 100 ? 'check-circle' : 'pending'}
                    size={16}
                  />
                  {studentStatus(student)}
                </span>
              </td>
              {onSelectStudent ? (
                <td className="px-4 py-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onSelectStudent(student.userId)}
                  >
                    View detail
                  </Button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default StudentProgressTable;
