import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import { useScrollReveal } from './hooks';
import { SiteLayout } from './components/SiteLayout';
import { ProductFrame } from './components/ProductFrame';
import { ParallaxShot } from './components/ParallaxShot';
import { SiteAccordion, type AccordionItemData } from './components/SiteAccordion';
import { Button } from '@/shared/components';
import overview from '@/assets/home/audience-team.webp';
import classProgress from '@/assets/home/educator-class-progress.webp';
import classes from '@/assets/org/classes.webp';
import invite from '@/assets/org/invite.webp';
import curriculum from '@/assets/org/curriculum.webp';
import './styles/SiteSubPage.css';
import './OrganizationsPage.css';

// Organizations: copy is grounded in what src/features/org ships today (classes, professors,
// assignments with deadlines, rosters, email and CSV invites, class join codes, progress
// analytics, seat usage and invoices under Billing & seats). Organizations are set up with us:
// there is no self-serve organization checkout, so every call to action goes to contact.

const CONTACT_HREF = `${ROUTES.CONTACT}?inquiry=institution`;

interface Feature {
  id: string;
  title: string;
  body: string;
  image: string;
  alt: string;
  label: string;
  detail: { x: number; y: number; w: number; h: number };
}

const FEATURES: Feature[] = [
  {
    id: 'classes',
    title: 'A class for every cohort',
    body: 'Create a class for each cohort, set a student limit and hand it to a professor. Enrollment against capacity is visible at a glance.',
    image: classes,
    alt: 'The cohorts page for Acme Engineering Academy, listing three classes with their lead professor, enrolled students against capacity and creation date.',
    label: 'Cohorts',
    detail: { x: 300, y: 110, w: 940, h: 240 },
  },
  {
    id: 'progress',
    title: 'See who is on track, and who is not',
    body: 'Professors assign courses with deadlines and follow every student through the material. Module averages and a live roster show where a class needs help.',
    image: classProgress,
    alt: "A professor's class progress view for CS 401 Cloud and DevOps Fall 2026, with module averages for the class and a table of each student with a progress bar, completed labs, last active time and status.",
    label: 'Class progress',
    detail: { x: 310, y: 520, w: 940, h: 230 },
  },
  {
    id: 'invites',
    title: 'Bring students in without friction',
    body: 'Invite by email, import a CSV or share a class join code. Limit invitations to your email domain so only the right people end up in your classes.',
    image: invite,
    alt: 'The invite member drawer, with a target cohort selector, a box for pasting email addresses and an option to import a CSV file.',
    label: 'Invite members',
    detail: { x: 714, y: 30, w: 540, h: 520 },
  },
  {
    id: 'curriculum',
    title: 'The whole catalog, ready to assign',
    body: 'Browse every course and its modules, then assign what fits the semester. Students who finish earn a certificate with its own number that anyone can verify online.',
    image: curriculum,
    alt: 'The organization curriculum page, listing courses such as OS and Linux Basics, Version Control with Git and Containers with Docker with their module and item counts.',
    label: 'Curriculum',
    detail: { x: 300, y: 90, w: 700, h: 320 },
  },
];

const ROLES = [
  {
    title: 'Organization admin',
    body: 'Owns the organization. Manages settings, professors, classes and the curriculum, and sees analytics across everything, including seats and invoices.',
  },
  {
    title: 'Professor',
    body: 'Runs assigned classes. Invites students, assigns courses with deadlines and reviews each roster.',
  },
  {
    title: 'Student',
    body: 'Joins a class by invitation or code, works through assigned courses and earns certificates.',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Tell us about your program',
    body: 'We create your organization and send the first admin an invitation.',
  },
  {
    num: '02',
    title: 'Build your classes',
    body: 'Invite professors, create classes and assign courses with deadlines.',
  },
  {
    num: '03',
    title: 'Invite and follow along',
    body: 'Bring students in by email, CSV or join code, then track progress from the dashboard.',
  },
];

const FAQ: AccordionItemData[] = [
  {
    id: 'seats',
    question: 'How do seats and billing work?',
    answer:
      'Your plan sets how many learners the organization can hold. Organization admins see seat usage, the current plan and invoices under Billing and seats. We agree the plan with you when we set the organization up.',
  },
  {
    id: 'domain',
    question: 'Can we restrict who can join?',
    answer:
      'Yes. Invitations can be limited to your email domain, and students join only by invitation or a class join code.',
  },
  {
    id: 'sso',
    question: 'Do we need to set up single sign-on?',
    answer:
      'No. Members accept an invitation and sign in with their email, so there is nothing to configure on your side.',
  },
  {
    id: 'visibility',
    question: 'Who can see student progress?',
    answer:
      'Professors see the classes they run. Organization admins see every class and student in the organization.',
  },
];

