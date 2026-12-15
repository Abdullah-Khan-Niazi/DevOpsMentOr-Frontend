import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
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
  /** Optional single line under the name. Only the lead has one for now. */
  role: string;
  slug: string;
}

const TEAM: TeamMember[] = [
  { name: 'Abdullah Khan Niazi', initials: 'AN', role: 'Lead', slug: 'abdullah-khan-niazi' },
  { name: 'Muhammad Ahmed', initials: 'MA', role: '', slug: 'muhammad-ahmed' },
  { name: 'Raza Sherazi', initials: 'RS', role: '', slug: 'raza-sherazi' },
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

/**
 * Stage geometry. Wide screens put the hero off to one side with its name beside it; narrow screens
 * centre the hero in the upper part of the stage with its name underneath. `y` turns a percentage of
 * the stage height into pixels (read once when the film is built).
 */
interface Geo {
  mobile: boolean;
  y: (pct: number) => string;
}
const lift = (g: Geo, pct: number): Pose => (g.mobile ? { y: g.y(pct) } : {});

/** Where member j sits when it is the hero (age 0), the previous hero (1) or older (2+). */
function poseFor(j: number, age: number, g: Geo): Pose {
  const side = sideOf(j);
  if (age <= 0) {
    return {
      x: vw(g.mobile ? 0 : side * 20),
      ...lift(g, -14),
      scale: 1,
      '--blur': 0,
      '--gray': 0,
      '--bright': 1,
      opacity: 1,
    };
  }
  const prev = age === 1;
  return {
    x: vw(g.mobile ? side * (34 + (age - 1) * 6) : side * (30 + (age - 1) * 8)),
    ...lift(g, -22),
    scale: g.mobile ? (prev ? 0.5 : 0.42) : prev ? 0.62 : 0.5,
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
function entryPoseFor(j: number, g: Geo): Pose {
  return {
    x: vw(sideOf(j) * (g.mobile ? 60 : 48)),
    ...lift(g, -14),
    scale: g.mobile ? 1.5 : 1.7,
    '--blur': 22,
    '--gray': 0,
    '--bright': 1,
  };
}

function lineupPoseFor(j: number, g: Geo): Pose {
  return {
    x: vw((j - (COUNT - 1) / 2) * (g.mobile ? 30 : 32)),
    ...lift(g, 0),
    scale: g.mobile ? 0.38 : 0.58,
    '--blur': 0,
    '--gray': 1,
    '--bright': 0.85,
    opacity: 0.95,
  };
}

/**
 * Ribbons, matched to the cast-roll reference: the first hero gets a fat, soft green swoosh, the second
 * a thin white whip, the third a fat soft red swoosh. Soft ribbons slide in with the hero, drift slowly
 * while it holds and fade when the next hero arrives; the white whip is drawn on and then drifts.
 * Paths are in a 1600x900 box (stretched to the stage).
 */
type RibbonKind = 'soft' | 'whip';
const RIBBONS: { kind: RibbonKind; paths: string[] }[] = [
  {
    kind: 'soft',
    paths: [
      'M -300 350 C 80 230, 420 470, 800 330 S 1400 230, 1900 360',
      'M 850 380 C 1100 300, 1400 450, 1900 360',
    ],
  },
  {
    kind: 'whip',
    paths: [
      'M 90 800 C 20 420, 360 90, 700 250 S 880 560, 560 640',
      'M 1580 700 C 1280 520, 1180 150, 1480 90',
    ],
  },
  {
    kind: 'soft',
    paths: [
      'M -300 640 C 100 560, 420 760, 840 620 S 1400 540, 1900 650',
      'M 900 700 C 1150 620, 1450 760, 1900 660',
    ],
  },
];

/** One member's ribbons: an SVG in a 1600x900 box. Blur uses SVG filters so it renders the same everywhere. */
function RibbonSet({ index }: { index: number }) {
  const { kind, paths } = RIBBONS[index];
  const id = `abt-r${index}`;
  return (
    <svg
      className="abt-ribbon"
      data-kind={kind}
      viewBox="0 0 1600 900"
      preserveAspectRatio="none"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={`${id}-g`}
          gradientUnits="userSpaceOnUse"
          x1="-300"
          x2="1900"
          y1="0"
          y2="0"
        >
          <stop offset="0" className="abt-rg abt-rg--off" />
          <stop offset="0.22" className="abt-rg" />
          <stop offset="0.78" className="abt-rg" />
          <stop offset="1" className="abt-rg abt-rg--off" />
        </linearGradient>
        {[
          ['wide', 22],
          ['mid', 8],
          ['thin', 2],
        ].map(([name, dev]) => (
          <filter
            key={name}
            id={`${id}-${name}`}
            filterUnits="userSpaceOnUse"
            x="-500"
            y="-300"
            width="2600"
            height="1500"
          >
            <feGaussianBlur stdDeviation={dev} />
          </filter>
        ))}
      </defs>
      {paths.map((d) =>
        kind === 'soft' ? (
          <g key={d} stroke={`url(#${id}-g)`}>
            <path d={d} className="abt-ribbon__wide" filter={`url(#${id}-wide)`} />
            <path d={d} className="abt-ribbon__body" filter={`url(#${id}-mid)`} />
            <path d={d} className="abt-ribbon__core" filter={`url(#${id}-thin)`} />
          </g>
        ) : (
          <g key={d}>
            <path
              d={d}
              pathLength={1}
              className="abt-ribbon__whip abt-ribbon__whip--glow"
              filter={`url(#${id}-mid)`}
            />
            <path d={d} pathLength={1} className="abt-ribbon__whip" />
          </g>
        ),
      )}
    </svg>
  );
}

function CastRoll() {
  const castRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<CastApi | null>(null);
  const [active, setActive] = useState(0);
  const [isFinal, setIsFinal] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  useHideSiteHeader(castRef);

  useGSAP(
    () => {
      const cast = castRef.current;
      const stage = stageRef.current;
      if (!cast || !stage) return;
      const mm = gsap.matchMedia();

      // The pinned real-time film plays on every screen size (wide and narrow use different stage
      // geometry); reduced motion renders CastStack instead.
      mm.add(
        {
          wide: '(min-width: 48rem) and (prefers-reduced-motion: no-preference)',
          narrow: '(max-width: 47.99rem) and (prefers-reduced-motion: no-preference)',
        },
        (context) => {
          const geo: Geo = {
            mobile: Boolean(context.conditions?.narrow),
            y: (pct) => `${(pct / 100) * stage.clientHeight}px`,
          };
          const q = <T extends Element>(sel: string) => cast.querySelector<T>(sel);
          const members = gsap.utils.toArray<HTMLElement>('.abt-m', cast);
          const names = gsap.utils.toArray<HTMLElement>('.abt-n', cast);
          const segs = gsap.utils.toArray<HTMLElement>('.abt-rail__seg', cast);
          const membersLayer = q<HTMLElement>('.abt-cast__members');
          const bgLayer = q<HTMLElement>('.abt-cast__bg');
          const ribbons = gsap.utils.toArray<SVGSVGElement>('.abt-ribbon', cast);
          const whips = gsap.utils.toArray<SVGPathElement>('.abt-ribbon__whip', cast);
          const whipsOf = (i: number) =>
            whips.filter((w) => w.closest('.abt-ribbon') === ribbons[i]);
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
          gsap.set(cast.querySelectorAll('.abt-n__role'), { opacity: 0 });
          gsap.set(ribbons, { opacity: 0 });
          gsap.set(whips, { strokeDasharray: '1 3', strokeDashoffset: 1 });
          // The title's letters start hidden as a whole; a scrubbed stagger otherwise shows them
          // half-set (the first letters hidden, the rest visible) at the start of the range.
          gsap.set(introSplit.chars, { opacity: 0, yPercent: 50 });

          const tl = gsap.timeline({
            paused: true,
            defaults: { ease: 'none', immediateRender: false },
          });
          const tLine = INTRO + COUNT * SEGMENT;
          const driftSpan = tLine - INTRO;
          const drift = geo.mobile ? 3 : 8;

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
            { x: vw(-drift), scale: 1.04, duration: driftSpan },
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
                entryPoseFor(s, geo),
                { ...withoutOpacity(poseFor(s, 0, geo)), duration: LAND, ease: 'expo.out' },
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
                poseFor(j, s - j - 1, geo),
                { ...poseFor(j, s - j, geo), duration: TRANSITION, ease: 'power2.inOut' },
                t0,
              );
            }

            // Ribbon: soft ones slide in with the hero and drift while it holds; the whip is drawn on.
            const ribbon = ribbons[s];
            const tDrift = t0 + TRANSITION + 0.8;
            tl.fromTo(
              ribbon,
              { opacity: 0 },
              { opacity: 1, duration: 0.7, ease: 'power1.out' },
              t0,
            );
            if (RIBBONS[s].kind === 'soft') {
              tl.fromTo(
                ribbon,
                { x: vw(-24) },
                { x: vw(-4), duration: TRANSITION + 0.8, ease: 'power2.out' },
                t0,
              ).to(
                ribbon,
                { x: vw(9), duration: SEGMENT - TRANSITION - 0.8, ease: 'none' },
                tDrift,
              );
            } else {
              whipsOf(s).forEach((whip, k) => {
                tl.fromTo(
                  whip,
                  { strokeDashoffset: 1 },
                  { strokeDashoffset: 0, duration: TRANSITION + 0.6, ease: 'power2.out' },
                  t0 + k * 0.25,
                );
              });
              tl.fromTo(ribbon, { x: vw(-2) }, { x: vw(3), duration: SEGMENT, ease: 'none' }, t0);
            }
            if (s > 0) {
              tl.fromTo(ribbons[s - 1], { opacity: 1 }, { opacity: 0, duration: 0.8 }, t0 + 0.1);
            }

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
              );
          }

          // Lineup: everyone side by side, grayscale, with its own entrance.
          tl.addLabel('lineup', tLine)
            .fromTo(names[COUNT - 1], { opacity: 1 }, { opacity: 0, duration: 0.4 }, tLine)
            .fromTo(
              membersLayer,
              { x: vw(-drift), scale: 1.04 },
              { x: vw(0), scale: 1, duration: TRANSITION, ease: 'power3.inOut' },
              tLine,
            );
          members.forEach((m, j) => {
            tl.fromTo(
              m,
              poseFor(j, COUNT - 1 - j, geo),
              { ...lineupPoseFor(j, geo), duration: TRANSITION, ease: 'power3.inOut' },
              tLine + j * LINEUP_STAGGER,
            );
          });
          // The last ribbon fades as the lineup forms.
          tl.fromTo(ribbons[COUNT - 1], { opacity: 1 }, { opacity: 0, duration: 0.8 }, tLine);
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
            if (
              ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)
            ) {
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
            gsap.set([...members, ...names, ...ribbons, ...whips, membersLayer, bgLayer], {
              clearProps: 'all',
            });
          };
        },
      );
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

        {/* Ribbon lines, one set per member: a bright head whips along each curve, a faint trail stays */}
        <div className="abt-cast__ribbons" aria-hidden="true">
          {TEAM.map((member, i) => (
            <RibbonSet key={member.slug} index={i} />
          ))}
        </div>

        {/* Portraits: sweep in from the foreground, recede into the crowd, then line up */}
        <div className="abt-cast__members">
          {TEAM.map((member, i) => (
            <div
              key={member.slug}
              className="abt-m"
              style={sceneStyle(i)}
              data-focused={focus === i || undefined}
              data-dim={(focus !== null && focus !== i) || undefined}
            >
              <figure
                className="abt-m__frame"
                tabIndex={isFinal ? 0 : -1}
                aria-label={`${member.name}, ${member.role}`}
                onPointerEnter={() => isFinal && setFocus(i)}
                onPointerLeave={() => setFocus((prev) => (prev === i ? null : prev))}
                onFocus={() => isFinal && setFocus(i)}
                onBlur={() => setFocus((prev) => (prev === i ? null : prev))}
              >
                <Portrait member={member} className="abt-m__img" />
              </figure>
            </div>
          ))}
        </div>

        {/* Lineup labels: real-size text under each portrait (the portraits themselves are scaled down) */}
        <div className="abt-cast__labels" aria-hidden="true">
          {TEAM.map((member, i) => (
            <div
              key={member.slug}
              className="abt-lu"
              style={sceneStyle(i)}
              data-focused={focus === i || undefined}
              data-dim={(focus !== null && focus !== i) || undefined}
            >
              <strong className="abt-lu__name">{member.name}</strong>
              <span className="abt-lu__role">{member.role}</span>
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
            </div>
          ))}
        </div>

        {/* Progress along the left edge: each segment fills with the real time of that member's hold */}
        <div className="abt-cast__rail" role="group" aria-label="Team members">
          {TEAM.map((member, i) => (
            <button
              key={member.slug}
              type="button"
              className="abt-rail__seg state-layer hit-area"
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

// ─── Reduced motion: a plain grid, no film ───────────────────────────────────
function StackItem({ member, i }: { member: TeamMember; i: number }) {
  const ref = useScrollReveal<HTMLElement>(0.3);
  return (
    <article ref={ref} className="abt-stack__item" style={sceneStyle(i)}>
      <Portrait member={member} className="abt-stack__img" />
      <div className="abt-stack__text">
        <h3 className="abt-stack__name">{member.name}</h3>
        <span className="abt-stack__rule" aria-hidden="true" />
        {member.role ? <p className="abt-stack__role">{member.role}</p> : null}
      </div>
    </article>
  );
}

function CastStack() {
  return (
    <section className="abt-stack abt-stack--grid" aria-labelledby="abt-cast-title">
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

        {reduced ? <CastStack /> : <CastRoll />}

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
