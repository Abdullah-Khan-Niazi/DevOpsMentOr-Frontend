import { useState } from 'react';
import type {
  LabResourcesDto,
  LabSurfaceDto,
  LearnerLabStepDto,
  LearnerLabTaskDto,
} from '@/features/labs/types';
import { Button, Icon, TabSwitcher, type TabSwitcherItem } from '@/shared/components';
import { cn } from '@/shared/utils';
import { useSlides, useWalkthrough } from '../../hooks/useLabSteps';
import type { useLabEnvironment } from '../../hooks/useLabEnvironment';
import { BrowserFrame } from './BrowserFrame';
import {
  EnvironmentPanel,
  type EnvironmentPanelFact,
  type EnvironmentPanelState,
  type EnvironmentStaleNotice,
} from './EnvironmentPanel';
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
const WEB_UI_LABEL = 'Web UI';

/** Product names a lab's web UI can have; the running environment reports the real label. */
const KNOWN_SERVICES = ['Jenkins', 'Grafana', 'Prometheus', 'Alertmanager', 'Kibana'] as const;

/**
 * Before the environment runs the service list is empty, so the tab would read "Web UI" and then
 * change to "Jenkins" after Start. The lab and step titles name the product, so use them.
 */
function guessServiceLabel(...texts: Array<string | null | undefined>): string | null {
  const haystack = texts.filter(Boolean).join(' ').toLowerCase();
  return KNOWN_SERVICES.find((name) => haystack.includes(name.toLowerCase())) ?? null;
}

/** Tab ids: `terminal`, `browser:<port>` (the web UI of a gui/both step), `slides`, `walkthrough`. */
type EnvironmentTab = string;

export interface EnvironmentPaneProps {
  labId: number;
  itemId?: number | null;
  env: ReturnType<typeof useLabEnvironment>;
  /** Resources of the lab: the Slides tab shows only with a deck, the Walkthrough tab only with one. */
  resources?: LabResourcesDto | null;
  /** Environment view of the lab spec: terminal first (default) or a web UI first. */
  surface?: LabSurfaceDto | null;
  panelState: EnvironmentPanelState;
  /** Pre-start notice about passed steps done in an earlier environment (null = none). */
  staleNotice?: EnvironmentStaleNotice | null;
  expired: boolean;
  steps?: LearnerLabStepDto[];
  /** Tasks of the lab (spec order); the step strip shows only the task of the shown step. */
  tasks?: LearnerLabTaskDto[];
  /** Lab title and facts for the pre-start state. */
  labTitle?: string;
  labFacts?: EnvironmentPanelFact[];
  currentStepId?: string | null;
  shownStepId?: string | null;
  shownStep?: LearnerLabStepDto | null;
  completed?: boolean;
  hasRunCheck?: boolean;
  checkPending?: boolean;
  canRunCheck?: boolean;
  /** Why Run Checks is disabled (shown beside the button); null when it is available. */
  checkBlockedReason?: string | null;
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
  surface = null,
  panelState,
  staleNotice = null,
  expired,
  steps = [],
  tasks = [],
  labTitle = 'Lab environment',
  labFacts = [],
  currentStepId = null,
  shownStepId = null,
  shownStep = null,
  completed = false,
  hasRunCheck = false,
  checkPending = false,
  canRunCheck = false,
  checkBlockedReason = null,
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

