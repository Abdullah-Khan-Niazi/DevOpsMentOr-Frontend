import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import { SiteLayout } from './components/SiteLayout';
import { useParticleReveal } from '@/shared/motion';
import { MentorOrb } from '@/features/labs/components/MentorOrb';
import { ProductFrame } from './components/ProductFrame';
import { ParallaxShot } from './components/ParallaxShot';
import { Button } from '@/shared/components/Button';
import { Icon } from '@/shared/components/Icon';
import { useDwellSteps, usePointerTilt, useProximityWobble } from '@/shared/hooks';
import { SiteLogo } from '@/shared/components/Logo';
import { BootLoader } from '@/shared/components/ParticleLogoLoader';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { OAuthButton } from '@/features/auth/components/OAuthButton';
import { useInView, useReducedMotion, useScrollReveal } from './hooks';
import './HomePage.css';
import '../../features/labs/styles/labs.css';
import audienceSelfTaught from '@/assets/home/audience-self-taught.webp';
import audienceUniversity from '@/assets/home/audience-university.webp';
import audienceTeam from '@/assets/home/audience-team.webp';
import educatorClassProgress from '@/assets/home/educator-class-progress.webp';
import loopImg from '@/assets/hero/loop.webp';
import serverImg from '@/assets/hero/server.webp';
import terminalImg from '@/assets/hero/terminal.webp';
import containersImg from '@/assets/hero/containers.webp';
import k8Img from '@/assets/hero/k8.webp';
import cloud1Img from '@/assets/hero/cloud-1.webp';
import cloud2Img from '@/assets/hero/cloud-2.webp';
import cloud3Img from '@/assets/hero/cloud-3.webp';

// 3D Isometric Module Icons
import linux3d from '@/assets/3D-icons/linux.svg';
import git3d from '@/assets/3D-icons/git.svg';
import apt3d from '@/assets/3D-icons/apt.svg';
import droplet3d from '@/assets/3D-icons/droplet.svg';
import repo3d from '@/assets/3D-icons/repository-manager.svg';
import docker3d from '@/assets/3D-icons/docker.svg';
import jenkins3d from '@/assets/3D-icons/jenkins.svg';
import aws3d from '@/assets/3D-icons/aws.svg';
import k8s3d from '@/assets/3D-icons/kubernetes.svg';
import eks3d from '@/assets/3D-icons/eks.svg';
import terraform3d from '@/assets/3D-icons/terraform.svg';
import python3d from '@/assets/3D-icons/python.svg';
import pythonAuto3d from '@/assets/3D-icons/automation-with-python.svg';
import ansible3d from '@/assets/3D-icons/ansible.svg';
import prometheus3d from '@/assets/3D-icons/prometheus.svg';
import { ParticleImage } from '@/shared/components';

// ─── 15 Module Roadmap Checkpoints (3-Row Serpentine Path) ───────────────────
export interface RoadmapModule {
  num: string;
  name: string;
  condensedName: string;
  icon: string;
  slide: number;
  xPct: number;
  yPct: number;
}

export const ROADMAP_MODULES: RoadmapModule[] = [
  // Row 1: Left -> Right (y = 16.67%)
  {
    num: '01',
    name: 'Operating Systems and Linux Fundamentals',
    condensedName: 'Linux',
    icon: linux3d,
    slide: 1,
    xPct: 10.71,
    yPct: 16.67,
  },
  {
    num: '02',
    name: 'Version Control Systems and Git',
    condensedName: 'Git',
    icon: git3d,
    slide: 2,
    xPct: 29.17,
    yPct: 16.67,
  },
  {
    num: '03',
    name: 'Build Tools and Package Managers',
    condensedName: 'Package Managers',
    icon: apt3d,
    slide: 3,
    xPct: 47.62,
    yPct: 16.67,
  },
  {
    num: '04',
    name: 'Artifact Repository Management',
    condensedName: 'Repo Manager',
    icon: repo3d,
    slide: 4,
    xPct: 66.07,
    yPct: 16.67,
  },
  {
    num: '05',
    name: 'Cloud Computing and IaaS',
    condensedName: 'DigitalOcean',
    icon: droplet3d,
    slide: 5,
    xPct: 84.52,
    yPct: 16.67,
  },

  // Row 2: Right -> Left (y = 50.00%)
  {
    num: '06',
    name: 'Containers with Docker',
    condensedName: 'Docker',
    icon: docker3d,
    slide: 6,
    xPct: 84.52,
    yPct: 50.0,
  },
  {
    num: '07',
    name: 'Jenkins Pipelines and Build Automation',
    condensedName: 'Jenkins',
    icon: jenkins3d,
    slide: 7,
    xPct: 66.07,
    yPct: 50.0,
  },
  {
    num: '08',
    name: 'AWS Services',
    condensedName: 'AWS Services',
    icon: aws3d,
    slide: 8,
    xPct: 47.62,
    yPct: 50.0,
  },
  {
    num: '09',
    name: 'Core Kubernetes Container Orchestration',
    condensedName: 'Kubernetes',
    icon: k8s3d,
    slide: 9,
    xPct: 29.17,
    yPct: 50.0,
  },
  {
    num: '10',
    name: 'Kubernetes on AWS (EKS)',
    condensedName: 'AWS EKS',
    icon: eks3d,
    slide: 10,
    xPct: 10.71,
    yPct: 50.0,
  },

  // Row 3: Left -> Right (y = 83.33%)
  {
    num: '11',
    name: 'Infrastructure as Code with Terraform',
    condensedName: 'Terraform',
    icon: terraform3d,
    slide: 11,
    xPct: 10.71,
    yPct: 83.33,
  },
  {
    num: '12',
    name: 'Programming with Python',
    condensedName: 'Python',
    icon: python3d,
    slide: 12,
    xPct: 29.17,
    yPct: 83.33,
  },
  {
    num: '13',
    name: 'Python Automation',
    condensedName: 'Automation',
    icon: pythonAuto3d,
    slide: 13,
    xPct: 47.62,
    yPct: 83.33,
  },
  {
    num: '14',
    name: 'Configuration Management with Ansible',
    condensedName: 'Ansible',
    icon: ansible3d,
    slide: 14,
    xPct: 66.07,
    yPct: 83.33,
  },
  {
    num: '15',
    name: 'Enterprise Observability with Prometheus',
    condensedName: 'Observability',
    icon: prometheus3d,
    slide: 15,
    xPct: 84.52,
    yPct: 83.33,
  },
];

// Module 01 Lab 00: Linux "Hello There!" Simulation Data
const LINUX_SUDO_CMD = 'sudo';
const LINUX_SUDO_INTRO =
  'We trust you have received the usual lecture from the local System Administrator. It usually boils down to these three things:';
const LINUX_SUDO_RULES = [
  '#1) Respect the privacy of others.',
  '#2) Think before you type.',
  '#3) With great power comes great responsibility.',
];
const LINUX_SUDO_AUTH = '[sudo] password for mentor: [authorized: uid=0(root) gid=0(root)]';

const OB1_MENTOR_HINT =
  'You have taken your first step into a larger world. But remember: with root privilege, the line between configuring a cluster and vaporizing it is remarkably thin. Think before you type.';

const CTA_IDLE_MS = 4000; // quiet time before the primary CTAs show their attention cue

// Adds `hp-idle` to <html> after a few seconds without scroll, pointer or key input, and removes it
// on any interaction. CSS only runs the CTA cue while the class is present.
function useIdleCue() {
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;
    const arm = () => {
      root.classList.remove('hp-idle');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => root.classList.add('hp-idle'), CTA_IDLE_MS);
    };
    const events = ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart'] as const;
    events.forEach((name) => window.addEventListener(name, arm, { passive: true }));
    arm();
    return () => {
      window.clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, arm));
      root.classList.remove('hp-idle');
    };
  }, []);
}

const HERO_PRESS_MS = 350; // how long a clicked hero asset stays in its pressed state

