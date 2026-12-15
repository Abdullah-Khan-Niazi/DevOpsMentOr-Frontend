import { useState } from 'react';
import { Button, EmptyState, Select } from '@/shared/components';
import type { ActionStatus } from '@/shared/hooks';
import type { ProfessorDto } from '../types';

interface ProfessorAssignmentSelectorProps {
  professors: ProfessorDto[];
  currentProfessorUserId: number;
  status?: ActionStatus;
  onAssign: (professorUserId: number) => void;
}

/** F3 contract §09 SCR-F3-09: assign a professor to the class (CLS-05). */
export function ProfessorAssignmentSelector({
  professors,
  currentProfessorUserId,
  status = 'idle',
  onAssign,
}: ProfessorAssignmentSelectorProps) {
  const [selected, setSelected] = useState<string>(
    currentProfessorUserId ? String(currentProfessorUserId) : '',
  );

  if (professors.length === 0) {
    return <EmptyState icon="users" title="Invite a professor first" />;
  }

  const handleAssign = () => {
    const id = Number(selected);
    if (!Number.isFinite(id) || id <= 0) return;
    onAssign(id);
  };

  return (
    <div className="space-y-3">
      <Select
        id="professor-select"
        label="Professor"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
        placeholder="Select a professor…"
        options={professors.map((professor) => ({
          value: String(professor.userId),
          label: `${professor.fullName ?? professor.email} (${professor.email})`,
        }))}
      />
      <div className="flex justify-end">
        <Button
          onClick={handleAssign}
          status={status}
          statusLabels={{ loading: 'Assigning…', success: 'Assigned', error: "Couldn't assign" }}
          disabled={!selected}
        >
          Assign professor
        </Button>
      </div>
    </div>
  );
}

export default ProfessorAssignmentSelector;
