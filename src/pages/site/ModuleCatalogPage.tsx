import { ROUTES } from '@/shared/constants';
import { useScrollReveal } from './hooks';
import { SiteLayout } from './components/SiteLayout';
import { Button } from '@/shared/components';
import { CURRICULUM_PHASES, modulesForPhase } from './siteData';
import './styles/SiteSubPage.css';
import './ModuleCatalogPage.css';

// Module Catalog — the canonical 15 modules from siteData, grouped by phase,
// using the same card pattern as the Curriculum page (§5.2) and homepage
// teasers (§5.1.5). Cross-linked to the Learning Path so no page is an orphan.

export default function ModuleCatalogPage() {
  const headerRevealRef = useScrollReveal<HTMLDivElement>();
  const catalogRevealRef = useScrollReveal<HTMLDivElement>();
  const ctaRevealRef = useScrollReveal<HTMLDivElement>();

  return (
    <SiteLayout>
      <div className="mc-page">
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <section className="mc-header site-section--void" aria-labelledby="mc-headline">
          <div className="site-container">
            <div className="site-reveal" ref={headerRevealRef}>
              <h1 id="mc-headline" className="ssp-headline">
                Fifteen modules, indexed.
              </h1>
            </div>
          </div>
        </section>

        {/* ── Catalog — phase groups of module cards ─────────────────────── */}
        <section className="mc-catalog site-section--base" aria-label="Module catalog">
          <div className="site-container">
            <div className="site-reveal" ref={catalogRevealRef}>
              {CURRICULUM_PHASES.map((phase) => (
                <div key={phase.id} className="mc-phase">
                  <div className="mc-phase__head">
                    <h2 className="mc-phase__label">{phase.label}</h2>
                    <span className="mc-phase__range">Modules {phase.range}</span>
                    <p className="mc-phase__desc">{phase.description}</p>
                  </div>
                  <div className="mc-phase__grid site-stagger">
                    {modulesForPhase(phase.moduleNums).map((module) => (
                      <article
                        key={module.num}
                        className="mc-module-card spot"
                        aria-label={`Module ${module.num}: ${module.title}`}
                      >
                        <span className="mc-module-card__num">{module.num}</span>
                        <h3 className="mc-module-card__title">{module.title}</h3>
                        <p className="mc-module-card__focus">{module.focus}</p>
                      </article>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Closing CTA ────────────────────────────────────────────────── */}
        <section className="ssp-cta-section site-section--void" aria-label="Start the curriculum">
          <div className="site-container">
            <div className="site-reveal ssp-cta-inner" ref={ctaRevealRef}>
              <h2 className="ssp-cta-headline">Start with Module 01.</h2>
              <p className="ssp-cta-body">
                Free during the initial release. Your first lab provisions in under 90 seconds.
              </p>
              <Button
                href={ROUTES.SIGNUP}
                variant="primary"
                withArrow
                size="md"
                aria-label="Start with Module 01, create a free account"
              >
                Start with Module 01
              </Button>
            </div>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}
