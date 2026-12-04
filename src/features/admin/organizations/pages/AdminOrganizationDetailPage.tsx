import { useState, useRef } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  type ButtonStatus,
  Card,
  ConfirmDialog,
  DetailFormSkeleton,
  Drawer,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  InlineAlert,
  PageHeader,
  Pagination,
  ProgressBar,
  Select,
  TabPanel,
  TabSwitcher,
  type TabSwitcherItem,
  Textarea,
  toast,
} from '@/shared/components';
import { useUrlState } from '@/shared/hooks';
import type { OrgAdminDetailDto } from '@/features/org/types';
import { useAdminOrganizationDetail } from '../hooks';
import type { UpdateOrgPayload } from '../hooks';
import { adminOrgService } from '../services';
import { adminService } from '../../services';
import { useAdminUsers } from '../../hooks';
import type { AdminUserListItem } from '../../types';
import { ROUTES } from '@/shared/constants';
import { getErrorMessage } from '@/shared/services/apiError';
import './admin-organizations.css';

interface FormHelpers {
  onSuccess: () => void;
  onError: (error: { message?: string }) => void;
}

interface OrgDetailFormProps {
  org: OrgAdminDetailDto;
  onSave: (payload: UpdateOrgPayload, helpers: FormHelpers) => void;
  onAssign: (userId: number, helpers: FormHelpers) => void;
  onDelete: (helpers: FormHelpers) => void;
  savePending: boolean;
  assignPending: boolean;
  deletePending: boolean;
}

const TAB_IDS = ['details', 'leadership', 'cohorts', 'analytics'] as const;
type OrgDetailTab = (typeof TAB_IDS)[number];

const TABS: ReadonlyArray<TabSwitcherItem<OrgDetailTab>> = [
  { id: 'details', label: 'Organization details', icon: 'organization' },
  { id: 'leadership', label: 'Leadership and admins', icon: 'shield' },
  { id: 'cohorts', label: 'Workspaces and classes', icon: 'classes' },
  { id: 'analytics', label: 'Organization analytics', icon: 'chart' },
];

type AdminMode = 'search' | 'email';

const ADMIN_MODE_TABS: ReadonlyArray<TabSwitcherItem<AdminMode>> = [
  { id: 'search', label: 'Select registered user', icon: 'search' },
  { id: 'email', label: 'Invite via email', icon: 'email' },
];

