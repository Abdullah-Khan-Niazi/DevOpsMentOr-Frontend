import { Card } from '@/shared/components';
import { useCountUp } from '@/shared/hooks';
import type { AdminBillingOverview } from '../types';
import './billing-kpi-strip.css';

function formatMoney(usd: number): string {
  return `$${usd.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

/** SCR-F9-05: billing KPI strip (BIL-22). */
export function BillingKpiStrip({ overview }: { overview: AdminBillingOverview }) {
  const kpis = [
    { label: 'Active subscriptions', value: overview.activeSubscriptions, money: false },
    { label: 'MRR estimate', value: overview.monthlyRevenue, money: true },
    { label: 'Active coupons', value: overview.activeCoupons, money: false },
    { label: 'Pending refunds', value: overview.openRefundFlags, money: false },
  ];

  return (
    <div className="billing-kpi-strip enter-stagger">
      {kpis.map((kpi) => (
        <BillingKpiTile key={kpi.label} {...kpi} />
      ))}
    </div>
  );
}

function BillingKpiTile({ label, value, money }: { label: string; value: number; money: boolean }) {
  const counted = useCountUp(value) ?? value;
  return (
    <Card className="billing-kpi-strip__tile">
      <span className="billing-kpi-strip__value">
        {money ? formatMoney(counted) : Math.round(counted).toLocaleString()}
      </span>
      <span className="billing-kpi-strip__label">{label}</span>
    </Card>
  );
}

export default BillingKpiStrip;
