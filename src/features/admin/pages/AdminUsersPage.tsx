import { useState, useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Button,
  DataToolbar,
  Drawer,
  ErrorState,
  Icon,
  InlineAlert,
  PageHeader,
  Pagination,
  RadioGroup,
  SearchInput,
  Select,
  Textarea,
  toast,
} from '@/shared/components';
import { mutationStatus } from '@/shared/hooks';
import { apiClient } from '@/shared/services';
import { formatDisplayName } from '@/shared/utils';
import { useAdminUsers } from '../hooks';
import { useAdminOrganizations } from '../organizations/hooks';
import { adminService } from '../services';
import { AdminUserTable } from '../components/AdminUserTable';
import { AdminUsersSkeleton } from './AdminUsersSkeleton';

const PAGE_SIZE = 25;

type StatusFilter = 'active' | 'inactive' | 'deleted' | 'banned' | 'all';

interface AppliedFilters {
  page: number;
  search: string;
  role: string;
  status: StatusFilter;
  organizationId?: number;
  country?: string;
}

interface CountryCatalogItem {
  countryId: number;
  countryCode: string;
  countryName: string;
}

export function AdminUsersPage() {
  const [draft, setDraft] = useState('');
  const [filters, setFilters] = useState<AppliedFilters>({
    page: 1,
    search: '',
    role: '',
    status: 'active',
    organizationId: undefined,
    country: undefined,
  });

  // Slide drawer state for user invitations
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteType, setInviteType] = useState<'individual_learner' | 'organization'>(
    'individual_learner',
  );
  const [inviteOrgId, setInviteOrgId] = useState<number | undefined>(undefined);
  const [inviteRole, setInviteRole] = useState<
    'individual_learner' | 'org_admin' | 'professor' | 'org_student'
  >('individual_learner');
  const [inviteEmails, setInviteEmails] = useState('');
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);
  const [csvParsedCount, setCsvParsedCount] = useState<number | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [inviteEmailError, setInviteEmailError] = useState<string | null>(null);
  const [inviteOrgError, setInviteOrgError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDownloadSampleCsv = () => {
    const content =
      'email,role,fullName\n' +
      'student1@example.com,student,Alice Johnson\n' +
      'student2@example.com,student,Bob Martinez\n' +
      'prof1@example.com,professor,Dr. Mark Vance\n' +
      'admin1@example.com,admin,Elena Rostova\n';
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'sample_user_invites.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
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
        setCsvParsedCount(null);
        setCsvError(
          `${file.name} has no email addresses. Put one email per line, or the email in the first column.`,
        );
        return;
      }
      setCsvError(null);
      setInviteEmails((prev) => {
        const existing = prev
          .split(/[\n,]+/)
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean);
        const combined = Array.from(new Set([...existing, ...extracted]));
        return combined.join('\n');
      });
      setCsvParsedCount(extracted.length);
    } catch {
      setCsvParsedCount(null);
      setCsvError(
        `${file.name} could not be read. Save it as a plain CSV or text file and try again.`,
      );
    }
  };

  // Fetch organizations for filter dropdown and invite modal
  const { data: orgsData } = useAdminOrganizations({ page: 1, pageSize: 100 });

  // Fetch countries catalog for filter dropdown
  const [countries, setCountries] = useState<CountryCatalogItem[]>([]);
  useEffect(() => {
    apiClient
      .get<{ data: CountryCatalogItem[] }>('/countries')
      .then((res) => {
        if (res.data?.data) {
          setCountries(res.data.data);
        }
      })
      .catch(() => undefined);
  }, []);

  const queryParams = {
    page: filters.page,
    pageSize: PAGE_SIZE,
    search: filters.search || undefined,
    role: filters.role || undefined,
    organizationId: filters.organizationId,
    country: filters.country || undefined,
    isActive:
      filters.status === 'active'
        ? ('true' as const)
        : filters.status === 'inactive'
          ? ('false' as const)
          : undefined,
    isBanned:
      filters.status === 'banned'
        ? ('true' as const)
        : filters.status === 'active'
          ? ('false' as const)
          : undefined,
    isDeleted:
      filters.status === 'deleted'
        ? ('true' as const)
        : filters.status === 'all'
          ? undefined
          : ('false' as const),
  };

  const { data, isLoading, isError, error, refetch, isRefetching } = useAdminUsers(queryParams);

  const inviteMutation = useMutation({
    mutationFn: (payload: {
      emails: string[];
      type: 'individual_learner' | 'organization';
      organizationId?: number;
      role: 'individual_learner' | 'org_admin' | 'professor' | 'org_student';
    }) => adminService.inviteUsers(payload),
    onSuccess: (res) => {
      if (res.failed > 0) {
        const first = res.failures?.[0];
        toast.error(
          `${res.sent} invitation(s) sent, ${res.failed} failed${first ? ` (${first.email}: ${first.reason})` : ''}.`,
        );
        // Keep only the addresses that still need a send.
        setInviteEmails((res.failures ?? []).map((f) => f.email).join('\n'));
        void refetch();
        return;
      }
      toast.success(`Sent ${res.sent} invitation(s).`);
      setIsInviteOpen(false);
      setInviteEmails('');
      void refetch();
    },
    onError: (err: { message?: string }) => {
      toast.error(err.message ?? 'Failed to send invitations.');
    },
  });

  const handleSendInvites = () => {
    const rawList = inviteEmails
      .split(/[\n,]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.length > 0 && e.includes('@'));

    let hasError = false;

    if (rawList.length === 0) {
      setInviteEmailError('Please enter at least one valid email address.');
      hasError = true;
    } else {
      setInviteEmailError(null);
    }

    if (inviteType === 'organization' && !inviteOrgId) {
      setInviteOrgError('Please select an organization for this invite.');
      hasError = true;
    } else {
      setInviteOrgError(null);
    }

    if (hasError) {
      return;
    }

    inviteMutation.mutate({
      emails: rawList,
      type: inviteType,
      organizationId: inviteType === 'organization' ? inviteOrgId : undefined,
      role: inviteType === 'individual_learner' ? 'individual_learner' : inviteRole,
    });
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = draft.trim();
      if (trimmed !== filters.search && (trimmed.length === 0 || trimmed.length >= 2)) {
        setFilters((prev) => ({ ...prev, search: trimmed, page: 1 }));
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [draft, filters.search]);

  const applyFilters = (next: Partial<AppliedFilters> & { page?: number }) => {
    const candidate = { ...filters, ...next };
    setFilters(candidate);
  };

  const resetFilters = () => {
    setDraft('');
    setFilters({
      page: 1,
      search: '',
      role: '',
      status: 'active',
      organizationId: undefined,
      country: undefined,
    });
  };

  const closeInvite = () => {
    setIsInviteOpen(false);
    setInviteEmailError(null);
    setInviteOrgError(null);
  };

  const pristineFilters =
    draft === '' &&
    filters.page === 1 &&
    !filters.search &&
    !filters.role &&
    !filters.organizationId &&
    !filters.country &&
    filters.status === 'active';

  if (isLoading && pristineFilters) return <AdminUsersSkeleton />;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <PageHeader
        title="Users"
        actions={
          <Button
            variant="primary"
            size="sm"
            iconName="group-add"
            onClick={() => setIsInviteOpen(true)}
          >
            Invite users
          </Button>
        }
      />

      <div className="flex flex-col gap-4">
        <DataToolbar>
          <SearchInput
            id="admin-search"
            size="sm"
            className="min-w-0 flex-1 basis-56"
            label="Search name, username, email"
            value={draft}
            onValueChange={setDraft}
          />

          <Select
            id="admin-role"
            aria-label="Role"
            size="sm"
            inline
            value={filters.role}
            onChange={(e) => applyFilters({ role: e.target.value, page: 1 })}
            options={[
              { value: '', label: 'All roles' },
              { value: 'individual_learner', label: 'Learner' },
              { value: 'org_admin', label: 'Org admin' },
              { value: 'professor', label: 'Professor' },
              { value: 'org_student', label: 'Student' },
              { value: 'platform_admin', label: 'Platform admin' },
            ]}
          />

          <Select
            id="admin-org"
            aria-label="Organization"
            size="sm"
            inline
            value={filters.organizationId ?? ''}
            onChange={(e) =>
              applyFilters({
                organizationId: e.target.value ? Number(e.target.value) : undefined,
                page: 1,
              })
            }
            options={[
              { value: '', label: 'All organizations' },
              ...(orgsData?.data ?? []).map((org) => ({
                value: String(org.organizationId),
                label: formatDisplayName(org.name),
              })),
            ]}
          />

          <Select
            id="admin-country"
            aria-label="Country"
            size="sm"
            inline
            value={filters.country ?? ''}
            onChange={(e) =>
              applyFilters({
                country: e.target.value || undefined,
                page: 1,
              })
            }
            options={[
              { value: '', label: 'All countries' },
              ...countries.map((c) => ({ value: c.countryCode, label: c.countryName })),
            ]}
          />

          <Select
            id="admin-status"
            aria-label="Status"
            size="sm"
            inline
            value={filters.status}
            onChange={(e) => applyFilters({ status: e.target.value as StatusFilter, page: 1 })}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'deleted', label: 'Soft-deleted' },
              { value: 'banned', label: 'Banned' },
              { value: 'all', label: 'All statuses' },
            ]}
          />

          {(filters.search ||
            filters.role ||
            filters.organizationId ||
            filters.country ||
            filters.status !== 'active') && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset
            </Button>
          )}
        </DataToolbar>

        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        ) : (
          <>
            <AdminUserTable users={data?.data ?? []} isLoading={isLoading} />
            {data ? (
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                totalPages={data.totalPages}
                onPageChange={(page) => applyFilters({ page })}
              />
            ) : null}
          </>
        )}
      </div>

      <Drawer
        open={isInviteOpen}
        onClose={closeInvite}
        title="Invite users"
        size="md"
        dirty={inviteEmails.trim().length > 0}
        busy={inviteMutation.isPending}
        footer={(requestClose) => (
          <>
            <Button variant="secondary" onClick={requestClose} disabled={inviteMutation.isPending}>
              Cancel
            </Button>
            <Button
              onClick={handleSendInvites}
              status={mutationStatus(inviteMutation)}
              statusLabels={{
                loading: 'Sending…',
                success: 'Sent',
                error: "Couldn't send",
              }}
            >
              Send invitations
            </Button>
          </>
        )}
      >
        <div className="space-y-4">
          <RadioGroup<'individual_learner' | 'organization'>
            label="Learner type"
            direction="row"
            value={inviteType}
            onChange={(next) => {
              if (next === 'individual_learner') {
                setInviteType('individual_learner');
                setInviteRole('individual_learner');
                setInviteOrgError(null);
              } else {
                setInviteType('organization');
                setInviteRole('org_student');
              }
            }}
            options={[
              { value: 'individual_learner', label: 'Individual learner' },
              { value: 'organization', label: 'Organization member' },
            ]}
          />

          {inviteType === 'organization' && (
            <>
              <Select
                id="invite-org-select"
                label="Organization"
                placeholder="Select an organization"
                error={inviteOrgError ?? undefined}
                value={inviteOrgId ?? ''}
                onChange={(e) => {
                  setInviteOrgId(e.target.value ? Number(e.target.value) : undefined);
                  if (inviteOrgError) setInviteOrgError(null);
                }}
                options={(orgsData?.data ?? []).map((org) => ({
                  value: String(org.organizationId),
                  label: formatDisplayName(org.name),
                }))}
              />

              <Select
                id="invite-role-select"
                label="Assigned role"
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as 'org_student' | 'org_admin' | 'professor')
                }
                options={[
                  { value: 'org_student', label: 'Student (org_student)' },
                  { value: 'professor', label: 'Professor (professor)' },
                  { value: 'org_admin', label: 'Organization admin (org_admin)' },
                ]}
              />
            </>
          )}

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-3">
              <span className="input-label">Import from CSV file</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                iconName="download"
                onClick={handleDownloadSampleCsv}
              >
                Download sample CSV
              </Button>
            </div>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingCsv(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDraggingCsv(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingCsv(false);
                void handleCsvFile(e.dataTransfer.files);
              }}
              data-dragging={isDraggingCsv || undefined}
              className="state-layer flex cursor-pointer flex-col items-center gap-1 rounded-md bg-surface/50 p-3 text-center [transition:background-color_var(--motion-color),border-color_var(--motion-color)] focus-within:[box-shadow:var(--focus-ring)] data-[dragging]:bg-brand-50/20"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => void handleCsvFile(e.target.files)}
              />
              <span className="flex items-center gap-1.5 text-xs font-medium text-card-foreground">
                <Icon name="upload" size={16} />
                Drag and drop a CSV file here, or{' '}
                <span className="text-brand-600 underline">browse</span>
              </span>
              <span className="text-xs text-muted">
                Accepts one email per line, or a CSV with the email in the first column. Other
                columns are ignored.
              </span>
              {csvError ? <InlineAlert tone="error">{csvError}</InlineAlert> : null}
              {csvParsedCount !== null && (
                <span className="text-xs font-semibold text-card-foreground">
                  Imported {csvParsedCount} email(s) from CSV
                </span>
              )}
            </label>
          </div>

          <Textarea
            id="invite-emails-area"
            label="Email addresses"
            mono
            rows={4}
            placeholder={'student1@example.com\nstudent2@example.com, student3@example.com'}
            error={inviteEmailError ?? undefined}
            value={inviteEmails}
            onChange={(e) => {
              setInviteEmails(e.target.value);
              if (inviteEmailError) setInviteEmailError(null);
            }}
          />
        </div>
      </Drawer>
    </div>
  );
}

export default AdminUsersPage;
