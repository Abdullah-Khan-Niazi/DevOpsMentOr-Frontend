import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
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
import { useOAuthLogin } from '../../hooks/useOAuth';
import { useVerifyEmail, useResendVerification } from '../../hooks/useVerifyEmail';
import { authService } from '../../services';
import { OAuthButton } from '../OAuthButton';
import { OtpInputGroup } from '../OtpInputGroup';
import { extractInvitationToken } from '../../utils/invitation';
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
  onVerified?: (data: LoginResponse) => void;
  password?: string;
  onPasswordChange?: (value: string) => void;
}

export function AccountTypeStep({ onNext }: StepProps) {
  const setAccountType = useOnboardingStore((s) => s.setAccountType);
  const [value, setValue] = useState<AccountType>('individual');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const options: Array<{ value: AccountType; label: string; desc: string }> = [
    {
      value: 'individual',
      label: 'Individual',
      desc: 'Learn on your own with free individual access.',
    },
    {
      value: 'organization',
      label: 'Organization',
      desc: 'Create a workspace and invite your team.',
    },
    {
      value: 'member',
      label: 'Student / Instructor',
      desc: 'You are part of an organization: join with an invitation code.',
    },
  ];

  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDocClick = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const choose = (next: AccountType) => {
    setValue(next);
    setAccountType(next);
    setOpen(false);
  };

  const submit = () => {
    setAccountType(value);
    onNext?.();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="auth-field">
        <label className="auth-label" htmlFor="account-type">
          What defines you best?
        </label>
        <div className="auth-select-wrap" ref={wrapRef}>
          <button
            id="account-type"
            type="button"
            className="auth-select-trigger"
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((state) => !state)}
          >
            <span className="auth-select-trigger__value">{selected.label}</span>
            <Icon name="chevron-down" disclosure size={18} />
          </button>
          <ul
            className="auth-select-menu"
            role="listbox"
            aria-label="What defines you best"
            data-open={open}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              setOpen(false);
              document.getElementById('account-type')?.focus();
            }}
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <li
                  key={option.value}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={open ? 0 : -1}
                  className={`auth-select-option state-layer${isSelected ? ' is-selected' : ''}`}
                  onClick={() => choose(option.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    choose(option.value);
                  }}
                >
                  <span className="auth-select-option__label">{option.label}</span>
                  <span className="auth-select-option__desc">{option.desc}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="auth-select__hint">{selected.desc}</p>
      </div>

      <Button type="button" className="w-full" onClick={submit}>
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
  const setCredentials = useOnboardingStore((s) => s.setCredentials);
  const { initiateOAuth, feedback } = useOAuthLogin();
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
      password: passwordIssues(password)[0] ?? null,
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
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Username"
          placeholder="johndoe"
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
        value={email}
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
          placeholder="At least 8 characters"
          value={password}
          error={errors.password}
          validate={(value) => passwordIssues(value)[0] ?? null}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            onPasswordChange?.(event.target.value);
            setErrors((prev) => clearField(prev, 'password'));
          }}
        />
        <PasswordInput
          label="Confirm password"
          placeholder="Re-enter password"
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

      <Button type="button" className="w-full" onClick={submit}>
        Continue
      </Button>

      <div className="flex flex-col items-center gap-1 -mt-2">
        <p className="text-sm text-muted">Setting up for an organization or school?</p>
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
          Customize workspace
        </Button>
      </div>

      {flow === 'email' ? (
        <>
          <div className="auth-divider" aria-hidden="true">
            <span className="auth-divider__label">or continue with</span>
          </div>
          <div className="flex flex-col gap-3">
            <OAuthButton provider="google" onClick={() => initiateOAuth('google')} />
            <OAuthButton provider="github" onClick={() => initiateOAuth('github')} />
          </div>
        </>
      ) : null}

      {feedback ? (
        <p className="auth-alert" role="status">
          {feedback}
        </p>
      ) : null}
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
    <div className="flex flex-col gap-4">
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
        Workspace URL: app.devopsmentor.io/org/{slug || 'your-organization'}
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

      <Button type="button" className="w-full" onClick={submit}>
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
      setError('Enter the invitation code, or paste the invite link from your email.');
      return;
    }
    setInvitationCode(extracted);
    onNext?.();
  };

  return (
    <div className="flex flex-col gap-4">
      <Input
        label="Invitation code or link"
        placeholder="Paste invite link or enter 72h access code"
        value={code}
        error={error ?? undefined}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setError(null);
          setCode(event.target.value);
        }}
        required
      />
      <p className="auth-account-slug-preview">
        Invitations are valid for 72 hours from issuance and must match your email address.
      </p>

      <Button type="button" className="w-full" onClick={submit}>
        Continue
      </Button>
    </div>
  );
}

export function VerifyEmailStep({ onVerified, password = '', onBack: _onBack }: StepProps) {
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

  const verify = useVerifyEmail();
  const resend = useResendVerification();

  const signup = useMutation<MessageResponse, ApiError, SignupCredentials>({
    mutationFn: (credentials) => authService.signup(credentials),
    onSuccess: () => {
      setInfo(null);
      setExpiresAt(Date.now() + OTP_TTL_SECONDS * 1000);
      setRemaining(OTP_TTL_SECONDS);
    },
    onError: (err) => {
      // Do NOT auto-resend: the error could be 409 (email taken), meaning
      // the user should go back and correct their details instead of receiving
      // OTP codes for an unregistered address.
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

    signup.mutate(payload);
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

  return (
    <div className="flex flex-col gap-4">
      {signup.isPending ? <p className="auth-status">Creating your account...</p> : null}
      {info ? <InlineAlert tone="error">{info}</InlineAlert> : null}
      {!signup.isPending && !signup.isError ? (
        <p className="auth-account-slug-preview">
          We sent a 6-digit code to {email || 'your email'}.
        </p>
      ) : null}
      <OtpInputGroup
        value={code}
        onChange={setCode}
        autoFocus
        disabled={verify.isPending || isExpired}
      />
      {showTimer ? (
        <p className="auth-otp-timer" role="status">
          {`Code expires in ${clock}.`}
        </p>
      ) : null}
      {isExpired ? (
        <p className="auth-otp-timer auth-alert--error" role="alert">
          This code has expired. Request a new one below.
        </p>
      ) : null}
      <Button
        type="button"
        className="w-full"
        status={verify.isPending ? 'loading' : 'idle'}
        statusLabels={{ loading: 'Verifying your email…' }}
        disabled={code.length < 6 || isExpired}
        onClick={submitCode}
      >
        Verify email
      </Button>
      <button
        type="button"
        className="auth-link auth-link--end"
        onClick={resendCode}
        disabled={cooldown > 0 || resend.isPending}
      >
        {cooldown > 0 ? `Code sent. Resend in ${cooldown}s` : 'Resend code'}
      </button>
    </div>
  );
}
