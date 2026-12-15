import type { ReactElement } from 'react';

/**
 * Recharts measures every tick and axis label in the DOM when an axis uses a "preserve" interval or a
 * `label` object, and each measurement forces a layout of the whole page: with hundreds of points that
 * froze the Analytics page for seconds. A numeric interval picks evenly spaced ticks without measuring,
 * and `axisTitle` draws the axis title as a plain SVG <text>.
 */
export const evenTickInterval = (count: number, maxTicks = 7): number =>
  Math.max(0, Math.ceil(count / maxTicks) - 1);

interface AxisViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Rotated axis title for a Y axis, as the `label` prop (uses `content`, so nothing is measured). */
export function axisTitle(value: string, side: 'left' | 'right') {
  return {
    content: (props: { viewBox?: unknown }): ReactElement | null => {
      const box = props.viewBox as AxisViewBox | undefined;
      if (!box || typeof box.x !== 'number') return null;
      const cx = side === 'left' ? box.x + 12 : box.x + box.width - 12;
      const cy = box.y + box.height / 2;
      return (
        <text
          x={cx}
          y={cy}
          transform={`rotate(${side === 'left' ? -90 : 90} ${cx} ${cy})`}
          textAnchor="middle"
          fill="var(--color-text-tertiary)"
          fontSize={12}
          fontFamily="monospace"
        >
          {value}
        </text>
      );
    },
  };
}

interface GridScale {
  map(value: number): number | undefined;
}

/**
 * CartesianGrid re-derives the axis ticks itself and measures every label again. This generator
 * positions the grid lines from the Y axis' own nice ticks and scale, so it costs no DOM measurement.
 */
export const gridWithoutMeasuring = {
  horizontalCoordinatesGenerator: (props: {
    yAxis?: { niceTicks?: readonly unknown[]; scale?: unknown };
  }): number[] => {
    const scale = props.yAxis?.scale as GridScale | undefined;
    if (!scale || typeof scale.map !== 'function') return [];
    return (props.yAxis?.niceTicks ?? [])
      .filter((v): v is number => typeof v === 'number')
      .map((v) => scale.map(v))
      .filter((c): c is number => typeof c === 'number' && Number.isFinite(c));
  },
  verticalCoordinatesGenerator: (): number[] => [],
};

interface TickProps {
  x?: number | string;
  y?: number | string;
  textAnchor?: 'start' | 'middle' | 'end' | 'inherit';
  payload?: { value?: string | number };
  unit?: string | number;
}

function makeTick(dy: number) {
  return function AxisTick({ x, y, textAnchor, payload, unit }: TickProps): ReactElement {
    return (
      <text
        x={x}
        y={y}
        dy={dy}
        textAnchor={textAnchor}
        fill="var(--color-text-tertiary)"
        fontSize={12}
        fontFamily="monospace"
      >
        {payload?.value}
        {unit ?? ''}
      </text>
    );
  };
}

/** Plain-SVG tick renderers: recharts' default tick measures its text in the DOM. */
export const xAxisTick = makeTick(12);
export const yAxisTick = makeTick(4);
