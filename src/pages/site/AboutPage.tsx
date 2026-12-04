import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { SiteLayout } from './components/SiteLayout';
import { useScrollReveal } from './hooks';
import { Button } from '@/shared/components/Button/Button';
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion';
import { Starfield } from '@/shared/components/Starfield';
import { useDarkSiteHeader, useHideSiteHeader } from '@/shared/hooks/useHideSiteHeader';
import { getActiveLenis, useLenis } from '@/shared/motion';
import { ROUTES } from '@/shared/constants';
import './AboutPage.css';

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

// ─── Team data ───────────────────────────────────────────────────────────────
interface TeamMember {
  name: string;
  initials: string;
  role: string;
  bio: string;
  work: string;
  slug: string;
}

const TEAM: TeamMember[] = [
  {
    name: 'Abdullah Khan Niazi',
    initials: 'AN',
    role: 'Lead, Architecture & Frontend',
    // TODO(bio): owner to supply who-did-what.
    bio: 'Part of the team that designed, built and operates DevOpsMentor.',
    // TODO(work): owner to supply the real "worked on" line.
    work: 'Worked on: platform architecture and the learner-facing app.',
    slug: 'abdullah-khan-niazi',
  },
  {
    name: 'Muhammad Ahmed',
    initials: 'MA',
    role: 'Quality Assurance & Backend & Testing',
    // TODO(bio): owner to supply who-did-what.
    bio: 'Part of the team that designed, built and operates DevOpsMentor.',
    // TODO(work): owner to supply the real "worked on" line.
    work: 'Worked on: backend services, test suites and release quality.',
    slug: 'muhammad-ahmed',
  },
  {
    name: 'Raza Sherazi',
    initials: 'RS',
    role: 'Frontend, Security & DevOps',
    // TODO(bio): owner to supply who-did-what.
    bio: 'Part of the team that designed, built and operates DevOpsMentor.',
    // TODO(work): owner to supply the real "worked on" line.
    work: 'Worked on: frontend, security hardening and the DevOps pipeline.',
    slug: 'raza-sherazi',
  },
];

const COUNT = TEAM.length;