  // Data-driven tabs. What the learner needs depends on the step they are on: a terminal step
  // shows only the terminal, a gui step only the lab's web UI, a both step shows both. The
  // terminal stays mounted (just not in the tab bar) while a gui step is shown, so the shell
  // session survives. Slides and Walkthrough exist for every step when the lab has them.
  const anchorStepId = shownStepId ?? currentStepId;
  const anchorStep =
    steps.find((step) => step.stepId === anchorStepId) ?? steps[steps.length - 1] ?? null;
  const stepSurface = (shownStep ?? anchorStep)?.surface ?? 'terminal';
  const wantedPort =
    stepSurface === 'terminal'
      ? null
      : ((shownStep ?? anchorStep)?.servicePort ?? surface?.servicePort ?? null);
  const instanceId = instance?.instanceId ?? null;
  const running = panelState === 'running' && instanceId !== null;
  const wantedService =
    wantedPort !== null ? (services.find((item) => item.port === wantedPort) ?? null) : null;
  // A running lab whose image does not expose the step's port cannot show the web UI: fall back
  // to the terminal so the learner is never left without a way to work.
  const webUiAvailable = wantedPort !== null && (!running || wantedService !== null);
  const showWebUi = webUiAvailable && stepSurface !== 'terminal';
  const showTerminal = !(showWebUi && stepSurface === 'gui');
  const webUiTabId = wantedPort !== null ? `${BROWSER_TAB_PREFIX}${wantedPort}` : null;
  const webUiLabel =
    wantedService?.label ||
    guessServiceLabel(labTitle, (shownStep ?? anchorStep)?.title) ||
    WEB_UI_LABEL;
  const webUiTab: TabSwitcherItem<EnvironmentTab> | null =
    showWebUi && webUiTabId !== null
      ? {
          id: webUiTabId,
          label: webUiLabel,
          icon: 'globe' as const,
          title: `Browser: ${wantedService?.label || (webUiLabel !== WEB_UI_LABEL ? webUiLabel : `port ${wantedPort}`)}`,
        }
      : null;
  const terminalTab: TabSwitcherItem<EnvironmentTab> | null = showTerminal
    ? { id: TERMINAL_TAB, label: 'Terminal', icon: 'terminal' }
    : null;
  // A lab-level "web UI first" hint puts the web UI before the terminal on steps that need both.
  const webUiFirst = surface?.primary === 'service';
  const viewTabs = (webUiFirst ? [webUiTab, terminalTab] : [terminalTab, webUiTab]).filter(
    (item): item is TabSwitcherItem<EnvironmentTab> => item !== null,
  );
  const tabs: ReadonlyArray<TabSwitcherItem<EnvironmentTab>> = [
    ...viewTabs,
    // Slides / Walkthrough: just the word, and only when the lab has them.
    ...(deck
      ? [{ id: SLIDES_TAB, label: 'Slides', icon: 'slides' as const, title: deck.title }]
      : []),
    ...(hasWalkthrough
      ? [{ id: WALKTHROUGH_TAB, label: 'Walkthrough', icon: 'walkthrough' as const }]
      : []),
  ];

  // The default tab is the first view the step needs. A pick is remembered only for the step
  // view it was made in: when the step's tab set changes (terminal -> gui, gui -> terminal, a
  // different port) the first tab of the new set is selected, and a tab that no longer exists
  // also falls back to the first available one.
  const viewKey = `${stepSurface}|${showWebUi ? wantedPort : ''}`;
  const defaultTab = viewTabs[0]?.id ?? tabs[0]?.id ?? TERMINAL_TAB;
  const [selection, setSelection] = useState<{ tab: EnvironmentTab; viewKey: string } | null>(null);
  const tab =
    selection !== null &&
    selection.viewKey === viewKey &&
    tabs.some((item) => item.id === selection.tab)
      ? selection.tab
      : defaultTab;

  // Tabs stay mounted once shown so switching never resets their state (slides reader, walkthrough
  // scroll, a logged-in web UI). Tracked while rendering so a tab that is first shown by default
  // is covered too.
  const [openedTabs, setOpenedTabs] = useState<ReadonlySet<EnvironmentTab>>(() => new Set());
  if (!openedTabs.has(tab)) setOpenedTabs(new Set(openedTabs).add(tab));
  const selectTab = (next: EnvironmentTab) => setSelection({ tab: next, viewKey });

  const slides = useSlides(labId, deck !== null && openedTabs.has(SLIDES_TAB));
  const walkthrough = useWalkthrough(labId, hasWalkthrough && openedTabs.has(WALKTHROUGH_TAB));

