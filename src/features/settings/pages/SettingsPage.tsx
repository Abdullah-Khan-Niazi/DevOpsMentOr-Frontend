import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Callout,
  Icon,
  NotionPage,
  NotionTitle,
  TabSwitcher,
  type IconName,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useActiveRole, usePermission, useUrlState } from '@/shared/hooks';
import { cn } from '@/shared/utils';
import { NotificationPreferencesSection } from '@/features/notifications/components/NotificationPreferencesSection';
import { ProfileSection } from '@/features/profile/components/ProfileSection';
import { VpnSection } from '@/features/labs/components/VpnSection';
import {
  ApiTokensSection,
  LoginHistorySection,
  PreferencesSection,
  SecuritySection,
} from '../components';
import './SettingsPage.css';

const SECTION_IDS = [
  'profile',
  'preferences',
  'notifications',
  'security',
  'api-tokens',
  'vpn',
] as const;
type SectionId = (typeof SECTION_IDS)[number];

interface SectionDef {
  id: SectionId;
  label: string;
  icon: IconName;
  render: () => ReactNode;
}

/**
 * Account settings: everything about *your* account in one page, whatever role you are acting
 * as. Sections replace the old fine-grained routes (/profile/edit, /settings/preferences,
 * /settings/notifications, /settings/security, /settings/login-history, /settings/api-tokens,
 * /settings/vpn), which redirect here with `?section=`. Workspace settings (organization,
 * platform) live in their own workspace and are linked, never mixed in.
 */
export default function SettingsPage() {
  const { role, isLearner } = useActiveRole();
  const canNotify = usePermission('notifications:preferences:write');
  const canTokens = usePermission('auth:apitoken:read');
  const canLabs = usePermission('labs:instance:read');

  const sections: SectionDef[] = [
    { id: 'profile', label: 'Profile', icon: 'person', render: () => <ProfileSection /> },
    {
      id: 'preferences',
      label: 'Preferences',
      icon: 'settings',
      render: () => <PreferencesSection />,
    },
    ...(canNotify
      ? [
          {
            id: 'notifications' as const,
            label: 'Notifications',
            icon: 'bell' as const,
            render: () => <NotificationPreferencesSection />,
          },
        ]
      : []),
    {
      id: 'security',
      label: 'Security & sign-in',
      icon: 'shield',
      render: () => (
        <>
          <SecuritySection />
          <section data-settings-block>
            <h3 className="settings-block__title">Recent sign-ins</h3>
            <LoginHistorySection />
          </section>
        </>
      ),
    },
    ...(canTokens
      ? [
          {
            id: 'api-tokens' as const,
            label: 'API tokens',
            icon: 'key' as const,
            render: () => <ApiTokensSection />,
          },
        ]
      : []),
    // The lab VPN only matters to people who run labs.
    ...(canLabs && isLearner
      ? [
          {
            id: 'vpn' as const,
            label: 'Lab VPN',
            icon: 'vpn' as const,
            render: () => <VpnSection />,
          },
        ]
      : []),
  ];

  const [requested, setSection] = useUrlState<SectionId>('section', SECTION_IDS, 'profile');
  const active = sections.find((section) => section.id === requested) ?? sections[0];

  const workspaceLink =
    role === 'platform_admin'
      ? {
          to: ROUTES.ADMIN_SETTINGS,
          label: 'Platform settings',
          what: 'platform-wide configuration',
        }
      : role === 'org_admin'
        ? { to: ROUTES.ORG_SETTINGS, label: 'Organization settings', what: 'your organization' }
        : null;
  const billingLink =
    role === 'platform_admin'
      ? { to: ROUTES.ADMIN_BILLING, label: 'Platform billing' }
      : role === 'org_admin'
        ? { to: ROUTES.BILLING, label: 'Billing & seats' }
        : { to: ROUTES.BILLING, label: 'Billing' };

  return (
    <NotionPage>
      <NotionTitle icon="settings" title="Account settings" />

      <div className="settings-layout">
        <nav className="settings-rail" aria-label="Account settings sections">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              className={cn(
                'settings-rail__item state-layer',
                section.id === active.id && 'is-selected',
              )}
              aria-current={section.id === active.id ? 'page' : undefined}
              onClick={() => setSection(section.id)}
            >
              <Icon name={section.icon} size={18} />
              {section.label}
            </button>
          ))}
          <Link to={billingLink.to} className="settings-rail__item state-layer">
            <Icon name="card" size={18} />
            {billingLink.label}
            <Icon name="arrow-right" size={14} className="settings-rail__out" />
          </Link>
        </nav>

        <div className="settings-mobile-tabs">
          <TabSwitcher<SectionId>
            ariaLabel="Account settings sections"
            size="sm"
            value={active.id}
            onChange={setSection}
            items={sections.map(({ id, label, icon }) => ({ id, label, icon }))}
          />
          <Link to={billingLink.to} className="settings-rail__item state-layer">
            <Icon name="card" size={18} />
            {billingLink.label}
            <Icon name="arrow-right" size={14} className="settings-rail__out" />
          </Link>
        </div>

        <div className="settings-content">
          <h2 className="settings-content__title">{active.label}</h2>
          {active.id === 'profile' && workspaceLink ? (
            <Callout icon="info" title={`Looking for ${workspaceLink.label.toLowerCase()}?`}>
              This page is about your own account. Settings for {workspaceLink.what} are in{' '}
              <Link to={workspaceLink.to} className="font-medium underline underline-offset-2">
                {workspaceLink.label}
              </Link>
              .
            </Callout>
          ) : null}
          <div className="settings-content__body">{active.render()}</div>
        </div>
      </div>
    </NotionPage>
  );
}
