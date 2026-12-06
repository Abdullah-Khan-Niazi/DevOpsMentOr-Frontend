import { NotionPage, NotionTitle, TabSwitcher } from '@/shared/components';
import { useUrlState } from '@/shared/hooks';
import { AdminModerationPage } from './AdminModerationPage';
import { AdminReportsPage } from './AdminReportsPage';

const TAB_IDS = ['reports', 'content'] as const;
type ModerationTab = (typeof TAB_IDS)[number];

/**
 * One moderation workflow: the report queue (what users flagged) and the content review of
 * reviews and comments, as tabs. Replaces the separate Moderation and Report queue pages.
 */
export default function AdminModerationHubPage() {
  const [tab, setTab] = useUrlState<ModerationTab>('view', TAB_IDS, 'reports');
  return (
    <NotionPage>
      <NotionTitle icon="flag" title="Moderation" />
      <TabSwitcher<ModerationTab>
        ariaLabel="Moderation sections"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'reports', label: 'Report queue', icon: 'reports' },
          { id: 'content', label: 'Reviews & comments', icon: 'chat' },
        ]}
      />
      {tab === 'reports' ? <AdminReportsPage embedded /> : <AdminModerationPage embedded />}
    </NotionPage>
  );
}
