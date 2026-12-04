import { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  InlineAlert,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Textarea,
  toast,
} from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import { requiredMessage, slugIssue } from '@/shared/validation';
import { ROUTES } from '@/shared/constants';
import { AdminOrganizationsSkeleton } from './AdminOrganizationsSkeleton';
import { useAdminOrganizations, useCreateOrganization } from '../hooks';
import type { CreateOrgPayload } from '../hooks';
import './admin-organizations.css';

const PAGE_SIZE = 15;

const EMPTY_FORM: CreateOrgPayload = {
  name: '',
  slug: '',
  description: '',
  website: '',
  industry: '',
  billingEmail: '',
};

/** F3 contract §09 SCR-F3-01: platform-admin organization management (ORG-01/02). */
export function AdminOrganizationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'name_desc'>('newest');
  const [billingFilter, setBillingFilter] = useState<'all' | 'with_billing' | 'without_billing'>(
    'all',
  );
  const [timeFilter, setTimeFilter] = useState<'all' | '30d' | '90d' | '1y'>('all');
  const [page, setPage] = useState(1);
  const [isDrawerOpen, setIsDrawerOpen] = useState(() => searchParams.get('create') === 'true');
  const create = useCreateOrganization();
  const [form, setForm] = useState<CreateOrgPayload>(EMPTY_FORM);
  const [nameError, setNameError] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = draft.trim();
      if (trimmed !== search && (trimmed.length === 0 || trimmed.length >= 2)) {
        setSearch(trimmed);
        setPage(1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [draft, search]);

  const { data, isLoading, isError, error, refetch, isRefetching } = useAdminOrganizations({
    search: search || undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const openCreateDrawer = () => {
    setForm(EMPTY_FORM);
    setNameError(null);
    setSlugError(null);
    setIsDrawerOpen(true);
  };

  const closeCreateDrawer = () => {
    setIsDrawerOpen(false);
    setCreateError(null);
    setNameError(null);
    setSlugError(null);
    if (searchParams.get('create')) {
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  };

  const submitCreate = () => {
    let hasError = false;
    if (!form.name.trim()) {
      setNameError(requiredMessage('Organization name'));
      hasError = true;
    } else {
      setNameError(null);
    }
    const slugProblem =
      form.slug.trim() === ''
        ? 'Enter a URL slug, like acme-university'
        : slugIssue(form.slug.trim().toLowerCase());
    if (slugProblem) {
      setSlugError(slugProblem);
      hasError = true;
    } else {
      setSlugError(null);
    }
    setCreateError(null);

    if (hasError) return;

    create.mutate(
      {
        ...form,
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        description: form.description?.trim() || undefined,
        website: form.website?.trim() || undefined,
        industry: form.industry?.trim() || undefined,
        billingEmail: form.billingEmail?.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success('Organization created.');
          closeCreateDrawer();
          setPage(1);
          void refetch();
        },
        onError: (error) =>
          setCreateError(getErrorMessage(error, 'The organization was not created. Try again.')),
      },
    );
  };

  // Reference time for the created-at window, fixed at mount so the memo stays pure
  const [referenceNow] = useState(() => Date.now());

  // Filter organizations client-side with rich multi-criteria and sorting
  const filteredOrgs = useMemo(() => {
    const source = data?.data;
    if (!source) return [];
    let list = [...source];

    if (selectedIndustry !== 'all') {
      list = list.filter((org) => org.industry?.toLowerCase() === selectedIndustry.toLowerCase());
    }

    if (billingFilter === 'with_billing') {
      list = list.filter((org) => !!org.billingEmail && org.billingEmail.trim().length > 0);
    } else if (billingFilter === 'without_billing') {
      list = list.filter((org) => !org.billingEmail || org.billingEmail.trim().length === 0);
    }

    if (timeFilter !== 'all') {
      const now = referenceNow;
      const cutoffDays = timeFilter === '30d' ? 30 : timeFilter === '90d' ? 90 : 365;
      const cutoffTime = now - cutoffDays * 86_400_000;
      list = list.filter((org) => new Date(org.createdAt).getTime() >= cutoffTime);
    }

    list.sort((a, b) => {
      if (sortBy === 'newest')
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'oldest')
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name_desc') return b.name.localeCompare(a.name);
      return 0;
    });

    return list;
  }, [data, referenceNow, selectedIndustry, billingFilter, timeFilter, sortBy]);

  // Unique industries for filter dropdown
  const availableIndustries = useMemo(() => {
    if (!data?.data) return [];
    const set = new Set<string>();
    data.data.forEach((org) => {
      if (org.industry) set.add(org.industry);
    });
    return Array.from(set);
  }, [data]);

  const industryOptions = [
    { value: 'all', label: 'All industries' },
    ...availableIndustries.map((ind) => ({ value: ind, label: ind })),
  ];

  const hasActiveFilters =
    draft !== '' ||
    search !== '' ||
    selectedIndustry !== 'all' ||
    sortBy !== 'newest' ||
    billingFilter !== 'all' ||
    timeFilter !== 'all';

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      <PageHeader
        title="Organizations"
        actions={
          <Button variant="primary" size="sm" iconName="plus" onClick={openCreateDrawer}>
            New organization
          </Button>
        }
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-2 w-full">
          <div className="min-w-0 flex-1 basis-56">
            <SearchInput
              id="org-search"
              label="Search organizations"
              placeholder="Search name or slug…"
              value={draft}
              onValueChange={setDraft}
            />
          </div>

          <Select
            id="org-industry-filter"
            aria-label="Filter by industry"
            inline
            size="sm"
            value={selectedIndustry}
            onChange={(e) => setSelectedIndustry(e.target.value)}
            options={industryOptions}
          />

          <Select
            id="org-sort-filter"
            aria-label="Sort organizations"
            inline
            size="sm"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
              { value: 'name_asc', label: 'Name (A-Z)' },
              { value: 'name_desc', label: 'Name (Z-A)' },
            ]}
          />

          <Select
            id="org-billing-filter"
            aria-label="Filter by billing contact"
            inline
            size="sm"
            value={billingFilter}
            onChange={(e) => setBillingFilter(e.target.value as typeof billingFilter)}
            options={[
              { value: 'all', label: 'All contacts' },
              { value: 'with_billing', label: 'Has billing' },
              { value: 'without_billing', label: 'No billing' },
            ]}
          />

          <Select
            id="org-time-filter"
            aria-label="Filter by creation date"
            inline
            size="sm"
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value as typeof timeFilter)}
            options={[
              { value: 'all', label: 'All time' },
              { value: '30d', label: 'Past 30 days' },
              { value: '90d', label: 'Past 90 days' },
              { value: '1y', label: 'Past year' },
            ]}
          />

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDraft('');
                setSearch('');
                setSelectedIndustry('all');
                setSortBy('newest');
                setBillingFilter('all');
                setTimeFilter('all');
                setPage(1);
              }}
            >
              Reset
            </Button>
          )}
        </div>

        {isError ? (
          <ErrorState
            message={error?.message ?? 'Unable to load organizations.'}
            onRetry={() => void refetch()}
            retrying={isRefetching}
          />
        ) : isLoading ? (
          <AdminOrganizationsSkeleton />
        ) : filteredOrgs.length === 0 ? (
          <EmptyState
            icon="organization"
            title={
              search || selectedIndustry !== 'all'
                ? 'No matching organizations'
                : 'No organizations yet'
            }
            action={
              !search && selectedIndustry === 'all' ? (
                <Button onClick={openCreateDrawer}>New organization</Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="admin-org-table-wrap">
              <table className="admin-org-table">
                <thead>
                  <tr>
                    <th className="text-left">Organization</th>
                    <th className="text-left">Slug</th>
                    <th className="text-left">Industry</th>
                    <th className="text-right">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrgs.map((org) => (
                    <tr key={org.organizationId}>
                      <td>
                        <Link
                          to={ROUTES.ADMIN_ORGANIZATION_DETAIL.replace(
                            ':orgId',
                            String(org.organizationId),
                          )}
                          className="admin-org-row-link"
                        >
                          {org.name}
                        </Link>
                        {org.billingEmail ? (
                          <div className="text-xs text-muted">{org.billingEmail}</div>
                        ) : null}
                      </td>
                      <td className="font-mono text-xs text-muted">{org.slug}</td>
                      <td className="text-muted">{org.industry ?? '-'}</td>
                      <td className="text-muted text-right text-xs tabular-nums">
                        {new Date(org.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data ? (
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                totalPages={data.totalPages}
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </Card>

      <Drawer
        open={isDrawerOpen}
        onClose={closeCreateDrawer}
        title="New organization"
        dirty={JSON.stringify(form) !== JSON.stringify(EMPTY_FORM)}
        busy={create.isPending}
        footer={(requestClose) => (
          <>
            <Button variant="secondary" onClick={requestClose} disabled={create.isPending}>
              Cancel
            </Button>
            <Button onClick={submitCreate} isLoading={create.isPending}>
              Create organization
            </Button>
          </>
        )}
      >
        <div className="space-y-4">
          <Input
            label="Organization name"
            placeholder="e.g. Acme University"
            value={form.name}
            error={nameError ?? undefined}
            onChange={(e) => {
              if (nameError) setNameError(null);
              const name = e.target.value;
              const slug = name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '');
              setForm({
                ...form,
                name,
                slug:
                  form.slug === '' ||
                  form.slug ===
                    form.name
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, '')
                    ? slug
                    : form.slug,
              });
            }}
            required
          />
          {createError ? <InlineAlert tone="error">{createError}</InlineAlert> : null}
          <Input
            label="URL slug"
            placeholder="e.g. acme-university"
            hint="Unique lowercase identifier used in platform workspaces."
            value={form.slug}
            error={slugError ?? undefined}
            onChange={(e) => {
              if (slugError) setSlugError(null);
              setForm({ ...form, slug: e.target.value });
            }}
            required
          />
          <Textarea
            id="drawer-org-desc"
            label="Description"
            placeholder="Brief description of the tenant or department…"
            rows={3}
            value={form.description ?? ''}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Website"
              placeholder="https://acme.edu"
              value={form.website ?? ''}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
            />
            <Input
              label="Industry"
              placeholder="Higher Education, Enterprise"
              value={form.industry ?? ''}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
            />
          </div>
          <Input
            label="Billing email"
            type="email"
            placeholder="finance@acme.edu"
            value={form.billingEmail ?? ''}
            onChange={(e) => setForm({ ...form, billingEmail: e.target.value })}
          />
        </div>
      </Drawer>
    </div>
  );
}

export default AdminOrganizationsPage;
