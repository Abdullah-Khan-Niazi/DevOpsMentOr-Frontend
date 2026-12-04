import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import { useScrollReveal } from './hooks';
import { SiteLayout } from './components/SiteLayout';
import { Button, ErrorState, Skeleton, TabSwitcher } from '@/shared/components';
import { SiteAccordion } from './components/SiteAccordion';
import { FAQ_CATEGORIES } from './siteData';
import { PricingCheckoutSection, usePricingPlans } from '@/features/pricing';
import type { BillingCycle, PlanTier } from '@/features/pricing';
import { useAuthStore } from '@/features/auth/stores/authStore';
import './styles/SiteSubPage.css';
import './PricingPage.css';

const CYCLE_ITEMS = [
  { id: 'monthly', label: 'Monthly', icon: 'calendar' },
  { id: 'annual', label: 'Yearly', icon: 'bookmark' },
] as const;

const COMPARISON_ROWS: ReadonlyArray<{
  label: string;
  value: (plan: PlanTier) => string;
}> = [
  { label: 'Premium labs', value: (p) => yesNo(p.features.premiumLabsAccess) },
  { label: 'Premium courses', value: (p) => yesNo(p.features.premiumCoursesAccess) },
  { label: 'AI Mentor', value: (p) => yesNo(p.features.aiMentorAccess) },
  { label: 'Lab session length', value: (p) => `${p.features.labTtlHours} hours` },
  { label: 'Lab session extension', value: (p) => yesNo(p.features.labExtensionAllowed) },
  { label: 'Certificates', value: (p) => yesNo(p.features.certificatesIncluded) },
  { label: 'Downloadable resources', value: (p) => yesNo(p.features.downloadableResources) },
  { label: 'Priority support', value: (p) => yesNo(p.features.prioritySupport) },
];

function yesNo(value: boolean): string {
  return value ? 'Included' : 'Not included';
}

