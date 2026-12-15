import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, InlineAlert, toast } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useAuthStore } from '@/features/auth';
import { extractInvitationToken } from '../utils/invitation';
import { getDefaultRouteForUser } from '../utils/rbac';
import { useOnboardingStore, getStepOrder } from '../stores/onboardingStore';
import { useOAuthComplete } from '../hooks/useOAuthComplete';
import type { AuthScene } from '../components/AuthContextPanel';
import { AuthLayout } from '../components/AuthLayout';
import {
  AccountTypeStep,
  CredentialsStep,
  OrganizationStep,
  InvitationStep,
  VerifyEmailStep,
} from '../components/onboarding/OnboardingSteps';
import type {
  AccountType,
  AuthUser,
  LoginResponse,
  OAuthCompleteCredentials,
  OAuthProvider,
} from '../types';
import '../styles/auth.css';

interface OAuthPending {
  ticket: string;
  provider: OAuthProvider;
  email: string;
  name: string;
}

interface OnboardingCopy {
  title: string;
  subtitle: string;
  scene: AuthScene;
}

/** Landing for an invited member when the invitation kind is unknown: the role's workspace. */
function inviteFallbackRoute(user: AuthUser): string {
  const roles = user.roles ?? [];
  if (
    roles.includes('org_student') &&
    !roles.includes('professor') &&
    !roles.includes('org_admin')
  ) {
    return ROUTES.STUDENT_MY_CLASS;
  }
  return getDefaultRouteForUser(user);
}

function getOnboardingCopy(step: string, invited = false): OnboardingCopy {
  switch (step) {
    case 'credentials':
      return invited
        ? {
            title: 'Create your account',
            subtitle: 'Set a password for the address you were invited on.',
            scene: 'signup',
          }
        : {
            title: 'Create your account',
            subtitle: 'Two minutes, then your first lab.',
            scene: 'signup',
          };
    case 'account-type':
      return {
        title: 'What brings you here?',
        subtitle: 'Pick one. You can always change it.',
        scene: 'account-type',
      };
    case 'organization':
      return {
        title: 'Name your team',
        subtitle: 'People will see this when they join.',
        scene: 'organization',
      };
    case 'invitation':
      return {
        title: 'Paste your invite',
        subtitle: 'The code or the whole link works.',
        scene: 'invitation',
      };
    case 'finish':
      return { title: "You're in", subtitle: 'Setting up your workspace.', scene: 'finish' };
    default:
      if (invited) {
        return {
          title: 'Setting up your account',
          subtitle: 'Creating it and accepting your invitation.',
          scene: 'finish',
        };
      }
      return {
        title: 'Check your inbox',
        subtitle: 'One last step before your first lab.',
        scene: 'verify',
      };
  }
}

function FinishStep({
  oauth,
  accountType,
  complete,
  reset,
  navigate,
}: {
  oauth: OAuthPending;
  accountType: AccountType | null;
  complete: ReturnType<typeof useOAuthComplete>;
  reset: () => void;
  navigate: ReturnType<typeof useNavigate>;
}) {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!oauth?.ticket) {
      reset();
      void navigate(ROUTES.LOGIN, {
        replace: true,
        state: {
          notice:
            'Your sign in took too long and expired. Start again with Google or GitHub and it will take seconds.',
        },
      });
      return;
    }

    const effectiveType = accountType ?? 'individual';
    const trimmedName = oauth.name?.trim();
    const validFullName = trimmedName && trimmedName.length >= 2 ? trimmedName : undefined;

    let payload: OAuthCompleteCredentials;

    if (effectiveType === 'organization') {
      const org = useOnboardingStore.getState().organization;
      if (!org) {
        useOnboardingStore
          .getState()
          .setStepNotice(
            'Your organization details were not kept, so we opened the organization step. Enter them again to continue.',
          );
        useOnboardingStore.getState().setStep('organization');
        return;
      }
      payload = {
        accountType: 'organization',
        ticket: oauth.ticket,
        ...(validFullName ? { fullName: validFullName } : {}),
        organization: {
          name: org.name.trim(),
          slug: org.slug.trim(),
          website: org.website?.trim() || undefined,
          industry: org.industry?.trim() || undefined,
          billingEmail: org.billingEmail?.trim() || undefined,
        },
      };
    } else if (effectiveType === 'member') {
      const invitationCode = useOnboardingStore.getState().invitationCode;
      if (!invitationCode) {
        useOnboardingStore
          .getState()
          .setStepNotice(
            'Your invitation code was not kept, so we opened the invitation step. Paste the code or invite link to continue.',
          );
        useOnboardingStore.getState().setStep('invitation');
        return;
      }
      payload = {
        accountType: 'member',
        ticket: oauth.ticket,
        ...(validFullName ? { fullName: validFullName } : {}),
        invitationCode: invitationCode.trim(),
      };
    } else {
      payload = {
        accountType: 'individual',
        ticket: oauth.ticket,
        ...(validFullName ? { fullName: validFullName } : {}),
      };
    }

    complete.mutate(payload);
  }, [oauth, accountType, complete, reset, navigate]);

  return (
    <div className="auth-step">
      <p className="auth-status auth-celebrate" role="status">
        {complete.isError ? 'That did not go through.' : 'Finishing your account…'}
      </p>
      {complete.isError ? (
        <p className="auth-alert auth-alert--error" role="alert">
          {complete.error.message}
        </p>
      ) : null}
      {complete.isError ? (
        <Button
          type="button"
          className="w-full"
          onClick={() => {
            reset();
            void navigate(ROUTES.LOGIN, { replace: true });
          }}
        >
          Start over
        </Button>
      ) : null}
    </div>
  );
}

