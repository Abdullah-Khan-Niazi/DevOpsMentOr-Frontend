import { useState, useRef } from 'react';
import {
  Button,
  Checkbox,
  Drawer,
  Icon,
  InlineAlert,
  Select,
  TabSwitcher,
  Textarea,
  toast,
  type TabSwitcherItem,
} from '@/shared/components';
import { emailIssue } from '@/shared/validation';
import { cn } from '@/shared/utils';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useOrgClasses, useOrgProfessors } from '../hooks';
import { classService, orgService } from '../services';

interface OrgInviteDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultRole?: 'student' | 'professor';
  defaultClassId?: number;
}

type InviteRole = 'student' | 'professor';

const ROLE_ITEMS: ReadonlyArray<TabSwitcherItem<InviteRole>> = [
  { id: 'student', label: 'Student learner', icon: 'users' },
  { id: 'professor', label: 'Faculty or professor', icon: 'professors' },
];

/**
 * Drawer wrapper: the form is mounted only while the drawer is open, so the
 * draft and role/cohort presets are rebuilt from props on every opening
 * without a state-resetting effect.
 */
export function OrgInviteDrawer({
  isOpen,
  onClose,
  onSuccess,
  defaultRole = 'student',
  defaultClassId,
}: OrgInviteDrawerProps) {
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setSession((n) => n + 1);
  }
  return (
    <OrgInviteDrawerForm
      key={session}
      open={isOpen}
      onClose={onClose}
      onSuccess={onSuccess}
      defaultRole={defaultRole}
      defaultClassId={defaultClassId}
    />
  );
}