/** F3 contract §09 SCR-F3-02: editable org detail + admin assignment (ORG-03/04/05). */
export function OrgDetailForm({
  org,
  onSave,
  onAssign,
  onDelete,
  savePending,
  assignPending,
  deletePending,
}: OrgDetailFormProps) {
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const locationState = location.state as
    | {
        activeTab?: string;
        selectedClassId?: number;
      }
    | undefined;

  const fallbackTab = TAB_IDS.find((tab) => tab === locationState?.activeTab) ?? 'details';
  const initialClassId = searchParams.get('classId')
    ? Number(searchParams.get('classId'))
    : (locationState?.selectedClassId ?? null);

  const [activeTab, setActiveTab] = useUrlState<OrgDetailTab>('tab', TAB_IDS, fallbackTab);
  const [selectedClassId, setSelectedClassIdState] = useState<number | null>(initialClassId);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [inviteEmailError, setInviteEmailError] = useState<string | undefined>(undefined);

  const setSelectedClassId = (clsId: number | null) => {
    setSelectedClassIdState(clsId);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (clsId !== null) {
          next.set('classId', String(clsId));
          next.set('tab', 'cohorts');
        } else {
          next.delete('classId');
        }
        return next;
      },
      { replace: true },
    );
  };

  const [name, setName] = useState(org.name);
  const [description, setDescription] = useState(org.description ?? '');
  const [website, setWebsite] = useState(org.website ?? '');
  const [industry, setIndustry] = useState(org.industry ?? '');
  const [billingEmail, setBillingEmail] = useState(org.billingEmail ?? '');

  // Admin selector state
  const [adminMode, setAdminMode] = useState<AdminMode>('search');
  const [userSearch, setUserSearch] = useState('');
  const [adminUserPage, setAdminUserPage] = useState(1);
  const ADMIN_USERS_PAGE_SIZE = 8;
  const [selectedUser, setSelectedUser] = useState<AdminUserListItem | null>(null);
  const [inviteEmailInput, setInviteEmailInput] = useState('');
  const [pendingInviteSentTo, setPendingInviteSentTo] = useState<string | null>(null);
  const [adminActionError, setAdminActionError] = useState<string | null>(null);
  const [inviteStatus, setInviteStatus] = useState<ButtonStatus>('idle');
  const [assignStatus, setAssignStatus] = useState<ButtonStatus>('idle');
  const [drawerEmailsError, setDrawerEmailsError] = useState<string | undefined>();
  const [drawerCsvError, setDrawerCsvError] = useState<string | null>(null);
  const [drawerInviteError, setDrawerInviteError] = useState<string | null>(null);

  // Org user invite drawer state
  const [isInviteDrawerOpen, setIsInviteDrawerOpen] = useState(false);
  const [drawerRole, setDrawerRole] = useState<'org_student' | 'professor' | 'org_admin'>(
    'org_student',
  );
  const [drawerEmails, setDrawerEmails] = useState('');
  const [isDrawerDraggingCsv, setIsDrawerDraggingCsv] = useState(false);
  const [drawerCsvParsedCount, setDrawerCsvParsedCount] = useState<number | null>(null);
  const drawerFileInputRef = useRef<HTMLInputElement>(null);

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
    link.setAttribute('download', `sample_${org.slug}_members.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDrawerCsvFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setDrawerCsvError(null);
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
        setDrawerCsvParsedCount(null);
        setDrawerCsvError(
          `No valid email addresses were found in ${file.name}. Check that the first column holds emails.`,
        );
        return;
      }
      setDrawerEmails((prev) => {
        const existing = prev
          .split(/[\n,]+/)
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean);
        const combined = Array.from(new Set([...existing, ...extracted]));
        return combined.join('\n');
      });
      setDrawerCsvError(null);
      setDrawerEmailsError(undefined);
      setDrawerCsvParsedCount(extracted.length);
    } catch {
      setDrawerCsvParsedCount(null);
      setDrawerCsvError(`${file.name} could not be read. Choose a valid CSV file.`);
    }
  };

  const usersQuery = useAdminUsers(
    {
      page: adminUserPage,
      pageSize: ADMIN_USERS_PAGE_SIZE,
      search: userSearch.trim() || undefined,
      isActive: 'true',
    },
    activeTab === 'leadership',
  );

  // Fetch classes for this org
  const classesQuery = useQuery({
    queryKey: ['admin', 'org', org.organizationId, 'classes'],
    queryFn: () => adminOrgService.listClasses(org.organizationId),
    enabled: activeTab === 'cohorts',
  });

  // Fetch selected class cohort detail
  const classDetailQuery = useQuery({
    queryKey: ['admin', 'org', org.organizationId, 'class', selectedClassId],
    queryFn: () => adminOrgService.getClassDetail(org.organizationId, selectedClassId!),
    enabled: activeTab === 'cohorts' && selectedClassId !== null,
  });

  // Fetch analytics for this org
  const analyticsQuery = useQuery({
    queryKey: ['admin', 'org', org.organizationId, 'analytics'],
    queryFn: () => adminOrgService.getOrgAnalytics(org.organizationId),
    enabled: activeTab === 'analytics',
  });

  // Admin invitation mutation
  const inviteAdminMutation = useMutation({
    mutationFn: (target: string | number) =>
      adminOrgService.inviteOrgAdmin(org.organizationId, target),
    onSuccess: (data) => {
      setInviteStatus('success');
      setAdminActionError(null);
      setPendingInviteSentTo(data.email);
      setSelectedUser(null);
      setInviteEmailInput('');
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'org', String(org.organizationId)],
      });
    },
    onError: (err: { message?: string }) => {
      setInviteStatus('error');
      setAdminActionError(err.message ?? 'The admin invitation was not sent. Try again.');
    },
  });

  // Member invite mutation
  const inviteMembersMutation = useMutation({
    mutationFn: (payload: { emails: string[]; role: 'org_student' | 'professor' | 'org_admin' }) =>
      adminService.inviteUsers({
        emails: payload.emails,
        type: 'organization',
        organizationId: org.organizationId,
        role: payload.role,
      }),
    onSuccess: (res) => {
      toast.success(`${res.sent} member invitation(s) sent.`);
      setDrawerInviteError(null);
      setIsInviteDrawerOpen(false);
      setDrawerEmails('');
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'org', org.organizationId, 'analytics'],
      });
    },
    onError: (err: { message?: string }) => {
      setDrawerInviteError(err.message ?? 'The invitations were not sent. Try again.');
    },
  });

  const handleSendDrawerInvites = () => {
    const list = drawerEmails
      .split(/[\n,]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.length > 0 && e.includes('@'));

    if (list.length === 0) {
      setDrawerEmailsError('Enter at least one email address with an "@", like student@acme.edu');
      return;
    }
    setDrawerEmailsError(undefined);
    setDrawerInviteError(null);

    inviteMembersMutation.mutate({ emails: list, role: drawerRole });
  };

  const saveDetails = () => {
    if (!name.trim()) {
      setNameError('Enter an organization name, like Acme University');
      return;
    }
    setNameError(undefined);
    setSaveError(null);
    onSave(
      {
        name: name.trim(),
        description: description.trim() || null,
        website: website.trim() || null,
        industry: industry.trim() || null,
        billingEmail: billingEmail.trim() || null,
      },
      {
        onSuccess: () => setSaveStatus('success'),
        onError: (error) => {
          setSaveStatus('error');
          setSaveError(getErrorMessage(error, 'The organization was not saved. Try again.'));
        },
      },
    );
  };

  const handleSendAdminInvite = () => {
    if (adminMode === 'search') {
      if (!selectedUser) {
        setAdminActionError('Select a user from the list to send an invitation.');
        return;
      }
      setAdminActionError(null);
      setInviteStatus('loading');
      inviteAdminMutation.mutate(selectedUser.userId);
    } else {
      const email = inviteEmailInput.trim().toLowerCase();
      if (!email || !email.includes('@')) {
        setInviteEmailError('Enter an email address with an "@", like admin@organization.edu');
        return;
      }
      setInviteEmailError(undefined);
      setAdminActionError(null);
      setInviteStatus('loading');
      inviteAdminMutation.mutate(email);
    }
  };

  const assignDirect = () => {
    if (!selectedUser) {
      setAdminActionError('Select a user from the list to assign as organization admin.');
      return;
    }
    setAdminActionError(null);
    setAssignStatus('loading');
    onAssign(selectedUser.userId, {
      onSuccess: () => {
        setAssignStatus('success');
        setSelectedUser(null);
        setUserSearch('');
      },
      onError: (error) => {
        setAssignStatus('error');
        setAdminActionError(error.message ?? 'The admin was not assigned. Try again.');
      },
    });
  };

  const studentRouteState = {
    fromOrgId: org.organizationId,
    fromTab: 'cohorts',
    fromClassId: selectedClassId,
  };

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      <PageHeader
        title={org.name}
        backTo={ROUTES.ADMIN_ORGANIZATIONS}
        actions={
          <Button
            variant="primary"
            size="sm"
            iconName="plus"
            onClick={() => setIsInviteDrawerOpen(true)}
          >
            Invite members
          </Button>
        }
      />

      <TabSwitcher
        items={TABS}
        value={activeTab}
        onChange={setActiveTab}
        ariaLabel="Organization sections"
        idPrefix="org-detail"
      />

      {/* Tab 1: Organization details */}
      <TabPanel idPrefix="org-detail" id="details" active={activeTab === 'details'}>
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Name"
                value={name}
                error={nameError}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError(undefined);
                }}
                required
              />
              <Input label="URL slug" value={org.slug} readOnly />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              />
              <Input label="Website" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>
            <Input
              label="Billing email"
              type="email"
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
            />
            <Textarea
              id="org-admin-desc"
              label="Description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div className="flex justify-end pt-4">
              {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}
              <Button
                onClick={saveDetails}
                status={savePending ? 'loading' : saveStatus}
                statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
                onStatusSettled={() => setSaveStatus('idle')}
              >
                Save details
              </Button>
            </div>
          </Card>

          <Card className="space-y-4 border-signal/40 bg-signal/5 p-6">
            <h3 className="text-base font-semibold text-signal">Danger zone</h3>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-card-foreground">Delete organization</p>
              <Button variant="danger" size="sm" onClick={() => setIsDeleteOpen(true)}>
                Delete organization
              </Button>
            </div>
          </Card>
        </div>
      </TabPanel>

      {/* Tab 2: Leadership and admins */}
      <TabPanel idPrefix="org-detail" id="leadership" active={activeTab === 'leadership'}>
        <div className="space-y-6">
          <Card className="p-6">
            <h3 className="text-base font-semibold text-card-foreground">
              Current organization admin
            </h3>
            <div className="mt-3 rounded-md bg-surface p-4">
              {org.adminUserId && org.adminEmail ? (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="font-medium text-card-foreground">{org.adminEmail}</p>
                    <p className="text-xs text-muted">Platform user #{org.adminUserId}</p>
                  </div>
                  <span className="text-xs font-medium text-card-foreground">
                    Active organization admin
                  </span>
                </div>
              ) : (
                <p className="text-sm text-muted">No organization admin assigned.</p>
              )}
            </div>

            {pendingInviteSentTo && (
              <div className="mt-3 rounded-md bg-surface p-3 text-xs text-card-foreground">
                <p className="font-semibold">Invitation sent</p>
                <p className="mt-0.5">
                  An invitation link was sent to{' '}
                  <span className="font-mono font-bold">{pendingInviteSentTo}</span>. The user
                  becomes organization admin after opening the link.
                </p>
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="text-base font-semibold text-card-foreground">
              {org.adminUserId ? 'Reassign or transfer admin' : 'Assign organization admin'}
            </h3>

            <TabSwitcher
              items={ADMIN_MODE_TABS}
              value={adminMode}
              onChange={(mode) => {
                setAdminMode(mode);
                setSelectedUser(null);
              }}
              ariaLabel="Organization admin assignment method"
              idPrefix="org-admin-mode"
            />

            <TabPanel idPrefix="org-admin-mode" id="email" active={adminMode === 'email'}>
              <div className="space-y-4 max-w-xl">
                <Input
                  label="Recipient email address"
                  type="email"
                  placeholder="admin@organization.edu"
                  value={inviteEmailInput}
                  error={inviteEmailError}
                  onChange={(e) => {
                    setInviteEmailInput(e.target.value);
                    setInviteEmailError(undefined);
                  }}
                />
                <Button
                  variant="primary"
                  onClick={handleSendAdminInvite}
                  status={inviteStatus}
                  statusLabels={{ loading: 'Sending…', success: 'Sent', error: "Couldn't send" }}
                  onStatusSettled={() => setInviteStatus('idle')}
                >
                  Send admin invitation link
                </Button>
                {adminActionError ? (
                  <InlineAlert tone="error">{adminActionError}</InlineAlert>
                ) : null}
              </div>
            </TabPanel>

            <TabPanel idPrefix="org-admin-mode" id="search" active={adminMode === 'search'}>
              <div className="space-y-4 max-w-xl">
                {adminActionError ? (
                  <InlineAlert tone="error">{adminActionError}</InlineAlert>
                ) : null}
                {selectedUser && (
                  <div className="rounded-md bg-surface p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <p className="font-medium text-card-foreground">
                          {selectedUser.fullName ?? selectedUser.username}
                        </p>
                        <p className="flex flex-wrap items-center gap-3 text-xs text-muted">
                          <span>@{selectedUser.username}</span>
                          <span>{selectedUser.email}</span>
                          <span>User #{selectedUser.userId}</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedUser(null)}>
                          Clear
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={handleSendAdminInvite}
                          status={inviteStatus}
                          statusLabels={{
                            loading: 'Sending…',
                            success: 'Sent',
                            error: "Couldn't send",
                          }}
                          onStatusSettled={() => setInviteStatus('idle')}
                        >
                          Send invitation link
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={assignDirect}
                          status={assignPending ? 'loading' : assignStatus}
                          statusLabels={{
                            loading: 'Assigning…',
                            success: 'Assigned',
                            error: "Couldn't assign",
                          }}
                          onStatusSettled={() => setAssignStatus('idle')}
                          title="Direct bypass without email confirmation"
                        >
                          Direct assign
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                <Input
                  id="admin-filter-input"
                  label="Filter registered users"
                  placeholder="Type name, username or email to filter list…"
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setAdminUserPage(1);
                  }}
                />

                <div className="max-h-56 overflow-y-auto rounded-md bg-surface">
                  {usersQuery.isLoading ? (
                    <div className="p-3 text-center text-xs text-muted">
                      Loading registered platform users…
                    </div>
                  ) : (usersQuery.data?.data.length ?? 0) === 0 ? (
                    <div className="p-3 text-center text-xs text-muted">
                      No registered users found.
                    </div>
                  ) : (
                    usersQuery.data?.data.map((u) => {
                      const isSelected = selectedUser?.userId === u.userId;
                      return (
                        <button
                          key={u.userId}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedUser(u)}
                          className="admin-org-user-row state-layer"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-mono font-medium text-card-foreground">
                              {u.fullName ?? u.username}
                            </span>
                            <span className="flex min-w-0 items-center gap-3 text-xs font-mono text-muted">
                              <span className="truncate">@{u.username}</span>
                              <span className="truncate">{u.email}</span>
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2.5 text-xs font-mono text-muted">
                            <span>#{u.userId}</span>
                            <Icon name={isSelected ? 'check' : 'arrow-right'} size={16} />
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {usersQuery.data && usersQuery.data.totalPages > 1 && (
                  <div className="pt-2">
                    <Pagination
                      page={adminUserPage}
                      pageSize={ADMIN_USERS_PAGE_SIZE}
                      total={usersQuery.data.total}
                      totalPages={usersQuery.data.totalPages}
                      onPageChange={setAdminUserPage}
                    />
                  </div>
                )}
              </div>
            </TabPanel>
          </Card>
        </div>
      </TabPanel>

      {/* Tab 3: Workspaces and classes */}
      <TabPanel idPrefix="org-detail" id="cohorts" active={activeTab === 'cohorts'}>
        {selectedClassId !== null ? (
          <div className="space-y-6">
            {/* Back to classes header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                variant="secondary"
                size="sm"
                iconName="arrow-left"
                onClick={() => setSelectedClassId(null)}
              >
                Back to classes
              </Button>
              {classDetailQuery.data?.detail && (
                <span className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
                  <span>Class #{classDetailQuery.data.detail.classId}</span>
                  <span>{classDetailQuery.data.detail.studentCount} student(s) enrolled</span>
                </span>
              )}
            </div>

            {classDetailQuery.isLoading ? (
              <p className="py-6 text-sm text-muted">Loading class cohort details and roster…</p>
            ) : classDetailQuery.isError ? (
              <ErrorState
                message={classDetailQuery.error?.message ?? 'Failed to load class details.'}
                onRetry={() => void classDetailQuery.refetch()}
              />
            ) : classDetailQuery.data ? (
              <>
                {/* Class header card */}
                <Card className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div>
                      <h4 className="text-lg font-bold text-card-foreground">
                        {classDetailQuery.data.detail.className}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="font-mono text-xs text-muted">
                          /{classDetailQuery.data.detail.slug}
                        </span>
                        <span className="text-xs text-muted">
                          Created{' '}
                          {new Date(classDetailQuery.data.detail.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {classDetailQuery.data.detail.description && (
                        <p className="text-sm text-muted mt-2">
                          {classDetailQuery.data.detail.description}
                        </p>
                      )}
                    </div>
                    <div className="text-left sm:text-right shrink-0">
                      <span className="text-xs text-muted block">Roster capacity</span>
                      <span className="text-lg font-mono font-bold text-card-foreground">
                        {classDetailQuery.data.detail.studentCount} /{' '}
                        {classDetailQuery.data.detail.maxStudents}
                      </span>
                    </div>
                  </div>
                </Card>

                {/* Assigned professor card */}
                <Card className="p-5">
                  <div className="text-xs text-muted font-medium mb-2">Assigned professor</div>
                  {classDetailQuery.data.professor ? (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-md bg-surface p-3">
                      <div>
                        <p className="font-medium text-card-foreground">
                          {classDetailQuery.data.professor.fullName ??
                            classDetailQuery.data.professor.email}
                        </p>
                        <p className="flex flex-wrap items-center gap-3 text-xs text-muted font-mono">
                          <span>{classDetailQuery.data.professor.email}</span>
                          <span>User #{classDetailQuery.data.professor.userId}</span>
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        iconName="arrow-right"
                        iconPosition="right"
                        onClick={() =>
                          navigate(
                            ROUTES.ADMIN_USER_DETAIL.replace(
                              ':userId',
                              String(classDetailQuery.data?.professor?.userId),
                            ),
                            { state: studentRouteState },
                          )
                        }
                        className="text-xs"
                      >
                        View professor profile
                      </Button>
                    </div>
                  ) : (
                    <div className="rounded-md bg-surface/50 p-3 text-xs text-muted">
                      No instructor assigned to this class.
                    </div>
                  )}
                </Card>

                {/* Class telemetry and compute resources */}
                <div>
                  <h5 className="text-xs font-medium text-muted mb-2">
                    Cohort telemetry and compute resources
                  </h5>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="p-4">
                      <span className="text-xs text-muted">Module progression</span>
                      <p className="mt-1 text-2xl font-bold text-card-foreground">
                        {classDetailQuery.data.analytics.avgProgress}%
                      </p>
                      <div className="mt-2">
                        <ProgressBar
                          label="Module progression"
                          size="sm"
                          value={Math.min(100, classDetailQuery.data.analytics.avgProgress)}
                        />
                      </div>
                    </Card>

                    <Card className="p-4">
                      <span className="text-xs text-muted">Active compute pods</span>
                      <p className="mt-1 text-2xl font-bold text-card-foreground">
                        {classDetailQuery.data.analytics.activePods}
                      </p>
                    </Card>

                    <Card className="p-4">
                      <span className="text-xs text-muted">RAM consumption</span>
                      <p className="mt-1 text-2xl font-bold text-card-foreground">
                        {classDetailQuery.data.analytics.avgRam} GB
                      </p>
                    </Card>

                    <Card className="p-4">
                      <span className="text-xs text-muted">CPU compute load</span>
                      <p className="mt-1 text-2xl font-bold text-card-foreground">
                        {classDetailQuery.data.analytics.avgCpu} cores
                      </p>
                    </Card>
                  </div>
                </div>

                {/* Top performing student leaderboard */}
                <Card className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-sm font-semibold text-card-foreground">
                      Top performing students
                    </h5>
                    <span className="text-xs font-mono text-muted">
                      {classDetailQuery.data.leaderboard.length} ranked
                    </span>
                  </div>

                  {classDetailQuery.data.leaderboard.length === 0 ? (
                    <p className="text-xs text-muted py-3">No student activities recorded yet.</p>
                  ) : (
                    <div className="admin-org-table-wrap">
                      <table className="admin-org-table">
                        <thead>
                          <tr>
                            <th className="text-left">Rank</th>
                            <th className="text-left">Learner</th>
                            <th className="text-center">Modules</th>
                            <th className="text-center">Labs</th>
                            <th className="text-right">Score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {classDetailQuery.data.leaderboard.map((student, idx) => (
                            <tr key={student.userId}>
                              <td className="font-mono text-xs font-bold text-muted">#{idx + 1}</td>
                              <td>
                                <Link
                                  to={ROUTES.ADMIN_USER_DETAIL.replace(
                                    ':userId',
                                    String(student.userId),
                                  )}
                                  state={studentRouteState}
                                  className="admin-org-row-link"
                                >
                                  {student.fullName ?? student.email}
                                </Link>
                                <div className="text-xs text-muted font-mono">{student.email}</div>
                              </td>
                              <td className="text-center text-xs font-mono">
                                {student.completedModules}
                              </td>
                              <td className="text-center text-xs font-mono">
                                {student.completedLabs}
                              </td>
                              <td className="text-right text-xs font-bold font-mono text-brand-600">
                                {student.totalScore} pts
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>

                {/* Enrolled students roster */}
                <Card className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-sm font-semibold text-card-foreground">
                      Enrolled students
                    </h5>
                    <span className="text-xs font-mono text-muted">
                      {classDetailQuery.data.roster.length} enrolled
                    </span>
                  </div>

                  {classDetailQuery.data.roster.length === 0 ? (
                    <p className="text-xs text-muted py-3">No students enrolled yet.</p>
                  ) : (
                    <div className="admin-org-table-wrap">
                      <table className="admin-org-table">
                        <thead>
                          <tr>
                            <th className="text-left">Student name</th>
                            <th className="text-left">Email</th>
                            <th className="text-right">Enrolled date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {classDetailQuery.data.roster.map((st) => (
                            <tr key={st.userId}>
                              <td>
                                <Link
                                  to={ROUTES.ADMIN_USER_DETAIL.replace(
                                    ':userId',
                                    String(st.userId),
                                  )}
                                  state={studentRouteState}
                                  className="admin-org-row-link"
                                >
                                  {st.fullName ?? st.email}
                                </Link>
                              </td>
                              <td className="text-xs font-mono text-muted">{st.email}</td>
                              <td className="text-xs text-muted tabular-nums text-right">
                                {new Date(st.enrolledAt).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              </>
            ) : null}
          </div>
        ) : (
          <Card className="p-6 space-y-4">
            <h3 className="text-base font-semibold text-card-foreground">
              Workspaces and class rosters
            </h3>

            {classesQuery.isLoading ? (
              <p className="py-6 text-sm text-muted">Loading classes and rosters…</p>
            ) : classesQuery.isError ? (
              <ErrorState
                message={classesQuery.error?.message ?? 'Unable to load classes.'}
                onRetry={() => void classesQuery.refetch()}
              />
            ) : (classesQuery.data?.data.length ?? 0) === 0 ? (
              <EmptyState title="No classes provisioned yet" />
            ) : (
              <div className="admin-org-table-wrap">
                <table className="admin-org-table">
                  <thead>
                    <tr>
                      <th className="text-left">Class name</th>
                      <th className="text-left">Slug</th>
                      <th className="text-left">Professor</th>
                      <th className="text-left">Roster capacity</th>
                      <th className="text-right">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classesQuery.data?.data.map((cls) => (
                      <tr key={cls.classId}>
                        <td>
                          <button
                            type="button"
                            className="admin-org-row-link"
                            onClick={() => setSelectedClassId(cls.classId)}
                          >
                            {cls.className}
                          </button>
                          {cls.description && (
                            <div className="text-xs text-muted">{cls.description}</div>
                          )}
                        </td>
                        <td className="font-mono text-xs text-muted">{cls.slug}</td>
                        <td className="text-muted">{cls.professorName ?? 'Unassigned'}</td>
                        <td>
                          <span className="tabular-nums font-mono text-xs">
                            {cls.studentCount} / {cls.maxStudents}
                          </span>
                        </td>
                        <td className="text-muted text-right text-xs tabular-nums">
                          {new Date(cls.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </TabPanel>

      {/* Tab 4: Organization analytics */}
      <TabPanel idPrefix="org-detail" id="analytics" active={activeTab === 'analytics'}>
        <div className="space-y-6">
          {analyticsQuery.isLoading ? (
            <p className="py-6 text-sm text-muted">Calculating organization analytics…</p>
          ) : analyticsQuery.isError ? (
            <ErrorState
              message={analyticsQuery.error?.message ?? 'Unable to load analytics.'}
              onRetry={() => void analyticsQuery.refetch()}
            />
          ) : (
            <>
              {/* Top row KPI cards */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-4">
                  <span className="text-xs text-muted">Revenue and payments</span>
                  <p className="mt-1 text-2xl font-bold text-card-foreground">
                    ${analyticsQuery.data?.revenue.totalRevenue.toLocaleString() ?? 0}
                  </p>
                  <p className="flex flex-wrap items-center gap-3 text-xs text-muted mt-1">
                    <span>{analyticsQuery.data?.revenue.paidOrdersCount ?? 0} paid order(s)</span>
                    <span>{analyticsQuery.data?.revenue.subscriptionPlan} plan</span>
                  </p>
                </Card>

                <Card className="p-4">
                  <span className="text-xs text-muted">Total learners and staff</span>
                  <p className="mt-1 text-2xl font-bold text-card-foreground">
                    {analyticsQuery.data?.members.totalMembers ?? 0}
                  </p>
                  <p className="flex flex-wrap items-center gap-3 text-xs text-muted mt-1">
                    <span>{analyticsQuery.data?.members.studentsCount ?? 0} students</span>
                    <span>{analyticsQuery.data?.members.professorsCount ?? 0} professors</span>
                    <span>{analyticsQuery.data?.members.adminsCount ?? 0} admins</span>
                  </p>
                </Card>

                <Card className="p-4">
                  <span className="text-xs text-muted">Daily active learners</span>
                  <p className="mt-1 text-2xl font-bold text-card-foreground">
                    {analyticsQuery.data?.dau.avgDau ?? 0}
                  </p>
                  <p className="flex flex-wrap items-center gap-3 text-xs text-muted mt-1">
                    <span>Range: {analyticsQuery.data?.dau.minDau ?? 0} min</span>
                    <span>{analyticsQuery.data?.dau.maxDau ?? 0} peak</span>
                  </p>
                </Card>

                <Card className="p-4">
                  <span className="text-xs text-muted">Active lab containers</span>
                  <p className="mt-1 text-2xl font-bold text-card-foreground">
                    {analyticsQuery.data?.compute.activePods ?? 0}
                  </p>
                  <p className="flex flex-wrap items-center gap-3 text-xs text-muted mt-1">
                    <span>Avg RAM: {analyticsQuery.data?.compute.avgRam ?? 0} GB</span>
                    <span>Avg CPU: {analyticsQuery.data?.compute.avgCpu ?? 0} cores</span>
                  </p>
                </Card>
              </div>

              {/* Curriculum progress and resource consumption */}
              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-card-foreground">
                    Curriculum and lab progress
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs font-medium mb-1">
                        <span className="text-muted">Module completion rate</span>
                        <span className="text-card-foreground font-bold">
                          {analyticsQuery.data?.progress.avgModuleCompletionRate ?? 0}%
                        </span>
                      </div>
                      <ProgressBar
                        label="Module completion rate"
                        size="sm"
                        value={analyticsQuery.data?.progress.avgModuleCompletionRate ?? 0}
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-medium mb-1">
                        <span className="text-muted">Lab progression rate</span>
                        <span className="text-card-foreground font-bold">
                          {analyticsQuery.data?.progress.avgLabCompletionRate ?? 0}%
                        </span>
                      </div>
                      <ProgressBar
                        label="Lab progression rate"
                        size="sm"
                        value={analyticsQuery.data?.progress.avgLabCompletionRate ?? 0}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div className="rounded-md bg-surface p-3">
                        <span className="text-xs text-muted">Completed modules</span>
                        <p className="mt-1 text-lg font-bold text-card-foreground">
                          {analyticsQuery.data?.progress.totalModuleCompletions ?? 0}
                        </p>
                      </div>
                      <div className="rounded-md bg-surface p-3">
                        <span className="text-xs text-muted">Completed labs</span>
                        <p className="mt-1 text-lg font-bold text-card-foreground">
                          {analyticsQuery.data?.progress.totalLabCompletions ?? 0}
                        </p>
                      </div>
                    </div>
                  </div>
                </Card>

                <Card className="p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-card-foreground">
                    Compute resource consumption
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-md bg-surface p-4">
                      <span className="text-xs font-medium text-muted">RAM consumption</span>
                      <p className="mt-2 text-xl font-bold text-card-foreground">
                        {analyticsQuery.data?.compute.avgRam ?? 0} GB{' '}
                        <span className="text-xs font-normal text-muted">avg</span>
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                        <span>Min: {analyticsQuery.data?.compute.minRam ?? 0} GB</span>
                        <span>Max: {analyticsQuery.data?.compute.maxRam ?? 0} GB</span>
                      </p>
                    </div>

                    <div className="rounded-md bg-surface p-4">
                      <span className="text-xs font-medium text-muted">CPU allocation</span>
                      <p className="mt-2 text-xl font-bold text-card-foreground">
                        {analyticsQuery.data?.compute.avgCpu ?? 0}{' '}
                        <span className="text-xs font-normal text-muted">cores avg</span>
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                        <span>Min: {analyticsQuery.data?.compute.minCpu ?? 0}</span>
                        <span>Max: {analyticsQuery.data?.compute.maxCpu ?? 0} cores</span>
                      </p>
                    </div>
                  </div>
                </Card>
              </div>

              {/* 14-day activity trend */}
              <Card className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h3 className="text-sm font-semibold text-card-foreground">
                    14-day daily active learners
                  </h3>
                  <Button
                    variant="secondary"
                    size="sm"
                    iconName="plus"
                    onClick={() => setIsInviteDrawerOpen(true)}
                  >
                    Invite more learners
                  </Button>
                </div>

                <div className="admin-org-trend">
                  {analyticsQuery.data?.dau.dailyTrend.map((pt) => (
                    <div key={pt.date} className="flex flex-col items-center">
                      <div className="h-24 w-full flex items-end justify-center bg-secondary/30 p-1 rounded-full">
                        <div
                          className="admin-org-trend__bar bg-brand-600"
                          style={{
                            height: `${Math.max(8, Math.min(100, (pt.activeUsers / Math.max(1, analyticsQuery.data?.dau.maxDau ?? 1)) * 100))}%`,
                          }}
                          title={`${pt.date}: ${pt.activeUsers} active learner(s), ${pt.labCompletions} lab completion(s)`}
                        />
                      </div>
                      <span className="mt-1 text-xs font-mono text-muted">{pt.date}</span>
                      <span className="text-xs font-bold text-card-foreground tabular-nums">
                        {pt.activeUsers}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      </TabPanel>

      <Drawer
        open={isInviteDrawerOpen}
        onClose={() => setIsInviteDrawerOpen(false)}
        title={`Invite to ${org.name}`}
        size="lg"
        busy={inviteMembersMutation.isPending}
        footer={(requestClose) => (
          <>
            <Button
              variant="secondary"
              onClick={requestClose}
              disabled={inviteMembersMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSendDrawerInvites}
              isLoading={inviteMembersMutation.isPending}
              statusLabels={{ loading: 'Sending invitations…' }}
            >
              Send invitations
            </Button>
          </>
        )}
      >
        <div className="space-y-6">
          <Select
            id="drawer-org-role"
            label="Role in organization"
            value={drawerRole}
            onChange={(e) =>
              setDrawerRole(e.target.value as 'org_student' | 'professor' | 'org_admin')
            }
            options={[
              { value: 'org_student', label: 'Student (org_student)' },
              { value: 'professor', label: 'Professor (professor)' },
              { value: 'org_admin', label: 'Organization admin (org_admin)' },
            ]}
          />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="input-label">Import from CSV file</span>
              <Button
                variant="ghost"
                size="sm"
                iconName="download"
                onClick={handleDownloadSampleCsv}
              >
                Download sample CSV template
              </Button>
            </div>
            <input
              ref={drawerFileInputRef}
              type="file"
              accept=".csv,text/csv"
              hidden
              onChange={(e) => void handleDrawerCsvFile(e.target.files)}
            />
            <button
              type="button"
              className="admin-org-dropzone state-layer"
              data-dragging={isDrawerDraggingCsv || undefined}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDrawerDraggingCsv(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDrawerDraggingCsv(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDrawerDraggingCsv(false);
                void handleDrawerCsvFile(e.dataTransfer.files);
              }}
              onClick={() => drawerFileInputRef.current?.click()}
            >
              <span className="text-xs font-medium text-card-foreground">
                Drag and drop a CSV file here, or{' '}
                <span className="text-brand-600 underline">browse</span>
              </span>
              {drawerCsvParsedCount !== null && (
                <span className="flex items-center justify-center gap-1.5 text-xs font-medium text-card-foreground">
                  <Icon name="check" size={14} />
                  Imported {drawerCsvParsedCount} email(s) from CSV
                </span>
              )}
            </button>
          </div>

          {drawerCsvError ? <InlineAlert tone="error">{drawerCsvError}</InlineAlert> : null}

          <Textarea
            id="drawer-org-emails"
            label="Email addresses"
            error={drawerEmailsError}
            rows={5}
            mono
            placeholder={'student1@acme.edu\nstudent2@acme.edu, professor@acme.edu'}
            value={drawerEmails}
            onChange={(e) => {
              setDrawerEmails(e.target.value);
              setDrawerEmailsError(undefined);
            }}
          />
          {drawerInviteError ? <InlineAlert tone="error">{drawerInviteError}</InlineAlert> : null}
        </div>
      </Drawer>

      <ConfirmDialog
        open={isDeleteOpen}
        tone="danger"
        title="Delete organization?"
        message={`Permanently delete "${org.name}".`}
        consequence="This permanently deletes the organization, all of its classes, rosters, invitations and active join codes. Organization role assignments and scopes are cleaned up. This cannot be undone."
        confirmText={org.name}
        confirmTextLabel={`Type "${org.name}" to confirm`}
        confirmLabel="Delete organization"
        isLoading={deletePending}
        statusLabels={{ loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete" }}
        onCancel={() => setIsDeleteOpen(false)}
        onConfirm={() =>
          new Promise<void>((resolve, reject) =>
            onDelete({
              onSuccess: () => {
                resolve();
                setIsDeleteOpen(false);
                navigate(ROUTES.ADMIN_ORGANIZATIONS);
              },
              onError: (error) => reject(new Error(error.message ?? '')),
            }),
          )
        }
        onError={(error) =>
          toast.error(getErrorMessage(error, 'Could not delete the organization. Try again.'))
        }
      />
    </div>
  );
}

/** Platform admin org detail page (contract SCR-F3-02). */
export function AdminOrganizationDetailPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { query, update, assignAdmin, remove } = useAdminOrganizationDetail(orgId);

  if (query.isLoading || !query.data) {
    return <DetailFormSkeleton />;
  }

  if (query.isError) {
    return (
      <div>
        <PageHeader title="Organization" backTo={ROUTES.ADMIN_ORGANIZATIONS} />
        <ErrorState
          message={query.error?.message ?? 'Unable to load this organization.'}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const org = query.data;
  return (
    <OrgDetailForm
      key={org.organizationId}
      org={org}
      onSave={(payload, helpers) => update.mutate(payload, helpers)}
      onAssign={(userId, helpers) => assignAdmin.mutate(userId, helpers)}
      onDelete={(helpers) =>
        remove.mutate(undefined, {
          onSuccess: (result) => {
            toast.success(`${result.name} was deleted.`);
            helpers.onSuccess();
          },
          onError: (error) => helpers.onError({ message: error.message }),
        })
      }
      savePending={update.isPending}
      assignPending={assignAdmin.isPending}
      deletePending={remove.isPending}
    />
  );
}

export default AdminOrganizationDetailPage;
