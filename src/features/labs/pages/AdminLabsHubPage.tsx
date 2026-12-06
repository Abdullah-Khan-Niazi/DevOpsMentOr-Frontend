import { NotionPage, NotionTitle, TabSwitcher } from '@/shared/components';
import { usePermission, useUrlState } from '@/shared/hooks';
import { AdminLabInstancesPage } from './AdminLabInstancesPage';
import { AdminLabsPage } from './AdminLabsPage';

const TAB_IDS = ['catalog', 'instances'] as const;
type LabsTab = (typeof TAB_IDS)[number];

/**
 * Labs in one place: the lab catalog (authoring) and the live instance fleet, as tabs.
 * Each tab only appears for admins holding its permission.
 */
export default function AdminLabsHubPage() {
  const canManage = usePermission('platform.labs.manage');
  const canOperate = usePermission('platform.labs.admin');
  const fallback: LabsTab = canManage ? 'catalog' : 'instances';
  const [requested, setTab] = useUrlState<LabsTab>('view', TAB_IDS, fallback);
  const tab: LabsTab =
    requested === 'catalog' && !canManage
      ? 'instances'
      : requested === 'instances' && !canOperate
        ? 'catalog'
        : requested;
  const items = [
    ...(canManage ? [{ id: 'catalog' as const, label: 'Lab catalog', icon: 'lab' as const }] : []),
    ...(canOperate
      ? [{ id: 'instances' as const, label: 'Live instances', icon: 'container' as const }]
      : []),
  ];
  return (
    <NotionPage>
      <NotionTitle icon="lab" title="Labs" />
      {items.length > 1 ? (
        <TabSwitcher<LabsTab>
          ariaLabel="Lab sections"
          value={tab}
          onChange={setTab}
          items={items}
        />
      ) : null}
      {tab === 'catalog' ? <AdminLabsPage embedded /> : <AdminLabInstancesPage embedded />}
    </NotionPage>
  );
}
