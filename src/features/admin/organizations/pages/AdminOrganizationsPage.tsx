import { formatDate, formatDisplayName } from '@/shared/utils';
import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Button,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  InlineAlert,
  NotionPage,
  NotionTitle,
  Pagination,
  SearchInput,
  Select,
  Textarea,
  toast,
  type DataTableColumn,
} from '@/shared/components';
import type { AdminOrgListParams, OrganizationDto } from '@/features/org/types';
import { getErrorMessage } from '@/shared/services/apiError';
import { requiredMessage, slugIssue } from '@/shared/validation';
import { ROUTES } from '@/shared/constants';
import { useViewTransitionLink, vtName } from '@/shared/motion';
import { AdminOrganizationsSkeleton } from './AdminOrganizationsSkeleton';
import { useAdminOrganizations, useCreateOrganization } from '../hooks';
import type { CreateOrgPayload } from '../hooks';
import './admin-organizations.css';

const PAGE_SIZE = 20;

type SortOption = NonNullable<AdminOrgListParams['sort']>;
type BillingFilter = 'all' | 'with_billing' | 'without_billing';
type TimeFilter = 'all' | '30d' | '90d' | '1y';

const TIME_FILTER_DAYS: Record<Exclude<TimeFilter, 'all'>, number> = {
  '30d': 30,
  '90d': 90,
  '1y': 365,
};

/** Name link that morphs into the organization detail title (shared-element transition). */
function OrgLink({ org }: { org: OrganizationDto }) {
  const vtClick = useViewTransitionLink();
  const to = ROUTES.ADMIN_ORGANIZATION_DETAIL.replace(':orgId', String(org.organizationId));
  return (
    <Link
      to={to}
      onClick={(event) => vtClick(event, to)}
      style={vtName('org', org.organizationId)}
      className="hit-area inline-block min-h-6 rounded-sm font-medium text-card-foreground outline-none [transition:color_var(--motion-color)] hover:text-brand-600 focus-visible:[box-shadow:var(--focus-ring)]"
    >
      {formatDisplayName(org.name)}
    </Link>
  );
}

const columns: DataTableColumn<OrganizationDto>[] = [
  {
    id: 'name',
    header: 'Organization',
    render: (org) => (
      <>
        <OrgLink org={org} />
        {org.billingEmail ? <div className="text-xs text-muted">{org.billingEmail}</div> : null}
      </>
    ),
  },
  {
    id: 'slug',
    header: 'Slug',
    hideBelow: 'md',
    muted: true,
    className: 'font-mono text-xs',
    render: (org) => org.slug,
  },
  {
    id: 'industry',
    header: 'Industry',
    hideBelow: 'lg',
    muted: true,
    render: (org) => org.industry ?? '-',
  },
  {
    id: 'createdAt',
    header: 'Created',
    align: 'end',
    nowrap: true,
    muted: true,
    render: (org) => formatDate(org.createdAt),
  },
];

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
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [billingFilter, setBillingFilter] = useState<BillingFilter>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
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

  const { data, isLoading, isError, error, refetch, isRefetching, isPlaceholderData } =
    useAdminOrganizations({
      search: search || undefined,
      page,
      pageSize: PAGE_SIZE,
      industry: selectedIndustry === 'all' ? undefined : selectedIndustry,
      billing:
        billingFilter === 'with_billing'
          ? 'with'
          : billingFilter === 'without_billing'
            ? 'without'
            : undefined,
      createdWithinDays: timeFilter === 'all' ? undefined : TIME_FILTER_DAYS[timeFilter],
      sort: sortBy,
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

  const industryOptions = [
    { value: 'all', label: 'All industries' },
    ...(data?.industries ?? []).map((ind) => ({ value: ind, label: ind })),
  ];

  const hasActiveFilters =
    draft !== '' ||
    search !== '' ||
    selectedIndustry !== 'all' ||
    sortBy !== 'newest' ||
    billingFilter !== 'all' ||
    timeFilter !== 'all';

  return (
    <NotionPage>
      <NotionTitle
        icon="organization"
        title="Organizations"
        actions={
          <Button variant="primary" size="sm" iconName="plus" onClick={openCreateDrawer}>
            New organization
          </Button>
        }
      />

      <section className="grid gap-4" aria-label="All organizations">
        <DataToolbar>
          <SearchInput
            id="org-search"
            size="sm"
            className="min-w-0 flex-1 basis-56"
            label="Search name or slug"
            value={draft}
            onValueChange={setDraft}
          />

          <Select
            id="org-industry-filter"
            aria-label="Filter by industry"
            inline
            size="sm"
            value={selectedIndustry}
            onChange={(e) => {
              setSelectedIndustry(e.target.value);
              setPage(1);
            }}
            options={industryOptions}
          />

          <Select
            id="org-sort-filter"
            aria-label="Sort organizations"
            inline
            size="sm"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as SortOption);
              setPage(1);
            }}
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
            onChange={(e) => {
              setBillingFilter(e.target.value as BillingFilter);
              setPage(1);
            }}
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
            onChange={(e) => {
              setTimeFilter(e.target.value as TimeFilter);
              setPage(1);
            }}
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
        </DataToolbar>

        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        ) : isLoading ? (
          <AdminOrganizationsSkeleton />
        ) : !data || data.data.length === 0 ? (
          <EmptyState
            icon="organization"
            title={hasActiveFilters ? 'No matching organizations' : 'No organizations yet'}
            action={
              !hasActiveFilters ? (
                <Button onClick={openCreateDrawer}>New organization</Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable
              label="Organizations"
              rows={data.data}
              rowKey={(org) => org.organizationId}
              columns={columns}
              busy={isPlaceholderData}
            />
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              totalPages={data.totalPages}
              onPageChange={setPage}
              isLoading={isPlaceholderData}
            />
          </>
        )}
      </section>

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
    </NotionPage>
  );
}

export default AdminOrganizationsPage;
