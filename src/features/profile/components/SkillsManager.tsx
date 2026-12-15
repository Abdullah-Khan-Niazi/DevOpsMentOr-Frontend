import { useMemo, useState } from 'react';
import {
  Button,
  EmptyState,
  IconButton,
  Input,
  InlineAlert,
  Select,
  toast,
  type ButtonStatus,
} from '@/shared/components';

import { asApiError, describeAuthFailure } from '@/shared/utils';
import { useMySkills, useSkillsCatalog } from '../hooks';
import type { SkillCategory, UserSkill } from '../types';

const PROFICIENCY_OPTIONS = ['beginner', 'intermediate', 'advanced', 'expert'] as const;

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  offensive: 'Offensive security',
  defensive: 'Defensive security',
  forensics: 'Forensics',
  networking: 'Networking',
  web: 'Web',
  mobile: 'Mobile',
  cloud: 'Cloud',
  ai_ml: 'AI/ML',
  governance: 'Governance & compliance',
  automation: 'Automation',
};

/** 'ai_ml' / 'data_ops' -> 'Ai ml' for categories without a curated label. */
function humanize(value: string): string {
  const text = value.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Years of experience: a whole number from 0 to 60. */
function yearsIssue(raw: string): string | null {
  const value = raw.trim();
  if (value === '') return 'Enter the years of experience, from 0 to 60';
  const years = Number(value);
  if (!Number.isInteger(years)) return 'Enter a whole number of years, like 2';
  if (years < 0) return 'Enter 0 or more years';
  if (years > 60) return 'Enter 60 years or fewer';
  return null;
}

export function SkillsManager() {
  const { list, addSkill, removeSkill } = useMySkills();
  const { data: catalog } = useSkillsCatalog();

  const [selectedSkillId, setSelectedSkillId] = useState('');
  const [proficiency, setProficiency] = useState<string>('beginner');
  const [years, setYears] = useState('0');
  const [skillError, setSkillError] = useState<string | null>(null);
  const [addStatus, setAddStatus] = useState<ButtonStatus>('idle');
  const [addFailure, setAddFailure] = useState<string | null>(null);
  const [removeFailure, setRemoveFailure] = useState<string | null>(null);

  const mySkillIds = useMemo(() => new Set((list.data ?? []).map((s) => s.skillId)), [list.data]);
  const available = useMemo(
    () => (catalog ?? []).filter((s) => !mySkillIds.has(s.skillId)),
    [catalog, mySkillIds],
  );

  const grouped = useMemo(() => {
    const groups = new Map<SkillCategory, UserSkill[]>();
    for (const skill of list.data ?? []) {
      const arr = groups.get(skill.category) ?? [];
      arr.push(skill);
      groups.set(skill.category, arr);
    }
    return [...groups.entries()];
  }, [list.data]);

  const yearsError = yearsIssue(years);
  const catalogLoaded = catalog !== undefined;
  const allAdded = catalogLoaded && available.length === 0 && (catalog?.length ?? 0) > 0;

  const handleAdd = () => {
    const skillId = Number(selectedSkillId);
    if (!skillId) {
      setSkillError('Choose a skill from the list before adding it.');
      return;
    }
    if (yearsError) return;
    setSkillError(null);
    setAddFailure(null);
    setAddStatus('loading');
    addSkill.mutate(
      { skillId, proficiencyLevel: proficiency, yearsExperience: Number(years) },
      {
        onSuccess: () => {
          setAddStatus('success');
          setSelectedSkillId('');
          setProficiency('beginner');
          setYears('0');
        },
        onError: (error) => {
          setAddStatus('error');
          setAddFailure(describeAuthFailure(asApiError(error), 'add this skill'));
        },
      },
    );
  };

  const handleRemove = (skill: UserSkill) => {
    setRemoveFailure(null);
    removeSkill.mutate(skill.skillId, {
      onSuccess: () =>
        toast.success(`${skill.skillName} removed from your profile`, {
          action: {
            label: 'Undo',
            onClick: () =>
              addSkill.mutate(
                {
                  skillId: skill.skillId,
                  proficiencyLevel: skill.proficiencyLevel,
                  yearsExperience: skill.yearsExperience,
                },
                { onError: (error) => toast.error(error.message) },
              ),
          },
        }),
      onError: (error) => {
        setRemoveFailure(describeAuthFailure(asApiError(error), `remove ${skill.skillName}`));
      },
    });
  };

  return (
    <div className="space-y-4">
      {addFailure ? (
        <InlineAlert tone="error" title="Skill not added">
          {addFailure}
        </InlineAlert>
      ) : null}
      {removeFailure ? (
        <InlineAlert tone="error" title="Skill not removed">
          {removeFailure}
        </InlineAlert>
      ) : null}

      <div className="grid gap-3 md:grid-cols-[1fr_160px_120px_auto]">
        <Select
          id="skill-select"
          label="Skill"
          placeholder="Choose a skill"
          value={selectedSkillId}
          error={skillError ?? undefined}
          onChange={(e) => {
            setSelectedSkillId(e.target.value);
            setSkillError(null);
          }}
          options={available.map((s) => ({
            value: String(s.skillId),
            label: `${s.skillName} (${CATEGORY_LABELS[s.category] ?? humanize(s.category)})`,
          }))}
        />

        <Select
          id="skill-proficiency"
          label="Proficiency"
          value={proficiency}
          onChange={(e) => setProficiency(e.target.value)}
          options={PROFICIENCY_OPTIONS.map((level) => ({
            value: level,
            label: level.charAt(0).toUpperCase() + level.slice(1),
          }))}
        />

        <Input
          id="skill-years"
          label="Years"
          type="number"
          min={0}
          max={60}
          value={years}
          error={yearsError ?? undefined}
          validate={yearsIssue}
          onChange={(e) => setYears(e.target.value)}
        />

        <div className="flex items-end">
          <Button
            type="button"
            onClick={handleAdd}
            status={addStatus}
            statusLabels={{ loading: 'Adding…', success: 'Added', error: "Couldn't add" }}
            onStatusSettled={() => setAddStatus('idle')}
            disabled={allAdded}
          >
            Add skill
          </Button>
        </div>
      </div>

      {allAdded ? (
        <p className="text-sm text-muted">All catalog skills are on your profile.</p>
      ) : null}

      {grouped.length === 0 ? (
        <EmptyState title="No skills added yet." icon="award" className="py-6" />
      ) : (
        <div className="space-y-3">
          {grouped.map(([category, skills]) => (
            <div key={category}>
              <h4 className="mb-2 text-sm font-semibold text-card-foreground">
                {CATEGORY_LABELS[category] ?? humanize(category)}
              </h4>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {skills.map((skill) => (
                  <span
                    key={skill.skillId}
                    className="inline-flex items-center gap-2 text-sm font-medium text-card-foreground"
                  >
                    {skill.skillName}
                    <span className="text-xs text-muted">{skill.proficiencyLevel}</span>
                    {skill.yearsExperience > 0 ? (
                      <span className="text-xs tabular-nums text-muted">
                        {skill.yearsExperience}y
                      </span>
                    ) : null}
                    <IconButton
                      icon="x-circle"
                      label={
                        removeSkill.isPending && removeSkill.variables === skill.skillId
                          ? `Removing ${skill.skillName}…`
                          : `Remove ${skill.skillName}`
                      }
                      size="sm"
                      tone="danger"
                      onClick={() => handleRemove(skill)}
                      isLoading={removeSkill.isPending && removeSkill.variables === skill.skillId}
                      aria-busy={removeSkill.isPending && removeSkill.variables === skill.skillId}
                    />
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default SkillsManager;
