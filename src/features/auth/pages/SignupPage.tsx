import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import { useAuthReady } from '../hooks/useAuthBootstrap';
import { useAuthStore } from '../stores/authStore';
import { useOnboardingStore } from '../stores/onboardingStore';
import { extractInvitationToken } from '../utils/invitation';
import OnboardingPage from './OnboardingPage';
import '../styles/auth.css';

export default function SignupPage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  // Whether the visitor was already signed in when the page opened (decided once auth is ready).
  const authReady = useAuthReady();
  const [startedSignedIn, setStartedSignedIn] = useState<boolean | null>(null);
  if (authReady && startedSignedIn === null) {
    setStartedSignedIn(isAuthenticated);
  }
  const flow = useOnboardingStore((state) => state.flow);
  const storedInvitation = useOnboardingStore((state) => state.invitationCode);
  const storedAccountType = useOnboardingStore((state) => state.accountType);
  const oauth = useOnboardingStore((state) => state.oauth);
  const [searchParams] = useSearchParams();

  const rawInvite =
    searchParams.get('token') || searchParams.get('code') || searchParams.get('invite');

  useEffect(() => {
    const emailParam = searchParams.get('email');
    const extracted = rawInvite ? extractInvitationToken(rawInvite) : '';
    const store = useOnboardingStore.getState();

    if (extracted) {
      // Arrived from an invitation link: start a fresh member sign-up bound to that token.
      if (
        store.invitationCode !== extracted ||
        store.flow !== 'email' ||
        store.accountType !== 'member'
      ) {
        store.startEmail({
          accountType: 'member',
          invitationCode: extracted,
          email: emailParam ?? undefined,
        });
      } else if (emailParam && store.email !== emailParam) {
        store.setEmail(emailParam);
      }
      return;
    }

    if (emailParam) {
      store.setEmail(emailParam);
    }

    // The signup route is the email entry point of the onboarding wizard.
    if (flow !== 'email' && !oauth) {
      store.startEmail({ email: emailParam ?? undefined });
    }
  }, [flow, oauth, rawInvite, searchParams]);

  if (isAuthenticated) {
    if (startedSignedIn === false) {
      // The sign-up just succeeded; the wizard is already navigating to the right workspace.
      return (
        <div className="auth-page auth-page--center">
          <p className="auth-status" role="status">
            Taking you to your workspace…
          </p>
        </div>
      );
    }
    // Already signed in with an invitation in hand: finish it on the accept page.
    const token = rawInvite ? extractInvitationToken(rawInvite) : '';
    return (
      <Navigate
        to={token ? `${ROUTES.ENROLL_ACCEPT}?token=${encodeURIComponent(token)}` : ROUTES.DASHBOARD}
        replace
      />
    );
  }

  // The wizard redirects visitors whose flow has not started yet, so mount it only after the
  // effect above has started the email flow (and bound the invitation, when the link has one).
  const linkToken = rawInvite ? extractInvitationToken(rawInvite) : '';
  const flowReady =
    Boolean(oauth) ||
    (flow === 'email' &&
      (!linkToken || (storedInvitation === linkToken && storedAccountType === 'member')));
  if (!flowReady) {
    return (
      <div className="auth-page auth-page--center">
        <p className="auth-status" role="status">
          Preparing your sign-up…
        </p>
      </div>
    );
  }

  return <OnboardingPage />;
}