  const showToolbar =
    showInlineToolbar &&
    instance !== null &&
    !expired &&
    (instance.status === 'pending' || instance.status === 'running');

  const passedCount = steps.filter((step) => step.status === 'passed').length;
  const allPassed = steps.length > 0 && passedCount === steps.length;

  // The strip follows the task of the shown step (else the current one, else the last step).
  const taskIndex = anchorStep ? tasks.findIndex((task) => task.id === anchorStep.taskId) : -1;
  const taskSteps =
    anchorStep && taskIndex >= 0
      ? steps.filter((step) => step.taskId === anchorStep.taskId)
      : steps;
  const taskPassed = taskSteps.filter((step) => step.status === 'passed').length;
  const stripLabel =
    taskIndex >= 0 && tasks.length > 1
      ? `Task ${taskIndex + 1} of ${tasks.length}`
      : taskIndex >= 0
        ? `Task ${taskIndex + 1}`
        : 'Steps';
  const stripShort = taskIndex >= 0 ? `Task ${taskIndex + 1}` : 'Steps';
  const showTaskCheck = !completed && shownStep?.kind === 'task' && onRunCheck !== undefined;

  const terminalVisible = tab === TERMINAL_TAB || (!running && tab === webUiTabId);
  const layerClass = (active: boolean) =>
    cn(
      'absolute inset-0 flex min-h-0 flex-col [transition:opacity_var(--motion-fade),visibility_var(--motion-fade)]',
      active
        ? 'visible z-10 opacity-100 pointer-events-auto'
        : 'invisible z-0 opacity-0 pointer-events-none',
    );

  // What Start will open, named after the surface of the shown step (never "terminal" on a GUI step).
  const startMessage = showWebUi
    ? stepSurface === 'gui'
      ? `Your lab environment is not running. Start it to open ${webUiLabel} and run checks.`
      : `Your lab environment is not running. Start it to open the terminal and ${webUiLabel}, and run checks.`
    : undefined;

