import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, InlineAlert } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { safeRedirectPath } from '@/shared/utils';
import { authService } from '../services';
import { AuthLayout } from '../components/AuthLayout';
import { useAuthStore } from '../stores/authStore';
import { useOnboardingStore } from '../stores/onboardingStore';
import { takeOAuthVerifier } from '../utils/oauthChallenge';
import { getDefaultRouteForUser } from '../utils/rbac';
import type { OAuthErrorCode } from '../types';
import '../styles/auth.css';

const ERROR_COPY: Record<OAuthErrorCode, { title: string; body: string }> = {
  access_denied: {
    title: 'No problem, you can try again',
    body: 'You cancelled the sign in at the provider. Nothing was changed.',
  },
  state_mismatch: {
    title: 'That sign in expired',
    body: 'The link took too long or was opened in another browser. Start again from here.',
  },
  email_unverified: {
    title: 'Verify your email first',
    body: 'Your provider has not confirmed this email address. Verify it there, or sign in with email and password.',
  },
  account_conflict: {
    title: 'This email already has an account',
    body: 'Sign in with your email and password, then connect the provider from settings.',
  },
  provider_error: {
    title: "The provider didn't answer",
    body: 'Something went wrong on their side. Try again in a moment.',
  },
};

const FALLBACK_ERROR = ERROR_COPY.provider_error;

type Phase = 'working' | 'error';

/** Landing page of the backend OAuth redirect: /auth/complete?status=success|pending|error. */
export default function AuthCompletePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const startedRef = useRef(false);
  const [phase, setPhase] = useState<Phase>('working');
  const [failure, setFailure] = useState<{ title: string; body: string } | null>(null);

  const status = params.get('status');
  const ticket = params.get('ticket');
  const code = params.get('code') as OAuthErrorCode | null;
  const redirect = safeRedirectPath(params.get('redirect'));

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    // Keep the ticket / code out of the address bar and history.
    window.history.replaceState(window.history.state, '', window.location.pathname);

    const fail = (copy: { title: string; body: string }) => {
      setFailure(copy);
      setPhase('error');
    };

    if (status === 'success') {
      // The ticket only works together with the secret this tab kept before leaving for the provider.
      const verifier = takeOAuthVerifier();
      if (!ticket || !verifier) {
        fail(ERROR_COPY.state_mismatch);
        return;
      }
      authService
        .oauthSession({ ticket, verifier })
        .then((session) => {
          useAuthStore.getState().setSession(session);
          void navigate(redirect ?? getDefaultRouteForUser(session.data.user), { replace: true });
        })
        .catch((error: unknown) => {
          const rejected = axios.isAxiosError(error) && error.response !== undefined;
          fail(
            rejected
              ? ERROR_COPY.state_mismatch
              : {
                  title: "We couldn't start your session",
                  body: 'Check your connection and try again.',
                },
          );
        });
      return;
    }

    if (status === 'pending' && ticket) {
      authService
        .oauthPending(ticket)
        .then((profile) => {
          useOnboardingStore.getState().startOAuth({
            ticket,
            email: profile.email,
            name: profile.name,
            provider: profile.provider,
          });
          void navigate(ROUTES.ONBOARDING, { replace: true });
        })
        .catch(() =>
          fail({
            title: 'That sign up link expired',
            body: 'It is only valid for a few minutes. Start again and it will take seconds.',
          }),
        );
      return;
    }

    fail((code && ERROR_COPY[code]) || FALLBACK_ERROR);
  }, [status, ticket, code, redirect, navigate]);

  if (phase === 'error' && failure) {
    return (
      <AuthLayout title={failure.title} subtitle={failure.body} scene="error">
        <div className="auth-actions">
          <Button href={ROUTES.LOGIN} className="w-full">
            Back to sign in
          </Button>
          <Button href={ROUTES.SIGNUP} variant="secondary" className="w-full">
            Create an account
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Almost there" subtitle="Setting up your session." scene="complete">
      <InlineAlert tone="info">Hang tight, this takes a second.</InlineAlert>
    </AuthLayout>
  );
}
