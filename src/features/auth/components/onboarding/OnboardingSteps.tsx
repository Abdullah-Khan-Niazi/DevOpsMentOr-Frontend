import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { IconName } from '@/shared/components/Icon';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Icon,
  Input,
  InlineAlert,
  PasswordInput,
  PasswordRules,
} from '@/shared/components';
import { precise, passwordIssues } from '@/shared/validation';
import type { ApiError } from '@/shared/types';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { useVerifyEmail, useResendVerification } from '../../hooks/useVerifyEmail';
import { authService } from '../../services';
import { OAuthButton, useOAuthBusy } from '../OAuthButton';
import { OtpInputGroup } from '../OtpInputGroup';
import { ResendCodeButton } from '../ResendCodeButton';
import {
  describeInviteFailure,
  extractInvitationToken,
  inviteLandingRoute,
} from '../../utils/invitation';
import { enrollmentService } from '@/features/enrollment/services';
import { ROUTES } from '@/shared/constants';
import { describeAuthFailure } from '@/shared/utils';
import type {
  AccountType,
  LoginResponse,
  MessageResponse,
  OrganizationInput,
  SignupCredentials,
} from '../../types';

// Must match backend env.OTP_TTL_MINUTES (default 15 minutes).
const OTP_TTL_SECONDS = 15 * 60;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

// Precise field checks shared by the live field validation and the submit pass.
const emailCheck = precise.validator(precise.email());
const fullNameCheck = precise.validator(precise.requiredText('Full name', { max: 120 }));
const websiteCheck = precise.validator(precise.url());
const billingEmailCheck = precise.validator(precise.email());
const orgNameCheck = precise.validator(precise.requiredText('Organization name', { max: 120 }));
const slugCheck = precise.validator(precise.slug({ required: true }));

function usernameIssue(raw: string): string | null {
  const value = raw.trim();
  if (value === '') return 'Enter a username';
  const bad = value.match(/[^a-zA-Z0-9_.-]/);
  if (bad) {
    return `"${bad[0]}" isn't allowed in a username. Use letters, numbers, underscores, periods and hyphens`;
  }
  if (value.length < 3) {
    const more = 3 - value.length;
    return `Add ${more} more ${more === 1 ? 'character' : 'characters'} (3 minimum)`;
  }
  return null;
}

/**
 * Field-level password message. The rules checklist below the field already spells out each fix
 * ("Use at least 8 characters"), so the field itself only flags the problem and never repeats it.
 */
function passwordFieldIssue(value: string): string | null {
  if (value === '') return 'Enter a password';
  return passwordIssues(value).length > 0 ? 'Meet the password rules below' : null;
}

/** Drops one key from a field-error map (used when the user edits that field). */
function clearField(errors: Record<string, string>, key: string): Record<string, string> {
  const next = { ...errors };
  delete next[key];
  return next;
}

export interface StepProps {
  onNext?: () => void;
  onBack?: () => void;
  onDone?: () => void;
  onVerified?: (data: LoginResponse, landing?: string) => void;
  password?: string;
  onPasswordChange?: (value: string) => void;
}

const ACCOUNT_OPTIONS: Array<{ value: AccountType; label: string; desc: string; icon: IconName }> =
  [
    {
      value: 'individual',
      label: 'Learning on my own',
      desc: 'Free labs, at your pace.',
      icon: 'person',
    },
    {
      value: 'organization',
      label: 'Setting up a team',
      desc: 'Create a workspace and invite people.',
      icon: 'group-add',
    },
    {
      value: 'member',
      label: 'I have an invite',
      desc: 'Join your school or company.',
      icon: 'key',
    },
  ];

