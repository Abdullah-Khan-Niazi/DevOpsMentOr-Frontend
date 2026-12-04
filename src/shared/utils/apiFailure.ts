import type { ApiError } from '@/shared/types';

/**
 * Precise reason for a failed sign-in, shown once above the submit button. Names what failed and
 * what to do next. Always returns a message.
 */
export function describeAuthFailure(error: ApiError, action: string): string {
  if (error.kind === 'network' || error.kind === 'timeout') {
    return `Couldn't reach the server to ${action}. Check your connection and try again.`;
  }
  if (error.code === 'RATE_LIMITED' || error.statusCode === 429) {
    const wait = error.retryAfterSeconds;
    return wait
      ? `Too many attempts. Wait ${wait} seconds, then try to ${action} again.`
      : `Too many attempts. Wait a minute, then try to ${action} again.`;
  }
  switch (error.message) {
    case 'INCORRECT_PASSWORD':
      return 'The password is incorrect. Check it, including capital letters, and try again.';
    case 'USER_NOT_FOUND':
    case 'INVALID_CREDENTIALS':
      return 'No account matches this email and password. Check both, or sign up for a new account.';
    case 'ACCOUNT_BANNED':
      return 'This account is suspended. Contact support to get it reviewed.';
    case 'ACCOUNT_INACTIVE':
      return 'This account is inactive. Contact support to reactivate it.';
    case 'ACCOUNT_NOT_VERIFIED':
      return 'Verify your email address before you sign in. Enter the code we sent you.';
    default:
      if (error.message && error.message !== 'Request failed') {
        return `Couldn't ${action}: ${error.message}`;
      }
      return `Couldn't ${action} (server error${error.statusCode ? ` ${error.statusCode}` : ''}). Try again in a moment.`;
  }
}

/**
 * Normalizes a rejected value to ApiError (never re-parses an axios error: use `toApiError` from services for that). apiClient already rejects with ApiError; a plain Error
 * (or an unknown throw) becomes an http-kind ApiError that keeps its message.
 */
export function asApiError(error: unknown): ApiError {
  if (error && typeof error === 'object' && 'kind' in error && 'message' in error) {
    return error as ApiError;
  }
  const message = error instanceof Error && error.message ? error.message : 'Request failed';
  return { kind: 'http', message, code: null, errors: [], retryAfterSeconds: null };
}
