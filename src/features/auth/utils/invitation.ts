import { ROUTES } from '@/shared/constants';
import type { InviteKind } from '@/features/org/types';

export type ParsedJoinInput =
  | { kind: 'code'; code: string }
  | { kind: 'invite'; pathname: string; token: string }
  | { kind: 'invalid'; error: string };

const CLASS_CODE_PATTERN = /^[A-Z0-9]{6,12}$/;

/**
 * Auto-identifies and extracts an invitation token from either:
 * - A raw token string (UUID or custom slug, e.g. 'test-invite-token-cs401')
 * - A full invitation URL (e.g. 'http://localhost:5173/enroll/accept?token=...')
 * - A URL containing ?code=... or ?invite=...
 * - A path parameter like /enroll/accept/some-token
 */
export function extractInvitationToken(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  // Check if the input is a URL or has query parameters
  if (trimmed.includes('?') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const url =
        trimmed.startsWith('http://') || trimmed.startsWith('https://')
          ? new URL(trimmed)
          : new URL(trimmed, 'https://gateway.local');
      const param =
        url.searchParams.get('token') ||
        url.searchParams.get('code') ||
        url.searchParams.get('invite');
      if (param) return param.trim();
    } catch {
      // fallback regex
    }

    const match = trimmed.match(/[?&](?:token|code|invite)=([^&#\s]+)/i);
    if (match && match[1]) {
      return decodeURIComponent(match[1]).trim();
    }
  }

  // Check for path like /enroll/accept/some-token
  const pathMatch = trimmed.match(/\/enroll\/accept\/([^/?#\s]+)/i);
  if (pathMatch && pathMatch[1]) {
    return decodeURIComponent(pathMatch[1]).trim();
  }

  return trimmed;
}

/**
 * Unified join parser shared by WorkspaceSwitcher and the Enrollment Gateway:
 * accepts a 6-12 char class join code, a full/relative invite URL, or a raw invite token.
 */
export function parseJoinInput(raw: string): ParsedJoinInput {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { kind: 'invalid', error: 'Enter a class code or invitation link.' };
  }

  const looksLikeUrl =
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.includes('?');

  if (looksLikeUrl) {
    let url: URL;
    const baseOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://gateway.local';
    try {
      url = new URL(trimmed, baseOrigin);
    } catch {
      return { kind: 'invalid', error: 'Enter a valid invitation link or class code.' };
    }

    if (
      (trimmed.startsWith('http://') || trimmed.startsWith('https://')) &&
      typeof window !== 'undefined' &&
      window.location?.origin &&
      url.origin !== window.location.origin
    ) {
      return { kind: 'invalid', error: 'This link does not belong to this site.' };
    }

    const queryCode = url.searchParams.get('classCode')?.trim() ?? '';
    if (queryCode && CLASS_CODE_PATTERN.test(queryCode.toUpperCase())) {
      return { kind: 'code', code: queryCode.toUpperCase() };
    }

    const isOrgAdmin = url.pathname.startsWith(ROUTES.ORG_ADMIN_ACCEPT);
    const isEnroll = url.pathname.startsWith(ROUTES.ENROLL_ACCEPT);
    if (!isOrgAdmin && !isEnroll) {
      return {
        kind: 'invalid',
        error: 'This is not a valid class or organization invitation link.',
      };
    }

    const token = extractInvitationToken(trimmed);
    if (!token || token === trimmed) {
      return { kind: 'invalid', error: 'This invitation link is missing its token.' };
    }

    return {
      kind: 'invite',
      pathname: isOrgAdmin ? ROUTES.ORG_ADMIN_ACCEPT : ROUTES.ENROLL_ACCEPT,
      token,
    };
  }

  if (CLASS_CODE_PATTERN.test(trimmed.toUpperCase())) {
    return { kind: 'code', code: trimmed.toUpperCase() };
  }

  return { kind: 'invite', pathname: ROUTES.ENROLL_ACCEPT, token: trimmed };
}

export interface InviteFailureCopy {
  /** Short heading for the state. */
  title: string;
  /** What happened and what to do next. */
  message: string;
  /** True when trying again can succeed without anyone else acting. */
  retryable: boolean;
}

/** Strips the `CODE:` prefix the API puts in front of invitation errors. */
function stripCode(message: string): string {
  return message.replace(/^[A-Z][A-Z_]{3,}:\s*/, '').trim();
}

/**
 * Turns an invitation preview / accept / register failure into copy that says what to do next.
 * The API carries the machine code inside the message (`INVITE_EXPIRED: ...`) or the status code.
 */
export function describeInviteFailure(error: unknown, inviter?: string | null): InviteFailureCopy {
  const raw =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message ?? '')
      : '';
  const status =
    error && typeof error === 'object' && 'statusCode' in error
      ? ((error as { statusCode?: number | null }).statusCode ?? null)
      : null;
  const kind =
    error && typeof error === 'object' && 'kind' in error
      ? String((error as { kind?: unknown }).kind)
      : '';
  const asker = inviter ? inviter : 'the person who invited you';

  if (kind === 'network' || kind === 'timeout') {
    return {
      title: 'No connection',
      message: 'We could not reach the server. Check your connection and try again.',
      retryable: true,
    };
  }
  if (status === 429 || /RATE_LIMITED|too many/i.test(raw)) {
    return {
      title: 'Too many attempts',
      message: 'Wait a minute, then try again.',
      retryable: true,
    };
  }
  if (/INVITE_EXPIRED|expired/i.test(raw)) {
    return {
      title: 'This invitation expired',
      message: `Invitations stop working after their expiry date. Ask ${asker} to send a new one.`,
      retryable: false,
    };
  }
  if (/INVITE_REVOKED|withdrawn/i.test(raw)) {
    return {
      title: 'This invitation was withdrawn',
      message: `The sender cancelled it. Ask ${asker} if you still need access.`,
      retryable: false,
    };
  }
  if (/INVITE_ALREADY_USED|already been used|already used/i.test(raw)) {
    return {
      title: 'This invitation was already used',
      message: 'If you accepted it yourself, sign in with the invited email to continue.',
      retryable: false,
    };
  }
  if (/ALREADY_MEMBER|already a member|already an admin|already a professor/i.test(raw)) {
    return {
      title: 'You are already a member',
      message:
        'This account already belongs to that organization, so there is nothing left to accept.',
      retryable: false,
    };
  }
  if (/STAFF_ROLE_CONFLICT/i.test(raw)) {
    return {
      title: 'This account cannot join as a student',
      message: stripCode(raw),
      retryable: false,
    };
  }
  if (/CLASS_FULL/i.test(raw)) {
    return {
      title: 'This class is full',
      message: `${stripCode(raw)} Ask ${asker} to make room.`,
      retryable: false,
    };
  }
  if (status === 403 || /different email/i.test(raw)) {
    return {
      title: 'Wrong account',
      message:
        'This invitation was sent to a different email address. Sign in with the invited address to accept it.',
      retryable: false,
    };
  }
  if (status === 404 || /not found|INVALID_INVITATION|invalid/i.test(raw)) {
    return {
      title: 'We could not find this invitation',
      message: `The link may be incomplete or the invitation no longer exists. Ask ${asker} to send it again.`,
      retryable: false,
    };
  }
  return {
    title: 'The invitation did not go through',
    message: stripCode(raw) || 'Something went wrong. Try again in a moment.',
    retryable: status === null || status >= 500,
  };
}

/** Where each kind of invitation lands once accepted (role dashboards, never a stale default). */
export function inviteLandingRoute(kind: InviteKind, classId?: number): string {
  switch (kind) {
    case 'org_admin':
      return ROUTES.ORG_DASHBOARD;
    case 'professor':
      return ROUTES.PROFESSOR_DASHBOARD;
    case 'class':
    case 'org_student':
      return classId ? `${ROUTES.STUDENT_MY_CLASS}?classId=${classId}` : ROUTES.STUDENT_MY_CLASS;
    default:
      return ROUTES.DASHBOARD;
  }
}

/** Short role wording for copy: "a student", "a professor"... */
export function inviteRoleLabel(kind: InviteKind): string {
  switch (kind) {
    case 'org_admin':
      return 'an organization administrator';
    case 'professor':
      return 'a professor';
    case 'class':
    case 'org_student':
      return 'a student';
    default:
      return 'a learner';
  }
}
