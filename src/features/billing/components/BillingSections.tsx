import type { ReactNode } from 'react';
import { TabPanel, TabSwitcher, type TabSwitcherItem } from '@/shared/components';

export type BillingSection = 'plan' | 'payment-methods' | 'history';

export const BILLING_SECTION_PREFIX = 'billing-section';

export interface BillingSectionsProps {
  items: ReadonlyArray<TabSwitcherItem<BillingSection>>;
  value: BillingSection;
  onChange: (next: BillingSection) => void;
  panels: Partial<Record<BillingSection, ReactNode>>;
}

/** `?section=` tabs of the billing page; a single section renders without a switcher. */
export function BillingSections({ items, value, onChange, panels }: BillingSectionsProps) {
  return (
    <>
      {items.length > 1 ? (
        <TabSwitcher
          items={items}
          value={value}
          onChange={onChange}
          ariaLabel="Billing sections"
          idPrefix={BILLING_SECTION_PREFIX}
        />
      ) : null}
      {items.map((item) =>
        items.length > 1 ? (
          <TabPanel
            key={item.id}
            idPrefix={BILLING_SECTION_PREFIX}
            id={item.id}
            active={item.id === value}
            className="grid gap-6"
          >
            {panels[item.id]}
          </TabPanel>
        ) : (
          <div key={item.id} className="grid gap-6">
            {panels[item.id]}
          </div>
        ),
      )}
    </>
  );
}
