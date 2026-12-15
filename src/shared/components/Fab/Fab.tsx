import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '@/shared/components/Icon';
import { StatusIcon } from '@/shared/components/StatusIcon';
import { useStatusDisplay, type ActionStatus } from '@/shared/hooks/useStatusDisplay';
import { cn } from '@/shared/utils';
import './Fab.css';

export interface FabAction {
  id: string;
  label: string;
  icon: IconName;
  /** App path or URL; renders a router link. */
  href?: string;
  onClick?: () => void;
  tone?: 'default' | 'danger';
  /** Transient state of the action: its icon cross-fades to a loader / check / cross. */
  status?: ActionStatus;
  /** Keep the speed dial open after the click (use with `status` so the loader is seen). */
  keepOpen?: boolean;
}

/** Action icon that swaps to the status glyph (loader held >= 300ms, drawn check, cross). */
function FabActionIcon({
  icon,
  size,
  status,
}: {
  icon: IconName;
  size: number;
  status?: ActionStatus;
}) {
  const display = useStatusDisplay(status ?? 'idle');
  return (
    <StatusIcon status={display} idle={<Icon name={icon} size={size} />} className="fab__status" />
  );
}

export interface FabProps {
  /** Page actions. One action renders an extended FAB that runs it directly; more open a speed dial. */
  actions: ReadonlyArray<FabAction>;
  /** Accessible name of the speed-dial trigger. */
  label?: string;
  icon?: IconName;
  className?: string;
}

/**
 * Floating action button pinned to the bottom-right of the viewport (safe-area aware), replacing
 * rows of header buttons. Portalled to `document.body` so transformed page roots cannot break
 * `position: fixed`. Escape and an outside press close the dial; focus returns to the trigger.
 */
export function Fab({ actions, label = 'Quick actions', icon = 'plus', className }: FabProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(true);
    };
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    rootRef.current?.querySelector<HTMLElement>('.fab__action')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open, close]);

  if (actions.length === 0 || typeof document === 'undefined') return null;

  if (actions.length === 1) {
    const [only] = actions;
    const content = (
      <>
        <FabActionIcon icon={only.icon} size={20} status={only.status} />
        <span className="fab__extended-label">{only.label}</span>
      </>
    );
    return createPortal(
      <div className={cn('fab', className)}>
        {only.href ? (
          <Link to={only.href} className="fab__main fab__main--extended state-layer">
            {content}
          </Link>
        ) : (
          <button
            type="button"
            className="fab__main fab__main--extended state-layer"
            onClick={only.onClick}
          >
            {content}
          </button>
        )}
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div ref={rootRef} className={cn('fab', className)} data-open={open || undefined}>
      <ul id={menuId} className="fab__menu" role="menu" aria-label={label} hidden={!open}>
        {actions.map((action, index) => {
          const style = { '--fab-i': actions.length - 1 - index } as CSSProperties;
          const inner = (
            <>
              <span className="fab__action-label">{action.label}</span>
              <span className="fab__action-icon">
                <FabActionIcon icon={action.icon} size={18} status={action.status} />
              </span>
            </>
          );
          return (
            <li key={action.id} role="none" style={style}>
              {action.href ? (
                <Link
                  role="menuitem"
                  to={action.href}
                  className="fab__action state-layer"
                  data-tone={action.tone}
                  onClick={() => close(false)}
                >
                  {inner}
                </Link>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  className="fab__action state-layer"
                  data-tone={action.tone}
                  onClick={() => {
                    if (!action.keepOpen) close(true);
                    action.onClick?.();
                  }}
                >
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <button
        ref={triggerRef}
        type="button"
        className="fab__main state-layer"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => (open ? close(true) : setOpen(true))}
      >
        <span className="fab__main-icon">
          <Icon name={icon} size={24} />
        </span>
      </button>
    </div>,
    document.body,
  );
}

export default Fab;
