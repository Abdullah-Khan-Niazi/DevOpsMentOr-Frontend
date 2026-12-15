import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Button, InlineAlert, Input, LoadingState, toast } from '@/shared/components';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import type { AuthInvitation } from '@/features/auth/components/AuthContextPanel';
import { QUERY_KEYS, ROUTES } from '@/shared/constants';
import { getErrorMessage } from '@/shared/services';
import { authService } from '@/features/auth/services';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useAuthReady } from '@/features/auth/hooks/useAuthBootstrap';
import { refreshAuthSession } from '@/features/auth/utils/refreshAuthSession';
import {
  describeInviteFailure,
  extractInvitationToken,
  inviteLandingRoute,
  inviteRoleLabel,
  parseJoinInput,
} from '@/features/auth/utils/invitation';
import type { EnrollmentAcceptedDto, InvitePreviewDto } from '@/features/org/types';
import { enrollmentService } from '../services';
import { useValidateInvitation } from '../hooks';

const TOKEN_STORAGE_KEY = 'sd.invite.token';
/** How long the welcome state stays up before the role dashboard opens by itself. */
const WELCOME_REDIRECT_MS = 2600;

function readStoredToken(): string {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function storeToken(token: string): void {
  try {
    if (token) window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode); the in-memory token still works.
  }
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** What the invitation is for, in the invitee's words. */
function inviteTarget(invite: Pick<InvitePreviewDto, 'kind' | 'className' | 'organizationName'>) {
  const org = invite.organizationName || 'DevOpsMentor';
  if (invite.kind === 'class' && invite.className) return invite.className;
  return org;
}

/** The invitation's facts. Wide screens show them here, over the stars; narrow screens hide that panel, so the page shows them (InviteFacts). */
function panelInvitation(invite: InvitePreviewDto | undefined): AuthInvitation | undefined {
  if (!invite) return undefined;
  const sender = invite.inviterName || 'Someone';
  const rows: Array<[string, string]> = [
    ['Invited email', invite.inviteeEmail],
    ['Role', capitalize(inviteRoleLabel(invite.kind).replace(/^an? /, ''))],
  ];
  if (invite.organizationName) rows.push(['Organization', invite.organizationName]);
  if (invite.kind === 'class' && invite.className) rows.push(['Class', invite.className]);
  const when = formatWhen(invite.expiresAt);
  if (when && invite.status === 'pending') rows.push(['Expires', when]);
  return { headline: `${sender} invited you to ${inviteTarget(invite)}`, rows };
}

function InviteFacts({ invite }: { invite: InvitePreviewDto }) {
  const rows: Array<[string, string]> = [
    ['Invited email', invite.inviteeEmail],
    ['Role', capitalize(inviteRoleLabel(invite.kind).replace(/^an? /, ''))],
  ];
  if (invite.organizationName) rows.push(['Organization', invite.organizationName]);
  if (invite.kind === 'class' && invite.className) rows.push(['Class', invite.className]);
  if (invite.inviterName) rows.push(['Invited by', invite.inviterName]);
  const when = formatWhen(invite.expiresAt);
  if (when && invite.status === 'pending') rows.push(['Expires', when]);

  return (
    <dl className="stagger grid gap-2 text-sm md:hidden">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{label}</dt>
          <dd className="ugc tnum min-w-0 text-right font-medium text-card-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * F3 contract §09 SCR-F3-08: the one landing page for every invitation link (class student,
 * professor, organization admin, platform-invited member). Optional auth: it explains the offer
 * first, then routes the visitor to sign in, register with the invited address, or accept.
 */
export function EnrollAcceptPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawParam =
    searchParams.get('token') || searchParams.get('code') || searchParams.get('invite') || '';

  // The token is held in component state (and tab storage, so a reload keeps working) and
  // removed from the address bar, so it never lingers in browser history or on screen.
  const [token, setToken] = useState(() => extractInvitationToken(rawParam) || readStoredToken());
  const [seenParam, setSeenParam] = useState(rawParam);
  if (seenParam !== rawParam) {
    setSeenParam(rawParam);
    if (rawParam) {
      setToken(extractInvitationToken(rawParam));
    }
  }
  useEffect(() => {
    if (rawParam) {
      storeToken(extractInvitationToken(rawParam));
      setSearchParams({}, { replace: true });
    }
  }, [rawParam, setSearchParams]);

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const clearSession = useAuthStore((state) => state.clearSession);

  const [inputCode, setInputCode] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [isJoiningCode, setIsJoiningCode] = useState(false);

  const busyRef = useRef(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<unknown>(null);
  const [result, setResult] = useState<{ data: EnrollmentAcceptedDto; refreshed: boolean } | null>(
    null,
  );
  const [isSwitching, setIsSwitching] = useState(false);

  const authReady = useAuthReady();
  const preview = useValidateInvitation(token);
  const invite = preview.data;

  const acceptUrl = `${ROUTES.ENROLL_ACCEPT}?token=${encodeURIComponent(token)}`;
  const loginUrl = `${ROUTES.LOGIN}?redirect=${encodeURIComponent(acceptUrl)}`;

  const refreshWorkspaceData = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.me });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.enrollment.myClasses });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.enrollment.myClass() });
    void queryClient.invalidateQueries({ queryKey: ['org'] });
    void queryClient.invalidateQueries({ queryKey: ['student'] });
    void queryClient.invalidateQueries({ queryKey: ['progress', 'orgs'] });
    void queryClient.invalidateQueries({ queryKey: ['leaderboard', 'org'] });
  }, [queryClient]);

  const resetToken = () => {
    storeToken('');
    setInputCode('');
    setInputError(null);
    setAcceptError(null);
    setToken('');
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseJoinInput(inputCode);
    if (parsed.kind === 'invalid') {
      setInputError(parsed.error);
      return;
    }

    setInputError(null);
    if (parsed.kind === 'code') {
      if (!isAuthenticated) {
        navigate(
          `${ROUTES.LOGIN}?redirect=${encodeURIComponent(`${ROUTES.ENROLL_ACCEPT}?code=${encodeURIComponent(parsed.code)}`)}`,
        );
        return;
      }
      setIsJoiningCode(true);
      try {
        const joined = await enrollmentService.joinWithCode(parsed.code);
        await refreshAuthSession();
        refreshWorkspaceData();
        toast.success(
          joined.alreadyEnrolled
            ? `Already enrolled in ${joined.className}.`
            : `Joined ${joined.className}.`,
        );
        navigate(`${ROUTES.STUDENT_MY_CLASS}?classId=${joined.classId}`);
      } catch (err) {
        setInputError(getErrorMessage(err, 'Unable to join with this class code.'));
      } finally {
        setIsJoiningCode(false);
      }
      return;
    }

    // Every kind of invitation is now resolved by this page.
    storeToken(parsed.token);
    setToken(parsed.token);
  };

  const handleAccept = async () => {
    if (busyRef.current) return; // double click / double Enter
    busyRef.current = true;
    setIsAccepting(true);
    setAcceptError(null);
    try {
      const data = await enrollmentService.accept(token);
      // Roles and the org scope live in the JWT: rotate it before entering the new workspace.
      const refreshed = await refreshAuthSession();
      refreshWorkspaceData();
      storeToken('');
      setResult({ data, refreshed });
    } catch (err) {
      setAcceptError(err);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.enrollment.validate(token) });
    } finally {
      busyRef.current = false;
      setIsAccepting(false);
    }
  };

  const handleSwitchAccount = async () => {
    setIsSwitching(true);
    try {
      await authService.logout();
    } catch {
      // The session always ends locally, even when the server call fails.
    }
    clearSession();
    queryClient.clear();
    navigate(loginUrl, { replace: true });
  };

  // Welcome state: open the role's dashboard on its own, with the button as the manual path.
  const landing = result ? inviteLandingRoute(result.data.kind, result.data.classId) : null;
  useEffect(() => {
    if (!landing || !result?.refreshed) return;
    const timer = window.setTimeout(
      () => navigate(landing, { replace: true }),
      WELCOME_REDIRECT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [landing, result?.refreshed, navigate]);

  // ─── No token: the gateway where a pasted link or class code is entered ─────────────────────
  if (!token) {
    return (
      <AuthLayout
        title="Join with an invitation"
        scene="invitation"
        invitation={panelInvitation(invite)}
      >
        <form onSubmit={handleManualSubmit} className="flex flex-col gap-4" noValidate>
          <Input
            label="Invitation link or class code"
            placeholder="Paste the link from your email, or a class code"
            hint="The invitation email has a button; its link works here too."
            value={inputCode}
            error={inputError ?? undefined}
            autoFocus
            autoComplete="off"
            onChange={(e) => {
              setInputError(null);
              setInputCode(e.target.value);
            }}
          />
          <Button
            type="submit"
            className="w-full"
            status={isJoiningCode ? 'loading' : 'idle'}
            statusLabels={{ loading: 'Joining…' }}
          >
            Continue
          </Button>
          <div className="flex flex-col items-center gap-1 text-center">
            <p className="text-sm text-muted">No invitation?</p>
            <Button
              variant="ghost"
              size="sm"
              href={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.SIGNUP}
            >
              {isAuthenticated ? 'Go to your dashboard' : 'Create an individual account'}
            </Button>
          </div>
        </form>
      </AuthLayout>
    );
  }

  if (preview.isLoading || !authReady) {
    return (
      <AuthLayout
        title="Checking your invitation"
        scene="invitation"
        invitation={panelInvitation(invite)}
      >
        <div aria-busy="true">
          <LoadingState label="Checking your invitation" />
        </div>
      </AuthLayout>
    );
  }

  // ─── The link itself is unusable (garbage, deleted, server trouble) ────────────────────────
  if (preview.isError || !invite) {
    const failure = describeInviteFailure(preview.error);
    return (
      <AuthLayout title={failure.title} scene="invitation" invitation={panelInvitation(invite)}>
        <div className="flex flex-col gap-4">
          <InlineAlert tone="error">{failure.message}</InlineAlert>
          {failure.retryable ? (
            <Button className="w-full" onClick={() => void preview.refetch()}>
              Try again
            </Button>
          ) : null}
          <Button
            variant={failure.retryable ? 'secondary' : 'primary'}
            className="w-full"
            onClick={resetToken}
            autoFocus={!failure.retryable}
          >
            Enter a different link or code
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            href={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.HOME}
          >
            {isAuthenticated ? 'Go to your dashboard' : 'Back to home'}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  const target = inviteTarget(invite);
  const sender = invite.inviterName || 'the person who invited you';
  const emailsMatch =
    isAuthenticated &&
    Boolean(user?.email) &&
    user!.email.trim().toLowerCase() === invite.inviteeEmail.trim().toLowerCase();

  // ─── Accepted just now: welcome, then the role's own dashboard ─────────────────────────────
  if (result && landing) {
    const { data } = result;
    const where =
      data.kind === 'class' && data.className
        ? `${data.className}${data.organizationName ? ` at ${data.organizationName}` : ''}`
        : data.organizationName || 'DevOpsMentor';
    return (
      <AuthLayout title="You're in" subtitle={`Welcome to ${where}.`} scene="finish">
        <div className="flex flex-col gap-4" role="status">
          <p className="text-sm text-card-foreground">
            You joined as {inviteRoleLabel(data.kind)}.{' '}
            {result.refreshed
              ? 'Taking you to your workspace…'
              : 'Sign in again to open your new workspace.'}
          </p>
          {result.refreshed ? null : (
            <InlineAlert tone="warning">
              Your session could not be refreshed, so the new access is not active yet.
            </InlineAlert>
          )}
          <Button
            className="w-full"
            autoFocus
            href={
              result.refreshed ? landing : `${ROUTES.LOGIN}?redirect=${encodeURIComponent(landing)}`
            }
          >
            {result.refreshed ? 'Open my workspace' : 'Sign in again'}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  // ─── Pending / expired / revoked / already used ────────────────────────────────────────────
  if (invite.status === 'expired') {
    return (
      <AuthLayout
        title="This invitation expired"
        scene="invitation"
        invitation={panelInvitation(invite)}
      >
        <div className="flex flex-col gap-4">
          <InlineAlert tone="warning">
            The invitation to {target} expired on {formatWhen(invite.expiresAt)}. Ask {sender} to
            send a new one to {invite.inviteeEmail}.
          </InlineAlert>
          <InviteFacts invite={invite} />
          <Button className="w-full" onClick={resetToken} autoFocus>
            Use a different link or code
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            href={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN}
          >
            {isAuthenticated ? 'Go to your dashboard' : 'Sign in'}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (invite.status === 'revoked') {
    return (
      <AuthLayout
        title="This invitation was withdrawn"
        scene="invitation"
        invitation={panelInvitation(invite)}
      >
        <div className="flex flex-col gap-4">
          <InlineAlert tone="warning">
            {sender === 'the person who invited you' ? 'The sender' : sender} cancelled the
            invitation to {target}. If you still need access, ask them to invite you again.
          </InlineAlert>
          <Button className="w-full" onClick={resetToken} autoFocus>
            Use a different link or code
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            href={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN}
          >
            {isAuthenticated ? 'Go to your dashboard' : 'Sign in'}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (invite.status === 'accepted') {
    const landingRoute = inviteLandingRoute(invite.kind);
    return (
      <AuthLayout
        title="This invitation was already used"
        scene="invitation"
        invitation={panelInvitation(invite)}
      >
        <div className="flex flex-col gap-4">
          {emailsMatch ? (
            <InlineAlert tone="success">
              You already joined {target} with this account. Nothing more to accept.
            </InlineAlert>
          ) : (
            <InlineAlert tone="info">
              {invite.inviteeEmail} already accepted the invitation to {target}.{' '}
              {isAuthenticated
                ? `You are signed in as ${user?.email ?? 'another account'}.`
                : 'Sign in with that address to continue.'}
            </InlineAlert>
          )}
          <Button
            className="w-full"
            autoFocus
            href={emailsMatch ? landingRoute : isAuthenticated ? ROUTES.DASHBOARD : loginUrl}
          >
            {emailsMatch
              ? 'Open my workspace'
              : isAuthenticated
                ? 'Go to your dashboard'
                : 'Sign in'}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  // status === 'pending'
  const heading =
    invite.kind === 'professor'
      ? `Teach at ${target}`
      : invite.kind === 'org_admin'
        ? `Administer ${target}`
        : `Join ${target}`;
  const subtitle = `${invite.inviterName ?? 'Someone'} invited you as ${inviteRoleLabel(invite.kind)}.`;

  const acceptFailure = acceptError ? describeInviteFailure(acceptError, invite.inviterName) : null;
  const alreadyMember = acceptFailure?.title === 'You are already a member';

  return (
    <AuthLayout
      title={heading}
      subtitle={subtitle}
      scene="invitation"
      invitation={panelInvitation(invite)}
    >
      <div className="flex flex-col gap-4">
        <InviteFacts invite={invite} />

        {!isAuthenticated ? (
          <>
            <p className="text-sm text-muted">
              {invite.accountExists
                ? `An account already exists for ${invite.inviteeEmail}. Sign in with it to accept.`
                : `Create your account with ${invite.inviteeEmail} to accept. It takes about a minute.`}
            </p>
            <div className="flex flex-col gap-2">
              {invite.accountExists ? (
                <>
                  <Button className="w-full" href={loginUrl} autoFocus>
                    Sign in to accept
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    className="w-full"
                    autoFocus
                    href={`${ROUTES.SIGNUP}?token=${encodeURIComponent(token)}&email=${encodeURIComponent(invite.inviteeEmail)}`}
                  >
                    Create account and accept
                  </Button>
                  <Button variant="ghost" className="w-full" href={loginUrl}>
                    I already have an account
                  </Button>
                </>
              )}
            </div>
          </>
        ) : !emailsMatch ? (
          <>
            <InlineAlert tone="warning" title="This invitation is for a different account">
              It was sent to {invite.inviteeEmail}, but you are signed in as {user?.email}. Sign out
              and continue with the invited address to accept it.
            </InlineAlert>
            <div className="flex flex-col gap-2">
              <Button
                className="w-full"
                autoFocus
                onClick={() => void handleSwitchAccount()}
                status={isSwitching ? 'loading' : 'idle'}
                statusLabels={{ loading: 'Signing out…' }}
              >
                Sign out and continue
              </Button>
              <Button variant="ghost" className="w-full" href={ROUTES.DASHBOARD}>
                Stay signed in and go back
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            {acceptFailure ? (
              <InlineAlert tone="error" title={acceptFailure.title}>
                {acceptFailure.message}
              </InlineAlert>
            ) : null}
            {alreadyMember ? (
              <Button className="w-full" autoFocus href={inviteLandingRoute(invite.kind)}>
                Open my workspace
              </Button>
            ) : (
              <Button
                className="w-full"
                autoFocus
                onClick={() => void handleAccept()}
                status={isAccepting ? 'loading' : 'idle'}
                statusLabels={{ loading: 'Accepting…' }}
                disabled={Boolean(acceptFailure && !acceptFailure.retryable)}
              >
                {acceptFailure?.retryable ? 'Try again' : 'Accept invitation'}
              </Button>
            )}
          </div>
        )}

        <div className="text-center">
          <Button variant="ghost" size="sm" onClick={resetToken}>
            Use a different link or code
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
}

export default EnrollAcceptPage;