export function AccountTypeStep({ onNext }: StepProps) {
  const setAccountType = useOnboardingStore((s) => s.setAccountType);
  const stored = useOnboardingStore((s) => s.accountType);
  const [value, setValue] = useState<AccountType>(stored ?? 'individual');

  const choose = (next: AccountType) => {
    setValue(next);
    setAccountType(next);
  };

  return (
    <div className="auth-step">
      <div className="auth-choices stagger" role="radiogroup" aria-label="What brings you here?">
        {ACCOUNT_OPTIONS.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              className="auth-choice state-layer"
              data-selected={selected || undefined}
              onClick={() => choose(option.value)}
            >
              <span className="auth-choice__icon">
                <Icon name={option.icon} size={24} filled={selected} />
              </span>
              <span className="auth-choice__text">
                <span className="auth-choice__title">{option.label}</span>
                <span className="auth-choice__desc">{option.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      <Button
        type="button"
        size="lg"
        className="w-full auth-cta"
        onClick={() => {
          setAccountType(value);
          onNext?.();
        }}
      >
        Continue
      </Button>
    </div>
  );
}

export function CredentialsStep({ onNext, password = '', onPasswordChange }: StepProps) {
  const email0 = useOnboardingStore((s) => s.email);
  const username0 = useOnboardingStore((s) => s.username);
  const fullName0 = useOnboardingStore((s) => s.fullName);
  const flow = useOnboardingStore((s) => s.flow);
  const accountType0 = useOnboardingStore((s) => s.accountType);
  const invitationCode0 = useOnboardingStore((s) => s.invitationCode);
  const setCredentials = useOnboardingStore((s) => s.setCredentials);
  const oauthBusy = useOAuthBusy();
  // Opened from an invitation link: the address is the one the invitation was sent to.
  const invited = flow === 'email' && accountType0 === 'member' && Boolean(invitationCode0);
  const emailLocked = invited && Boolean(email0);
  const [username, setUsername] = useState(username0 ?? '');
  const [fullName, setFullName] = useState(fullName0 ?? '');
  const [email, setEmail] = useState(email0 ?? '');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = () => {
    const issues: Record<string, string | null | undefined> = {
      username: usernameIssue(username),
      fullName: fullNameCheck(fullName),
      email: emailCheck(email.trim()),
      password: passwordFieldIssue(password),
      confirm: precise.issue.match(confirm, password),
    };
    const next: Record<string, string> = {};
    for (const [key, issue] of Object.entries(issues)) {
      if (issue) next[key] = issue;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setCredentials(email.trim(), username.trim(), fullName.trim());
    onNext?.();
  };

  return (
    <div className="auth-step">
      {flow === 'email' && !invited ? (
        <>
          <div className="auth-stack__group">
            <OAuthButton provider="google" intent="signup" />
            <OAuthButton provider="github" intent="signup" />
          </div>
          <p className="auth-or" aria-hidden="true">
            or
          </p>
        </>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Username"
          placeholder="johndoe"
          autoFocus
          autoComplete="username"
          value={username}
          error={errors.username}
          validate={usernameIssue}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            setUsername(event.target.value);
            setErrors((prev) => clearField(prev, 'username'));
          }}
        />
        <Input
          label="Full name"
          placeholder="John Doe"
          value={fullName}
          error={errors.fullName}
          validate={fullNameCheck}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            setFullName(event.target.value);
            setErrors((prev) => clearField(prev, 'fullName'));
          }}
        />
      </div>
      <Input
        label="Email address"
        type="email"
        placeholder="you@example.com"
        autoComplete="email"
        value={email}
        readOnly={emailLocked}
        hint={emailLocked ? 'This is the address your invitation was sent to.' : undefined}
        error={errors.email}
        validate={emailCheck}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setEmail(event.target.value);
          setErrors((prev) => clearField(prev, 'email'));
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        <PasswordInput
          label="Password"
          placeholder="8+ characters"
          value={password}
          error={errors.password}
          validate={passwordFieldIssue}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            onPasswordChange?.(event.target.value);
            setErrors((prev) => clearField(prev, 'password'));
          }}
        />
        <PasswordInput
          label="Confirm password"
          placeholder="Type it again"
          value={confirm}
          error={errors.confirm}
          validate={(value) => precise.issue.match(value, password)}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            setConfirm(event.target.value);
            setErrors((prev) => clearField(prev, 'confirm'));
          }}
        />
      </div>
      <PasswordRules value={password} />

      <Button
        type="button"
        size="lg"
        className="w-full auth-cta"
        disabled={Boolean(oauthBusy)}
        onClick={submit}
      >
        Continue
      </Button>

      {invited ? null : (
        <div className="flex flex-col items-center gap-1">
          <p className="text-sm text-muted">Joining as a team or a school?</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconName="arrow-right"
            iconPosition="right"
            onClick={() => {
              useOnboardingStore.getState().setAccountType('organization');
              useOnboardingStore.getState().setStep('account-type');
            }}
          >
            Choose your path
          </Button>
        </div>
      )}
    </div>
  );
}

