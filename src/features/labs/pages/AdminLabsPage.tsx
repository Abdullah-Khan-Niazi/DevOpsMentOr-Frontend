import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DeleteEntityDialog } from '@/features/curriculum/components/admin/DeleteEntityDialog';
import {
  LabSpecDrawer,
  type LabEditorTab,
} from '@/features/curriculum/components/admin/labSpec/LabSpecDrawer';
import {
  Button,
  DataTable,
  DataToolbar,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Switch,
  type DataTableColumn,
  toast,
} from '@/shared/components';
import { mutationStatus, useClientTable, usePermission } from '@/shared/hooks';
import { hasCode } from '@/shared/services/apiError';
import { pluralize } from '@/shared/utils';
import {
  useAdminLabs,
  useDeleteLab,
  useDuplicateLab,
  useExportLab,
  useSetLabActive,
} from '../hooks/useAdminLabs';
import type { AdminLabDto } from '../types/admin';
import { labReadinessLabel } from '../utils/labReadiness';
import { AdminLabsPageSkeleton } from './AdminLabsPageSkeleton';

// Staff labs library: create ("New lab"), edit, duplicate, export as JSON, activate and delete.
// One drawer (`LabSpecDrawer`) edits everything about a lab, driven by the URL:
// `?drawer=lab-new`, `?drawer=lab:<labId>` (Details) or `?drawer=lab-spec:<labId>` (Tasks & steps).

const LABS_PERMISSION = 'platform.labs.manage';
const NEW_LAB_PARAM = 'lab-new';
const LAB_PARAM = /^(lab|lab-spec):(\d+)$/;

interface LabDrawerTarget {
  /** Null = new lab. */
  labId: number | null;
  tab: LabEditorTab;
}

/** What `?drawer=` asks for, or null when it is something else. */
function drawerTargetFromParam(raw: string | null): LabDrawerTarget | null {
  if (raw === NEW_LAB_PARAM) return { labId: null, tab: 'details' };
  const match = raw ? LAB_PARAM.exec(raw) : null;
  const id = match ? Number(match[2]) : 0;
  if (!match || id <= 0) return null;
  return { labId: id, tab: match[1] === 'lab' ? 'details' : 'tasks' };
}

const ACTIVE_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

const READINESS_OPTIONS = [
  { value: 'ready', label: 'Ready' },
  { value: 'not-ready', label: 'Not ready' },
];

/* ── Page ──────────────────────────────────────────────────────────────── */

