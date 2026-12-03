import type { IconName } from '@/shared/components/Icon';

export type DomainTone = 'tone-1' | 'tone-2' | 'tone-3' | 'tone-4';

export interface CourseDomainMeta {
  icon: IconName;
  secondaryIcon: IconName;
  topic: string;
  tone: DomainTone;
  nodeLabel: string;
}

interface DomainRule {
  pattern: RegExp;
  icon: IconName;
  secondaryIcon: IconName;
  topic: string;
  tone: DomainTone;
  nodeLabel: string;
}

const DOMAIN_RULES: ReadonlyArray<DomainRule> = [
  {
    pattern: /linux|ubuntu|os\b|shell|bash|process|kernel/i,
    icon: 'terminal',
    secondaryIcon: 'server',
    topic: 'Linux & OS',
    tone: 'tone-1',
    nodeLabel: 'sys/tty',
  },
  {
    pattern: /docker|container|image|oci|registry/i,
    icon: 'container',
    secondaryIcon: 'layers',
    topic: 'Containers',
    tone: 'tone-2',
    nodeLabel: 'oci/img',
  },
  {
    pattern: /kubernetes|k8s|helm|cluster|pod|orchestr/i,
    icon: 'layers',
    secondaryIcon: 'server',
    topic: 'Kubernetes',
    tone: 'tone-3',
    nodeLabel: 'k8s/ctl',
  },
  {
    pattern: /ci\/?cd|pipeline|github\s*actions|jenkins|argo|gitops|deploy|release/i,
    icon: 'rocket',
    secondaryIcon: 'sync',
    topic: 'CI/CD',
    tone: 'tone-4',
    nodeLabel: 'cd/flow',
  },
  {
    pattern: /terraform|iac|ansible|provision|infrastructure|pulumi/i,
    icon: 'code',
    secondaryIcon: 'tree',
    topic: 'IaC',
    tone: 'tone-2',
    nodeLabel: 'iac/hcl',
  },
  {
    pattern: /network|dns|tls|nginx|proxy|mesh|vpn|load\s*balanc|http/i,
    icon: 'globe',
    secondaryIcon: 'vpn',
    topic: 'Networking',
    tone: 'tone-3',
    nodeLabel: 'net/tls',
  },
  {
    pattern: /observ|prometheus|grafana|monitor|log|trace|metric|telemetry|sre/i,
    icon: 'chart',
    secondaryIcon: 'trending',
    topic: 'Observability',
    tone: 'tone-1',
    nodeLabel: 'obs/sli',
  },
  {
    pattern: /secur|vault|iam|rbac|secret|devsecops|hardening|audit|compliance/i,
    icon: 'shield',
    secondaryIcon: 'key',
    topic: 'Security',
    tone: 'tone-4',
    nodeLabel: 'sec/iam',
  },
  {
    pattern: /git\b|version/i,
    icon: 'tree',
    secondaryIcon: 'code',
    topic: 'GitOps',
    tone: 'tone-2',
    nodeLabel: 'git/ref',
  },
  {
    pattern: /cloud|aws|azure|gcp/i,
    icon: 'server',
    secondaryIcon: 'globe',
    topic: 'Cloud',
    tone: 'tone-3',
    nodeLabel: 'cld/vpc',
  },
];

const FALLBACK_TONES: ReadonlyArray<DomainTone> = ['tone-1', 'tone-2', 'tone-3', 'tone-4'];

/**
 * Deterministic, schema-free derivation of DevOps domain visuals (icon, layered
 * primary-ink tone, and topic filter label) from existing course metadata.
 */
export function getCourseDomainMeta(input: {
  slug?: string | null;
  title?: string | null;
  categoryName?: string | null;
}): CourseDomainMeta {
  const haystack = `${input.title ?? ''} ${input.categoryName ?? ''} ${input.slug ?? ''}`;
  for (const rule of DOMAIN_RULES) {
    if (rule.pattern.test(haystack)) {
      return {
        icon: rule.icon,
        secondaryIcon: rule.secondaryIcon,
        topic: input.categoryName?.trim() || rule.topic,
        tone: rule.tone,
        nodeLabel: rule.nodeLabel,
      };
    }
  }

  const slugNum = Number.parseInt((input.slug ?? '').replace(/\D+/g, ''), 10);
  const toneIndex = Number.isFinite(slugNum) && slugNum > 0 ? (slugNum - 1) % 4 : 0;
  return {
    icon: 'terminal',
    secondaryIcon: 'layers',
    topic: input.categoryName?.trim() || 'DevOps',
    tone: FALLBACK_TONES[toneIndex],
    nodeLabel: input.slug?.trim() || 'ops/env',
  };
}