  const terminalLayer = env.isLoading ? (
    <div
      role="status"
      aria-label="Loading lab environment"
      className="flex min-h-0 flex-1 flex-col gap-3 surface-dark bg-ink-deep p-4 text-pearl-100"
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
      labTitle={labTitle}
      facts={labFacts}
      startMessage={startMessage}
      staleNotice={staleNotice}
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
    <div className="flex min-h-0 min-w-0 flex-1 flex-col surface-dark bg-ink-deep">
      {/* Dark DataCamp Studio Toolbar */}
      <div
        data-env-toolbar
        className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 surface-dark bg-ink-deep px-3 py-1"
      >
        <div className="flex min-w-0 max-w-full items-center gap-2">
          {guideCollapsed && onExpandGuide ? (
            <button
              type="button"
              onClick={onExpandGuide}
              className="lab-guide-toggle lab-guide-toggle--dark shrink-0"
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

        {/* Right cluster: the step strip and the check action. It wraps below the tabs when the
            row is too narrow and then spans the full width, so nothing clips or overlaps. */}
        <div className="ml-auto flex min-w-0 max-w-full items-center gap-3 max-md:w-full max-md:justify-between">
          {/* Step strip: only the steps of the current task, with that task's progress. */}
          {taskSteps.length > 0 ? (
            <div
              className="flex min-w-0 items-center gap-2"
              role="group"
              aria-label={`${stripLabel}: ${taskPassed} of ${taskSteps.length} steps passed`}
            >
              <span
                className="min-w-0 truncate font-mono text-xs whitespace-nowrap text-pearl-100/70 tabular-nums"
                title={taskIndex >= 0 ? tasks[taskIndex]?.title : undefined}
              >
                <span className="md:hidden">{`${stripShort} · ${taskPassed}/${taskSteps.length}`}</span>
                <span className="hidden md:inline">{stripLabel}</span>
              </span>
              <div className="hidden min-w-0 items-center gap-1.5 md:flex">
                {taskSteps.map((step) => {
                  const locked = step.status === 'locked';
                  const passed = step.status === 'passed';
                  const active = step.stepId === anchorStep?.stepId;
                  const statusText = passed ? 'passed' : locked ? 'locked' : 'current';
                  return (
                    <button
                      key={step.stepId}
                      type="button"
                      disabled={locked}
                      onClick={() => onSelectStep?.(step.stepId)}
                      title={`Step ${step.position}: ${step.title} (${statusText})`}
                      aria-label={`Step ${step.position}: ${step.title}, ${statusText}`}
                      aria-current={active ? 'step' : undefined}
                      data-selected={active ? 'true' : undefined}
                      className="group state-layer flex h-5 min-w-0 shrink items-center rounded-full px-0.5 text-pearl-100 [--state-color:var(--pearl-100)] [transition:scale_var(--motion-press)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pearl-100 enabled:active:scale-90 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {passed ? (
                        <Icon
                          name="check"
                          size={16}
                          className={cn(
                            'lab-step-passed [transition:opacity_var(--motion-color)] group-enabled:group-hover:opacity-85',
                            active && 'rounded-full ring-1 ring-pearl-100/70',
                          )}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className={cn(
                            'block h-1.5 min-w-1 shrink rounded-full [transition:width_var(--motion-indicator),height_var(--motion-indicator),background-color_var(--motion-color)] group-enabled:group-hover:h-2 group-enabled:group-active:h-1',
                            active
                              ? 'w-8 bg-pearl-100 group-enabled:group-hover:bg-pearl-200'
                              : 'w-6 bg-pearl-100/20 group-enabled:group-hover:bg-pearl-100/45',
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <span
                aria-hidden="true"
                className="hidden font-mono text-xs text-pearl-100/70 tabular-nums md:inline"
              >
                {taskPassed}/{taskSteps.length}
              </span>
            </div>
          ) : null}

          {/* Run Checks / Next Lesson action */}
          <div className="flex min-w-0 shrink-0 items-center gap-2 max-md:ml-auto">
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
              <>
                {!canRunCheck && !checkPending && checkBlockedReason ? (
                  <span
                    id="lab-run-checks-reason"
                    title={checkBlockedReason}
                    className="max-w-40 truncate font-mono text-xs text-pearl-100/70 sm:max-w-56"
                  >
                    {checkBlockedReason}
                  </span>
                ) : null}
                <Button
                  variant="tertiary"
                  size="sm"
                  onClick={() => {
                    if (!checkPending) onRunCheck?.();
                  }}
                  disabled={!canRunCheck}
                  aria-busy={checkPending || undefined}
                  title={!canRunCheck && checkBlockedReason ? checkBlockedReason : undefined}
                  aria-describedby={
                    !canRunCheck && checkBlockedReason ? 'lab-run-checks-reason' : undefined
                  }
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
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* Persistent Layered Panels */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        {/* The terminal layer also hosts the lifecycle states (start, boot, stopped...), so it is the
            visible layer of a web UI tab until the environment runs. It stays mounted while a gui
            step hides the terminal tab, which keeps the shell session alive. */}
        <div aria-hidden={!terminalVisible} className={layerClass(terminalVisible)}>
          {terminalLayer}
        </div>

        {running && instanceId !== null
          ? services.map((service) => {
              const id = `${BROWSER_TAB_PREFIX}${service.port}`;
              // Only a web UI a step has shown is mounted; once opened it stays mounted off-screen.
              if (!openedTabs.has(id) && tab !== id) return null;
              return (
                <div key={id} aria-hidden={tab !== id} className={layerClass(tab === id)}>
                  <BrowserFrame
                    instanceId={instanceId}
                    port={service.port}
                    url={service.url}
                    label={service.label || `port ${service.port}`}
                    reloadKey={env.reconnectKey}
                  />
                </div>
              );
            })
          : null}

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
