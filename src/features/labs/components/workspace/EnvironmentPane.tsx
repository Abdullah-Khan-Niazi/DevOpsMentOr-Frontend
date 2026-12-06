import { useState } from 'react';
import type { LabResourcesDto, LearnerLabStepDto } from '@/features/labs/types';
import { Button, Icon, TabSwitcher, type TabSwitcherItem } from '@/shared/components';
import { cn } from '@/shared/utils';
import { useSlides, useWalkthrough } from '../../hooks/useLabSteps';
import type { useLabEnvironment } from '../../hooks/useLabEnvironment';
import { BrowserFrame } from './BrowserFrame';
import { EnvironmentPanel, type EnvironmentPanelState } from './EnvironmentPanel';
import { EnvironmentToolbar } from './EnvironmentToolbar';
import { SlidesPanel } from './SlidesPanel';
import { StagedLoader } from './StagedLoader';
import { WalkthroughPanel } from './WalkthroughPanel';

const ENV_CHECK_STAGES = [
  'Checking lab environment',
  'Reading its status',
  'Almost ready',
] as const;

const TERMINAL_TAB = 'terminal';
const SLIDES_TAB = 'slides';
const WALKTHROUGH_TAB = 'walkthrough';
const BROWSER_TAB_PREFIX = 'browser:';

/** Tab ids: `terminal`, `browser:<port>` (one per lab service), `slides`, `walkthrough`. */
type EnvironmentTab = string;

export interface EnvironmentPaneProps {
  labId: number;
  itemId?: number | null;
  env: ReturnType<typeof useLabEnvironment>;
  /** Resources of the lab: the Slides tab shows only with a deck, the Walkthrough tab only with one. */
  resources?: LabResourcesDto | null;
  panelState: EnvironmentPanelState;
  expired: boolean;
  steps?: LearnerLabStepDto[];
  currentStepId?: string | null;
  shownStepId?: string | null;
  shownStep?: LearnerLabStepDto | null;
  completed?: boolean;
  hasRunCheck?: boolean;
  checkPending?: boolean;
  canRunCheck?: boolean;
  guideCollapsed?: boolean;
  nextItem?: { label: string; to: string } | null;
  onExpandGuide?: () => void;
  onSelectStep?: (stepId: string) => void;
  onRunCheck?: () => void;
  onNavigate?: (to: string) => void;
  onStart: () => void;
  onRestart: () => void;
  onRetry: () => void;
  onOpenConflict: () => void;
  showInlineToolbar?: boolean;
}

/**
 * Right studio pane: dark DataCamp control bar (Expand Guide, Terminal/Slides/Walkthrough tabs,
 * segmented objective pills, Run Checks / Next Lesson) above persistent visibility-toggled layers.
 * Switching tabs preserves terminal buffers, slide reader state, and walkthrough scroll.
 */
