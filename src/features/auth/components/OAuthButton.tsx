import { useEffect, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import { Button } from '@/shared/components/Button';
import { GoogleIcon, GitHubIcon } from '@/shared/components/Icon/BrandIcons';
import { ENV } from '@/shared/constants/env';
import { safeRedirectPath } from '@/shared/utils';
import type { OAuthIntent, OAuthProvider } from '../types';
import { getOAuthChallenge } from '../utils/oauthChallenge';

const providerConfig: Record<OAuthProvider, { label: string; icon: ReactNode }> = {
  google: { label: 'Google', icon: <GoogleIcon width={18} height={18} /> },
  github: { label: 'GitHub', icon: <GitHubIcon width={18} height={18} /> },
};

/* The whole provider round-trip is one transient state: once one button is pressed every
   auth button looks and acts disabled until the browser leaves (or returns from bfcache). */
let busyProvider: OAuthProvider | null = null;
const listeners = new Set<() => void>();
function setBusy(next: OAuthProvider | null) {
  busyProvider = next;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Provider currently being contacted, or null. Use it to disable sibling auth controls. */
export function useOAuthBusy(): OAuthProvider | null {
  return useSyncExternalStore(
    subscribe,
    () => busyProvider,
    () => null,
  );
}

export function oauthStartUrl(
  provider: OAuthProvider,
  intent: OAuthIntent,
  redirect: string | null | undefined,
  challenge: string,
): string {
  const params = new URLSearchParams({ intent, challenge });
  const safe = safeRedirectPath(redirect ?? null);
  if (safe) params.set('redirect', safe);
  return `${ENV.API_BASE_URL}/auth/oauth/${provider}/start?${params.toString()}`;
}

export interface OAuthButtonProps {
  provider: OAuthProvider;
  intent?: OAuthIntent;
  /** Relative path to open after sign in. Defaults to the current `?redirect=` value. */
  redirect?: string | null;
  className?: string;
}

/** Plain link to the backend, which runs the whole OAuth dance. No client-side OAuth. */
export function OAuthButton({ provider, intent = 'login', redirect, className }: OAuthButtonProps) {
  const config = providerConfig[provider];
  const busy = useOAuthBusy();

  useEffect(() => {
    const reset = () => setBusy(null);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  const target =
    redirect ?? new URLSearchParams(window.location.search).get('redirect') ?? undefined;
  const mine = busy === provider;

  // The tab commits to a secret before leaving; the link stays inert until that is ready (a few ms).
  const [challenge, setChallenge] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void getOAuthChallenge().then((value) => {
      if (!cancelled) setChallenge(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const onClick = (event: MouseEvent<HTMLElement>) => {
    if (busy || !challenge) {
      event.preventDefault();
      return;
    }
    setBusy(provider);
  };

  return (
    <Button
      href={challenge ? oauthStartUrl(provider, intent, target, challenge) : undefined}
      variant="secondary"
      icon={config.icon}
      status={mine ? 'loading' : 'idle'}
      statusLabels={{ loading: `Opening ${config.label}…` }}
      aria-busy={mine || undefined}
      aria-disabled={busy || !challenge ? true : undefined}
      onClick={onClick}
      className={`w-full justify-center ${className ?? ''}`}
    >
      Continue with {config.label}
    </Button>
  );
}