function OrgInviteDrawerForm({
  open,
  onClose,
  onSuccess,
  defaultRole,
  defaultClassId,
}: Omit<OrgInviteDrawerProps, 'isOpen'> & { open: boolean; defaultRole: InviteRole }) {
  const permissions = useAuthStore((state) => state.user?.permissions ?? []);
  const canInviteProfessors = permissions.includes('org:professors:invite');

  const [role, setRole] = useState<InviteRole>(
    defaultRole === 'professor' && !canInviteProfessors ? 'student' : defaultRole,
  );
  const [selectedCohortId, setSelectedCohortId] = useState<string>(
    defaultClassId ? String(defaultClassId) : '',
  );
  const [assignedCohortIds, setAssignedCohortIds] = useState<number[]>(
    defaultClassId ? [defaultClassId] : [],
  );
  const [emailsInput, setEmailsInput] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [cohortError, setCohortError] = useState<string | null>(null);
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);
  const [csvParsedCount, setCsvParsedCount] = useState<number | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const classesQuery = useOrgClasses();
  // Faculty invitations require the org-level invite permission. Professors
  // can still invite students to their own cohorts, but must never see the
  // faculty option or fetch the professor directory.
  const professorsQuery = useOrgProfessors(canInviteProfessors);
  const cohorts = classesQuery.data?.data ?? [];
  // Cohorts load asynchronously; fall back to the first one until the user
  // chooses explicitly so the required selector is never left empty.
  const resolvedCohortId = selectedCohortId || (cohorts[0] ? String(cohorts[0].classId) : '');

  const dirty = emailsInput.trim() !== '' || csvParsedCount !== null;
  const enteredEmailCount = emailsInput
    .split(/[\n,]+/)
    .map((e) => e.trim())
    .filter(Boolean).length;

  const handleDownloadSampleCsv = () => {
    const content =
      'email,role,fullName\n' +
      'student1@example.com,student,Alice Johnson\n' +
      'student2@example.com,student,Bob Martinez\n' +
      'prof1@example.com,professor,Dr. Mark Vance\n';
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'sample_cohort_invites.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setCsvError(null);
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const parsedEmails: string[] = [];

      for (const line of lines) {
        if (/^email\s*,/i.test(line)) continue;
        const parts = line.split(',');
        const emailCandidate = parts[0]?.trim();
        if (
          emailCandidate &&
          /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(emailCandidate)
        ) {
          parsedEmails.push(emailCandidate.toLowerCase());
        } else {
          const matches = line.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi) || [];
          for (const m of matches) parsedEmails.push(m.toLowerCase());
        }
      }

      const extracted = Array.from(new Set(parsedEmails));
      if (extracted.length === 0) {
        setCsvError(
          `No email addresses found in ${file.name}. Each row needs an address like name@example.com in its first column.`,
        );
        return;
      }

      setEmailsInput((prev) => {
        const existing = prev
          .split(/[\n,]+/)
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean);
        const combined = Array.from(new Set([...existing, ...extracted]));
        return combined.join('\n');
      });

      setCsvParsedCount(extracted.length);
      setEmailError(null);
    } catch {
      setCsvError(`${file.name} could not be read. Save it as a plain UTF-8 CSV and try again.`);
    }
  };

  const toggleCohortAssignment = (cohortId: number) => {
    setAssignedCohortIds((prev) =>
      prev.includes(cohortId) ? prev.filter((id) => id !== cohortId) : [...prev, cohortId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setCohortError(null);
    setFormError(null);

    const tokens = emailsInput
      .split(/[\n,]+/)
      .map((e) => e.trim())
      .filter(Boolean);
    const issues = tokens
      .map((token) => ({ token, issue: emailIssue(token) }))
      .filter((entry): entry is { token: string; issue: string } => entry.issue !== null);
    const emails = tokens
      .filter((token) => emailIssue(token) === null)
      .map((token) => token.toLowerCase());

    let hasError = false;
    if (tokens.length === 0) {
      setEmailError('Enter at least one email address, or upload a CSV file.');
      hasError = true;
    } else if (issues.length > 0) {
      const shown = issues
        .slice(0, 3)
        .map((entry) => `"${entry.token}": ${entry.issue}`)
        .join('. ');
      const more = issues.length > 3 ? ` and ${issues.length - 3} more` : '';
      setEmailError(`${shown}${more}. Fix ${issues.length === 1 ? 'it' : 'them'} to send.`);
      hasError = true;
    }

    if (role === 'professor' && !canInviteProfessors) {
      setFormError('Your account cannot invite faculty members. Switch to Student learner.');
      hasError = true;
    }

    if (role === 'student' && !resolvedCohortId) {
      setCohortError('Choose the cohort these students join.');
      hasError = true;
    }

    if (hasError) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (role === 'professor') {
        let successCount = 0;
        let failCount = 0;
        for (const email of emails) {
          try {
            await orgService.inviteProfessor({ email });
            successCount++;

            // If cohorts were selected to assign this professor to:
            // Check if professor already exists in organization professors list
            const existingProf = professorsQuery.query.data?.find(
              (p) => p.email.toLowerCase() === email.toLowerCase(),
            );
            if (existingProf && assignedCohortIds.length > 0) {
              for (const cId of assignedCohortIds) {
                try {
                  await classService.assignProfessor(cId, existingProf.userId);
                } catch {
                  // Silently continue if already assigned
                }
              }
            }
          } catch {
            failCount++;
          }
        }
        void professorsQuery.query.refetch();
        void classesQuery.refetch();

        if (failCount === 0) {
          toast.success(
            `Dispatched ${successCount} professor invitation(s)${
              assignedCohortIds.length > 0
                ? ` with ${assignedCohortIds.length} cohort(s) assigned`
                : ''
            }.`,
          );
        } else {
          toast.info(
            `Dispatched ${successCount} professor invitation(s); ${failCount} failed or were duplicates.`,
          );
        }
      } else {
        const res = await classService.inviteStudents(Number(resolvedCohortId), { emails });
        const invitedCount = res.invited?.length ?? 0;
        const skippedCount = res.skipped?.length ?? 0;
        if (skippedCount > 0) {
          toast.info(
            `Invited ${invitedCount} student(s); skipped ${skippedCount} (already enrolled or pending).`,
          );
        } else {
          toast.success(`Dispatched ${invitedCount} student invitation(s) to cohort.`);
        }
        void classesQuery.refetch();
      }

      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      setFormError(
        `Nothing was sent. ${message || 'The server did not accept the invitations.'} Check the list and send again.`,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={role === 'professor' ? 'Invite a professor' : 'Invite students'}
      dirty={dirty}
      busy={isSubmitting}
      footer={(requestClose) => (
        <>
          <Button variant="secondary" onClick={requestClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="org-invite-form"
            isLoading={isSubmitting}
            disabled={role === 'student' && !resolvedCohortId}
          >
            Send invitation
          </Button>
        </>
      )}
    >
      <form id="org-invite-form" onSubmit={handleSubmit} className="space-y-4">
        {formError ? <InlineAlert tone="error">{formError}</InlineAlert> : null}
        {/* Role selection (strictly student or professor, never admin) */}
        {canInviteProfessors ? (
          <TabSwitcher
            ariaLabel="Member role"
            items={ROLE_ITEMS}
            value={role}
            onChange={setRole}
            className="w-full"
          />
        ) : null}

        {/* Cohort picker for students */}
        {role === 'student' &&
          (cohorts.length === 0 ? (
            <p className="rounded-md border border-border p-3 text-xs text-muted">
              No cohorts provisioned yet. Create a cohort first.
            </p>
          ) : (
            <Select
              id="target-cohort-select"
              label="Target cohort"
              required
              placeholder="Select a cohort…"
              value={resolvedCohortId}
              error={cohortError ?? undefined}
              options={cohorts.map((c) => ({
                value: String(c.classId),
                label: `${c.className} (${c.studentCount} / ${c.maxStudents} enrolled)`,
              }))}
              onChange={(e) => {
                setSelectedCohortId(e.target.value);
                if (cohortError) setCohortError(null);
              }}
            />
          ))}

        {/* Multi-cohort assignment for professors */}
        {role === 'professor' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span id="assign-cohorts-label" className="input-label">
                Assign to cohorts
              </span>
              <span className="text-xs text-muted">{assignedCohortIds.length} selected</span>
            </div>
            {cohorts.length === 0 ? (
              <p className="rounded-md border border-border p-3 text-xs text-muted">
                No cohorts provisioned yet.
              </p>
            ) : (
              <div
                role="group"
                aria-labelledby="assign-cohorts-label"
                className="max-h-36 overflow-y-auto rounded-md border border-border/80 bg-surface/30 p-1"
              >
                {cohorts.map((c) => (
                  <Checkbox
                    key={c.classId}
                    className="w-full p-1.5"
                    checked={assignedCohortIds.includes(c.classId)}
                    onChange={() => toggleCohortAssignment(c.classId)}
                    label={
                      <>
                        <span className="font-medium text-card-foreground">{c.className}</span>{' '}
                        <span className="text-xs text-muted">
                          ({c.studentCount}/{c.maxStudents} enrolled)
                        </span>
                      </>
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Email addresses */}
        <div className="space-y-1">
          <Textarea
            id="invite-emails-area"
            label="Email addresses"
            required
            mono
            rows={role === 'professor' ? 3 : 4}
            placeholder={
              role === 'professor'
                ? 'professor@example.com'
                : 'alice@university.edu\nbob@university.edu'
            }
            value={emailsInput}
            error={emailError ?? undefined}
            onChange={(e) => {
              setEmailsInput(e.target.value);
              if (emailError) setEmailError(null);
            }}
          />
          <p className="text-xs text-muted">{enteredEmailCount} entered</p>
        </div>

        {/* CSV drop zone */}
        <div className="space-y-2">
          <span className="input-label">Or batch import via CSV</span>
          <div
            role="button"
            tabIndex={0}
            data-dragging={isDraggingCsv || undefined}
            className={cn(
              'state-layer cursor-pointer rounded-md border-2 border-dashed p-3.5 text-center',
              isDraggingCsv ? 'border-brand-600 bg-brand-50/10' : 'border-border/80 bg-surface/40',
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingCsv(true);
            }}
            onDragLeave={() => setIsDraggingCsv(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingCsv(false);
              void handleCsvFile(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            <input
              type="file"
              ref={fileInputRef}
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleCsvFile(e.target.files)}
            />
            <div className="space-y-1">
              <p className="text-xs font-medium text-card-foreground">
                Click to upload or drag &amp; drop a CSV file
              </p>
              <p className="font-mono text-xs text-muted">Format: email, role, fullName</p>
              {csvError ? (
                <p role="alert" className="text-xs font-medium text-error">
                  {csvError}
                </p>
              ) : null}
              {csvParsedCount !== null && (
                <p className="mt-1 flex items-center justify-center gap-1 text-xs font-semibold text-brand-600">
                  <Icon name="check" size={14} className="shrink-0" />
                  {csvParsedCount} email(s) loaded from CSV
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={handleDownloadSampleCsv}>
              Download sample CSV
            </Button>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
