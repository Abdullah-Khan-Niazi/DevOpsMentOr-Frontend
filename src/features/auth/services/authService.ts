import { apiClient } from '@/shared/services';
import type {
  AcceptAdminInvitePayload,
  AdminInvitePreview,
  AdminInvitePayload,
  AdminLoginCredentials,
  ApiToken,
  ApiTokenCreated,
  AuthEnvelope,
  CreateApiTokenPayload,
  Disable2faPayload,
  ForgotPasswordPayload,
  LoginCredentials,
  LoginHistoryEntry,
  LoginHistoryPage,
  LoginResponse,
  MeResponse,
  MessageResponse,
  OAuthCompleteCredentials,
  OAuthPendingProfile,
  PendingAdminInvite,
  ResetPasswordPayload,
  ResendVerificationPayload,
  SignupCredentials,
  TwoFactorSetup,
  Verify2faPayload,
  VerifyEmailPayload,
} from '../types';

/** Login responses carry the access token only; the refresh token is the httpOnly `dm_rt` cookie (C§11.5). */
export type SessionLoginResponse = LoginResponse;

export const authService = {
  async login(credentials: LoginCredentials): Promise<SessionLoginResponse> {
    const { data } = await apiClient.post<SessionLoginResponse>('/auth/login', credentials);
    return data;
  },

  async signup(credentials: SignupCredentials): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/register', credentials);
    return data;
  },

  async verifyEmail(payload: VerifyEmailPayload): Promise<SessionLoginResponse> {
    const { data } = await apiClient.post<SessionLoginResponse>('/auth/verify-email', payload);
    return data;
  },

  async resendVerification(payload: ResendVerificationPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/resend-verification', payload);
    return data;
  },

  async forgotPassword(payload: ForgotPasswordPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/forgot-password', payload);
    return data;
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/reset-password', payload);
    return data;
  },

  async setPassword(payload: {
    currentPassword?: string;
    newPassword: string;
  }): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/set-password', payload);
    return data;
  },

  /** Pending profile for the completion form (backend stored it under `ticket`). */
  async oauthPending(ticket: string): Promise<OAuthPendingProfile> {
    const { data } = await apiClient.get<OAuthPendingProfile | { data: OAuthPendingProfile }>(
      `/auth/oauth/pending/${encodeURIComponent(ticket)}`,
    );
    return 'data' in data ? data.data : data;
  },

  /** Redeems the provider callback ticket with this tab's verifier; same session shape as a login. */
  async oauthSession(payload: { ticket: string; verifier: string }): Promise<SessionLoginResponse> {
    const { data } = await apiClient.post<SessionLoginResponse>('/auth/oauth/session', payload);
    return data;
  },

  async oauthComplete(credentials: OAuthCompleteCredentials): Promise<SessionLoginResponse> {
    const { data } = await apiClient.post<SessionLoginResponse>(
      '/auth/oauth/complete',
      credentials,
    );
    return data;
  },

  async adminLogin(credentials: AdminLoginCredentials): Promise<SessionLoginResponse> {
    const { data } = await apiClient.post<SessionLoginResponse>('/auth/admin/login', credentials);
    return data;
  },

  /** Ends this session. The refresh cookie is sent and cleared by the server (CSRF header set by apiClient). */
  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  /** Ends every session of the caller. */
  async logoutAll(): Promise<void> {
    await apiClient.post('/auth/logout-all');
  },

  async getMe(): Promise<MeResponse['data']> {
    const { data } = await apiClient.get<MeResponse>('/auth/me');
    return data.data;
  },

  async enable2fa(): Promise<TwoFactorSetup> {
    const { data } = await apiClient.post<AuthEnvelope<TwoFactorSetup>>('/auth/2fa/enable');
    return data.data;
  },

  async verify2fa(payload: Verify2faPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/2fa/verify', payload);
    return data;
  },

  async disable2fa(payload: Disable2faPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/2fa/disable', payload);
    return data;
  },

  async listAdminInvites(): Promise<PendingAdminInvite[]> {
    const { data } = await apiClient.get<AuthEnvelope<PendingAdminInvite[]>>('/auth/admin/invites');
    return data.data;
  },

  async sendAdminInvite(payload: AdminInvitePayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/admin/invite', payload);
    return data;
  },

  async revokeAdminInvite(inviteId: string): Promise<void> {
    await apiClient.patch(`/auth/admin/invite/${inviteId}/revoke`);
  },

  /** Public check of an admin invitation token (who it is for, whether it is still usable). */
  async previewAdminInvite(token: string): Promise<AdminInvitePreview> {
    const { data } = await apiClient.get<AuthEnvelope<AdminInvitePreview>>(
      '/auth/admin/accept-invite',
      { params: { token } },
    );
    return data.data;
  },

  async acceptAdminInvite(payload: AcceptAdminInvitePayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/admin/accept-invite', payload);
    return data;
  },

  async listApiTokens(): Promise<ApiToken[]> {
    const { data } = await apiClient.get<AuthEnvelope<ApiToken[]>>('/auth/api-tokens');
    return data.data;
  },

  async createApiToken(payload: CreateApiTokenPayload): Promise<ApiTokenCreated> {
    const { data } = await apiClient.post<AuthEnvelope<ApiTokenCreated>>(
      '/auth/api-tokens',
      payload,
    );
    return data.data;
  },

  async revokeApiToken(tokenId: number): Promise<void> {
    await apiClient.delete(`/auth/api-tokens/${tokenId}`);
  },

  async getLoginHistory(): Promise<LoginHistoryEntry[]> {
    const { data } = await apiClient.get<AuthEnvelope<LoginHistoryEntry[]>>('/auth/login-history');
    return data.data;
  },

  async getLoginHistoryPage(page: number, pageSize = 20): Promise<LoginHistoryPage> {
    const { data } = await apiClient.get<AuthEnvelope<LoginHistoryPage>>('/auth/login-history', {
      params: { page, pageSize },
    });
    return data.data;
  },
};

export type AuthService = typeof authService;