export default function OrganizationsPage() {
  const headerRevealRef = useScrollReveal<HTMLDivElement>();
  const heroShotRevealRef = useScrollReveal<HTMLDivElement>();
  const rolesRevealRef = useScrollReveal<HTMLDivElement>();
  const stepsRevealRef = useScrollReveal<HTMLDivElement>();
  const faqRevealRef = useScrollReveal<HTMLDivElement>();
  const ctaRevealRef = useScrollReveal<HTMLDivElement>();

  return (
    <SiteLayout>
      <div className="org-page">
        <section className="org-header site-section--void" aria-labelledby="org-headline">
          <div className="site-container">
            <div className="site-reveal" ref={headerRevealRef}>
              <h1 id="org-headline" className="ssp-headline">
                Hands-on DevOps labs for your whole program.
              </h1>
              <p className="ssp-subhead">
                Organize students into classes, assign courses with deadlines and follow every
                learner&rsquo;s progress, without extra tooling.
              </p>
              <div className="org-header__actions">
                <Button href={CONTACT_HREF} variant="primary" withArrow size="md">
                  Talk to us
                </Button>
                <Button href={ROUTES.PRICING} variant="secondary" size="md">
                  See pricing
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="org-hero-shot site-section--base" aria-label="Organization dashboard">
          <div className="site-container">
            <div className="site-reveal" ref={heroShotRevealRef}>
              <ParallaxShot
                src={overview}
                alt="An organization dashboard for Acme Engineering Academy, with cohort, student and seat utilization totals above a table of cohorts and their enrolled capacity."
                width={1280}
                height={800}
                detail={{ x: 300, y: 240, w: 940, h: 280 }}
                wrap={(image) => (
                  <ProductFrame variant="browser" url="app.devopsmentor.io/org/dashboard" flush>
                    {image}
                  </ProductFrame>
                )}
              />
            </div>
          </div>
        </section>

        {FEATURES.map((feature, index) => (
          <FeatureRow key={feature.id} feature={feature} flip={index % 2 === 1} />
        ))}

        <section className="org-section site-section--base" aria-labelledby="org-roles-title">
          <div className="site-container">
            <div className="site-reveal" ref={rolesRevealRef}>
              <h2 id="org-roles-title" className="ssp-title">
                Who does what
              </h2>
              <div className="org-roles site-stagger">
                {ROLES.map((role) => (
                  <div key={role.title} className="org-role">
                    <h3 className="ssp-card__title">{role.title}</h3>
                    <p className="ssp-card__body">{role.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="org-section site-section--void" aria-labelledby="org-steps-title">
          <div className="site-container">
            <div className="site-reveal" ref={stepsRevealRef}>
              <h2 id="org-steps-title" className="ssp-title">
                How it works
              </h2>
              <ol className="org-steps site-stagger">
                {STEPS.map((step) => (
                  <li key={step.num} className="org-step">
                    <span className="org-step__num" aria-hidden="true">
                      {step.num}
                    </span>
                    <h3 className="ssp-card__title">{step.title}</h3>
                    <p className="ssp-card__body">{step.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="org-section site-section--base" aria-labelledby="org-faq-title">
          <div className="site-container">
            <div className="site-reveal" ref={faqRevealRef}>
              <h2 id="org-faq-title" className="ssp-title">
                Questions from administrators
              </h2>
              <SiteAccordion items={FAQ} />
              <p className="org-faq-note">
                Looking for individual plans?{' '}
                <Link to={ROUTES.PRICING} className="ssp-text-link">
                  See pricing
                </Link>
                .
              </p>
            </div>
          </div>
        </section>

        <section className="ssp-cta-section site-section--void" aria-label="Contact us">
          <div className="site-container">
            <div className="site-reveal ssp-cta-inner" ref={ctaRevealRef}>
              <h2 className="ssp-cta-headline">Bring DevOpsMentOr to your program.</h2>
              <p className="ssp-cta-body">
                Tell us about your students and your timeline. We will set up your organization and
                walk you through it.
              </p>
              <Button href={CONTACT_HREF} variant="primary" withArrow size="md">
                Talk to us
              </Button>
            </div>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}

function FeatureRow({ feature, flip }: { feature: Feature; flip: boolean }) {
  const revealRef = useScrollReveal<HTMLDivElement>();
  return (
    <section
      className={`org-feature ${flip ? 'site-section--void' : 'site-section--base'}`}
      aria-labelledby={`org-${feature.id}-title`}
    >
      <div className="site-container">
        <div className="site-reveal" ref={revealRef}>
          <div className={`org-feature__grid${flip ? ' org-feature__grid--flip' : ''}`}>
            <div className="org-feature__copy">
              <h2 id={`org-${feature.id}-title`} className="ssp-title">
                {feature.title}
              </h2>
              <p className="ssp-card__body">{feature.body}</p>
            </div>
            <ParallaxShot
              src={feature.image}
              alt={feature.alt}
              width={1280}
              height={800}
              detail={feature.detail}
              wrap={(image) => (
                <ProductFrame variant="app" label={feature.label} flush>
                  {image}
                </ProductFrame>
              )}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