export function EnvironmentPane({
  labId,
  env,
  resources = null,
  panelState,
  expired,
  steps = [],
  currentStepId = null,
  shownStepId = null,
  shownStep = null,
  completed = false,
  hasRunCheck = false,
  checkPending = false,
  canRunCheck = false,
  guideCollapsed = false,
  nextItem = null,
  onExpandGuide,
  onSelectStep,
  onRunCheck,
  onNavigate,
  onStart,
  onRestart,
  onRetry,
  onOpenConflict,
  showInlineToolbar = false,
}: EnvironmentPaneProps) {
  const instance = env.instance;
  const services = instance?.services ?? [];
  const deck = resources?.deck ?? null;
  const hasWalkthrough = resources?.hasWalkthrough === true;

  // Data-driven tabs: Terminal, one Browser tab per lab service, Slides (deck), Walkthrough.
  const tabs: ReadonlyArray<TabSwitcherItem<EnvironmentTab>> = [
    { id: TERMINAL_TAB, label: 'Terminal', icon: 'terminal' },
    ...services.map((service) => ({
      id: `${BROWSER_TAB_PREFIX}${service.port}`,
      label: service.label || `Port ${service.port}`,
      icon: 'globe' as const,
      title: `Browser: ${service.label || `port ${service.port}`}`,
    })),
    ...(deck ? [{ id: SLIDES_TAB, label: deck.title, icon: 'slides' as const }] : []),
    ...(hasWalkthrough
      ? [{ id: WALKTHROUGH_TAB, label: 'Walkthrough', icon: 'walkthrough' as const }]
      : []),
  ];

  const [selectedTab, setTab] = useState<EnvironmentTab>(TERMINAL_TAB);
  // A tab that no longer exists (service gone, instance ended) falls back to Terminal.
  const tab = tabs.some((item) => item.id === selectedTab) ? selectedTab : TERMINAL_TAB;

  // Tabs stay mounted once first opened so switching never resets their state.
  const [openedTabs, setOpenedTabs] = useState<ReadonlySet<EnvironmentTab>>(() => new Set());
  const selectTab = (next: EnvironmentTab) => {
    setTab(next);
    setOpenedTabs((previous) => (previous.has(next) ? previous : new Set(previous).add(next)));
  };

  const slides = useSlides(labId, deck !== null && openedTabs.has(SLIDES_TAB));
  const walkthrough = useWalkthrough(labId, hasWalkthrough && openedTabs.has(WALKTHROUGH_TAB));

  const showToolbar =
    showInlineToolbar &&
    instance !== null &&
    !expired &&
    (instance.status === 'pending' || instance.status === 'running');

  const passedCount = steps.filter((step) => step.status === 'passed').length;
  const allPassed = steps.length > 0 && passedCount === steps.length;
  const showTaskCheck = !completed && shownStep?.kind === 'task' && onRunCheck !== undefined;

  const layerClass = (active: boolean) =>
    cn(
      'absolute inset-0 flex min-h-0 flex-col [transition:opacity_var(--motion-fade),visibility_var(--motion-fade)]',
      active
        ? 'visible z-10 opacity-100 pointer-events-auto'
        : 'invisible z-0 opacity-0 pointer-events-none',
    );

  const terminalLayer = env.isLoading ? (
    <div
      role="status"
      aria-label="Loading lab environment"
      className="flex min-h-0 flex-1 flex-col gap-3 bg-ink-deep p-4 text-pearl-100"
    >
      <div className="flex flex-1 items-center justify-center" aria-busy="true">
        <StagedLoader stages={ENV_CHECK_STAGES} />
      </div>
    </div>
  ) : (
    <EnvironmentPanel
      state={panelState}
      instance={expired ? null : instance}
      error={env.error ?? env.activeError ?? null}
      onStart={onStart}
      onRestart={onRestart}
      onRetry={onRetry}
      startPending={env.isStarting}
      otherActive={env.otherInstance ? { labName: env.otherInstance.labName } : null}
      onEndOther={onOpenConflict}
      reloadKey={env.reconnectKey}
    >
      {showToolbar && instance !== null ? (
        <EnvironmentToolbar
          expiresAt={instance.expiresAt}
          onExtend={() => env.extend(instance.instanceId)}
          onReconnect={env.reconnect}
          onEnd={() => env.end(instance.instanceId)}
          extendPending={env.isExtending}
          endPending={env.isEnding}
        />
      ) : null}
    </EnvironmentPanel>
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-ink-deep">
      {/* Dark DataCamp Studio Toolbar */}
      <div className="grid h-11 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 bg-ink-deep px-3">
        <div className="flex min-w-0 items-center gap-2 justify-self-start">
          {guideCollapsed && onExpandGuide ? (
            <button
              type="button"
              onClick={onExpandGuide}
              className="lab-guide-toggle lab-guide-toggle--dark"
              data-tooltip="Expand Guide"
              data-tooltip-align="left"
              aria-label="Expand Guide"
              aria-pressed={guideCollapsed}
            >
              <Icon name="panel-open" size={18} />
            </button>
          ) : null}

          <TabSwitcher
            items={tabs}
            value={tab}
            onChange={selectTab}
            ariaLabel="Environment views"
            className="tab-switcher--dark"
          />
        </div>

        {/* Center: Segmented Step Pills */}
        {steps.length > 0 ? (
          <div className="hidden items-center justify-center justify-self-center md:flex">
            <div className="flex items-center gap-1.5" role="group" aria-label="Lab steps">
              {steps.map((step) => {
                const locked = step.status === 'locked';
                const passed = step.status === 'passed';
                const active = step.stepId === (shownStepId ?? currentStepId);
                return (
                  <button
                    key={step.stepId}
                    type="button"
                    disabled={locked}
                    onClick={() => onSelectStep?.(step.stepId)}
                    title={`Step ${step.position}: ${step.title} (${step.status})`}
                    aria-label={`Step ${step.position}: ${step.title}`}
                    aria-current={active ? 'step' : undefined}
                    data-selected={active ? 'true' : undefined}
                    className={cn(
                      'group state-layer flex h-5 items-center rounded-full px-0.5 text-pearl-100 [transition:scale_var(--motion-press)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 enabled:active:scale-90 disabled:cursor-not-allowed disabled:opacity-40',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'block h-1.5 rounded-full [transition:width_var(--motion-indicator),height_var(--motion-indicator),background-color_var(--motion-color)] group-enabled:group-hover:h-2 group-enabled:group-active:h-1',
                        passed
                          ? 'w-8 bg-check-success group-enabled:group-hover:bg-check-success/80'
                          : active
                            ? 'w-8 bg-pearl-100 group-enabled:group-hover:bg-pearl-200'
                            : 'w-6 bg-pearl-100/20 group-enabled:group-hover:bg-pearl-100/45',
                      )}
                    />
                  </button>
                );
              })}
            </div>
            <span className="ml-2 font-mono text-xs text-pearl-100/70 tabular-nums">
              {passedCount}/{steps.length}
            </span>
          </div>
        ) : (
          <div />
        )}

        {/* Right: Run Checks / Next Lesson Action */}
        <div className="flex shrink-0 items-center gap-2 justify-self-end">
          {allPassed || completed ? (
            nextItem && onNavigate ? (
              <Button
                variant="tertiary"
                size="sm"
                onClick={() => onNavigate(nextItem.to)}
                iconName="arrow-right"
                iconPosition="right"
                className="lab-run-checks-btn h-7 px-3 font-mono text-xs"
              >
                {nextItem.label}
              </Button>
            ) : (
              <span className="font-mono text-xs font-semibold text-check-success">
                Objectives Met
              </span>
            )
          ) : showTaskCheck ? (
            <Button
              variant="tertiary"
              size="sm"
              onClick={onRunCheck}
              disabled={!canRunCheck || checkPending}
              className={cn(
                'lab-run-checks-btn h-7 px-3 font-mono text-xs',
                checkPending && 'lab-run-checks-btn--checking',
              )}
            >
              {checkPending ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="lab-run-checks-pulse" aria-hidden="true" />
                  <span>Checking…</span>
                </span>
              ) : shownStep?.status === 'passed' ? (
                'Check again'
              ) : hasRunCheck ? (
                'Re-run Checks'
              ) : (
                'Run Checks'
              )}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Persistent Layered Panels */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div aria-hidden={tab !== TERMINAL_TAB} className={layerClass(tab === TERMINAL_TAB)}>
          {terminalLayer}
        </div>

        {services.map((service) => {
          const id = `${BROWSER_TAB_PREFIX}${service.port}`;
          if (!openedTabs.has(id)) return null;
          return (
            <div key={id} aria-hidden={tab !== id} className={layerClass(tab === id)}>
              <BrowserFrame url={service.url} label={service.label || `port ${service.port}`} />
            </div>
          );
        })}

        {deck && openedTabs.has(SLIDES_TAB) ? (
          <div aria-hidden={tab !== SLIDES_TAB} className={layerClass(tab === SLIDES_TAB)}>
            <SlidesPanel
              url={slides.data?.url ?? null}
              active={tab === SLIDES_TAB}
              loading={slides.isLoading || (slides.isFetching && !slides.data)}
              error={slides.error}
              onRetry={() => void slides.refetch()}
            />
          </div>
        ) : null}

        {hasWalkthrough && openedTabs.has(WALKTHROUGH_TAB) ? (
          <div
            aria-hidden={tab !== WALKTHROUGH_TAB}
            className={layerClass(tab === WALKTHROUGH_TAB)}
          >
            <WalkthroughPanel
              markdown={walkthrough.data?.markdown ?? null}
              loading={walkthrough.isLoading}
              error={walkthrough.error}
              onRetry={() => void walkthrough.refetch()}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default EnvironmentPane;
