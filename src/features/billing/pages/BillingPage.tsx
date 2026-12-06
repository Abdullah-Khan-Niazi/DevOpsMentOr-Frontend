import { useLocation } from 'react-router-dom';
import { Button, Callout, NotionPage, NotionTitle } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useActiveRole, useUrlState } from '@/shared/hooks';
import type { ActiveRoleState } from '@/shared/hooks';
import type { BillingSection } from '../components/BillingSections';
import { LearnerBilling } from '../components/LearnerBilling';
import { OrgAdminBilling } from '../components/OrgAdminBilling';
import { OrgMemberBilling } from '../components/OrgMemberBilling';

interface PaidOrderState {
  paidOrder?: { orderNumber: string; planName: string };
}

/** Sections each active role can open through `?section=`; others fall back to `plan`. */
const SECTIONS_BY_ROLE: Record<ActiveRoleState['role'], readonly BillingSection[]> = {
  individual_learner: ['plan', 'payment-methods', 'history'],
  org_admin: ['plan', 'payment-methods', 'history'],
  org_student: ['plan'],
  professor: ['plan'],
  platform_admin: ['plan'],
};

/**
 * SCR-F9-02..04: one role-aware billing page at `/settings/billing`
 * (`?section=plan|payment-methods|history`). It is also the Stripe portal
 * return URL and the checkout success target (`location.state.paidOrder`).
 */
export function BillingPage() {
  const { role } = useActiveRole();
  const location = useLocation();
  const [section, setSection] = useUrlState<BillingSection>(
    'section',
    SECTIONS_BY_ROLE[role],
    'plan',
  );
  const paidOrder = (location.state as PaidOrderState | null)?.paidOrder ?? null;

  const notice = paidOrder ? (
    <Callout icon="check-circle" title="Payment received">
      Order {paidOrder.orderNumber} is paid. {paidOrder.planName} is now active on your account.
    </Callout>
  ) : null;

  switch (role) {
    case 'individual_learner':
      return <LearnerBilling section={section} onSectionChange={setSection} notice={notice} />;
    case 'org_admin':
      return <OrgAdminBilling section={section} onSectionChange={setSection} notice={notice} />;
    case 'org_student':
    case 'professor':
      return <OrgMemberBilling notice={notice} />;
    case 'platform_admin':
      return (
        <NotionPage>
          <NotionTitle icon="card" title="Billing" />
          <Callout
            icon="info"
            title="No personal billing for platform admins"
            action={
              <Button variant="secondary" size="sm" href={ROUTES.ADMIN_BILLING}>
                Platform billing
              </Button>
            }
          >
            Subscriptions, orders and coupons for the whole platform are in Platform billing.
          </Callout>
        </NotionPage>
      );
  }
}

export default BillingPage;
