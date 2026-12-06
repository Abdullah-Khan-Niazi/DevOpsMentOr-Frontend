import type { AdminLabDto } from '../types/admin';

/** The single readiness definition lives on the server (`ready`); these only explain a `false`. */
export type ReadinessFields = Pick<AdminLabDto, 'ready' | 'specStatus' | 'imageId'>;

/** Short reasons a lab is not ready (empty when `ready`). Image state beyond "unset" is not in the list DTO. */
export function labNotReadyReasons(lab: ReadinessFields): string[] {
  if (lab.ready) return [];
  const reasons: string[] = [];
  if (lab.specStatus === 'missing') reasons.push('no tasks and steps yet');
  else if (lab.specStatus === 'invalid') reasons.push('the spec is invalid');
  if (lab.imageId === null) reasons.push('no image selected');
  if (reasons.length === 0) reasons.push('its image is inactive');
  return reasons;
}

/** `Not ready: no image selected, the spec is invalid` or `Ready`. */
export function labReadinessLabel(lab: ReadinessFields): string {
  const reasons = labNotReadyReasons(lab);
  return reasons.length === 0 ? 'Ready' : `Not ready: ${reasons.join(', ')}`;
}
