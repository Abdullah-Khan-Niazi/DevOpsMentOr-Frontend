import { apiClient } from '@/shared/services';
import type {
  MyOrgDto,
  OrgAnalyticsDto,
  OrgUserDetailDto,
  OrgUserDto,
  OrgUserListParams,
  OrgUserPageDto,
  ProfessorDto,
} from '../types';

function unwrap<T>(envelope: { data: T }): T {
  return envelope.data;
}

export interface CreateOrgPayload {
  name: string;
  slug: string;
  description?: string | null;
  website?: string | null;
  industry?: string | null;
  billingEmail?: string | null;
}

export interface UpdateMyOrgPayload {
  name?: string;
  description?: string | null;
  website?: string | null;
  industry?: string | null;
  billingEmail?: string | null;
}

export interface InviteProfessorPayload {
  email: string;
  /** Classes the professor is assigned to automatically once they accept. */
  classIds?: number[];
}

export interface ProfessorInviteResult {
  inviteeEmail?: string;
  /** False when the invitation exists but its email could not be delivered. */
  emailDelivered?: boolean;
}

/** Contract §07 ORG-06..ORG-10 org workspace + enrollment endpoints. */
export const orgService = {
  /** Create a new organization */
  async createOrg(
    payload: CreateOrgPayload,
  ): Promise<{ organizationId: number; name: string; slug: string }> {
    const { data } = await apiClient.post<{
      data: { organizationId: number; name: string; slug: string };
    }>('/org', payload);
    return unwrap(data);
  },

  /** ORG-06 */
  async getMyOrg(): Promise<MyOrgDto> {
    const { data } = await apiClient.get<{ data: MyOrgDto }>('/org/me');
    return unwrap(data);
  },

  /** Multi-org: every active membership for the signed-in user. */
  async listMyMemberships(): Promise<
    Array<{
      organizationId: number;
      organizationName: string;
      organizationSlug: string;
      role: 'org_admin' | 'professor' | 'org_student';
      isPrimary: boolean;
      joinedAt: string;
    }>
  > {
    const { data } = await apiClient.get<{
      data: Array<{
        organizationId: number;
        organizationName: string;
        organizationSlug: string;
        role: 'org_admin' | 'professor' | 'org_student';
        isPrimary: boolean;
        joinedAt: string;
      }>;
    }>('/org/my-memberships');
    return unwrap(data);
  },

  /** Multi-org: make one of the memberships the active organization. */
  async switchOrg(organizationId: number): Promise<{
    organizationId: number;
    organizationName: string;
    role: 'org_admin' | 'professor' | 'org_student';
    switched: true;
  }> {
    const { data } = await apiClient.post<{
      data: {
        organizationId: number;
        organizationName: string;
        role: 'org_admin' | 'professor' | 'org_student';
        switched: true;
      };
    }>('/org/switch', { organizationId });
    return unwrap(data);
  },

  /** Org dashboard settings update (contract update-org). */
  async updateMyOrg(payload: UpdateMyOrgPayload): Promise<MyOrgDto> {
    const { data } = await apiClient.patch<{ data: MyOrgDto }>('/org/me', payload);
    return unwrap(data);
  },

  /** ORG-07 email-domain restriction. */
  async setEmailDomain(emailDomain: string | null): Promise<{ domain: string | null }> {
    const { data } = await apiClient.patch<{ data: { domain: string | null } }>(
      '/org/settings/email-domain',
      { domain: emailDomain },
    );
    return unwrap(data);
  },

  /** ORG-10 */
  async listProfessors(): Promise<ProfessorDto[]> {
    const { data } = await apiClient.get<{ data: ProfessorDto[] }>('/org/professors');
    return unwrap(data);
  },

  /** ORG-09 invite professor. */
  async inviteProfessor(payload: InviteProfessorPayload): Promise<ProfessorInviteResult> {
    const { data } = await apiClient.post<{ data: ProfessorInviteResult }>(
      '/org/professors/invite',
      payload,
    );
    return unwrap(data);
  },

  /** ORG members list (every member; used by pickers and the dashboard). */
  async listOrgUsers(): Promise<OrgUserDto[]> {
    const { data } = await apiClient.get<{ data: OrgUserDto[] }>('/org/users');
    return unwrap(data);
  },

  /** ORG members, one page with role/search filters and sorting (directory table). */
  async listOrgUsersPage(params: OrgUserListParams): Promise<OrgUserPageDto> {
    const { data } = await apiClient.get<{ data: OrgUserPageDto }>('/org/users', { params });
    return unwrap(data);
  },

  /** ORG member detail */
  async getOrgUserDetail(userId: number | string): Promise<OrgUserDetailDto> {
    const { data } = await apiClient.get<{ data: OrgUserDetailDto }>(`/org/users/${userId}`);
    return unwrap(data);
  },

  /** ORG tenant analytics */
  async getMyOrgAnalytics(): Promise<OrgAnalyticsDto> {
    const { data } = await apiClient.get<{ data: OrgAnalyticsDto }>('/org/analytics');
    return unwrap(data);
  },
};

export default orgService;