export function OrganizationStep({ onNext }: StepProps) {
  const setOrganization = useOnboardingStore((s) => s.setOrganization);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [billing, setBilling] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = () => {
    const issues: Record<string, string | null | undefined> = {
      name: orgNameCheck(name),
      slug: slugCheck(slug.trim()),
      website: websiteCheck(website.trim()),
      billing: billing.trim() ? billingEmailCheck(billing.trim()) : null,
    };
    const next: Record<string, string> = {};
    for (const [key, issue] of Object.entries(issues)) {
      if (issue) next[key] = issue;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const organization: OrganizationInput = {
      name: name.trim(),
      slug: slug.trim(),
      website: website.trim() || undefined,
      industry: industry.trim() || undefined,
      billingEmail: billing.trim() || undefined,
    };
    setOrganization(organization);
    onNext?.();
  };

  return (
    <div className="auth-step">
      <Input
        label="Organization name"
        placeholder="Acme University"
        value={name}
        error={errors.name}
        validate={orgNameCheck}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setName(event.target.value);
          setErrors((prev) => clearField(prev, 'name'));
          if (!slugTouched) setSlug(slugify(event.target.value));
        }}
      />
      <Input
        label="Slug"
        placeholder="acme-university"
        value={slug}
        error={errors.slug}
        validate={slugCheck}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setSlugTouched(true);
          setSlug(event.target.value);
          setErrors((prev) => clearField(prev, 'slug'));
        }}
      />
      <p className="auth-account-slug-preview">
        Your workspace lives at app.devopsmentor.io/org/{slug || 'your-team'}
      </p>
      <Input
        label="Website"
        placeholder="https://acme.edu"
        value={website}
        error={errors.website}
        validate={websiteCheck}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setWebsite(event.target.value);
          setErrors((prev) => clearField(prev, 'website'));
        }}
      />
      <Input
        label="Industry"
        placeholder="Education"
        value={industry}
        onChange={(event: ChangeEvent<HTMLInputElement>) => setIndustry(event.target.value)}
      />
      <Input
        label="Billing email"
        placeholder="billing@acme.edu"
        value={billing}
        error={errors.billing}
        validate={(value) => (value.trim() ? billingEmailCheck(value.trim()) : null)}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setBilling(event.target.value);
          setErrors((prev) => clearField(prev, 'billing'));
        }}
      />

      <Button type="button" size="lg" className="w-full auth-cta" onClick={submit}>
        Continue
      </Button>
    </div>
  );
}

export function InvitationStep({ onNext }: StepProps) {
  const setInvitationCode = useOnboardingStore((s) => s.setInvitationCode);
  const existingCode = useOnboardingStore((s) => s.invitationCode);
  const [code, setCode] = useState(existingCode ?? '');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const extracted = extractInvitationToken(code);
    if (!extracted) {
      setError('Paste the invite code, or the link from your email.');
      return;
    }
    setInvitationCode(extracted);
    onNext?.();
  };

  return (
    <div className="auth-step">
      <Input
        label="Invitation code or link"
        placeholder="Paste the link or the code"
        value={code}
        error={error ?? undefined}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setError(null);
          setCode(event.target.value);
        }}
        required
      />
      <p className="auth-account-slug-preview">
        Invites last 72 hours and match the email they were sent to.
      </p>

      <Button type="button" size="lg" className="w-full auth-cta" onClick={submit}>
        Continue
      </Button>
    </div>
  );
}

