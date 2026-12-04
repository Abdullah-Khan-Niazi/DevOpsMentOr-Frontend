import { ROUTES } from '@/shared/constants';
import { useScrollReveal } from './hooks';
import { SiteLayout } from './components/SiteLayout';
import { Button } from '@/shared/components';
import './styles/SiteSubPage.css';
import './OrganizationsPage.css';

// Organizations: copy is grounded in what src/features/org ships today
// (classes, professors, assignments with deadlines, rosters, email and CSV
// invites, class join codes, progress analytics).

const CONTACT_HREF = `${ROUTES.CONTACT}?inquiry=institution`;

const BENEFITS = [
  {
    title: 'Classes',
    body: 'Create a class for each cohort, set a student limit, and hand it to a professor.',
  },
  {
    title: 'Professor tools',
    body: 'Professors pick courses from the catalog, assign them to a class with deadlines, and see who is on track.',
  },
  {
    title: 'Progress tracking',
    body: 'Rosters and organization analytics show how every student and every class is moving through the material.',
  },
  {
    title: 'Verifiable certificates',
    body: 'Students who finish earn a certificate with its own number that anyone can check online.',
  },
  {
    title: 'Simple invites',
    body: 'Invite students by email, import a CSV, or share a class join code. No single sign-on setup required.',
  },
  {
    title: 'Your domain, your students',
    body: 'Invitations can be limited to your email domain, so only the right people end up in your classes.',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Get set up',
    body: 'Tell us about your program. We create your organization and send the first admin an invitation.',
  },
  {
    num: '02',
    title: 'Build your classes',
    body: 'Invite professors, create classes, and assign courses with deadlines.',
  },
  {
    num: '03',
    title: 'Invite and follow along',
    body: 'Bring students in by email, CSV, or join code, then track progress from the dashboard.',
  },
];

const ROLES = [
  {
    title: 'Organization admin',
    body: 'Owns the organization. Manages settings, professors, classes, the curriculum, and sees analytics across everything.',
  },
  {
    title: 'Professor',
    body: 'Runs assigned classes. Invites students, assigns courses with deadlines, and reviews each roster.',
  },
  {
    title: 'Student',
    body: 'Joins a class by invitation or code, works through assigned courses, and earns certificates.',
  },
];

export default function OrganizationsPage() {
  const headerRevealRef = useScrollReveal<HTMLDivElement>();
  const benefitsRevealRef = useScrollReveal<HTMLDivElement>();
  const stepsRevealRef = useScrollReveal<HTMLDivElement>();
  const rolesRevealRef = useScrollReveal<HTMLDivElement>();
  const ctaRevealRef = useScrollReveal<HTMLDivElement>();

  return (
    <SiteLayout>
      <div className="org-page">
        <section className="org-header site-section--void" aria-labelledby="org-headline">
          <div className="site-container">
            <div className="site-reveal" ref={headerRevealRef}>
              <h1 id="org-headline" className="ssp-headline">
                DevOps training for universities and teams.
              </h1>
              <p className="ssp-subhead">
                Run hands-on labs for a whole program. Organize students into classes, assign
                courses, and follow their progress without extra tooling.
              </p>
              <div className="org-header__actions">
                <Button href={CONTACT_HREF} variant="primary" withArrow size="md">
                  Talk to us
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="org-section site-section--base" aria-labelledby="org-benefits-title">
          <div className="site-container">
            <div className="site-reveal" ref={benefitsRevealRef}>
              <h2 id="org-benefits-title" className="ssp-title">
                What your organization gets
              </h2>
              <div className="org-grid site-stagger">
                {BENEFITS.map((item) => (
                  <article key={item.title} className="ssp-card">
                    <h3 className="ssp-card__title">{item.title}</h3>
                    <p className="ssp-card__body">{item.body}</p>
                  </article>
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

        <section className="org-section site-section--base" aria-labelledby="org-roles-title">
          <div className="site-container">
            <div className="site-reveal" ref={rolesRevealRef}>
              <h2 id="org-roles-title" className="ssp-title">
                Who does what
              </h2>
              <div className="org-roles site-stagger">
                {ROLES.map((role) => (
                  <article key={role.title} className="ssp-card">
                    <h3 className="ssp-card__title">{role.title}</h3>
                    <p className="ssp-card__body">{role.body}</p>
                  </article>
                ))}
              </div>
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
                Contact us
              </Button>
            </div>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}
