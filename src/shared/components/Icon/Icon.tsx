import { cn } from '@/shared/utils';
import { ICON_PATHS, type IconName } from './icons';
import './Icon.css';

interface IconProps {
  name: IconName;
  /**
   * Icon size expressed as px at the 16px base scale. Internally converted to
   * rem so every icon scales with the fluid root type scale (and therefore
   * with the viewport), staying proportional to surrounding rem-based content.
   */
  size?: number;
  className?: string;
  /** Force the filled glyph (no state needed). Falls back to outlined when the symbol has none. */
  filled?: boolean;
  /**
   * Selected state: the glyph morphs from outlined to filled (crossfade + scale) and takes
   * the accent colour. Icons that sit inside a selected parent (`[aria-selected]`,
   * `[aria-current]`, `[aria-pressed]`, `[aria-checked]`, `.is-selected`, `[data-selected]`)
   * morph automatically, so most call sites do not need to pass this.
   */
  selected?: boolean;
  /** Accessible name. Without it the icon is decorative (`aria-hidden`). */
  title?: string;
  /**
   * Disclosure chevron: swaps glyph (chevron-down to chevron-up, right to down) with a short
   * crossfade when its control is expanded. It follows the nearest control (its parent or grandparent) that has
   * `aria-expanded="true"`, `data-state="open"` or `data-open="true"`, or the `expanded` prop.
   * `true` / `'down'` is for a down chevron (becomes up), `'right'` for a right chevron (becomes down).
   */
  disclosure?: boolean | 'down' | 'right';
  /** Drives a disclosure chevron directly when no ancestor carries the expanded attribute. */
  expanded?: boolean;
}

/** Icons that nudge toward where they point when their control is hovered (see Icon.css). */
const NUDGE_CLASS: Partial<Record<IconName, string>> = {
  'arrow-right': 'icon-nudge-e',
  'external-link': 'icon-nudge-ne',
};

/**
 * Material Symbol. Outlined at rest, filled + accent when selected. Both glyphs are
 * rendered when the symbol ships a filled variant so the fill morph is a pure CSS
 * transition (see Icon.css); hover tint / press squish come from the parent control.
 */
export function Icon({
  name,
  size = 20,
  className = '',
  filled = false,
  selected = false,
  title,
  disclosure,
  expanded,
}: IconProps) {
  const rem = `${size / 16}rem`;
  const paths = ICON_PATHS[name];
  const morphs = Boolean(paths.filled);
  const openPaths = disclosure
    ? ICON_PATHS[disclosure === 'right' ? 'chevron-down' : 'chevron-up']
    : null;

  return (
    <svg
      className={cn(
        'icon',
        morphs ? 'icon--morph' : 'icon--outline-only',
        (selected || filled) && 'icon--on',
        selected && 'icon--selected',
        disclosure && 'icon-disclosure',
        disclosure === 'right' && 'icon-disclosure--right',
        NUDGE_CLASS[name],
        className,
      )}
      data-expanded={expanded === undefined ? undefined : expanded ? 'true' : 'false'}
      width={rem}
      height={rem}
      viewBox="0 -960 960 960"
      fill="currentColor"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      <path className="icon__outlined" d={paths.outlined} />
      {openPaths ? <path className="icon__open" d={openPaths.outlined} /> : null}
      {paths.filled ? <path className="icon__filled" d={paths.filled} /> : null}
    </svg>
  );
}