export default function OnboardingPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const flow = useOnboardingStore((s) => s.flow);
  const oauth = useOnboardingStore((s) => s.oauth);
  const accountType = useOnboardingStore((s) => s.accountType);
  const invitationCode = useOnboardingStore((s) => s.invitationCode);
  const step = useOnboardingStore((s) => s.step);
  const setStep = useOnboardingStore((s) => s.setStep);
  const stepNotice = useOnboardingStore((s) => s.stepNotice);
  const setStepNotice = useOnboardingStore((s) => s.setStepNotice);
  const reset = useOnboardingStore((s) => s.reset);
  const complete = useOAuthComplete();
  const [searchParams] = useSearchParams();
  const [password, setPassword] = useState('');

  const hasInvitation = Boolean(invitationCode);
  const order = getStepOrder(flow ?? 'email', accountType ?? 'individual', hasInvitation);
  const currentIndex = Math.max(0, order.indexOf(step));

  useEffect(() => {
    const rawInvite =
      searchParams.get('token') || searchParams.get('code') || searchParams.get('invite');
    if (rawInvite) {
      const extracted = extractInvitationToken(rawInvite);
      if (extracted) {
        useOnboardingStore.getState().setAccountType('member');
        useOnboardingStore.getState().setInvitationCode(extracted);
      }
    }
  }, [searchParams]);

  useEffect(() => {
    if (isAuthenticated) {
      void navigate(ROUTES.DASHBOARD, { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (!isAuthenticated && flow !== 'oauth' && !oauth && flow !== 'email') {
      void navigate(ROUTES.LOGIN, { replace: true });
    }
  }, [isAuthenticated, flow, oauth, navigate]);

  useEffect(() => {
    if (step === 'verify' && !password) {
      setStep('credentials');
    }
  }, [step, password, setStep]);

  if (isAuthenticated) {
    return (
      <div className="auth-page auth-page--center">
        <p className="auth-status">Taking you to your dashboard…</p>
      </div>
    );
  }

  if (flow !== 'oauth' && !oauth && flow !== 'email') {
    return (
      <div className="auth-page auth-page--center">
        <p className="auth-status">Taking you to sign in…</p>
      </div>
    );
  }

  const goNext = () => {
    const ord = getStepOrder(
      flow ?? 'email',
      useOnboardingStore.getState().accountType,
      Boolean(useOnboardingStore.getState().invitationCode),
    );
    const index = ord.indexOf(step);
    setStepNotice(null);
    setStep(ord[index + 1] ?? step);
  };
  const goBack = () => {
    const ord = getStepOrder(
      flow ?? 'email',
      useOnboardingStore.getState().accountType,
      Boolean(useOnboardingStore.getState().invitationCode),
    );
    const index = ord.indexOf(step);
    setStepNotice(null);
    if (index > 0) setStep(ord[index - 1]);
  };

  const onVerified = (data: LoginResponse, landing?: string) => {
    const joinedByInvite = useOnboardingStore.getState().accountType === 'member';
    useAuthStore.getState().setSession(data);
    reset();
    toast.success(
      joinedByInvite
        ? 'Your account is ready and your invitation is accepted.'
        : 'Email verified. Welcome aboard.',
    );
    // Invited members land on their own workspace (class, professor or org dashboard), not the
    // generic learner dashboard.
    void navigate(
      joinedByInvite ? (landing ?? inviteFallbackRoute(data.data.user)) : ROUTES.DASHBOARD,
      {
        replace: true,
      },
    );
  };

  const renderStep = () => {
    if (step === 'account-type') return <AccountTypeStep onNext={goNext} />;
    if (step === 'credentials')
      return (
        <CredentialsStep
          onNext={goNext}
          onBack={goBack}
          password={password}
          onPasswordChange={setPassword}
        />
      );
    if (step === 'organization') return <OrganizationStep onNext={goNext} onBack={goBack} />;
    if (step === 'invitation') return <InvitationStep onNext={goNext} onBack={goBack} />;
    if (step === 'verify')
      return <VerifyEmailStep onVerified={onVerified} password={password} onBack={goBack} />;
    if (step === 'finish' && oauth) {
      return (
        <FinishStep
          oauth={oauth}
          accountType={accountType}
          complete={complete}
          reset={reset}
          navigate={navigate}
        />
      );
    }
    return (
      <div className="flex flex-col gap-4">
        <p className="auth-status">Setting up your workspace…</p>
      </div>
    );
  };

  const copy = getOnboardingCopy(step, hasInvitation && accountType === 'member');
  const goBackOrExit = () => {
    if (currentIndex > 0) {
      goBack();
      return;
    }
    reset();
    void navigate(flow === 'oauth' ? ROUTES.LOGIN : ROUTES.HOME, { replace: true });
  };

  return (
    <AuthLayout
      title={copy.title}
      subtitle={copy.subtitle}
      scene={copy.scene}
      progress={{
        value: step === 'finish' ? order.length : currentIndex,
        max: order.length,
        label: 'Sign up progress',
        onBack: goBackOrExit,
      }}
    >
      <div className="auth-onboarding-body">
        {stepNotice && (step === 'organization' || step === 'invitation') ? (
          <InlineAlert tone="warning">{stepNotice}</InlineAlert>
        ) : null}
        <div key={step} className="motion-axis-x-enter">
          {renderStep()}
        </div>
      </div>
    </AuthLayout>
  );
}
