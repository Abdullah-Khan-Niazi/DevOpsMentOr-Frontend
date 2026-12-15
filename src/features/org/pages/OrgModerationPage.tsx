import { NotionPage, NotionTitle } from '@/shared/components';
import { AdminReportsPage } from '@/features/admin/moderation/pages/AdminReportsPage';

/**
 * Moderation for organization staff: the same report queue as the platform one, limited by the server
 * to your own members (org admin) or your own students (professor). Reviews and courses are platform
 * wide, so they never appear here.
 */
export default function OrgModerationPage() {
  return (
    <NotionPage>
      <NotionTitle icon="flag" title="Moderation" />
      <p className="m-0 max-w-3xl text-muted">
        Reports about comments and members in your organization. You can hide a comment, resolve a
        report or dismiss it. Reviews and courses are handled by the platform team.
      </p>
      <AdminReportsPage embedded scope="org" />
    </NotionPage>
  );
}
