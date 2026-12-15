import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import { useScrollReveal } from './hooks';
import { SiteLayout } from './components/SiteLayout';
import { Button, ErrorState, Skeleton, TabSwitcher } from '@/shared/components';
import { SiteAccordion, type AccordionItemData } from './components/SiteAccordion';
import { ProductFrame } from './components/ProductFrame';
import { ParallaxShot } from './components/ParallaxShot';
import { Icon } from '@/shared/components/Icon';
import { LabClip } from '@/shared/components/LabClip/LabClip';
import audienceTeam from '@/assets/home/audience-team.webp';
import { PricingCheckoutSection, planShortName, usePricingPlans } from '@/features/pricing';
import type { BillingCycle, CheckoutPreset, PlanTier } from '@/features/pricing';
import { useCurrentSubscription } from '@/features/billing';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { getDefaultRouteForUser } from '@/features/auth/utils/rbac';
import './styles/SiteSubPage.css';
import './PricingPage.css';

const CYCLE_ITEMS = [
  { id: 'monthly', label: 'Monthly', icon: 'calendar' },
  { id: 'annual', label: 'Yearly', icon: 'bookmark' },
] as const;

type Cell = boolean | string;

const COMPARISON_ROWS: ReadonlyArray<{ label: string; value: (plan: PlanTier) => Cell }> = [
  { label: 'Premium labs', value: (p) => p.features.premiumLabsAccess },
  { label: 'Premium courses', value: (p) => p.features.premiumCoursesAccess },
  { label: 'AI Mentor', value: (p) => p.features.aiMentorAccess },
  { label: 'Lab session length', value: (p) => `${p.features.labTtlHours} hours` },
  { label: 'Lab session extension', value: (p) => p.features.labExtensionAllowed },
  { label: 'Certificates', value: (p) => p.features.certificatesIncluded },
  { label: 'Downloadable resources', value: (p) => p.features.downloadableResources },
  { label: 'Priority support', value: (p) => p.features.prioritySupport },
];

function CellValue({ value }: { value: Cell }) {
  if (typeof value === 'string') return <>{value}</>;
  return value ? (
    <>
      <Icon name="check" size={18} className="prc-yes" />
      <span className="prc-sr">Included</span>
    </>
  ) : (
    <>
      <Icon name="minus" size={18} className="prc-no" />
      <span className="prc-sr">Not included</span>
    </>
  );
}

const PLAN_BLURB: Record<string, string> = {
  free: 'Try real labs with the AI Mentor. No card needed.',
  premium: 'Every course, every lab and certificates, for one learner.',
  student: 'The full platform at a student price.',
  enterprise: 'Longer sessions and priority support for teams.',
};

const PRICING_FAQ: AccordionItemData[] = [
  {
    id: 'cancel',
    question: 'Can I cancel any time?',
    answer:
      'Yes. Cancel from your billing page whenever you like. You keep your paid access until the end of the period you already paid for, and you are not charged again.',
  },
  {
    id: 'card',
    question: 'Do I need a card to start?',
    answer: 'No. The free plan needs only an account. You add a card when you choose a paid plan.',
  },
  {
    id: 'cycle',
    question: 'Should I pay monthly or yearly?',
    answer:
      'Yearly costs less than twelve monthly payments, so pick it if you plan to stay the course. Monthly lets you stop whenever you want. You can pick the cycle before you pay.',
  },
  {
    id: 'pay',
    question: 'How do I pay?',
    answer:
      'By card, through Stripe. Card details go straight to Stripe and never touch our servers. If you have a coupon code, you enter it at checkout.',
  },
  {
    id: 'student',
    question: 'Is there a student price?',
    answer: 'Yes, the Student plan includes the same premium labs and courses for less.',
  },
  {
    id: 'orgs',
    question: 'Can my university or company pay for everyone?',
    answer: (
      <>
        Yes. Organizations are set up directly with us, with classes, roster tracking and
        certificates for every learner. <Link to={ROUTES.ORGANIZATIONS}>See how it works</Link>.
      </>
    ),
  },
];