// ─── Section 1: Hero: Isometric Illustrated Canvas ──────────────────────────
function HeroSection() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [hoveredAsset, setHoveredAsset] = useState<string | null>(null);
  const [clickedAsset, setClickedAsset] = useState<string | null>(null);

  // The pressed state lasts a moment, then clears (and is cleared if the hero unmounts first).
  useEffect(() => {
    if (clickedAsset === null) return;
    const timer = window.setTimeout(() => setClickedAsset(null), HERO_PRESS_MS);
    return () => window.clearTimeout(timer);
  }, [clickedAsset]);

  const triggerClick = (id: string) => setClickedAsset(id);
  const stageRef = useRef<HTMLDivElement>(null);
  useProximityWobble(stageRef, '.hp-hero__asset', { radius: 140, pull: 12, tilt: 18 });

  // Pointer, keyboard and focus all drive the same hover / press state, so keyboard users get the
  // shadow pairing and the press feedback too (Enter or Space presses the asset).
  const assetHandlers = (id: string) => ({
    onMouseEnter: () => setHoveredAsset(id),
    onMouseLeave: () => setHoveredAsset(null),
    onFocus: () => setHoveredAsset(id),
    onBlur: () => setHoveredAsset(null),
    onClick: () => triggerClick(id),
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        triggerClick(id);
      }
    },
  });

  return (
    <section className="hp-hero" aria-labelledby="hp-hero-title">
      <div className="hp-hero__inner">
        {/* Left Column: Headlines, copy, CTAs */}
        <div className="hp-hero__text">
          <h1 id="hp-hero-title" className="hp-hero__title">
            <span className="hp-hero__title-line">Master DevOps</span>
            <span className="hp-hero__title-line">Interactively.</span>
          </h1>
          <div className="hp-hero__ctas">
            {isAuthenticated ? (
              <Button href={ROUTES.DASHBOARD} variant="primary" size="lg" className="hp-cta">
                Go to Dashboard
              </Button>
            ) : (
              <Button href={ROUTES.SIGNUP} variant="primary" size="lg" className="hp-cta">
                Start Learning
              </Button>
            )}
            <Button
              href={ROUTES.CURRICULUM}
              variant="secondary"
              size="lg"
              className="hp-cta-secondary"
            >
              Explore the curriculum
            </Button>
          </div>
        </div>

        {/* Right Column: Isometric visual cluster */}
        <div className="hp-hero__visual">
          <div className="hp-hero__stage" ref={stageRef}>
            {/* Ambient Floor Shadows */}
            <div className="hp-hero__shadows" aria-hidden="true">
              <div
                className={`hp-hero__shadow hp-hero__shadow--cloud-3 ${
                  hoveredAsset === 'cloud-3' ? 'hp-hero__shadow--active' : ''
                }`}
              />
              <div
                className={`hp-hero__shadow hp-hero__shadow--cloud-1 ${
                  hoveredAsset === 'cloud-1' ? 'hp-hero__shadow--active' : ''
                }`}
              />
              <div
                className={`hp-hero__shadow hp-hero__shadow--cloud-2 ${
                  hoveredAsset === 'cloud-2' ? 'hp-hero__shadow--active' : ''
                }`}
              />
              <div
                className={`hp-hero__shadow hp-hero__shadow--server ${
                  hoveredAsset === 'server' ? 'hp-hero__shadow--active' : ''
                }`}
              />
              <div
                className={`hp-hero__shadow hp-hero__shadow--loop-dev ${
                  hoveredAsset === 'loop' ? 'hp-hero__shadow--active' : ''
                }`}
              />
              <div
                className={`hp-hero__shadow hp-hero__shadow--loop-ops ${
                  hoveredAsset === 'loop' ? 'hp-hero__shadow--active' : ''
                }`}
              />
              <div
                className={`hp-hero__shadow hp-hero__shadow--terminal ${
                  hoveredAsset === 'terminal' ? 'hp-hero__shadow--active' : ''
                }`}
              />
              <div
                className={`hp-hero__shadow hp-hero__shadow--k8 ${
                  hoveredAsset === 'k8' ? 'hp-hero__shadow--active' : ''
                }`}
              />
              <div
                className={`hp-hero__shadow hp-hero__shadow--containers ${
                  hoveredAsset === 'containers' ? 'hp-hero__shadow--active' : ''
                }`}
              />
            </div>

            {/* Cloud 3: Top Left */}
            <div
              className={`hp-hero__asset hp-hero__asset--cloud-3 ${
                hoveredAsset === 'cloud-3' ? 'hp-hero__asset--hovered' : ''
              } ${clickedAsset === 'cloud-3' ? 'hp-hero__asset--active' : ''}`}
              {...assetHandlers('cloud-3')}
              role="button"
              tabIndex={0}
              aria-label="Multi-Cloud Infrastructure"
            >
              <ParticleImage
                src={cloud3Img}
                alt=""
                width={212}
                height={152}
                decoding="async"
                className="hp-hero__drift hp-hero__drift--cloud-3"
                syncClassName="hp-hero__drift hp-hero__drift--cloud-3"
              />
            </div>

            {/* Cloud 1: Top Right (Above Server) */}
            <div
              className={`hp-hero__asset hp-hero__asset--cloud-1 ${
                hoveredAsset === 'cloud-1' ? 'hp-hero__asset--hovered' : ''
              } ${clickedAsset === 'cloud-1' ? 'hp-hero__asset--active' : ''}`}
              {...assetHandlers('cloud-1')}
              role="button"
              tabIndex={0}
              aria-label="Edge Mesh Infrastructure"
            >
              <ParticleImage
                src={cloud1Img}
                alt=""
                width={130}
                height={103}
                decoding="async"
                className="hp-hero__drift hp-hero__drift--cloud-1"
                syncClassName="hp-hero__drift hp-hero__drift--cloud-1"
              />
            </div>

            {/* Cloud 2: Mid Right */}
            <div
              className={`hp-hero__asset hp-hero__asset--cloud-2 ${
                hoveredAsset === 'cloud-2' ? 'hp-hero__asset--hovered' : ''
              } ${clickedAsset === 'cloud-2' ? 'hp-hero__asset--active' : ''}`}
              {...assetHandlers('cloud-2')}
              role="button"
              tabIndex={0}
              aria-label="Serverless Cloud"
            >
              <ParticleImage
                src={cloud2Img}
                alt=""
                width={178}
                height={132}
                decoding="async"
                className="hp-hero__drift hp-hero__drift--cloud-2"
                syncClassName="hp-hero__drift hp-hero__drift--cloud-2"
              />
            </div>

            {/* Server Rack: Upper Right behind Loop */}
            <div
              className={`hp-hero__asset hp-hero__asset--server ${
                hoveredAsset === 'server' ? 'hp-hero__asset--hovered' : ''
              } ${clickedAsset === 'server' ? 'hp-hero__asset--active' : ''}`}
              {...assetHandlers('server')}
              role="button"
              tabIndex={0}
              aria-label="Production Bare-Metal Server Cluster"
            >
              <ParticleImage
                src={serverImg}
                alt=""
                width={291}
                height={336}
                decoding="async"
                className="hp-hero__drift hp-hero__drift--server"
                syncClassName="hp-hero__drift hp-hero__drift--server"
              />
            </div>

            {/* DEV/OPS Infinity Loop: Center Anchor */}
            <div
              className={`hp-hero__asset hp-hero__asset--loop ${
                hoveredAsset === 'loop' ? 'hp-hero__asset--hovered' : ''
              } ${clickedAsset === 'loop' ? 'hp-hero__asset--active' : ''}`}
              {...assetHandlers('loop')}
              role="button"
              tabIndex={0}
              aria-label="Continuous DevOps Delivery Loop"
            >
              <ParticleImage
                src={loopImg}
                alt=""
                width={553}
                height={246}
                decoding="async"
                className="hp-hero__drift hp-hero__drift--loop"
                syncClassName="hp-hero__drift hp-hero__drift--loop"
              />
            </div>

            {/* Terminal Panel: Lower Left in front of Loop */}
            <div
              className={`hp-hero__asset hp-hero__asset--terminal ${
                hoveredAsset === 'terminal' ? 'hp-hero__asset--hovered' : ''
              } ${clickedAsset === 'terminal' ? 'hp-hero__asset--active' : ''}`}
              {...assetHandlers('terminal')}
              role="button"
              tabIndex={0}
              aria-label="Interactive Kubernetes Terminal Lab"
            >
              <ParticleImage
                src={terminalImg}
                alt=""
                width={313}
                height={265}
                decoding="async"
                className="hp-hero__drift hp-hero__drift--terminal"
                syncClassName="hp-hero__drift hp-hero__drift--terminal"
              />
            </div>

            {/* Containers Plinth: Lower Right */}
            <div
              className={`hp-hero__asset hp-hero__asset--containers ${
                hoveredAsset === 'containers' ? 'hp-hero__asset--hovered' : ''
              } ${clickedAsset === 'containers' ? 'hp-hero__asset--active' : ''}`}
              {...assetHandlers('containers')}
              role="button"
              tabIndex={0}
              aria-label="Docker Containerized Microservices"
            >
              <ParticleImage
                src={containersImg}
                alt=""
                width={319}
                height={228}
                decoding="async"
                className="hp-hero__drift hp-hero__drift--containers"
                syncClassName="hp-hero__drift hp-hero__drift--containers"
              />
            </div>

            {/* Kubernetes Pedestal: Lower Center */}
            <div
              className={`hp-hero__asset hp-hero__asset--k8 ${
                hoveredAsset === 'k8' ? 'hp-hero__asset--hovered' : ''
              } ${clickedAsset === 'k8' ? 'hp-hero__asset--active' : ''}`}
              {...assetHandlers('k8')}
              role="button"
              tabIndex={0}
              aria-label="Kubernetes Cluster Control Plane"
            >
              <ParticleImage
                src={k8Img}
                alt=""
                width={282}
                height={248}
                decoding="async"
                className="hp-hero__drift hp-hero__drift--k8"
                syncClassName="hp-hero__drift hp-hero__drift--k8"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Section 2: Your Learning Dashboard (Module 01 Lab 00 Linux Mockup) ───────
function LearningDashboardSection() {
  const { ref, inView } = useInView<HTMLDivElement>(0.05);
  const revealRef = useScrollReveal<HTMLDivElement>();
  const reduced = useReducedMotion();

  // Animation playback state: 0 = typing sudo, 1 = lecture output, 2 = mentor hint stream
  const [animStepState, setAnimStep] = useState(0);
  const [charIndexState, setCharIndex] = useState(0);
  // Reduced motion shows the final frame directly (derived, no effect-driven state).
  const showFinal = reduced && inView;
  const animStep = showFinal ? 2 : animStepState;
  const charIndex = showFinal ? OB1_MENTOR_HINT.length : charIndexState;

  useEffect(() => {
    if (!inView || reduced) return;

    let timer: number;
    if (animStepState === 0) {
      // Type 'sudo' with slower, deliberate pace
      if (charIndexState < LINUX_SUDO_CMD.length) {
        timer = window.setTimeout(() => setCharIndex((c) => c + 1), 140);
      } else {
        timer = window.setTimeout(() => {
          setAnimStep(1);
          setCharIndex(0);
        }, 500);
      }
    } else if (animStepState === 1) {
      // Display classic lecture, pause, then stream OB-1 mentor guidance
      timer = window.setTimeout(() => {
        setAnimStep(2);
        setCharIndex(0);
      }, 750);
    } else if (animStepState === 2) {
      // Stream mentor hint tokens
      if (charIndexState < OB1_MENTOR_HINT.length) {
        timer = window.setTimeout(() => setCharIndex((c) => c + 2), 18);
      } else {
        // Automatically replay every 5 seconds
        timer = window.setTimeout(() => {
          setAnimStep(0);
          setCharIndex(0);
        }, 5000);
      }
    }

    return () => window.clearTimeout(timer);
  }, [inView, animStep, charIndex, reduced]);

  return (
    <section
      className="hp-ld site-section--dim"
      id="dashboard"
      aria-label="Lab workspace preview"
      ref={ref}
    >
      <div className="site-container">
        <div className="site-reveal" ref={revealRef}>
          <div className="hp-ld__browser">
            {/* Window title bar */}
            <div className="hp-ld__browser-bar">
              <div className="hp-ld__browser-dots">
                <span className="hp-ld__browser-dot hp-ld__browser-dot--red" />
                <span className="hp-ld__browser-dot hp-ld__browser-dot--yellow" />
                <span className="hp-ld__browser-dot hp-ld__browser-dot--green" />
              </div>
              <div className="hp-ld__browser-address">
                <span className="hp-ld__browser-sec">https://</span>
                app.devopsmentor.io/labs/linux/00
              </div>
              <div className="hp-ld__browser-actions" aria-hidden="true" />
            </div>

            {/* Workspace root */}
            <div className="hp-ld__ws-root">
              {/* Top header bar (matches real workspace) */}
              <header className="relative flex h-12 shrink-0 items-center justify-between bg-pearl-100 px-4">
                <div className="z-10 flex max-w-[34%] min-w-0 items-center gap-2">
                  <span
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted"
                    aria-hidden="true"
                  >
                    <Icon name="arrow-left" size={16} />
                  </span>
                  <span className="m-0 min-w-0 truncate text-xs font-semibold tracking-tight text-card-foreground sm:text-sm">
                    Lab 00: Hello There!
                  </span>
                </div>
                <div className="absolute left-1/2 z-20 hidden -translate-x-1/2 items-center sm:flex">
                  <nav
                    className="hp-ld__mock-nav"
                    aria-label="Course item navigation"
                    aria-hidden="true"
                  >
                    <button
                      type="button"
                      className="hp-ld__mock-nav-btn"
                      disabled
                      aria-label="Previous item"
                    >
                      <Icon name="arrow-left" size={14} />
                    </button>
                    <button
                      type="button"
                      className="hp-ld__mock-nav-btn hp-ld__mock-nav-btn--outline"
                      aria-label="Open course outline"
                    >
                      <span className="inline-flex items-center gap-1">
                        <Icon name="list" size={14} />
                        Outline
                      </span>
                    </button>
                    <button
                      type="button"
                      className="hp-ld__mock-nav-btn"
                      disabled
                      aria-label="Next item"
                    >
                      <Icon name="arrow-right" size={14} />
                    </button>
                  </nav>
                </div>
                <div className="z-10 ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
                  <span className="hidden items-center gap-1.5 font-mono text-caption text-muted md:flex">
                    TIME: 1:42:00
                  </span>
                  <span
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted"
                    aria-hidden="true"
                  >
                    <Icon name="refresh" size={16} />
                  </span>
                  <span
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted"
                    aria-hidden="true"
                  >
                    <Icon name="timer" size={16} />
                  </span>
                  <span className="hidden font-mono text-caption font-semibold text-card-foreground tabular-nums sm:inline">
                    120 XP
                  </span>
                </div>
              </header>

              {/* Main 2-pane split */}
              <div className="hp-ld__ws-body">
                {/* Left: Steps pane */}
                <aside className="hp-ld__ws-steps">
                  <header className="flex h-11 shrink-0 items-center justify-between gap-2 bg-paper/70 px-4">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-muted" aria-hidden="true"></span>
                      <h2 className="m-0 truncate font-mono text-xs font-semibold text-card-foreground">
                        Lab scenario &amp; steps
                      </h2>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs font-medium text-muted tabular-nums">
                        120 XP
                      </span>
                      <span className="text-muted" aria-hidden="true">
                        <Icon name="panel-close" size={16} />
                      </span>
                    </div>
                  </header>
                  <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 text-card-foreground">
                    <section>
                      <h2 className="m-0">
                        <button
                          type="button"
                          className="flex w-full cursor-pointer items-center justify-between gap-3 py-1 text-left text-base font-semibold text-card-foreground"
                        >
                          Scenario
                          <span className="inline-flex shrink-0 text-muted">
                            <Icon name="chevron-down" size={16} />
                          </span>
                        </button>
                      </h2>
                      <div className="pt-3">
                        <p className="m-0 text-sm leading-relaxed text-card-foreground">
                          Inspect system administrator access policy on a provisioned Ubuntu node
                          before executing elevated tasks.
                        </p>
                      </div>
                    </section>

                    <div className="flex flex-col gap-2">
                      <span className="font-mono text-xs font-bold text-card-foreground">
                        Steps
                      </span>

                      <div className="flex flex-col gap-2">
                        {/* Step 1: passed, collapsed */}
                        <div className="rounded-md bg-check-success/10 p-3 transition-colors duration-(--duration-fast)">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                            >
                              <span
                                aria-hidden="true"
                                className="flex size-5 shrink-0 items-center justify-center rounded-full bg-check-success font-mono text-caption font-bold text-pearl-100"
                              >
                                <Icon name="check" size={12} />
                              </span>
                              <span className="pt-0.5 text-xs font-medium text-card-foreground">
                                Inspect Session
                              </span>
                            </button>
                            <span className="font-mono text-micro text-muted tabular-nums">
                              10 XP
                            </span>
                          </div>
                        </div>

                        {/* Step 2: active while typing; collapses to green once sudo succeeds */}
                        {animStep >= 1 ? (
                          <div className="rounded-md bg-check-success/10 p-3 transition-colors duration-(--duration-fast)">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                              >
                                <span
                                  aria-hidden="true"
                                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-check-success font-mono text-caption font-bold text-pearl-100"
                                >
                                  <Icon name="check" size={12} />
                                </span>
                                <span className="pt-0.5 text-xs font-medium text-card-foreground">
                                  Request Elevation
                                </span>
                              </button>
                              <span className="font-mono text-micro text-muted tabular-nums">
                                10 XP
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-md bg-paper p-3 transition-colors duration-(--duration-fast)">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                              >
                                <span
                                  aria-hidden="true"
                                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-caption font-bold text-pearl-100"
                                >
                                  2
                                </span>
                                <span className="pt-0.5 text-xs font-medium text-card-foreground">
                                  Request Elevation
                                </span>
                              </button>
                              <div className="flex shrink-0 items-center gap-2.5 pt-0.5">
                                <span className="lab-hint-trigger">
                                  <Icon name="hint" size={13} />
                                  <span>Hint</span>
                                </span>
                                <span className="font-mono text-micro text-muted tabular-nums">
                                  10 XP
                                </span>
                              </div>
                            </div>
                            <div className="mt-3 flex flex-col gap-2 pl-7">
                              <p className="m-0 text-xs leading-relaxed text-card-foreground">
                                Execute <code className="font-mono">sudo</code> to invoke the policy
                                and acknowledge the security triad.
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Step 3: locked before sudo; becomes active/expanded after success */}
                        {animStep >= 1 ? (
                          <div className="rounded-md bg-paper p-3 transition-colors duration-(--duration-fast)">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                              >
                                <span
                                  aria-hidden="true"
                                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-caption font-bold text-pearl-100"
                                >
                                  3
                                </span>
                                <span className="pt-0.5 text-xs font-medium text-card-foreground">
                                  Confirm Access
                                </span>
                              </button>
                              <div className="flex shrink-0 items-center gap-2.5 pt-0.5">
                                <span className="lab-hint-trigger">
                                  <Icon name="hint" size={13} />
                                  <span>Hint</span>
                                </span>
                                <span className="font-mono text-micro text-muted tabular-nums">
                                  10 XP
                                </span>
                              </div>
                            </div>
                            <div className="mt-3 flex flex-col gap-2 pl-7">
                              <p className="m-0 text-xs leading-relaxed text-card-foreground">
                                Acknowledge the security triad to obtain UID 0 and verify the
                                boundary.
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-md bg-paper/55 p-3 opacity-55 transition-colors duration-(--duration-fast)">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                disabled
                                className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-not-allowed"
                              >
                                <span
                                  aria-hidden="true"
                                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface font-mono text-caption font-bold text-card-foreground"
                                >
                                  3
                                </span>
                                <span className="pt-0.5 text-xs font-medium text-card-foreground blur-[0.04rem] select-none">
                                  Confirm Access
                                </span>
                              </button>
                              <span className="font-mono text-micro text-muted tabular-nums">
                                10 XP
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </aside>

                {/* Right: Environment pane */}
                <div className="hp-ld__ws-env">
                  {/* Dark studio toolbar */}
                  <div className="grid h-11 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 bg-ink-deep px-3">
                    <div className="flex min-w-0 items-center gap-2 justify-self-start">
                      <div className="flex items-center gap-1 rounded-md bg-ink-soft/40 p-0.5">
                        <span className="rounded px-2 py-0.5 font-mono text-xs text-pearl-100 bg-pearl-100/10">
                          Terminal
                        </span>
                        <span className="rounded px-2 py-0.5 font-mono text-xs text-pearl-200">
                          Slides
                        </span>
                        <span className="rounded px-2 py-0.5 font-mono text-xs text-pearl-200">
                          Walkthrough
                        </span>
                      </div>
                    </div>
                    <div className="hidden items-center justify-center justify-self-center md:flex">
                      <div
                        className="flex items-center gap-1.5"
                        role="group"
                        aria-label="Lab steps"
                      >
                        <span className="h-1.5 w-8 rounded-full bg-check-success" />
                        {animStep >= 1 ? (
                          <span className="h-1.5 w-8 rounded-full bg-check-success" />
                        ) : (
                          <span className="h-1.5 w-8 rounded-full bg-pearl-100" />
                        )}
                        {animStep >= 1 ? (
                          <span className="h-1.5 w-8 rounded-full bg-pearl-100" />
                        ) : (
                          <span className="h-1.5 w-6 rounded-full bg-pearl-100/20" />
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 justify-self-end">
                      <span className="lab-run-checks-btn hp-tut__run-checks h-7 items-center rounded-md px-3 font-mono text-xs font-semibold">
                        Run Checks
                      </span>
                    </div>
                  </div>

                  {/* Terminal layer */}
                  <div className="hp-ld__ws-terminal">
                    <div className="hp-ld__ws-term-body">
                      <p className="hp-ld__term-prompt-line">
                        <span className="hp-ld__term-user">mentor@lab</span>
                        <span className="hp-ld__term-sep">:</span>
                        <span className="hp-ld__term-path">~</span>
                        <span className="hp-ld__term-sym">$</span>{' '}
                        <span className="hp-ld__term-cmd">
                          {animStep === 0
                            ? LINUX_SUDO_CMD.slice(0, charIndex)
                                .split('')
                                .map((ch, idx) => (
                                  <span key={idx} className="hp-ld__char-drop">
                                    {ch}
                                  </span>
                                ))
                            : LINUX_SUDO_CMD}
                        </span>
                        {animStep === 0 && <span className="hp-ld__term-cursor">█</span>}
                      </p>
                      {animStep >= 1 && (
                        <div className="hp-ld__term-output">
                          <p className="hp-ld__term-lecture-text">{LINUX_SUDO_INTRO}</p>
                          <div className="hp-ld__term-lecture-rules">
                            {LINUX_SUDO_RULES.map((rule, idx) => (
                              <p key={idx} className="hp-ld__term-lecture-rule">
                                &nbsp;&nbsp;{rule}
                              </p>
                            ))}
                          </div>
                          <p className="hp-ld__term-auth">{LINUX_SUDO_AUTH}</p>
                          <p className="hp-ld__term-pass">
                            <Icon
                              name="check"
                              size={12}
                              className="inline-block align-[-0.125em]"
                            />{' '}
                            assertion 2/2 passed: superuser security boundary verified
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating mentor orb */}
              <button
                type="button"
                className="lab-mentor-fab hp-ld__mentor-fab"
                tabIndex={-1}
                aria-hidden="true"
              >
                <MentorOrb state="rest" size="md" hovered={false} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Section 3: Module Catalog & Serpentine Learning Path ────────────────────
function ModuleCatalogTeaserSection() {
  const revealRef = useScrollReveal<HTMLDivElement>();
  const nodesRef = useRef<HTMLDivElement>(null);
  useProximityWobble(nodesRef, '.hp-road-node__img', { radius: 90, pull: 6, tilt: 18, fit: true });

  return (
    <section className="hp-catalog-teaser site-section--paper" aria-labelledby="hp-cat-title">
      <div className="site-container">
        <div className="site-reveal hp-catalog-teaser__grid" ref={revealRef}>
          {/* Left Column: Headlines, concise copy, CTA */}
          <div className="hp-catalog-teaser__text">
            <h2 id="hp-cat-title" className="hp-catalog-teaser__title">
              One path from Linux basics to Observability.
            </h2>
            <div className="hp-catalog-teaser__cta">
              <Button
                href={ROUTES.CURRICULUM}
                variant="primary"
                size="md"
                withArrow
                className="hp-cta"
              >
                Explore the Curriculum
              </Button>
            </div>
          </div>

          {/* Right Column: Serpentine Road with Numbered Platforms and Floating 3D Icons */}
          <div
            className="hp-catalog-teaser__road-stage"
            aria-label="Winding learning path with checkpoints"
          >
            <div className="hp-road-grid-wrap">
              <svg
                className="hp-road-svg"
                viewBox="0 0 840 540"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                preserveAspectRatio="xMidYMid meet"
                aria-hidden="true"
              >
                {/* Outer roadway underlay */}
                <path
                  d="M 90 90 L 710 90 C 815 90, 815 270, 710 270 L 90 270 C -15 270, -15 450, 90 450 L 710 450"
                  className="hp-road__bed"
                />
                {/* Road surface */}
                <path
                  d="M 90 90 L 710 90 C 815 90, 815 270, 710 270 L 90 270 C -15 270, -15 450, 90 450 L 710 450"
                  className="hp-road__surface"
                />
                {/* Centerline track */}
                <path
                  d="M 90 90 L 710 90 C 815 90, 815 270, 710 270 L 90 270 C -15 270, -15 450, 90 450 L 710 450"
                  className="hp-road__divider"
                />
              </svg>

              {/* Checkpoint Nodes: Floating 3D Icons over Numbered Platforms */}
              <div className="hp-road-nodes" role="list" ref={nodesRef}>
                {ROADMAP_MODULES.map((mod, idx) => (
                  <Link
                    key={mod.num}
                    to={`${ROUTES.CURRICULUM}?slide=${mod.slide}`}
                    className="hp-road-node"
                    style={
                      {
                        left: `${mod.xPct}%`,
                        top: `${mod.yPct}%`,
                        '--i': idx,
                      } as React.CSSProperties
                    }
                    title={`Module ${mod.num}: ${mod.name} (View in Module Catalog)`}
                    aria-label={`Module ${mod.num}: ${mod.name}`}
                    role="listitem"
                  >
                    {/* Floating 3D Icon above Platform */}
                    <div className="hp-road-node__icon-wrap">
                      <ParticleImage
                        src={mod.icon}
                        alt={mod.condensedName}
                        className="hp-road-node__img"
                        width={72}
                        height={72}
                        loading="lazy"
                        decoding="async"
                      />
                    </div>

                    {/* Numbered Platform ON the road */}
                    <div className="hp-road-node__platform">
                      <span className="hp-road-node__platform-num">{mod.num}</span>
                    </div>

                    {/* Module Name below Platform */}
                    <div className="hp-road-node__meta">
                      <span className="hp-road-node__name">{mod.condensedName}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Mobile Fallback: Vertical Timeline */}
            <div className="hp-road-mobile" aria-label="Mobile module path">
              <div className="hp-road-mobile__spine" aria-hidden="true" />
              {ROADMAP_MODULES.map((mod, idx) => (
                <Link
                  key={mod.num}
                  to={`${ROUTES.CURRICULUM}?slide=${mod.slide}`}
                  className="hp-road-mobile__item"
                  style={{ '--i': idx } as React.CSSProperties}
                  title={`Module ${mod.num}: ${mod.name}`}
                >
                  <div className="hp-road-mobile__platform">
                    <span className="hp-road-mobile__platform-num">{mod.num}</span>
                  </div>
                  <div className="hp-road-mobile__icon-wrap">
                    <ParticleImage
                      src={mod.icon}
                      alt={mod.condensedName}
                      className="hp-road-mobile__img"
                      width={48}
                      height={48}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="hp-road-mobile__info">
                    <span className="hp-road-mobile__module">Module {mod.num}</span>
                    <span className="hp-road-mobile__name">{mod.condensedName}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Section 4: Full-bleed cut/overflow showcase ─────────────────────────────
/** Mentor panel: the orb gazes at the cursor anywhere over the panel (fine pointers only). */
function MentorPanel() {
  const panelRef = useRef<HTMLElement>(null);
  const orbRef = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    if (
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    let raf = 0;
    let last: PointerEvent | null = null;
    const apply = () => {
      raf = 0;
      const orb = orbRef.current;
      if (!last || !orb) return;
      const box = panel.getBoundingClientRect();
      const o = orb.getBoundingClientRect();
      const half = Math.max(box.width, box.height) / 2;
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      setPointer({
        x: clamp((last.clientX - (o.left + o.width / 2)) / half),
        y: clamp((last.clientY - (o.top + o.height / 2)) / half),
      });
    };
    const onMove = (event: PointerEvent) => {
      last = event;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      last = null;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      setPointer(null);
    };
    panel.addEventListener('pointermove', onMove, { passive: true });
    panel.addEventListener('pointerleave', onLeave);
    return () => {
      panel.removeEventListener('pointermove', onMove);
      panel.removeEventListener('pointerleave', onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <article ref={panelRef} className="hp-tut__panel hp-tut__panel--mentor">
      <div className="hp-tut__subhead hp-tut__subhead--inset">
        <h3 className="hp-tut__item-title">A mentor that hints, never spoils</h3>
      </div>
      <div ref={orbRef} className="hp-tut__mentor-zoom" aria-hidden="true">
        <MentorOrb state="rest" size="lg" pointer={pointer} />
      </div>
    </article>
  );
}

function TutorialsLabsSection() {
  const revealRef = useScrollReveal<HTMLDivElement>();
  const certBodyRef = useRef<HTMLDivElement>(null);
  const certRef = usePointerTilt<HTMLDivElement>({ max: 8, scale: 1.02, trackRef: certBodyRef });

  return (
    <section className="hp-tut" aria-labelledby="hp-tut-title">
      <div className="site-reveal" ref={revealRef}>
        <div className="hp-tut__mosaic">
          {/* Row 1 — steps starts level with the header; terminal drops below it */}
          <div className="hp-tut__row hp-tut__row--lead">
            <div className="hp-tut__lead">
              <div className="hp-tut__header">
                <h2 id="hp-tut-title" className="hp-tut__title">
                  Tutorials teach you to watch. Labs teach you to do.
                </h2>
              </div>

              <div className="hp-tut__item hp-tut__item--terminal">
                <article className="hp-tut__panel hp-tut__panel--terminal">
                  <div className="hp-tut__subhead hp-tut__subhead--inset">
                    <h3 className="hp-tut__item-title">A real terminal, right in your browser</h3>
                  </div>
                  <div className="hp-tut__term-fill">
                    <div className="grid h-11 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 bg-ink-deep px-3">
                      <div className="flex min-w-0 items-center gap-2 justify-self-start">
                        <div className="flex items-center gap-1 rounded-md bg-ink-soft/40 p-0.5">
                          <span className="rounded bg-pearl-100/10 px-2 py-0.5 font-mono text-xs text-pearl-100">
                            Terminal
                          </span>
                          <span className="rounded px-2 py-0.5 font-mono text-xs text-pearl-200">
                            Slides
                          </span>
                          <span className="rounded px-2 py-0.5 font-mono text-xs text-pearl-200">
                            Walkthrough
                          </span>
                        </div>
                      </div>
                      <div className="hidden items-center justify-center justify-self-center md:flex">
                        <div
                          className="flex items-center gap-1.5"
                          role="group"
                          aria-label="Lab steps"
                        >
                          <span className="h-1.5 w-8 rounded-full bg-check-success" />
                          <span className="h-1.5 w-8 rounded-full bg-check-success" />
                          <span className="h-1.5 w-8 rounded-full bg-pearl-100" />
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 justify-self-end">
                        <span className="lab-run-checks-btn hp-tut__run-checks h-7 items-center rounded-md px-3 font-mono text-xs font-semibold">
                          Run Checks
                        </span>
                      </div>
                    </div>

                    <div className="hp-ld__term-body hp-tut__term-body">
                      <p className="hp-ld__term-prompt-line">
                        <span className="hp-ld__term-user">mentor@lab</span>
                        <span className="hp-ld__term-sep">:</span>
                        <span className="hp-ld__term-path">~</span>
                        <span className="hp-ld__term-sym">$</span>{' '}
                        <span className="hp-ld__term-cmd">sudo -i</span>
                      </p>
                      <div className="hp-ld__term-output">
                        <p className="hp-ld__term-lecture-text">
                          [sudo] password for mentor: [authorized]
                        </p>
                        <p className="hp-ld__term-lecture-rule">root@lab-vm:~# whoami</p>
                        <p className="hp-ld__term-pass">root</p>
                        <p className="hp-ld__term-lecture-rule">root@lab-vm:~# uname -a</p>
                        <p className="hp-ld__term-lecture-text">
                          Linux lab-vm 6.8.0-45-generic #45-Ubuntu SMP x86_64 GNU/Linux
                        </p>
                        <p className="hp-ld__term-lecture-rule">root@lab-vm:~# lsb_release -a</p>
                        <p className="hp-ld__term-lecture-text">Ubuntu 24.04.1 LTS</p>
                        <p className="hp-ld__term-lecture-rule">
                          root@lab-vm:~# cat /proc/version
                          <span className="hp-ld__term-cursor">█</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  <span className="hp-tut__term-orb" aria-hidden="true">
                    <MentorOrb state="rest" size="md" />
                  </span>
                </article>
              </div>
            </div>

            <div className="hp-tut__item hp-tut__item--steps">
              <article className="hp-tut__panel hp-tut__panel--steps">
                <div className="hp-tut__subhead hp-tut__subhead--inset">
                  <h3 className="hp-tut__item-title">Know instantly if you got it right</h3>
                </div>
                <div className="hp-tut__pane-wrap">
                  <div className="hp-tut__pane">
                    <div className="hp-tut__pane-head">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="hp-tut__pane-back" aria-hidden="true">
                          <Icon name="arrow-left" size={16} />
                        </span>
                        <span className="truncate text-sm font-semibold text-card-foreground">
                          Provisioning &amp; Exploring the Linux Filesystem
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-micro text-muted">145 XP</span>
                    </div>

                    <div className="hp-tut__pane-body">
                      <section>
                        <div className="flex items-center justify-between text-sm font-semibold text-card-foreground">
                          Scenario
                          <span aria-hidden="true" className="inline-flex text-muted">
                            <Icon name="chevron-down" size={16} />
                          </span>
                        </div>
                        <p className="m-0 pt-2 text-[0.8rem] leading-relaxed text-card-foreground">
                          Your Linux server starts successfully, but its operating system properties
                          have not been verified. Confirm the kernel version before deploying
                          workloads.
                        </p>
                      </section>

                      <div className="flex flex-col gap-2">
                        <span className="font-mono text-micro font-bold text-card-foreground">
                          Steps
                        </span>

                        <div className="rounded-md bg-check-success/10 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex min-w-0 items-start gap-2">
                              <span
                                aria-hidden="true"
                                className="flex size-5 shrink-0 items-center justify-center rounded-full bg-check-success font-mono text-caption font-bold text-pearl-100"
                              >
                                <Icon name="check" size={12} />
                              </span>
                              <span className="pt-0.5 text-xs font-medium text-card-foreground">
                                OS &amp; Kernel Identity Baseline
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-micro text-muted tabular-nums">
                              20 XP
                            </span>
                          </div>
                        </div>

                        <div className="rounded-md bg-paper p-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex min-w-0 items-start gap-2">
                              <span
                                aria-hidden="true"
                                className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-caption font-bold text-pearl-100"
                              >
                                2
                              </span>
                              <span className="pt-0.5 text-xs font-medium text-card-foreground">
                                Kernel Release &amp; Distribution
                              </span>
                            </span>
                            <span className="lab-hint-trigger">
                              <Icon name="hint" size={13} />
                              <span>Hint</span>
                            </span>
                          </div>
                          <p className="m-0 pt-2 pl-7 text-xs leading-relaxed text-card-foreground">
                            Verify the release using <code className="font-mono">uname -a</code> and{' '}
                            <code className="font-mono">lsb_release -a</code>, then save the output.
                          </p>
                          <div className="flex flex-col gap-1 pt-2 pl-7">
                            <p className="m-0 font-mono text-micro text-check-success">
                              <Icon
                                name="check"
                                size={12}
                                className="inline-block align-[-0.125em]"
                              />{' '}
                              uname -a output captured
                            </p>
                            <p className="m-0 font-mono text-micro text-check-success">
                              <Icon
                                name="check"
                                size={12}
                                className="inline-block align-[-0.125em]"
                              />{' '}
                              lsb_release -a output saved
                            </p>
                          </div>
                        </div>

                        <div className="rounded-md bg-paper/55 p-3 opacity-55">
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex min-w-0 items-start gap-2">
                              <span
                                aria-hidden="true"
                                className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface font-mono text-caption font-bold text-card-foreground"
                              >
                                3
                              </span>
                              <span className="select-none pt-0.5 text-xs font-medium text-card-foreground blur-[0.04rem]">
                                Disk &amp; Block Device Report
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-micro text-muted tabular-nums">
                              15 XP
                            </span>
                          </div>
                        </div>

                        <div className="rounded-md bg-paper/55 p-3 opacity-45">
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex min-w-0 items-start gap-2">
                              <span
                                aria-hidden="true"
                                className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface font-mono text-caption font-bold text-card-foreground"
                              >
                                4
                              </span>
                              <span className="select-none pt-0.5 text-xs font-medium text-card-foreground blur-[0.04rem]">
                                Filesystem Hierarchy Audit
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-micro text-muted tabular-nums">
                              20 XP
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <span className="font-mono text-micro font-bold text-card-foreground">
                          Assertions
                        </span>
                        <div className="flex items-start gap-2 text-xs text-card-foreground">
                          <span aria-hidden="true" className="inline-flex text-check-success">
                            <Icon name="check" size={14} />
                          </span>
                          <span>
                            Kernel release saved to{' '}
                            <code className="font-mono">os_identity.txt</code>
                          </span>
                        </div>
                        <div className="flex items-start gap-2 text-xs text-card-foreground">
                          <span aria-hidden="true" className="inline-flex text-check-success">
                            <Icon name="check" size={14} />
                          </span>
                          <span>Distribution release saved</span>
                        </div>
                        <div className="flex items-start gap-2 text-xs text-muted">
                          <span aria-hidden="true" className="inline-flex">
                            <Icon name="circle" size={14} />
                          </span>
                          <span>Disk layout not verified yet</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="hp-tut__peek" aria-hidden="true">
                    <span className="hp-tut__peek-cmd">root@lab-vm:~# lsblk</span>
                  </div>
                </div>
              </article>
            </div>
          </div>

          {/* Row 2 — mentor starts at the row top; certificate fills available height */}
          <div className="hp-tut__row hp-tut__row--invert">
            <div className="hp-tut__item hp-tut__item--mentor">
              <MentorPanel />
            </div>

            <div className="hp-tut__item hp-tut__item--cert">
              <article className="hp-tut__panel hp-tut__panel--cert">
                <div className="hp-tut__subhead hp-tut__subhead--inset">
                  <h3 className="hp-tut__item-title">Certificates anyone can verify</h3>
                </div>
                <div className="hp-tut__cert-body" ref={certBodyRef}>
                  <div className="hp-tut__cert tilt-surface" ref={certRef}>
                    <svg
                      className="hp-tut__cert-waves"
                      viewBox="0 0 600 492"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      {/* Top-left & Bottom-right: Layer 1 (back light charcoal) */}
                      <path
                        d="M0 0 H112 C86 52, 74 112, 48 168 C28 212, 12 242, 0 264 Z"
                        fill="#14140f"
                        fillOpacity="0.08"
                      />
                      <path
                        d="M600 492 H360 C425 420, 435 335, 495 270 C540 222, 572 198, 600 180 Z"
                        fill="#14140f"
                        fillOpacity="0.08"
                      />

                      {/* Top-left & Bottom-right: Layer 2 (mid charcoal) */}
                      <path
                        d="M0 0 H76 C56 44, 48 96, 32 142 C18 180, 8 202, 0 218 Z"
                        fill="#14140f"
                        fillOpacity="0.16"
                      />
                      <path
                        d="M600 492 H425 C475 432, 480 360, 528 308 C558 275, 582 256, 600 242 Z"
                        fill="#14140f"
                        fillOpacity="0.18"
                      />

                      {/* Top-left & Bottom-right: Layer 3 (front primary black) */}
                      <path
                        d="M0 0 H44 C32 34, 28 72, 18 108 C10 134, 4 150, 0 162 Z"
                        fill="#14140f"
                      />
                      <path
                        d="M600 492 H488 C522 446, 526 392, 560 356 C578 336, 590 326, 600 318 Z"
                        fill="#14140f"
                      />

                      {/* Bottom-left & Top-right: Layer 1 (back charcoal) */}
                      <path
                        d="M0 492 V320 C48 345, 86 388, 120 432 C142 460, 162 478, 192 492 Z"
                        fill="#14140f"
                        fillOpacity="0.14"
                      />
                      <path
                        d="M600 0 H430 C465 36, 502 68, 544 92 C568 106, 586 116, 600 124 Z"
                        fill="#14140f"
                        fillOpacity="0.14"
                      />

                      {/* Bottom-left & Top-right: Layer 2 (front primary black portion on edges) */}
                      <path
                        d="M0 492 V382 C30 400, 54 428, 78 456 C92 472, 106 484, 126 492 Z"
                        fill="#14140f"
                      />
                      <path
                        d="M600 0 H492 C518 26, 546 48, 574 64 C586 70, 594 74, 600 78 Z"
                        fill="#14140f"
                      />
                    </svg>
                    <div className="hp-tut__cert-dots" aria-hidden="true" />
                    <svg className="hp-tut__cert-noise" aria-hidden="true">
                      <filter id="cert-paper-noise">
                        <feTurbulence
                          type="fractalNoise"
                          baseFrequency="0.85"
                          numOctaves="3"
                          stitchTiles="stitch"
                        />
                      </filter>
                      <rect width="100%" height="100%" filter="url(#cert-paper-noise)" />
                    </svg>

                    <div className="hp-tut__cert-inner">
                      <div className="hp-tut__cert-head">
                        <SiteLogo className="hp-tut__cert-logo" />
                        <span className="hp-tut__cert-id">ID · DM-2026-9F4A</span>
                      </div>

                      <div className="hp-tut__cert-main">
                        <p className="hp-tut__cert-statement">This certifies that</p>
                        <p className="hp-tut__cert-name">Abdullah Khan Niazi</p>
                        <p className="hp-tut__cert-course">
                          has completed <strong>Linux Fundamentals</strong>
                        </p>
                      </div>

                      <div className="hp-tut__cert-foot">
                        <div className="hp-tut__cert-sig-block">
                          <svg
                            className="hp-tut__cert-sig"
                            viewBox="0 0 180 48"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M10 34 C 18 14, 28 10, 32 28 C 35 38, 42 18, 48 22 C 53 25, 52 34, 60 28 C 68 22, 74 12, 78 24 C 81 33, 88 26, 98 22 C 110 17, 124 26, 138 22 C 148 19, 158 17, 170 20"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                          <span className="hp-tut__cert-sig-label">Program Director</span>
                        </div>

                        <div className="hp-tut__cert-verify">
                          <div className="hp-tut__cert-meta">
                            <span>Issued 12 Nov 2026</span>
                            <span className="hp-tut__cert-link">
                              devopsmentor.io/verify/dm-9f4a-82c1-b7e0
                            </span>
                          </div>
                          <svg
                            className="hp-tut__cert-qr"
                            viewBox="0 0 21 21"
                            fill="currentColor"
                            aria-hidden="true"
                          >
                            {/* Top-left finder */}
                            <path d="M0 0h7v7H0V0zm1 1v5h5V1H1zm1 1h3v3H2V2z" />
                            {/* Top-right finder */}
                            <path d="M14 0h7v7h-7V0zm1 1v5h5V1h-5zm1 1h3v3h-3V2z" />
                            {/* Bottom-left finder */}
                            <path d="M0 14h7v7H0v-7zm1 1v5h5v-5H1zm1 1h3v3H2v-3z" />
                            {/* Timing & data modules */}
                            <path d="M8 1h1v1H8V1zm2 0h2v1h-2V1zm-1 2h1v1H9V3zm2 0h1v2h-1V3zM8 5h1v1H8V5zm2 1h2v1h-2V6zM1 8h1v1H1V8zm2 0h2v1H3V8zm3 0h1v2H6V8zm2 0h2v1H8V8zm3 0h1v1h-1V8zm2 0h2v1h-2V8zm3 0h1v1h-1V8zm2 0h2v1h-2V8zM0 10h2v1H0v-1zm3 0h1v1H3v-1zm2 0h2v1H5v-1zm3 0h1v2H8v-2zm2 0h2v1h-2v-1zm3 0h1v1h-1v-1zm2 0h2v1h-2v-1zm3 0h2v1h-2v-1zM1 12h1v1H1v-1zm2 0h1v1H3v-1zm3 0h1v1H6v-1zm4 0h2v1h-2v-1zm3 0h1v1h-1v-1zm2 0h1v1h-1v-1zm3 0h2v1h-2v-1zM8 14h2v1H8v-1zm3 0h1v1h-1v-1zm2 0h2v2h-2v-2zm3 0h1v1h-1v-1zm2 0h2v1h-2v-1zM9 16h1v2H9v-2zm2 0h1v1h-1v-1zm4 0h2v1h-2v-1zm3 0h1v2h-1v-2zM8 18h1v2H8v-2zm2 0h2v1h-2v-1zm3 0h1v2h-1v-2zm2 0h2v1h-2v-1zm3 1h2v1h-2v-1zM10 20h1v1h-1v-1zm5 0h2v1h-2v-1z" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>

        <div className="hp-tut__cta">
          <Button href={ROUTES.SIGNUP} variant="primary" size="md" withArrow className="hp-cta">
            Begin your first lab
          </Button>
        </div>
      </div>
    </section>
  );
}

// ─── Section 5: Target Audiences Matrix ───────────────────────────────────────
interface AudienceItem {
  id: string;
  title: string;
  body: string;
  linkTo?: string;
  linkLabel?: string;
  image: string;
  alt: string;
  /** Detail card crop in source pixels (1280x800 screenshots). */
  detail: { x: number; y: number; w: number; h: number };
}

const TARGET_AUDIENCES: AudienceItem[] = [
  {
    id: 'self',
    title: 'Teaching yourself',
    body: 'Learn Linux, Docker and Kubernetes at your own pace, with a lab for every idea and a mentor when you hit a wall.',
    linkTo: ROUTES.SIGNUP,
    linkLabel: 'Start free',
    image: audienceSelfTaught,
    alt: 'A learner course page for Operating System and Linux Basics, showing the course description, the syllabus with module one, and a list of downloadable resources.',
    detail: { x: 846, y: 350, w: 400, h: 262 },
  },
  {
    id: 'university',
    title: 'Studying at a university',
    body: 'Join your professor\u2019s class and your labs are assigned and graded for you. Spend lab time learning, not troubleshooting laptops.',
    linkTo: ROUTES.SIGNUP,
    linkLabel: 'Create an account',
    image: audienceUniversity,
    alt: 'A student dashboard greeting Alex, with a CS 401 Cloud and DevOps class card, a continue-learning course, a streak tracker and recommended courses.',
    detail: { x: 846, y: 258, w: 392, h: 400 },
  },
  {
    id: 'team',
    title: 'Upskilling a team',
    body: 'Give your engineers one hands-on path, with seats and progress tracked in a single place.',
    linkTo: ROUTES.CONTACT,
    linkLabel: 'Talk to us',
    image: audienceTeam,
    alt: 'An organization dashboard for Acme Engineering Academy, with cohort, student and seat utilization totals above a table of cohorts and their enrolled capacity.',
    detail: { x: 340, y: 470, w: 880, h: 300 },
  },
];

/**
 * Two-step attention: step 1 (card + image zoom) on engage, step 2 after a dwell where the image
 * breaks out over the whole card (and ~7% beyond) while the copy drops to the bottom over a scrim.
 * Step 2 is FLIP-style: geometry is measured once into CSS variables, then only transform and
 * clip-path animate.
 */
function AudienceCard({ item }: { item: AudienceItem }) {
  const { ref, step } = useDwellSteps<HTMLDivElement>([0]);

  return (
    <div ref={ref} className="hp-audiences-card" data-step={step}>
      <div className="hp-audiences-card__top">
        <div className="hp-audiences-card__media">
          <ParallaxShot
            src={item.image}
            alt={item.alt}
            width={1280}
            height={800}
            detail={item.detail}
          />
        </div>
        <h3 className="hp-audiences-card__title">{item.title}</h3>
        <p className="hp-audiences-card__body">{item.body}</p>
      </div>

      {item.linkTo && item.linkLabel && (
        <div className="hp-audiences-card__bottom">
          <Link to={item.linkTo} className="hp-audiences-card__link">
            <span>{item.linkLabel}</span>
            <Icon name="arrow-right" size={14} />
          </Link>
        </div>
      )}
    </div>
  );
}

function TargetAudiencesSection() {
  const revealRef = useScrollReveal<HTMLDivElement>();
  return (
    <section className="hp-audiences site-section--paper" aria-labelledby="hp-audiences-title">
      <div className="site-container">
        <div className="site-reveal" ref={revealRef}>
          <div className="hp-audiences__header">
            <h2 id="hp-audiences-title" className="hp-audiences__title">
              Wherever you are, start from there.
            </h2>
          </div>

          <div className="hp-audiences__grid site-stagger">
            {TARGET_AUDIENCES.map((item) => (
              <AudienceCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Section 6: Educator Spotlight ───────────────────────────────────────────
function EducatorSpotlightSection() {
  const revealRef = useScrollReveal<HTMLDivElement>();
  return (
    <section className="hp-educator site-section--dim" aria-labelledby="hp-educator-title">
      <div className="site-container">
        <div className="site-reveal" ref={revealRef}>
          <div className="hp-educator__header">
            <h2 id="hp-educator-title" className="hp-educator__title">
              Are you an educator?
            </h2>
          </div>

          <div className="hp-educator__grid">
            {/* Left Column: 2x2 feature card grid + CTA */}
            <div className="hp-educator__copy">
              <ul className="hp-educator__bullets site-stagger">
                <li className="hp-educator__bullet">
                  <span className="hp-educator__bullet-title">Ready in seconds</span>
                  <span className="hp-educator__bullet-body">
                    Students open a lab and start. Nothing to install.
                  </span>
                </li>
                <li className="hp-educator__bullet">
                  <span className="hp-educator__bullet-title">Checked automatically</span>
                  <span className="hp-educator__bullet-body">
                    Every lab verifies the student’s work for you.
                  </span>
                </li>
                <li className="hp-educator__bullet">
                  <span className="hp-educator__bullet-title">See who’s stuck</span>
                  <span className="hp-educator__bullet-body">
                    Track progress and spot where the class struggles.
                  </span>
                </li>
                <li className="hp-educator__bullet">
                  <span className="hp-educator__bullet-title">Your class, your roster</span>
                  <span className="hp-educator__bullet-body">
                    Create classes, invite students, assign modules.
                  </span>
                </li>
              </ul>
              <div className="hp-educator__cta">
                <Button href={ROUTES.CONTACT} variant="primary" size="md" className="hp-cta">
                  Teach with DevOps Mentor
                </Button>
              </div>
            </div>

            {/* Right Column: Class progress screenshot */}
            <div className="hp-educator__visual-col">
              <ParallaxShot
                src={educatorClassProgress}
                alt="A professor's class progress view for CS 401 Cloud and DevOps Fall 2026, listing each student with a progress bar, completed labs, last active time and a View detail button."
                width={1280}
                height={800}
                detail={{ x: 372, y: 288, w: 840, h: 180 }}
                className="pshot--lift"
                wrap={(image) => (
                  <ProductFrame variant="app" label="Class progress" flush>
                    {image}
                  </ProductFrame>
                )}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Section 7: Final CTA (§5.11) ───────────────────────────────────────────
function FinalCtaSection() {
  const revealRef = useScrollReveal<HTMLDivElement>();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <section className="hp-final" aria-labelledby="hp-final-title">
      <div className="site-container">
        <div className="site-reveal hp-final__grid" ref={revealRef}>
          {/* Left Column: Heading only, zero garbage text */}
          <div className="hp-final__headline-col">
            <h2 id="hp-final-title" className="hp-final__title">
              <span className="hp-final__title-line">Begin your</span>
              <span className="hp-final__title-line">DevOps mastery.</span>
            </h2>
          </div>

          {/* Right Column: Account Creation Card */}
          <div className="hp-final__card-col">
            <div className="hp-final-card">
              {isAuthenticated ? (
                <>
                  <h3 className="hp-final-card__heading">Welcome Back</h3>
                  <div className="hp-final-card__actions">
                    <Button
                      href={ROUTES.DASHBOARD}
                      variant="primary"
                      className="w-full justify-center"
                      size="md"
                    >
                      Go to Dashboard
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="hp-final-card__heading">Create Your Free Account</h3>

                  <div className="hp-final-card__actions flex flex-col gap-3">
                    <OAuthButton provider="google" intent="signup" />
                    <OAuthButton provider="github" intent="signup" />

                    <p className="hp-final-card__or" aria-hidden="true">
                      or
                    </p>

                    <Button
                      href={ROUTES.SIGNUP}
                      variant="primary"
                      iconName="email"
                      className="w-full justify-center"
                      size="md"
                    >
                      Continue with Email
                    </Button>
                  </div>

                  <p className="hp-final-card__legal">
                    By continuing, you agree to our{' '}
                    <Link to={ROUTES.TERMS} className="hp-final-card__legal-link">
                      Terms of Use
                    </Link>{' '}
                    and{' '}
                    <Link to={ROUTES.PRIVACY} className="hp-final-card__legal-link">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Main Homepage Composition ────────────────────────────────────────────────
/** Homepage image assets that assemble from their own pixels as they scroll into view. */
const PARTICLE_REVEAL = [
  '.hp-hero img',
  '.hp-road-node__img',
  '.hp-audiences-card__media .pshot__img',
  '.hp-educator__visual-col .pshot__img',
].join(', ');

export default function HomePage() {
  const rootRef = useRef<HTMLDivElement>(null);
  useParticleReveal(rootRef, PARTICLE_REVEAL);
  useIdleCue();
  useEffect(() => {
    document.documentElement.classList.add('site-home');
    return () => document.documentElement.classList.remove('site-home');
  }, []);

  return (
    <SiteLayout>
      <BootLoader />
      <div ref={rootRef} className="hp-root">
        <HeroSection />
        <LearningDashboardSection />
        <ModuleCatalogTeaserSection />
        <TutorialsLabsSection />
        <TargetAudiencesSection />
        <EducatorSpotlightSection />
        <FinalCtaSection />
      </div>
    </SiteLayout>
  );
}