/** Saves a lab export as `<slug>.json` through a temporary link. */
function downloadJson(fileName: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** `embedded`: rendered as a tab inside a hub page, which owns the title. */
export function AdminLabsPage({ embedded = false }: { embedded?: boolean } = {}) {
  const labs = useAdminLabs();
  const setActive = useSetLabActive();
  const deleteLab = useDeleteLab();
  const duplicateLab = useDuplicateLab();
  const exportLab = useExportLab();
  const canManage = usePermission(LABS_PERMISSION);
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminLabDto | null>(null);
  const [activeFilter, setActiveFilter] = useState('');
  const [readinessFilter, setReadinessFilter] = useState('');

  function resetFilters() {
    setSearch('');
    setActiveFilter('');
    setReadinessFilter('');
  }

  // The lab drawer follows the URL; the last target is kept so its exit animation plays.
  const target = drawerTargetFromParam(searchParams.get('drawer'));
  const [lastTarget, setLastTarget] = useState<LabDrawerTarget | null>(target);
  const [drawerSession, setDrawerSession] = useState(0);
  const [drawerWasClosed, setDrawerWasClosed] = useState(target === null);
  const targetChanged =
    target !== null &&
    (lastTarget === null || target.labId !== lastTarget.labId || target.tab !== lastTarget.tab);
  if (targetChanged || (target !== null && drawerWasClosed)) {
    setLastTarget(target);
    setDrawerSession((value) => value + 1);
    setDrawerWasClosed(false);
  } else if (target === null && !drawerWasClosed) {
    setDrawerWasClosed(true);
  }

  function openDrawer(param: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set('drawer', param);
      return next;
    });
  }

  function closeDrawer() {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('drawer');
      return next;
    });
  }

  function handleDuplicate(lab: AdminLabDto) {
    duplicateLab.mutate(lab.labId, {
      onSuccess: (copy) => {
        toast.success(`Duplicated as ${copy.labName}.`);
        openDrawer(`lab:${copy.labId}`);
      },
      onError: (error) => toast.error(error),
    });
  }

  function handleExport(lab: AdminLabDto) {
    exportLab.mutate(lab.labId, {
      onSuccess: (result) => downloadJson(`${lab.slug}.json`, result),
      onError: (error) => toast.error(error),
    });
  }

  function setLabActive(lab: AdminLabDto, isActive: boolean) {
    setActive.mutate(
      { labId: lab.labId, isActive },
      {
        onError: (error) => {
          if (hasCode(error, 'LAB_NOT_READY')) {
            toast.error(
              `Not ready to activate: ${labReadinessLabel(lab).replace('Not ready: ', '')}.`,
              {
                action: { label: 'Open lab', onClick: () => openDrawer(`lab:${lab.labId}`) },
              },
            );
          } else {
            toast.error(error);
          }
        },
      },
    );
  }

  const allLabs = labs.data ?? [];
  const needle = search.trim().toLowerCase();
  const filtersActive = search.trim() !== '' || activeFilter !== '' || readinessFilter !== '';
  const visibleLabs = allLabs.filter(
    (lab) =>
      (needle === '' ||
        lab.labName.toLowerCase().includes(needle) ||
        lab.slug.toLowerCase().includes(needle)) &&
      (activeFilter === '' || lab.isActive === (activeFilter === 'active')) &&
      (readinessFilter === '' || lab.ready === (readinessFilter === 'ready')),
  );

  const columns: DataTableColumn<AdminLabDto>[] = [
    {
      id: 'labName',
      header: 'Lab',
      sortValue: (lab) => lab.labName.toLowerCase(),
      render: (lab) => (
        <>
          <div className="flex items-center gap-1.5 font-medium">
            {lab.isPremium ? (
              <Icon name="lock" size={14} title="Premium lab" className="text-muted" />
            ) : null}
            <span>{lab.labName}</span>
          </div>
          <div className="font-mono text-xs text-muted [overflow-wrap:anywhere]">{lab.slug}</div>
        </>
      ),
    },
    {
      id: 'difficulty',
      header: 'Difficulty',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      sortValue: (lab) => (lab.difficultyName ?? '').toLowerCase(),
      render: (lab) => lab.difficultyName ?? 'Not set',
    },
    {
      id: 'steps',
      header: 'Steps',
      hideBelow: 'md',
      className: 'tabular-nums',
      sortValue: (lab) => lab.stepCount,
      render: (lab) => lab.stepCount,
    },
    {
      id: 'readiness',
      header: 'Readiness',
      hideBelow: 'sm',
      sortValue: (lab) => (lab.ready ? 1 : 0),
      render: (lab) => (
        <Icon
          name={lab.ready ? 'check-circle' : 'warning'}
          size={18}
          title={labReadinessLabel(lab)}
          className={lab.ready ? 'text-success' : 'text-warning'}
        />
      ),
    },
    {
      id: 'usage',
      header: 'Usage',
      hideBelow: 'xl',
      nowrap: true,
      muted: true,
      sortValue: (lab) => lab.usage.itemIds.length,
      render: (lab) => {
        const moduleCount = lab.usage.itemIds.length;
        return pluralize(moduleCount, 'module', 'modules');
      },
    },
    {
      id: 'active',
      header: 'Active',
      sortValue: (lab) => (lab.isActive ? 1 : 0),
      render: (lab) => (
        <Switch
          hideLabel
          label={`Active: ${lab.labName}`}
          checked={lab.isActive}
          disabled={!canManage}
          status={setActive.variables?.labId === lab.labId ? mutationStatus(setActive) : 'idle'}
          onCheckedChange={(next) => setLabActive(lab, next)}
        />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      className: 'max-sm:w-28',
      render: (lab) =>
        canManage ? (
          <div className="flex flex-nowrap items-center justify-end gap-1 max-sm:flex-wrap">
            <IconButton
              icon="edit"
              label={`Edit ${lab.labName}`}
              onClick={() => openDrawer(`lab:${lab.labId}`)}
            />
            <IconButton
              icon="checklist"
              label={`Edit steps for ${lab.labName}`}
              onClick={() => openDrawer(`lab-spec:${lab.labId}`)}
            />
            <IconButton
              icon="copy"
              label={`Duplicate ${lab.labName}`}
              status={duplicateLab.variables === lab.labId ? mutationStatus(duplicateLab) : 'idle'}
              onClick={() => handleDuplicate(lab)}
            />
            <IconButton
              icon="download"
              label={`Export ${lab.labName} as JSON`}
              tooltipAlign="end"
              status={exportLab.variables === lab.labId ? mutationStatus(exportLab) : 'idle'}
              onClick={() => handleExport(lab)}
            />
            <IconButton
              icon="delete"
              tone="danger"
              label={`Delete ${lab.labName}`}
              tooltipAlign="end"
              onClick={() => setDeleteTarget(lab)}
            />
          </div>
        ) : null,
    },
  ];

  const table = useClientTable(visibleLabs, columns, {
    resetKey: `${needle}|${activeFilter}|${readinessFilter}`,
  });

  if (labs.isPending) {
    return <AdminLabsPageSkeleton />;
  }

  const newLabAction = canManage ? (
    <Button variant="primary" size="sm" iconName="plus" onClick={() => openDrawer(NEW_LAB_PARAM)}>
      New lab
    </Button>
  ) : null;

  const deleteInUse = deleteTarget !== null && deleteTarget.usage.itemIds.length > 0;

  let content: ReactNode;
  if (labs.isError) {
    content = <ErrorState error={labs.error} onRetry={() => void labs.refetch()} />;
  } else if (allLabs.length === 0) {
    content = (
      <EmptyState
        icon="lab"
        title="No labs yet"
        action={
          canManage ? (
            <Button variant="secondary" onClick={() => openDrawer(NEW_LAB_PARAM)}>
              New lab
            </Button>
          ) : undefined
        }
      />
    );
  } else {
    content = (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <DataToolbar>
          <SearchInput
            label="Search labs"
            value={search}
            onValueChange={setSearch}
            size="sm"
            className="min-w-0 flex-1 basis-56"
          />
          <Select
            aria-label="Filter by status"
            size="sm"
            inline
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            options={ACTIVE_OPTIONS}
            placeholder="All statuses"
          />
          <Select
            aria-label="Filter by readiness"
            size="sm"
            inline
            value={readinessFilter}
            onChange={(e) => setReadinessFilter(e.target.value)}
            options={READINESS_OPTIONS}
            placeholder="All readiness"
          />
          {filtersActive ? (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset
            </Button>
          ) : null}
          {embedded && newLabAction ? (
            <div className="data-toolbar__end">{newLabAction}</div>
          ) : null}
        </DataToolbar>
        {visibleLabs.length === 0 ? (
          <EmptyState
            icon="search"
            title="No labs match"
            message="Nothing matches the current search or filters."
            action={
              filtersActive ? (
                <Button variant="secondary" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable
              label="Labs"
              rows={table.rows}
              rowKey={(lab) => lab.labId}
              columns={table.columns}
              sort={table.sort}
            />
            <Pagination {...table.pagination} />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      {embedded ? null : <PageHeader title="Labs" actions={newLabAction} />}

      {content}

      {lastTarget ? (
        <LabSpecDrawer
          key={drawerSession}
          open={target !== null}
          labId={lastTarget.labId}
          initialTab={lastTarget.tab}
          onClose={closeDrawer}
          onCreated={(labId) => openDrawer(`lab:${labId}`)}
        />
      ) : null}

      <Modal
        open={deleteInUse}
        onClose={() => setDeleteTarget(null)}
        title="Lab in use"
        size="sm"
        footer={
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            Close
          </Button>
        }
      >
        {deleteTarget ? (
          <div className="flex flex-col gap-2 text-sm">
            <p>
              {deleteTarget.labName} is used by{' '}
              {pluralize(deleteTarget.usage.itemIds.length, 'module item', 'module items')}:
            </p>
            <ul className="font-mono text-xs text-muted">
              {deleteTarget.usage.itemIds.map((itemId) => (
                <li key={itemId}>Module item {itemId}</li>
              ))}
            </ul>
            <p>Remove the lab from those module items before deleting it.</p>
          </div>
        ) : null}
      </Modal>

      <DeleteEntityDialog
        open={deleteTarget !== null && !deleteInUse}
        entityLabel="lab"
        onConfirm={async () => {
          if (deleteTarget) await deleteLab.mutateAsync(deleteTarget.labId);
        }}
        onClose={() => setDeleteTarget(null)}
        insteadAction={
          deleteTarget
            ? {
                label: 'Deactivate instead',
                onClick: () =>
                  setActive.mutateAsync({ labId: deleteTarget.labId, isActive: false }),
              }
            : undefined
        }
      />
    </div>
  );
}

export default AdminLabsPage;