function planRedirect(planType: string, cycle: BillingCycle): string {
  return `${ROUTES.LOGIN}?redirect=${encodeURIComponent(`${ROUTES.PRICING}?plan=${planType}&cycle=${cycle}`)}`;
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
  const proofRevealRef = useScrollReveal<HTMLDivElement>();
  const tableRevealRef = useScrollReveal<HTMLDivElement>();
  const orgRevealRef = useScrollReveal<HTMLDivElement>();
  const faqRevealRef = useScrollReveal<HTMLDivElement>();
  const checkoutRevealRef = useScrollReveal<HTMLDivElement>();
  const ctaRevealRef = useScrollReveal<HTMLDivElement>();

  const [searchParams] = useSearchParams();
  const wantedPlan = searchParams.get('plan');
  const wantedCycle: BillingCycle = searchParams.get('cycle') === 'annual' ? 'annual' : 'monthly';
  const [cycle, setCycle] = useState<BillingCycle>(wantedCycle);
  const [preset, setPreset] = useState<CheckoutPreset | null>(null);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const authUser = useAuthStore((state) => state.user);
  const appHome = isAuthenticated ? getDefaultRouteForUser(authUser) : null;
  const { data: catalog, isLoading, isError, refetch } = usePricingPlans();
  const { data: subscription } = useCurrentSubscription({ enabled: isAuthenticated });
  const currentPlanType = isAuthenticated ? (subscription?.planType ?? null) : null;

  const plans = catalog?.plans ?? [];
  const recommended = pickRecommended(plans);
  const saving = yearlySavingPercent(plans);

  // Someone who chose a plan while signed out lands back here with it already selected.
  const linkedPreset: CheckoutPreset | null =
    isAuthenticated &&
    wantedPlan &&
    wantedPlan !== 'free' &&
    plans.some((p) => p.planType === wantedPlan)
      ? { planType: wantedPlan as CheckoutPreset['planType'], billingCycle: wantedCycle }
      : null;
  const hasLinkedPreset = linkedPreset !== null;
  useEffect(() => {
    if (!hasLinkedPreset) return undefined;
    const frame = requestAnimationFrame(() =>
      document.getElementById('checkout')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [hasLinkedPreset]);

  return (
    <SiteLayout>
      <div className="prc-page">
        <section className="prc-header-section site-section--void" aria-labelledby="prc-headline">
          <div className="site-container">
            <div className="site-reveal" ref={headerRevealRef}>
              <h1 id="prc-headline" className="ssp-headline">
                Start free. Pay when you want more.
              </h1>
              <p className="ssp-subhead">
                Every plan runs real labs on real machines. Paid plans add premium courses,
                certificates and longer sessions.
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
                      ? `Yearly billing saves up to ${saving}%.`
                      : `Switch to yearly and save up to ${saving}%.`
                    : 'Prices shown in US dollars.'}
                </p>
              </div>

              {isLoading ? (
                <div className="prc-plans" aria-busy="true">
                  {[0, 1, 2, 3].map((i) => (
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
                    const isCurrent = currentPlanType === plan.planType;
                    const raised = plan.planType === recommended;
                    const price = cycle === 'monthly' ? plan.monthlyPriceUsd : plan.annualPriceUsd;
                    const note = isFree
                      ? 'Free forever'
                      : cycle === 'monthly'
                        ? 'Billed monthly'
                        : `${formatPrice(Math.round((plan.annualPriceUsd / 12) * 100) / 100)} a month, billed yearly`;
                    return (
                      <article
                        key={plan.planType}
                        className={`prc-plan${raised ? ' prc-plan--raised' : ''}`}
                      >
                        <h2 className="prc-plan__name">{planShortName(plan)}</h2>
                        <p className="prc-plan__blurb">{plan.description || PLAN_BLURB[plan.planType] || ''}</p>
                        <p className="prc-plan__price">
                          {formatPrice(price)}
                          {isFree ? null : (
                            <span className="prc-plan__cycle">
                              {' '}
                              / {cycle === 'monthly' ? 'month' : 'year'}
                            </span>
                          )}
                        </p>
                        <p className="prc-plan__note">{note}</p>
                        <ul className="prc-plan__features">
                          {planFeatureList(plan).map((text) => (
                            <li key={text}>
                              <Icon name="check" size={16} />
                              <span>{text}</span>
                            </li>
                          ))}
                        </ul>
                        <div className="prc-plan__cta">
                          {isCurrent ? (
                            <Button
                              disabled
                              variant="secondary"
                              iconName="check"
                              className="prc-btn prc-btn-full"
                            >
                              Current plan
                            </Button>
                          ) : (
                            <Button
                              href={
                                isFree
                                  ? (appHome ?? ROUTES.SIGNUP)
                                  : isAuthenticated
                                    ? '#checkout'
                                    : planRedirect(plan.planType, cycle)
                              }
                              variant={raised ? 'secondary' : 'primary'}
                              className="prc-btn prc-btn-full"
                              onClick={
                                isFree || !isAuthenticated
                                  ? undefined
                                  : () =>
                                      setPreset({
                                        planType: plan.planType as CheckoutPreset['planType'],
                                        billingCycle: cycle,
                                      })
                              }
                            >
                              {isFree
                                ? appHome
                                  ? 'Open dashboard'
                                  : 'Start free'
                                : `Get ${planShortName(plan)}`}
                            </Button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
              <p className="prc-assure">
                Cancel any time and keep access until the end of the period you paid for. Payments
                are handled by Stripe.
              </p>
            </div>
          </div>
        </section>

        <section className="prc-proof site-section--dim" aria-labelledby="prc-proof-title">
          <div className="site-container">
            <div className="site-reveal" ref={proofRevealRef}>
              <div className="prc-proof__grid">
                <div className="prc-proof__copy">
                  <h2 id="prc-proof-title" className="ssp-title">
                    What you are paying for
                  </h2>
                  <dl className="prc-proof__list">
                    <div>
                      <dt>Real machines</dt>
                      <dd>
                        Each lab is a live Linux environment in your browser, set up for you in
                        seconds. Break it, fix it, start over.
                      </dd>
                    </div>
                    <div>
                      <dt>A mentor that answers</dt>
                      <dd>
                        The AI Mentor knows the lab you are in. It nudges you toward the answer
                        without spoiling it.
                      </dd>
                    </div>
                    <div>
                      <dt>Proof you did it</dt>
                      <dd>
                        Finish a course and earn a certificate with its own number that anyone can
                        verify online.
                      </dd>
                    </div>
                  </dl>
                </div>
                <ProductFrame variant="browser" url="app.devopsmentor.io/learn/labs" flush>
                  <LabClip description="A recording of a lab: the learner runs a command in the terminal, then asks the AI Mentor a question and gets an answer." />
                </ProductFrame>
              </div>
            </div>
          </div>
        </section>

        <section className="prc-table-section site-section--void" aria-labelledby="prc-table-title">
          <div className="site-container">
            <div className="site-reveal" ref={tableRevealRef}>
              <h2 id="prc-table-title" className="ssp-title">
                Compare plans
              </h2>
              {plans.length === 0 ? (
                <Skeleton className="prc-table-skeleton" />
              ) : (
                <div className="prc-table-wrap">
                  <table className="prc-table">
                    <thead>
                      <tr>
                        <th scope="col" className="prc-table__corner">
                          <span className="prc-sr">Feature</span>
                        </th>
                        {plans.map((plan) => (
                          <th key={plan.planType} scope="col">
                            {planShortName(plan)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {COMPARISON_ROWS.map((row) => (
                        <tr key={row.label}>
                          <th scope="row">{row.label}</th>
                          {plans.map((plan) => (
                            <td key={plan.planType} data-label={planShortName(plan)}>
                              <CellValue value={row.value(plan)} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="prc-org-section site-section--base" aria-labelledby="prc-org-title">
          <div className="site-container">
            <div className="site-reveal" ref={orgRevealRef}>
              <div className="prc-org">
                <div className="prc-org__copy">
                  <h2 id="prc-org-title" className="ssp-title prc-org__title">
                    Teaching a class or training a team?
                  </h2>
                  <p className="ssp-card__body">
                    Organizations get classes, assignments with deadlines, a progress view for every
                    student and verifiable certificates. We set it up with you.
                  </p>
                  <div className="prc-org__actions">
                    <Button
                      href={ROUTES.ORGANIZATIONS}
                      variant="secondary"
                      withArrow
                      className="prc-btn"
                    >
                      See how organizations work
                    </Button>
                    <Button
                      href={`${ROUTES.CONTACT}?inquiry=institution`}
                      variant="primary"
                      className="prc-btn"
                    >
                      Talk to us
                    </Button>
                  </div>
                </div>
                <ParallaxShot
                  src={audienceTeam}
                  alt="An organization dashboard for Acme Engineering Academy, with cohort, student and seat utilization totals above a table of cohorts and their enrolled capacity."
                  width={1280}
                  height={800}
                  detail={{ x: 300, y: 240, w: 940, h: 280 }}
                  wrap={(image) => (
                    <ProductFrame variant="app" label="Organization overview" flush>
                      {image}
                    </ProductFrame>
                  )}
                />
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
                <PricingCheckoutSection preset={preset ?? linkedPreset} />
              </div>
            </div>
          </section>
        ) : null}

        <section className="prc-faq-section site-section--base" aria-labelledby="prc-faq-headline">
          <div className="site-container">
            <div className="site-reveal" ref={faqRevealRef}>
              <h2 id="prc-faq-headline" className="ssp-title">
                Questions about billing
              </h2>
              <SiteAccordion items={PRICING_FAQ} />
              <p className="prc-faq-footer-text">
                Something else?{' '}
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
              <h2 className="ssp-cta-headline">Open your first lab in a minute.</h2>
              <p className="ssp-cta-body">
                {appHome
                  ? 'Pick up where you left off.'
                  : 'Create a free account. No card, no commitment.'}
              </p>
              <Button
                href={appHome ?? ROUTES.SIGNUP}
                variant="primary"
                withArrow
                className="prc-btn"
              >
                {appHome ? 'Open dashboard' : 'Start free'}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}
