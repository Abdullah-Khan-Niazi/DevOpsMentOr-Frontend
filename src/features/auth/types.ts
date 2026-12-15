import type { ApiError, ApiResponse } from '@/shared/types';

/* ─── Backend DTO mirrors (F1 auth surfaces) ─────────────────────────────── */

export interface AuthUser {
  userId: number;
  username: string;
  email: string;
  fullName: string | null;
  status: string;
  isVerified: boolean;
  twoFactorEnabled?: boolean;
  hasPassword?: boolean;
  roles: string[];
  permissions?: string[];
}

export interface AuthTokens {
  accessToken: string;
  expiresInSeconds: number;
}

export interface AuthEnvelope<T> extends ApiResponse<T> {
  success: boolean;
  message: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data: {
    user: AuthUser;
    tokens: AuthTokens;
  };
}

export interface MeResponse {
  success: boolean;
  message: string;
  data: {
    userId: number;
    username: string;
    email: string;
    fullName: string | null;
    status: string;
    isVerified: boolean;
    twoFactorEnabled: boolean;
    hasPassword?: boolean;
    roles: string[];
    permissions: string[];
  };
}

export interface MessageData {
  message: string;
}

export interface MessageResponse {
  success: boolean;
  message: string;
  data: MessageData;
}

/* ─── Credentials ────────────────────────────────────────────────────────── */

export interface LoginCredentials {
  email: string;
  password: string;
  totpCode?: string;
}

export type AdminLoginCredentials = LoginCredentials;

export type AccountType = 'individual' | 'organization' | 'member';

export interface OrganizationInput {
  name: string;
  slug: string;
  description?: string;
  website?: string;
  industry?: string;
  billingEmail?: string;
}

export interface SignupCredentials {
  username: string;
  email: string;
  password: string;
  fullName: string;
  accountType: AccountType;
  organization?: OrganizationInput;
  invitationCode?: string;
  countryCode?: string;
}

export interface VerifyEmailPayload {
  email: string;
  code: string;
}

export interface ResendVerificationPayload {
  email: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  email: string;
  code: string;
  newPassword: string;
}

/* ─── Two-factor ─────────────────────────────────────────────────────────── */

export interface TwoFactorSetup {
  secret: string;
  otpAuthUri: string;
}

export interface Verify2faPayload {
  code: string;
}

export interface Disable2faPayload {
  code: string;
  password: string;
}

/* ─── OAuth ──────────────────────────────────────────────────────────────── */

export type OAuthProvider = 'google' | 'github';

export type OAuthIntent = 'login' | 'signup';

/** Error codes the backend puts on `/auth/complete?status=error&code=`. */
export type OAuthErrorCode =
  'access_denied' | 'state_mismatch' | 'email_unverified' | 'account_conflict' | 'provider_error';

/** Profile the provider returned for a new identity, read by ticket. */
export interface OAuthPendingProfile {
  email: string;
  name: string;
  avatarUrl?: string | null;
  provider: OAuthProvider;
}

interface BaseOAuthComplete {
  ticket: string;
  username?: string;
  fullName?: string;
}

export type OAuthCompleteCredentials =
  | (BaseOAuthComplete & { accountType: 'individual' })
  | (BaseOAuthComplete & { accountType: 'organization'; organization: OrganizationInput })
  | (BaseOAuthComplete & { accountType: 'member'; invitationCode: string });

/* ─── Admin invitations ──────────────────────────────────────────────────── */

export interface AdminInvitePayload {
  email: string;
  fullName: string;
}

export interface AcceptAdminInvitePayload {
  token: string;
  email: string;
  password: string;
  fullName: string;
  username: string;
}

export interface AdminInvitePreview {
  email: string;
  fullName: string;
  expiresAt: string;
  accountExists: boolean;
}

export interface PendingAdminInvite {
  id: string;
  email: string;
  fullName: string;
  expiresAt: string;
}

/* ─── API tokens ─────────────────────────────────────────────────────────── */

export interface CreateApiTokenPayload {
  tokenName: string;
  expiresInDays?: number;
}

export interface ApiToken {
  tokenId: number;
  tokenName: string;
  createdAt: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
}

export interface ApiTokenCreated extends ApiToken {
  rawToken: string;
}

/* ─── Login history ──────────────────────────────────────────────────────── */

export interface LoginHistoryEntry {
  loginId: number;
  createdAt: string;
  loginType: 'email' | 'google' | 'github';
  isSuccessful: boolean;
  failureReason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}

/** One page of `GET /auth/login-history?page=…`. */
export interface LoginHistoryPage {
  data: LoginHistoryEntry[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/* ─── Store ──────────────────────────────────────────────────────────────── */

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  setSession: (payload: LoginResponse) => void;
  setTokens: (tokens: AuthTokens) => void;
  setUser: (user: AuthUser) => void;
  clearSession: () => void;
}

export type { ApiError };