export function VerifyEmailStep({ onVerified, password = '', onBack }: StepProps) {
  const email = useOnboardingStore((s) => s.email) ?? '';
  const username = useOnboardingStore((s) => s.username) ?? '';
  const fullName = useOnboardingStore((s) => s.fullName) ?? '';
  const accountType = useOnboardingStore((s) => s.accountType) ?? 'individual';
  const organization = useOnboardingStore((s) => s.organization);
  const invitationCode = useOnboardingStore((s) => s.invitationCode);
  const [code, setCode] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [expiresAt, setExpiresAt] = useState<number>(() => Date.now() + OTP_TTL_SECONDS * 1000);
  const [remaining, setRemaining] = useState(OTP_TTL_SECONDS);
  const started = useRef(false);
  const navigate = useNavigate();
  const lastPayload = useRef<SignupCredentials | null>(null);
  const landingRef = useRef<string | null>(null);
  // Invitation sign-ups are verified by the invitation itself: the server creates the account,
  // accepts the invitation and sends no code, so the 6-digit step never applies.
  const invitedSignup = accountType === 'member' && Boolean(invitationCode);
  const [invitedError, setInvitedError] = useState<{
    title: string;
    message: string;
    accountExists: boolean;
    retryable: boolean;
  } | null>(null);
  const [signedUpNotSignedIn, setSignedUpNotSignedIn] = useState(false);

  const verify = useVerifyEmail();
  const resend = useResendVerification();

  // Sign-up for an invited member first learns what the invitation is for (before the invitation
  // is consumed), so the new account can land on the right workspace.
  const runSignup = (payload: SignupCredentials) => {
    if (payload.accountType !== 'member') {
      signup.mutate(payload);
      return;
    }
    void enrollmentService
      .preview(payload.invitationCode ?? '')
      .then((invite) => {
        landingRef.current = inviteLandingRoute(invite.kind);
      })
      .catch(() => undefined)
      .finally(() => signup.mutate(payload));
  };

  const signup = useMutation<MessageResponse, ApiError, SignupCredentials>({
    mutationFn: (credentials) => authService.signup(credentials),
    onSuccess: async () => {
      setInfo(null);
      if (invitedSignup) {
        try {
          const session = await authService.login({ email: email.trim(), password });
          onVerified?.(session, landingRef.current ?? undefined);
        } catch {
          setSignedUpNotSignedIn(true);
        }
        return;
      }
      setExpiresAt(Date.now() + OTP_TTL_SECONDS * 1000);
      setRemaining(OTP_TTL_SECONDS);
    },
    onError: (err) => {
      // Do NOT auto-resend: the error could be 409 (email taken), meaning
      // the user should go back and correct their details instead of receiving
      // OTP codes for an unregistered address.
      if (invitedSignup) {
        const accountExists = /ACCOUNT_EXISTS/.test(err.message);
        const usernameTaken = /username already exists/i.test(err.message);
        const failure = describeInviteFailure(err);
        setInvitedError({
          title: accountExists
            ? 'You already have an account'
            : usernameTaken
              ? 'That username is taken'
              : failure.title,
          message: accountExists
            ? `An account with ${email} already exists. Sign in with it and the invitation is accepted there.`
            : usernameTaken
              ? 'Go back and pick another username. Your invitation is still valid.'
              : failure.message,
          accountExists,
          retryable: failure.retryable,
        });
        return;
      }
      setInfo(describeAuthFailure(err, 'create your account'));
    },
  });

  useEffect(() => {
    if (started.current || !email || !password) return;
    started.current = true;

    const detectClientCountry = (): string | undefined => {
      try {
        const locale = new Intl.Locale(navigator.language);
        if (locale.region && locale.region.length === 2) {
          return locale.region.toUpperCase();
        }
      } catch {
        // fallback
      }
      const match = navigator.language?.split('-')[1];
      if (match && match.length === 2) {
        return match.toUpperCase();
      }
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (tz.includes('Karachi')) return 'PK';
      if (
        tz.includes('New_York') ||
        tz.includes('Chicago') ||
        tz.includes('Los_Angeles') ||
        tz.includes('Denver')
      )
        return 'US';
      if (tz.includes('London')) return 'GB';
      if (tz.includes('Toronto') || tz.includes('Vancouver')) return 'CA';
      if (tz.includes('Sydney') || tz.includes('Melbourne')) return 'AU';
      if (tz.includes('Berlin')) return 'DE';
      if (tz.includes('Paris')) return 'FR';
      if (tz.includes('Tokyo')) return 'JP';
      if (tz.includes('Dubai')) return 'AE';
      if (tz.includes('Kolkata') || tz.includes('Calcutta')) return 'IN';
      return undefined;
    };

    const detectedCountry = detectClientCountry();

    let payload: SignupCredentials;
    if (accountType === 'organization' && organization) {
      payload = {
        username: username.trim(),
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        accountType: 'organization',
        organization,
        countryCode: detectedCountry,
      };
    } else if (accountType === 'member' && invitationCode) {
      payload = {
        username: username.trim(),
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        accountType: 'member',
        invitationCode: invitationCode.trim(),
        countryCode: detectedCountry,
      };
    } else {
      payload = {
        username: username.trim(),
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        accountType: 'individual',
        countryCode: detectedCountry,
      };
    }

    lastPayload.current = payload;
    runSignup(payload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const tick = () => {
      setRemaining(Math.max(0, Math.round((expiresAt - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const submitCode = () => {
    if (code.length < 6) return;
    verify.mutate(
      { email, code },
      {
        onSuccess: (data) => onVerified?.(data),
        onError: (err) => setInfo(describeAuthFailure(err, 'verify')),
      },
    );
  };

  const resendCode = () => {
    if (cooldown > 0) return;
    resend.mutate(
      { email },
      {
        onSuccess: () => {
          setCooldown(60);
          setExpiresAt(Date.now() + OTP_TTL_SECONDS * 1000);
          setRemaining(OTP_TTL_SECONDS);
          setInfo(null);
        },
        onError: (err) => setInfo(describeAuthFailure(err, 'send a new code')),
      },
    );
  };

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const clock = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  const isExpired = remaining === 0;
  const showTimer = remaining > 0;

  if (invitedSignup) {
    const acceptUrl = `${ROUTES.ENROLL_ACCEPT}?token=${encodeURIComponent(invitationCode ?? '')}`;
    return (
      <div className="flex flex-col gap-4">
        {invitedError ? (
          <>
            <InlineAlert tone="error" title={invitedError.title}>
              {invitedError.message}
            </InlineAlert>
            {invitedError.accountExists ? (
              <Button
                type="button"
                className="w-full"
                autoFocus
                onClick={() =>
                  void navigate(`${ROUTES.LOGIN}?redirect=${encodeURIComponent(acceptUrl)}`)
                }
              >
                Sign in to accept
              </Button>
            ) : (
              <>
                {invitedError.retryable ? (
                  <Button
                    type="button"
                    className="w-full"
                    autoFocus
                    onClick={() => {
                      setInvitedError(null);
                      runSignup(lastPayload.current as SignupCredentials);
                    }}
                  >
                    Try again
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant={invitedError.retryable ? 'secondary' : 'primary'}
                  className="w-full"
                  autoFocus={!invitedError.retryable}
                  onClick={() => onBack?.()}
                >
                  Back to my details
                </Button>
              </>
            )}
          </>
        ) : signedUpNotSignedIn ? (
          <>
            <InlineAlert tone="success" title="Your account is ready">
              The invitation is accepted. Sign in with your new password to open your workspace.
            </InlineAlert>
            <Button
              type="button"
              className="w-full"
              autoFocus
              onClick={() => {
                useOnboardingStore.getState().reset();
                void navigate(ROUTES.LOGIN, { replace: true });
              }}
            >
              Go to sign in
            </Button>
          </>
        ) : (
          <p className="auth-status" role="status" aria-live="polite">
            Creating your account and accepting your invitation…
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {signup.isPending ? <p className="auth-status">Creating your account…</p> : null}
      {info ? <InlineAlert tone="error">{info}</InlineAlert> : null}
      {!signup.isPending && !signup.isError ? (
        <p className="auth-account-slug-preview">
          We sent a 6-digit code to {email || 'your email'}. Type it in below.
        </p>
      ) : null}
      <OtpInputGroup
        value={code}
        onChange={setCode}
        autoFocus
        busy={verify.isPending}
        disabled={isExpired}
      />
      {showTimer ? (
        <p className="auth-otp-timer" role="status">
          {`Code expires in ${clock}.`}
        </p>
      ) : null}
      {isExpired ? (
        <p className="auth-otp-timer auth-alert--error" role="alert">
          That code expired. Grab a fresh one below.
        </p>
      ) : null}
      <Button
        type="button"
        className="w-full"
        status={
          verify.isPending
            ? 'loading'
            : verify.isError
              ? 'error'
              : verify.isSuccess
                ? 'success'
                : 'idle'
        }
        statusLabels={{
          loading: 'Verifying your email…',
          success: 'Email verified',
          error: "Couldn't verify",
        }}
        disabled={code.length < 6 || isExpired}
        onClick={submitCode}
      >
        Verify email
      </Button>
      <ResendCodeButton
        className="auth-link--end"
        onResend={resendCode}
        pending={resend.isPending}
        succeeded={resend.isSuccess}
        cooldown={cooldown}
      />
    </div>
  );
}
