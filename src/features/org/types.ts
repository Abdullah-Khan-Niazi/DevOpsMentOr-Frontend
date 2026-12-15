/**
 * F3 response DTOs shared by the org workspace, enrollment, and platform-admin
 * org management. Mirrors the backend org/classes/enrollment DTOs (contract §07).
 * All dates are ISO strings; org/class/user identifiers are numbers.
 */

export interface OrganizationDto {
  organizationId: number;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  website: string | null;
  industry: string | null;
  isVerified: boolean;
  billingEmail: string | null;
  createdAt: string;
}

export interface OrgAdminDetailDto extends OrganizationDto {
  adminUserId: number | null;
  adminEmail: string | null;
}

export interface AdminOrgListDto {
  data: OrganizationDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  /** Distinct industries across every organization (filter menu). */
  industries?: string[];
}

/** ORG-02 list query: paging plus server-side filters. */
export interface AdminOrgListParams {
  search?: string;
  page?: number;
  pageSize?: number;
  industry?: string;
  billing?: 'with' | 'without';
  createdWithinDays?: number;
  sort?: 'newest' | 'oldest' | 'name_asc' | 'name_desc';
}

/** GET /org/me */
export interface MyOrgDto extends OrganizationDto {
  stats: {
    classCount: number;
    studentCount: number;
    professorCount: number;
  };
  emailDomain: string | null;
}

/** ORG-10 professors list row */
export interface ProfessorDto {
  userId: number;
  fullName: string | null;
  email: string;
  assignedClassCount: number;
}

/** CLS-02 class list row */
export interface ClassDto {
  classId: number;
  organizationId: number;
  className: string;
  slug: string;
  description: string | null;
  professorUserId: number;
  professorName: string | null;
  maxStudents: number;
  studentCount: number;
  createdAt: string;
}

/** CLS-03 class detail */
export type ClassDetailDto = ClassDto;

/** chaos sprint: cohort course assignment (staff view). */
export interface ClassAssignmentDto {
  assignmentId: number;
  classId: number;
  courseId: number;
  courseTitle: string;
  courseSlug: string;
  courseIsPremium: boolean;
  assignedBy: number;
  assignedAt: string;
  dueDate: string | null;
  isMandatory: boolean;
}

export type AssignmentDeadlineState =
  'completed' | 'overdue' | 'due_soon' | 'on_track' | 'no_deadline';

export interface ClassAssignmentWithStatsDto extends ClassAssignmentDto {
  rosterCount: number;
  completedCount: number;
  overdueCount: number;
  state: AssignmentDeadlineState;
}

/** Course catalog row used by the assignment picker (curriculum read model). */
export interface CourseCatalogItemDto {
  courseId: number;
  title: string;
  slug: string;
  isPremium: boolean;
  totalLessons: number;
  totalQuizzes: number;
}

/** CLS-06 roster row */
export interface RosterStudentDto {
  userId: number;
  fullName: string | null;
  email: string;
  enrolledAt: string;
  isActive: boolean;
}

/** Sorted roster with pagination metadata */
export interface RosterDto {
  data: RosterStudentDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Class invitation list row */
export interface InvitationDto {
  invitationId: number;
  inviteeEmail: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
  createdAt: string;
  expiresAt: string;
}

export interface PaginatedInvitationsDto {
  data: InvitationDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** CLS-07 invite response */
export interface InviteStudentsResultDto {
  invited: string[];
  skipped: Array<{
    email: string;
    reason: 'domain_mismatch' | 'already_enrolled' | 'invite_pending' | 'staff_member';
  }>;
  /** Invitations that were created but whose email could not be delivered. */
  undelivered?: string[];
}

/** CLS-08 import response */
export interface ImportSummaryDto {
  totalRows: number;
  successCount: number;
  errors: Array<{ row: number; email: string; reason: string }>;
}

/** What an invitation offers; one landing page handles all of them. */
export type InviteKind = 'class' | 'professor' | 'org_admin' | 'org_student' | 'learner';

/** ENR-01 public token validation */
export interface InvitePreviewDto {
  kind: InviteKind;
  inviteeEmail: string;
  className: string | null;
  organizationName: string;
  inviterName?: string | null;
  /** True when the invited address already has an account. */
  accountExists?: boolean;
  /** pending | accepted | expired | revoked */
  status: string;
  expiresAt: string;
}

/** ENR-02 accept response */
export interface EnrollmentAcceptedDto {
  kind: InviteKind;
  classId?: number;
  className: string | null;
  organizationName: string;
}

/** ENR-03 student my-class */
export interface StudentClassDto {
  classId: number;
  className: string;
  organizationName: string;
  enrolledAt: string;
}

/** Task 3 class-code self-enrollment result */
export interface ClassJoinResultDto {
  classId: number;
  className: string;
  organizationName: string;
  alreadyEnrolled: boolean;
}

/** Task 3 reusable class join code */
export interface ClassJoinCodeDto {
  code: string;
  expiresAt: string;
}

/** ORG-01 create org response (platform admin) */
export interface OrgCreatedDto {
  organizationId: number;
  name: string;
  slug: string;
  createdAt: string;
}

/** ORG member / user view */
export interface OrgUserDto {
  userId: number;
  email: string;
  fullName: string | null;
  username: string;
  status: string;
  role: 'org_admin' | 'professor' | 'org_student';
  classes: Array<{ classId: number; className: string }>;
  enrolledAt: string;
  completedModules: number;
}

/** GET /org/users?page=… query (server-side paging, filters and sort). */
export interface OrgUserListParams {
  page: number;
  pageSize?: number;
  role?: OrgUserDto['role'];
  search?: string;
  sortBy?: 'name' | 'role' | 'classes' | 'enrolledAt';
  sortDir?: 'asc' | 'desc';
}

/** One page of org members plus per-role counts across the whole organization. */
export interface OrgUserPageDto {
  data: OrgUserDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  roleCounts: { all: number; org_admin: number; professor: number; org_student: number };
}

export interface OrgUserDetailDto extends OrgUserDto {
  countryCode: string | null;
  quizzesPassed: number;
  labHours: number;
}

export interface OrgAnalyticsDto {
  revenue: {
    totalRevenue: number;
    paidOrdersCount: number;
    activeSubscriptions: number;
    subscriptionPlan: string;
  };
  members: {
    totalMembers: number;
    studentsCount: number;
    professorsCount: number;
    adminsCount: number;
  };
  progress: {
    avgModuleCompletionRate: number;
    avgLabCompletionRate: number;
    totalModuleCompletions: number;
    totalLabCompletions: number;
  };
  compute: {
    activePods: number;
    minCpu: number;
    avgCpu: number;
    maxCpu: number;
    minRam: number;
    avgRam: number;
    maxRam: number;
  };
  dau: {
    minDau: number;
    maxDau: number;
    avgDau: number;
    dailyTrend: Array<{ date: string; activeUsers: number; labCompletions: number }>;
  };
}

/** GET /student/my-class/assignments row (student view, with own progress). */
export interface StudentAssignmentDto extends ClassAssignmentDto {
  className: string;
  state: AssignmentDeadlineState;
  progressPercent: number;
}
