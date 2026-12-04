import { useState, useMemo } from 'react';
import { Button, EmptyState, Icon, SortableHeader } from '@/shared/components';
import type { RosterStudentDto } from '../types';
import { OrgTableSkeleton } from './OrgTableSkeleton';

type SortColumn = 'fullName' | 'status' | 'enrolledAt';
type SortDirection = 'asc' | 'desc';

interface ClassRosterTableProps {
  students: RosterStudentDto[];
  isLoading: boolean;
  canManage: boolean;
  onWithdraw: (userId: number) => void;
}

/** F3 contract §09 SCR-F3-07: roster table with column sorting and withdraw action. */
export function ClassRosterTable({
  students,
  isLoading,
  canManage,
  onWithdraw,
}: ClassRosterTableProps) {
  const [sortCol, setSortCol] = useState<SortColumn>('fullName');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };

  const sortedStudents = useMemo(() => {
    const list = [...students];
    list.sort((a, b) => {
      let valA: string | number = '';
      let valB: string | number = '';

      switch (sortCol) {
        case 'fullName':
          valA = (a.fullName ?? a.email).toLowerCase();
          valB = (b.fullName ?? b.email).toLowerCase();
          break;
        case 'status':
          valA = a.isActive ? 1 : 0;
          valB = b.isActive ? 1 : 0;
          break;
        case 'enrolledAt':
          valA = new Date(a.enrolledAt).getTime();
          valB = new Date(b.enrolledAt).getTime();
          break;
      }

      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [students, sortCol, sortDir]);

  if (isLoading) {
    return <OrgTableSkeleton label="Loading roster" columns={canManage ? 4 : 3} />;
  }

  if (students.length === 0) {
    return <EmptyState icon="users" title="No students enrolled yet" />;
  }

  return (
    <div className="w-full max-w-full overflow-x-auto">
      <table className="w-full text-left text-sm border-collapse">
        <thead>
          <tr className="text-xs text-muted">
            <SortableHeader
              column="fullName"
              activeColumn={sortCol}
              direction={sortDir}
              onSort={handleSort}
              className="px-3 py-2 font-medium"
            >
              Student
            </SortableHeader>
            <SortableHeader
              column="status"
              activeColumn={sortCol}
              direction={sortDir}
              onSort={handleSort}
              className="px-3 py-2 font-medium"
            >
              Status
            </SortableHeader>
            <SortableHeader
              column="enrolledAt"
              activeColumn={sortCol}
              direction={sortDir}
              onSort={handleSort}
              className="px-3 py-2 font-medium"
            >
              Enrolled
            </SortableHeader>
            {canManage ? <th className="px-3 py-2 text-right font-medium">Actions</th> : null}
          </tr>
        </thead>
        <tbody className="enter-stagger">
          {sortedStudents.map((student) => (
            <tr key={student.userId} className="hover:bg-(--surface-hover)">
              <td className="px-3 py-2.5">
                <div className="font-medium text-card-foreground">{student.fullName ?? '-'}</div>
                <div className="text-xs text-muted font-mono">{student.email}</div>
              </td>
              <td className="px-3 py-2.5 text-xs font-mono">
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    student.isActive ? 'text-success' : 'text-muted'
                  }`}
                >
                  <Icon name={student.isActive ? 'check-circle' : 'block'} size={16} />
                  {student.isActive ? 'Active' : 'Withdrawn'}
                </span>
              </td>
              <td className="px-3 py-2.5 text-xs text-muted font-mono">
                {new Date(student.enrolledAt).toLocaleDateString()}
              </td>
              {canManage ? (
                <td className="px-3 py-2.5 text-right">
                  <Button variant="danger" size="sm" onClick={() => onWithdraw(student.userId)}>
                    Withdraw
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

export default ClassRosterTable;