// Photos are optional: missing files fall back to the monogram silhouette.
const PHOTOS = import.meta.glob('/src/assets/team/*.webp', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

function photoFor(slug: string): string | undefined {
  return PHOTOS[`/src/assets/team/${slug}.webp`];
}

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function sceneStyle(i: number): CSSProperties {
  return {
    '--i': i,
    '--rib': `var(--about-ribbon-${(i % 3) + 1})`,
  } as CSSProperties;
}

// ─── Portrait with silhouette fallback ───────────────────────────────────────
function Portrait({ member, className }: { member: TeamMember; className: string }) {
  const src = photoFor(member.slug);
  if (src) {
    return (
      <img
        className={className}
        src={src}
        alt={`Portrait of ${member.name}`}
        width={800}
        height={800}
        decoding="async"
        draggable={false}
      />
    );
  }
  return (
    <svg
      className={`${className} abt-silhouette`}
      viewBox="0 0 400 400"
      role="img"
      aria-label={`${member.name}, no photo available`}
    >
      <rect width="400" height="400" className="abt-silhouette__bg" />
      <circle cx="200" cy="148" r="64" className="abt-silhouette__shape" />
      <path
        d="M 60 400 C 60 290, 130 240, 200 240 S 340 290, 340 400 Z"
        className="abt-silhouette__shape"
      />
      <text x="200" y="352" textAnchor="middle" className="abt-silhouette__mono">
        {member.initials}
      </text>
    </svg>
  );
}

// ─── Real-time cast film (desktop, motion allowed) ───────────────────────────
/**
 * Film timings, in real seconds. Every member gets the identical transition and hold, including the
 * last one. The pinned scroll range maps 1:1 onto the timeline (scrub); when the reader is idle the
 * film autoplays forward at real speed.
 */
const INTRO = 2;
const TRANSITION = 1.8;
const LAND = 1.6;
const HOLD = 4.5;
const SEGMENT = TRANSITION + HOLD;
const LINEUP_STAGGER = 0.12;
const LINEUP_HOLD = 1.2;
/** Scroll distance per second of film, in viewport heights: the scrub "gear ratio". */
const SCROLL_PER_SEC = 0.32;
/** Scrub catch-up (seconds): keeps fast wheels and keyboard jumps fluid. */
const SCRUB = 0.4;
/** Autoplay starts this long after the stage pins, and resumes this long after the last input. */
const AUTOPLAY_ENTER_DELAY = 350;
const AUTOPLAY_IDLE_DELAY = 1800;
type Pose = Record<string, number | string>;

interface CastApi {
  goTo: (scene: number) => void;
}

const sideOf = (j: number) => (j % 2 === 0 ? 1 : -1);
const vw = (n: number) => `${n}vw`;

/** Where member j sits when it is the hero (age 0), the previous hero (1) or older (2+). */
function poseFor(j: number, age: number): Pose {
  const side = sideOf(j);
  if (age <= 0) {
    return { x: vw(side * 20), scale: 1, '--blur': 0, '--gray': 0, '--bright': 1, opacity: 1 };
  }
  const prev = age === 1;
  return {
    x: vw(side * (30 + (age - 1) * 8)),
    scale: prev ? 0.62 : 0.5,
    '--blur': prev ? 4 : 6,
    '--gray': 1,
    '--bright': prev ? 0.55 : 0.4,
    opacity: prev ? 0.55 : 0.4,
  };
}

const withoutOpacity = (pose: Pose): Pose => {
  const rest = { ...pose };
  delete rest.opacity;
  return rest;
};

/** The foreground entry pose: huge, motion-blurred, partly off-screen on its entry side. */
function entryPoseFor(j: number): Pose {
  return { x: vw(sideOf(j) * 48), scale: 1.7, '--blur': 22, '--gray': 0, '--bright': 1 };
}

function lineupPoseFor(j: number): Pose {
  return {
    x: vw((j - (COUNT - 1) / 2) * 32),
    scale: 0.58,
    '--blur': 0,
    '--gray': 1,
    '--bright': 0.85,
    opacity: 0.95,
  };
}

function CastRoll() {
  const castRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<CastApi | null>(null);
  const [active, setActive] = useState(0);
  const [isFinal, setIsFinal] = useState(false);
  useHideSiteHeader(castRef);

  useGSAP(
    () => {
      const cast = castRef.current;
      const stage = stageRef.current;
      if (!cast || !stage) return;
      const mm = gsap.matchMedia();

      // Desktop with motion: pinned real-time film. Mobile / reduced motion render CastStack instead.
      mm.add('(min-width: 48rem) and (prefers-reduced-motion: no-preference)', () => {
        const q = <T extends Element>(sel: string) => cast.querySelector<T>(sel);
        const members = gsap.utils.toArray<HTMLElement>('.abt-m', cast);
        const names = gsap.utils.toArray<HTMLElement>('.abt-n', cast);
        const segs = gsap.utils.toArray<HTMLElement>('.abt-rail__seg', cast);
        const membersLayer = q<HTMLElement>('.abt-cast__members');
        const bgLayer = q<HTMLElement>('.abt-cast__bg');
        const streak = q<HTMLElement>('.abt-cast__streak');
        const comet = q<HTMLElement>('.abt-streak__comet');
        const line = q<HTMLElement>('.abt-streak__line');
        const introSplit = SplitText.create(q('.abt-cast__intro-text'), { type: 'chars' });
        const nameSplits = names.map((n) =>
          SplitText.create(n.querySelector('.abt-n__name'), { type: 'chars' }),
        );

        // ── The film: one master timeline, played at real time ──
        // Initial frame, set once. Every tween below uses immediateRender: false, so no later
        // fromTo paints its start state before its time (that stacked all members at once).
        gsap.set(members, { opacity: 0 });
        gsap.set(names, { opacity: 0 });
        gsap.set(cast.querySelectorAll('.abt-n__rule'), { scaleX: 0 });
        gsap.set(cast.querySelectorAll('.abt-n__role, .abt-n__more'), { opacity: 0 });
        gsap.set(comet, { opacity: 0 });
        gsap.set(line, { opacity: 0 });
        // The title's letters start hidden as a whole; a scrubbed stagger otherwise shows them
        // half-set (the first letters hidden, the rest visible) at the start of the range.
        gsap.set(introSplit.chars, { opacity: 0, yPercent: 50 });

        const tl = gsap.timeline({
          paused: true,
          defaults: { ease: 'none', immediateRender: false },
        });
        const tLine = INTRO + COUNT * SEGMENT;
        const driftSpan = tLine - INTRO;

        tl.addLabel('intro', 0)
          .fromTo(
            introSplit.chars,
            { opacity: 0, yPercent: 50 },
            { opacity: 1, yPercent: 0, duration: 0.6, stagger: 0.02, ease: 'power3.out' },
            0,
          )
          .fromTo(
            q('.abt-cast__intro-text'),
            { opacity: 1 },
            { opacity: 0, duration: 0.5, ease: 'power2.in' },
            INTRO - 0.5,
          );

        // Constant camera drift with depth: members layer faster (plus a slight push-in), glow slower.
        tl.fromTo(
          membersLayer,
          { x: vw(0), scale: 1 },
          { x: vw(-8), scale: 1.04, duration: driftSpan },
          INTRO,
        ).fromTo(bgLayer, { x: vw(0) }, { x: vw(-3), duration: driftSpan }, INTRO);

        for (let s = 0; s < COUNT; s++) {
          const t0 = INTRO + s * SEGMENT;
          const tn = t0 + LAND + 0.4; // name label starts after the hero has landed
          tl.addLabel(`m${s + 1}-enter`, t0);
          tl.addLabel(`m${s + 1}-hold`, t0 + TRANSITION);

          // Hero sweeps in from the foreground, decelerating into place.
          tl.set(members[s], { zIndex: 10 + s }, t0)
            .fromTo(
              members[s],
              entryPoseFor(s),
              { ...withoutOpacity(poseFor(s, 0)), duration: LAND, ease: 'expo.out' },
              t0,
            )
            .fromTo(
              members[s],
              { opacity: 0 },
              { opacity: 1, duration: 0.5, ease: 'power1.out' },
              t0,
            );
          // Everyone before recedes into the background, older ones further.
          for (let j = 0; j < s; j++) {
            tl.fromTo(
              members[j],
              poseFor(j, s - j - 1),
              { ...poseFor(j, s - j), duration: TRANSITION, ease: 'power2.inOut' },
              t0,
            );
          }

          // Light streak sweeps across behind the people, then settles to a faint line.
          tl.set(streak, { '--rib': `var(--about-ribbon-${(s % 3) + 1})` }, t0)
            .fromTo(
              comet,
              { x: vw(-45), opacity: 1 },
              { x: vw(105), opacity: 1, duration: TRANSITION, ease: 'power2.inOut' },
              t0,
            )
            .set(comet, { opacity: 0 }, t0 + TRANSITION)
            .fromTo(line, { opacity: 0.16 }, { opacity: 0.9, duration: 0.4 }, t0)
            .fromTo(
              line,
              { opacity: 0.9 },
              { opacity: 0.16, duration: 1.4, ease: 'power2.out' },
              t0 + 0.5,
            );

          // Name label: tracking collapses, accent underline draws, role follows, secondary fades in.
          if (s > 0) {
            tl.fromTo(names[s - 1], { opacity: 1 }, { opacity: 0, duration: 0.4 }, t0);
          }
          const n = names[s];
          const sel = (c: string) => n.querySelectorAll(c);
          tl.fromTo(n, { opacity: 0 }, { opacity: 1, duration: 0.01 }, tn)
            .fromTo(
              nameSplits[s].chars,
              { opacity: 0 },
              { opacity: 1, duration: 0.5, stagger: 0.03, ease: 'power2.out' },
              tn,
            )
            .fromTo(
              sel('.abt-n__name'),
              { letterSpacing: '0.6em' },
              { letterSpacing: '0em', duration: 0.9, ease: 'power3.out' },
              tn,
            )
            .fromTo(
              sel('.abt-n__rule'),
              { scaleX: 0 },
              { scaleX: 0.6, duration: 0.6, ease: 'power3.out' },
              tn + 0.1,
            )
            .fromTo(
              sel('.abt-n__rule'),
              { scaleX: 0.6 },
              { scaleX: 0.85, duration: 0.5, ease: 'power2.inOut' },
              tn + 0.7,
            )
            .fromTo(
              sel('.abt-n__role'),
              { opacity: 0, y: 10 },
              { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' },
              tn + 0.3,
            )
            .fromTo(
              sel('.abt-n__more'),
              { opacity: 0, y: 10 },
              { opacity: 1, y: 0, duration: 0.5, stagger: 0.12, ease: 'power3.out' },
              tn + 1,
            );
        }

        // Lineup: everyone side by side, grayscale, with its own entrance.
        tl.addLabel('lineup', tLine)
          .fromTo(names[COUNT - 1], { opacity: 1 }, { opacity: 0, duration: 0.4 }, tLine)
          .fromTo(
            membersLayer,
            { x: vw(-8), scale: 1.04 },
            { x: vw(0), scale: 1, duration: TRANSITION, ease: 'power3.inOut' },
            tLine,
          );
        members.forEach((m, j) => {
          tl.fromTo(
            m,
            poseFor(j, COUNT - 1 - j),
            { ...lineupPoseFor(j), duration: TRANSITION, ease: 'power3.inOut' },
            tLine + j * LINEUP_STAGGER,
          );
        });
        tl.set(streak, { '--rib': 'var(--about-ribbon-3)' }, tLine)
          .fromTo(
            comet,
            { x: vw(-45), opacity: 1 },
            { x: vw(105), opacity: 1, duration: TRANSITION, ease: 'power2.inOut' },
            tLine,
          )
          .set(comet, { opacity: 0 }, tLine + TRANSITION)
          .fromTo(line, { opacity: 0.16 }, { opacity: 0, duration: TRANSITION }, tLine);
        const lineupHoldAt = tLine + TRANSITION + (COUNT - 1) * LINEUP_STAGGER;
        tl.addLabel('lineup-hold', lineupHoldAt).to({}, { duration: LINEUP_HOLD }, lineupHoldAt);
        const total = tl.duration();

        const holds = [...TEAM.map((_, i) => tl.labels[`m${i + 1}-hold`]), lineupHoldAt];
        const enterAt = TEAM.map((_, i) => tl.labels[`m${i + 1}-enter`]);

        // ── State mirrored into React (only on change) + rail fill ──
        const sync = () => {
          const time = tl.time();
          let idx = 0;
          enterAt.forEach((at, i) => {
            if (time >= at + 0.9) idx = i;
          });
          setActive((prev) => (prev === idx ? prev : idx));
          const fin = time >= lineupHoldAt - 0.05;
          setIsFinal((prev) => (prev === fin ? prev : fin));
          segs.forEach((seg, i) => {
            const fill = Math.min(1, Math.max(0, (time - holds[i]) / HOLD));
            seg.style.setProperty('--fill', String(fill));
          });
        };
        tl.eventCallback('onUpdate', sync);

        // ── Playback: the pinned scroll range IS the timeline ──
        // Scrolling scrubs the film (down plays, up reverses). When the reader stops touching the
        // page inside the range, the film autoplays forward at real speed by gliding the scroll.
        const pxPerSec = () => window.innerHeight * SCROLL_PER_SEC;
        let autoTween: gsap.core.Tween | null = null;
        let idleTimer = 0;
        let hidden = document.hidden;

        const st: ScrollTrigger = ScrollTrigger.create({
          trigger: cast,
          start: 'top top',
          end: () => `+=${Math.round(total * pxPerSec())}`,
          pin: stage,
          pinSpacing: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          animation: tl,
          scrub: SCRUB,
          onToggle: (self) => {
            if (self.isActive) scheduleAutoplay(AUTOPLAY_ENTER_DELAY);
            else stopAutoplay();
          },
        });

        const scrollToY = (y: number, duration: number) => {
          const lenis = getActiveLenis();
          if (lenis) {
            const from = lenis.animatedScroll;
            const proxy = { y: from };
            autoTween = gsap.to(proxy, {
              y,
              duration,
              ease: 'none',
              onUpdate: () => lenis.scrollTo(proxy.y, { immediate: true, force: true }),
              onComplete: () => {
                autoTween = null;
              },
            });
          } else {
            const proxy = { y: window.scrollY };
            autoTween = gsap.to(proxy, {
              y,
              duration,
              ease: 'none',
              onUpdate: () => window.scrollTo(0, proxy.y),
              onComplete: () => {
                autoTween = null;
              },
            });
          }
          if (hidden) autoTween.pause();
        };

        function stopAutoplay() {
          window.clearTimeout(idleTimer);
          autoTween?.kill();
          autoTween = null;
        }
        function startAutoplay() {
          if (!st.isActive || autoTween) return;
          const target = st.end - 1;
          const current = getActiveLenis()?.animatedScroll ?? window.scrollY;
          const remaining = (target - current) / pxPerSec();
          if (remaining <= 0.05) return;
          scrollToY(target, remaining);
        }
        function scheduleAutoplay(delay = AUTOPLAY_IDLE_DELAY) {
          window.clearTimeout(idleTimer);
          idleTimer = window.setTimeout(startAutoplay, delay);
        }

        // Any reader input takes the wheel: autoplay stops and resumes after a quiet moment.
        const onInput = () => {
          if (!st.isActive) return;
          stopAutoplay();
          scheduleAutoplay();
        };
        const onKey = (e: globalThis.KeyboardEvent) => {
          if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) {
            onInput();
          }
        };
        const onVisibility = () => {
          hidden = document.hidden;
          if (hidden) autoTween?.pause();
          else autoTween?.resume();
        };
        window.addEventListener('wheel', onInput, { passive: true });
        window.addEventListener('touchstart', onInput, { passive: true });
        window.addEventListener('pointerdown', onInput, { passive: true });
        window.addEventListener('keydown', onKey);
        document.addEventListener('visibilitychange', onVisibility);

        apiRef.current = {
          goTo: (scene) => {
            stopAutoplay();
            const at = holds[Math.min(scene, COUNT)] + 0.05;
            const y = st.start + at * pxPerSec();
            const lenis = getActiveLenis();
            if (lenis) lenis.scrollTo(y, { duration: 1.2 });
            else window.scrollTo({ top: y, behavior: 'smooth' });
            scheduleAutoplay(AUTOPLAY_IDLE_DELAY + 1200);
          },
        };

        return () => {
          window.removeEventListener('wheel', onInput);
          window.removeEventListener('touchstart', onInput);
          window.removeEventListener('pointerdown', onInput);
          window.removeEventListener('keydown', onKey);
          document.removeEventListener('visibilitychange', onVisibility);
          stopAutoplay();
          apiRef.current = null;
          st.kill();
          tl.kill();
          introSplit.revert();
          nameSplits.forEach((split) => split.revert());
          gsap.set([...members, ...names, membersLayer, bgLayer, streak, comet, line], {
            clearProps: 'all',
          });
        };
      });
    },
    { scope: castRef },
  );

  const goTo = useCallback((scene: number) => apiRef.current?.goTo(scene), []);
  const current = TEAM[Math.min(active, COUNT - 1)];

  return (
    <section
      ref={castRef}
      className={`abt-cast ${isFinal ? 'is-final' : ''}`}
      aria-labelledby="abt-cast-title"
    >
      <div
        ref={stageRef}
        className="abt-cast__stage"
        role="group"
        aria-roledescription="carousel"
        aria-label="The team"
      >
        <div className="abt-cast__bg" aria-hidden="true"></div>

        <h2 id="abt-cast-title" className="abt-cast__intro">
          <span className="abt-cast__intro-text">Meet the three of us</span>
        </h2>

        {/* Light streak: faint persistent line plus a comet that sweeps during each transition */}
        <div className="abt-cast__streak" style={sceneStyle(0)} aria-hidden="true">
          <span className="abt-streak__line" />
          <span className="abt-streak__comet" />
        </div>

        {/* Portraits: sweep in from the foreground, recede into the crowd, then line up */}
        <div className="abt-cast__members">
          {TEAM.map((member, i) => (
            <div key={member.slug} className="abt-m" style={sceneStyle(i)}>
              <figure
                className="abt-m__frame"
                tabIndex={isFinal ? 0 : -1}
                aria-label={`${member.name}, ${member.role}`}
              >
                <Portrait member={member} className="abt-m__img" />
                <figcaption className="abt-m__card">
                  <strong className="abt-m__card-name">{member.name}</strong>
                  <span className="abt-m__card-role">{member.role}</span>
                  <span className="abt-m__card-bio">{member.bio}</span>
                </figcaption>
                <span className="abt-m__caption" aria-hidden="true">
                  {member.name}
                </span>
              </figure>
            </div>
          ))}
        </div>

        {/* Name labels: small, beside the hero; revealed by the film after the hero lands */}
        <div className="abt-cast__names">
          {TEAM.map((member, i) => (
            <div
              key={member.slug}
              className="abt-n"
              data-side={sideOf(i) > 0 ? 'left' : 'right'}
              style={sceneStyle(i)}
              aria-hidden={active !== i || isFinal}
            >
              <h3 className="abt-n__name">{member.name}</h3>
              <span className="abt-n__rule" aria-hidden="true" />
              <p className="abt-n__role">{member.role}</p>
              <p className="abt-n__bio abt-n__more">{member.bio}</p>
              <p className="abt-n__work abt-n__more">{member.work}</p>
              <span className="abt-n__count abt-n__more">
                {String(i + 1).padStart(2, '0')} / {String(COUNT).padStart(2, '0')}
              </span>
            </div>
          ))}
        </div>

        {/* Progress along the left edge: each segment fills with the real time of that member's hold */}
        <div className="abt-cast__rail" role="group" aria-label="Team members">
          {TEAM.map((member, i) => (
            <button
              key={member.slug}
              type="button"
              className="abt-rail__seg state-layer"
              aria-label={`Go to ${member.name}`}
              aria-current={!isFinal && active === i ? 'true' : undefined}
              onClick={() => goTo(i)}
            >
              <span className="abt-rail__fill" />
            </button>
          ))}
        </div>

        <p className="sr-only" aria-live="polite">
          {isFinal ? 'The whole team' : `${active + 1} of ${COUNT}: ${current.name}`}
        </p>
      </div>
    </section>
  );
}

// ─── Reduced motion grid / mobile one-per-screen stack ───────────────────────
function StackItem({ member, i }: { member: TeamMember; i: number }) {
  const ref = useScrollReveal<HTMLElement>(0.3);
  return (
    <article ref={ref} className="abt-stack__item" style={sceneStyle(i)}>
      <Portrait member={member} className="abt-stack__img" />
      <div className="abt-stack__text">
        <h3 className="abt-stack__name">{member.name}</h3>
        <span className="abt-stack__rule" aria-hidden="true" />
        <p className="abt-stack__role">{member.role}</p>
        <p className="abt-stack__bio">{member.bio}</p>
      </div>
    </article>
  );
}

function CastStack({ grid }: { grid: boolean }) {
  return (
    <section
      className={`abt-stack ${grid ? 'abt-stack--grid' : 'abt-stack--screens'}`}
      aria-labelledby="abt-cast-title"
    >
      <div className="abt-container">
        <h2 id="abt-cast-title" className="abt-h2">
          Meet the three of us
        </h2>
        <div className="abt-stack__list">
          {TEAM.map((member, i) => (
            <StackItem key={member.slug} member={member} i={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

const BELIEFS = [
  {
    title: 'Practice over slides',
    text: 'Infrastructure is learned by running it, breaking it and fixing it. Every lesson ends in a live lab.',
  },
  {
    title: 'Hints, not answers',
    text: 'A mentor that gives the answer teaches nothing. Ours nudges you toward the next step and lets you land it.',
  },
  {
    title: 'Proof you can check',
    text: 'Labs are graded against real cluster state in seconds, so progress is something you can show, not just claim.',
  },
];

/**
 * Fixed full-viewport starfield behind the whole page (same shared Starfield as the footer). The
 * canvas reads pointer events from its host, which content covers, so window pointer moves are
 * forwarded to the host (fine pointers only).
 */
function PageStars() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const onMove = (e: PointerEvent) =>
      host.dispatchEvent(
        new PointerEvent('pointermove', { clientX: e.clientX, clientY: e.clientY }),
      );
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) host.dispatchEvent(new PointerEvent('pointerleave'));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('mouseout', onOut);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('mouseout', onOut);
    };
  }, []);
  return (
    <div ref={hostRef} className="abt-stars" aria-hidden="true">
      <Starfield />
    </div>
  );
}

export default function AboutPage() {
  const reduced = usePrefersReducedMotion();
  const narrow = useMediaQuery('(max-width: 47.99rem)');
  const pinned = !reduced && !narrow;
  useLenis(!reduced);
  useDarkSiteHeader();

  const heroRef = useScrollReveal<HTMLDivElement>();
  const beliefsRef = useScrollReveal<HTMLDivElement>();
  const storyRef = useScrollReveal<HTMLDivElement>();
  const ctaRef = useScrollReveal<HTMLDivElement>();

  return (
    <SiteLayout>
      <div className="abt-root">
        <PageStars />
        <section className="abt-hero" aria-labelledby="abt-title">
          <div className="abt-container">
            <div className="site-reveal" ref={heroRef}>
              <h1 id="abt-title" className="abt-hero__title">
                We built the lab we wished we had.
              </h1>
              <p className="abt-hero__lead">
                Real infrastructure, real mistakes, and an AI mentor that hints instead of answers.
                DevOpsMentor exists so anyone can learn DevOps by doing it.
              </p>
            </div>
          </div>
        </section>

        {pinned ? <CastRoll /> : <CastStack grid={reduced} />}

        <section className="abt-section" aria-labelledby="abt-believe">
          <div className="abt-container">
            <div className="site-reveal" ref={beliefsRef}>
              <h2 id="abt-believe" className="abt-h2">
                What we believe
              </h2>
              <ul className="abt-beliefs">
                {BELIEFS.map((belief) => (
                  <li key={belief.title} className="abt-beliefs__item">
                    <h3 className="abt-beliefs__title">{belief.title}</h3>
                    <p className="abt-beliefs__text">{belief.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="abt-section" aria-labelledby="abt-why">
          <div className="abt-container">
            <div className="site-reveal abt-story" ref={storyRef}>
              <h2 id="abt-why" className="abt-h2">
                Why DevOpsMentor exists
              </h2>
              <div className="abt-story__body">
                <p>
                  Most DevOps courses stop at the diagram. The first time you touch a real cluster
                  is on the job, with something already broken.
                </p>
                <p>
                  We started DevOpsMentor as a final year project at FAST-NUCES, Department of Data
                  Science and Artificial Intelligence, supervised by Dr. Anwar Shah. The three of us
                  designed, built, tested and operate it.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="abt-section abt-cta" aria-labelledby="abt-cta-title">
          <div className="abt-container">
            <div className="site-reveal" ref={ctaRef}>
              <h2 id="abt-cta-title" className="abt-cta__title">
                Break something safely.
              </h2>
              <div className="abt-cta__actions">
                <Button href={ROUTES.SIGNUP} variant="primary" size="lg">
                  Start learning
                </Button>
                <Button href={ROUTES.ORGANIZATIONS} variant="secondary" size="lg">
                  For organizations
                </Button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}