function formatPrice(usd: number): string {
  if (usd === 0) {
    return '$0';
  }
  return `$${usd.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function planFeatureList(plan: PlanTier): string[] {
  const f = plan.features;
  const list: string[] = [];
  if (f.premiumLabsAccess) list.push('Premium labs');
  if (f.premiumCoursesAccess) list.push('Premium courses');
  if (f.aiMentorAccess) list.push('AI Mentor');
  if (f.certificatesIncluded) list.push('Certificates');
  if (f.downloadableResources) list.push('Downloadable resources');
  if (f.prioritySupport) list.push('Priority support');
  list.push(`${f.labTtlHours}-hour lab sessions`);
  return list;
}

/** Yearly saving vs twelve monthly payments, as whole percent across paid plans. */
function yearlySavingPercent(plans: PlanTier[]): number {
  const paid = plans.filter((p) => p.monthlyPriceUsd > 0 && p.annualPriceUsd > 0);
  if (paid.length === 0) {
    return 0;
  }
  const best = Math.max(...paid.map((p) => 1 - p.annualPriceUsd / (p.monthlyPriceUsd * 12)));
  return Math.max(0, Math.round(best * 100));
}

/** The raised plan: the middle plan of three or more, otherwise the first paid plan. */
function pickRecommended(plans: PlanTier[]): string | null {
  const paid = plans.filter((p) => p.planType !== 'free');
  if (paid.length === 0) {
    return null;
  }
  return paid[Math.floor((paid.length - 1) / 2)].planType;
}

export default function PricingPage() {
  const headerRevealRef = useScrollReveal<HTMLDivElement>();
  const plansRevealRef = useScrollReveal<HTMLDivElement>();
  const tableRevealRef = useScrollReveal<HTMLDivElement>();
  const orgRevealRef = useScrollReveal<HTMLDivElement>();
  const faqRevealRef = useScrollReveal<HTMLDivElement>();
  const checkoutRevealRef = useScrollReveal<HTMLDivElement>();
  const ctaRevealRef = useScrollReveal<HTMLDivElement>();

  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { data: catalog, isLoading, isError, refetch } = usePricingPlans();

  const plans = catalog?.plans ?? [];
  const recommended = pickRecommended(plans);
  const saving = yearlySavingPercent(plans);

  const paidHref = isAuthenticated
    ? '#checkout'
    : `${ROUTES.LOGIN}?redirect=${encodeURIComponent(ROUTES.PRICING)}`;

  return (
    <SiteLayout>
      <div className="prc-page">
        <section className="prc-header-section site-section--void" aria-labelledby="prc-headline">
          <div className="site-container">
            <div className="site-reveal" ref={headerRevealRef}>
              <h1 id="prc-headline" className="ssp-headline">
                Pricing
              </h1>
              <p className="ssp-subhead">
                Start free and upgrade when you want premium labs, courses, and certificates.
                Universities and teams are set up directly.
              </p>
            </div>
          </div>
        </section>

        <section className="prc-plans-section site-section--base" aria-label="Plans">
          <div className="site-container">
            <div className="site-reveal" ref={plansRevealRef}>
              <div className="prc-cycle">
                <TabSwitcher
                  items={CYCLE_ITEMS}
                  value={cycle}
                  onChange={setCycle}
                  ariaLabel="Billing cycle"
                />
                <p className="prc-cycle__note" aria-live="polite">
                  {saving > 0
                    ? cycle === 'annual'
                      ? `Yearly billing saves up to ${saving}% compared with paying monthly.`
                      : `Switch to yearly and save up to ${saving}%.`
                    : 'Prices shown in US dollars.'}
                </p>
              </div>

              {isLoading ? (
                <div className="prc-plans" aria-busy="true">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="prc-plan-skeleton" />
                  ))}
                </div>
              ) : isError || !catalog ? (
                <ErrorState
                  title="Plans unavailable"
                  message="We could not load the plans. Check your connection and try again."
                  onRetry={() => void refetch()}
                  retryLabel="Reload plans"
                />
              ) : (
                <div className="prc-plans site-stagger">
                  {plans.map((plan) => {
                    const isFree = plan.planType === 'free';
                    const raised = plan.planType === recommended;
                    const price = cycle === 'monthly' ? plan.monthlyPriceUsd : plan.annualPriceUsd;
                    return (
                      <article
                        key={plan.planType}
                        className={`prc-plan${raised ? ' prc-plan--raised' : ''}`}
                      >
                        <h2 className="prc-plan__name">{plan.displayName}</h2>
                        <p className="prc-plan__price">
                          {formatPrice(price)}
                          {isFree ? null : (
                            <span className="prc-plan__cycle">
                              {' '}
                              / {cycle === 'monthly' ? 'month' : 'year'}
                            </span>
                          )}
                        </p>
                        <ul className="prc-plan__features">
                          {planFeatureList(plan).map((text) => (
                            <li key={text}>{text}</li>
                          ))}
                        </ul>
                        <div className="prc-plan__cta">
                          <Button
                            href={isFree ? ROUTES.SIGNUP : paidHref}
                            variant={raised ? 'secondary' : 'primary'}
                            size="md"
                            className="prc-btn-full"
                          >
                            {isFree ? 'Start free' : `Choose ${plan.displayName}`}
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {plans.length > 0 ? (
          <section
            className="prc-table-section site-section--void"
            aria-labelledby="prc-table-title"
          >
            <div className="site-container">
              <div className="site-reveal" ref={tableRevealRef}>
                <h2 id="prc-table-title" className="ssp-title">
                  What you get
                </h2>
                <div className="prc-table-wrap">
                  <table className="prc-table">
                    <thead>
                      <tr>
                        <th scope="col" className="prc-table__corner">
                          <span className="prc-sr">Feature</span>
                        </th>
                        {plans.map((plan) => (
                          <th key={plan.planType} scope="col">
                            {plan.displayName}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {COMPARISON_ROWS.map((row) => (
                        <tr key={row.label}>
                          <th scope="row">{row.label}</th>
                          {plans.map((plan) => (
                            <td key={plan.planType}>{row.value(plan)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <section className="prc-org-section site-section--base" aria-labelledby="prc-org-title">
          <div className="site-container">
            <div className="site-reveal" ref={orgRevealRef}>
              <div className="prc-org">
                <div className="prc-org__copy">
                  <h2 id="prc-org-title" className="ssp-title prc-org__title">
                    For organizations
                  </h2>
                  <p className="ssp-card__body">
                    Run classes, assign courses, follow every student&rsquo;s progress, and issue
                    verifiable certificates. Organizations are set up with you directly.
                  </p>
                </div>
                <Button href={ROUTES.ORGANIZATIONS} variant="secondary" withArrow size="md">
                  See how organizations work
                </Button>
              </div>
            </div>
          </div>
        </section>

        {isAuthenticated ? (
          <section
            id="checkout"
            className="prc-checkout-section site-section--void"
            aria-label="Subscribe"
          >
            <div className="site-container">
              <div className="site-reveal" ref={checkoutRevealRef}>
                <h2 className="ssp-title">Subscribe</h2>
                <PricingCheckoutSection />
              </div>
            </div>
          </section>
        ) : null}

        <section className="prc-faq-section site-section--base" aria-labelledby="prc-faq-headline">
          <div className="site-container">
            <div className="site-reveal" ref={faqRevealRef}>
              <h2 id="prc-faq-headline" className="ssp-title">
                Frequently asked questions
              </h2>
              <div className="prc-faq-categories site-stagger">
                {FAQ_CATEGORIES.map((cat) => (
                  <div key={cat.id} className="prc-faq-category-block">
                    <h3 className="prc-faq-category-label">{cat.label}</h3>
                    <SiteAccordion items={cat.items} allowMultiple />
                  </div>
                ))}
              </div>
              <p className="prc-faq-footer-text">
                Still have questions?{' '}
                <Link to={ROUTES.CONTACT} className="ssp-text-link">
                  Contact us
                </Link>
              </p>
            </div>
          </div>
        </section>

        <section className="ssp-cta-section site-section--void" aria-label="Get started">
          <div className="site-container">
            <div className="site-reveal ssp-cta-inner" ref={ctaRevealRef}>
              <h2 className="ssp-cta-headline">Start learning today.</h2>
              <p className="ssp-cta-body">Create a free account and open your first lab.</p>
              <Button href={ROUTES.SIGNUP} variant="primary" withArrow size="md">
                Start free
              </Button>
            </div>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}
