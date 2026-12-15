import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes, Navigate, useParams } from 'react-router-dom';
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute';
import { LogoLoader } from '@/shared/components/LogoLoader';
import { ParticleLogoLoader } from '@/shared/components/ParticleLogoLoader';
import {
  AdminDashboardSkeleton,
  AnalyticsPageSkeleton,
  OrgDashboardSkeleton,
  TablePageSkeleton,
  DetailFormSkeleton,
  DashboardSkeleton,
  AuthPageSkeleton,
} from '@/shared/components/Skeleton';
import { DashboardPageSkeleton } from '@/features/dashboard/pages/DashboardPageSkeleton';
import { LearnPageSkeleton } from '@/features/curriculum/pages/LearnPageSkeleton';
import { LearnCoursePageSkeleton } from '@/features/curriculum/pages/LearnCoursePageSkeleton';
import { LearnModulePageSkeleton } from '@/features/curriculum/pages/LearnModulePageSkeleton';
import { LessonPageSkeleton } from '@/features/curriculum/pages/LessonPageSkeleton';
import { LabWorkspacePageSkeleton } from '@/features/labs/pages/LabWorkspacePageSkeleton';
import { QuizPageSkeleton } from '@/features/progress/pages/QuizPageSkeleton';
import { OrgCurriculumPageSkeleton } from '@/features/org/pages/OrgCurriculumPageSkeleton';
import { PermissionRouteGuard } from '@/shared/guards';
import type { GuestPreviewProps } from '@/shared/components/Layout/AppNotFound';
import { StaffHomeRedirect } from './StaffHomeRedirect';
import { ClassProgressRedirect } from './ClassProgressRedirect';
import { NotFoundRoute } from './NotFoundRoute';
import { RouteTitle } from './RouteTitle';
import { ROUTES } from '@/shared/constants';
import HomePage from '@/pages/site/HomePage';
import { SiteShell } from '@/pages/site/components/SiteShell';

const LazyAppShell = lazy(() => import('@/shared/components/Layout/AppShell'));
const LazyAdminShell = lazy(() => import('@/shared/components/Layout/AdminShell'));

function AppShell() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <LazyAppShell />
    </Suspense>
  );
}

function AdminShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <LazyAdminShell>{children}</LazyAdminShell>
    </Suspense>
  );
}

const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const SignupPage = lazy(() => import('@/features/auth/pages/SignupPage'));
const VerifyEmailPage = lazy(() => import('@/features/auth/pages/VerifyEmailPage'));
const OnboardingPage = lazy(() => import('@/features/auth/pages/OnboardingPage'));
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/features/auth/pages/ResetPasswordPage'));
const AuthCompletePage = lazy(() => import('@/features/auth/pages/AuthCompletePage'));
const AdminAcceptInvitePage = lazy(() => import('@/features/admin/pages/AdminAcceptInvitePage'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const SettingsPage = lazy(() => import('@/features/settings/pages/SettingsPage'));
const PublicProfilePage = lazy(() => import('@/features/profile/pages/PublicProfilePage'));
const AdminUsersPage = lazy(() => import('@/features/admin/pages/AdminUsersPage'));
const AdminUserDetailPage = lazy(() => import('@/features/admin/pages/AdminUserDetailPage'));
const AdminAccessPage = lazy(() => import('@/features/admin/pages/AdminAccessPage'));
const AdminModerationHubPage = lazy(
  () => import('@/features/admin/moderation/pages/AdminModerationHubPage'),
);
const AdminLabsHubPage = lazy(() => import('@/features/labs/pages/AdminLabsHubPage'));
const AdminDashboardPage = lazy(() => import('@/features/admin/pages/AdminDashboardPage'));
const AdminAuditLogsPage = lazy(() => import('@/features/admin/pages/AdminAuditLogsPage'));
const AdminSettingsPage = lazy(() => import('@/features/admin/pages/AdminSettingsPage'));
const AdminOrganizationsPage = lazy(
  () => import('@/features/admin/organizations/pages/AdminOrganizationsPage'),
);
const AdminOrganizationDetailPage = lazy(
  () => import('@/features/admin/organizations/pages/AdminOrganizationDetailPage'),
);
// ─── F3 organization workspace + enrollment ─────────────────────────────────
const OrgAdminShell = lazy(() => import('@/features/org/components/OrgAdminShell'));
const OrgCurriculumPage = lazy(() => import('@/features/org/pages/OrgCurriculumPage'));
const OrgAdminAcceptPage = lazy(() => import('@/features/org/pages/OrgAdminAcceptPage'));
const OrgDashboardPage = lazy(() => import('@/features/org/pages/OrgDashboardPage'));
const OrgClassesPage = lazy(() => import('@/features/org/pages/OrgClassesPage'));
const OrgClassCreatePage = lazy(() => import('@/features/org/pages/OrgClassCreatePage'));
const OrgClassDetailPage = lazy(() => import('@/features/org/pages/OrgClassDetailPage'));
const OrgClassRosterPage = lazy(() => import('@/features/org/pages/OrgClassRosterPage'));
const OrgClassInvitePage = lazy(() => import('@/features/org/pages/OrgClassInvitePage'));
const OrgProfessorsPage = lazy(() => import('@/features/org/pages/OrgProfessorsPage'));
const OrgSettingsPage = lazy(() => import('@/features/org/pages/OrgSettingsPage'));
const OrgModerationPage = lazy(() => import('@/features/org/pages/OrgModerationPage'));
const AppealPage = lazy(() => import('@/features/community/pages/AppealPage'));
const EnrollAcceptPage = lazy(() => import('@/features/enrollment/pages/EnrollAcceptPage'));
const StudentClassDashboardPage = lazy(
  () => import('@/features/org/pages/StudentClassDashboardPage'),
);
const ProfessorDashboardPage = lazy(() => import('@/features/org/pages/ProfessorDashboardPage'));
// ─── F4 canonical curriculum (admin + learner) ─────────────────────────────
const AdminCurriculumPage = lazy(() => import('@/features/curriculum/pages/AdminCurriculumPage'));
const LearnPage = lazy(() => import('@/features/curriculum/pages/LearnPage'));
const LearnCoursePage = lazy(() => import('@/features/curriculum/pages/LearnCoursePage'));
const LearnModulePage = lazy(() => import('@/features/curriculum/pages/LearnModulePage'));
const LearnLessonPage = lazy(() => import('@/features/curriculum/pages/LearnLessonPage'));
// ─── F5 learning experience & progress tracking ─────────────────────────────
const QuizPage = lazy(() => import('@/features/progress/pages/QuizPage'));
const OrgStudentsProgressPage = lazy(
  () => import('@/features/progress/pages/OrgStudentsProgressPage'),
);
const AdminUserProgressPage = lazy(() => import('@/features/progress/pages/AdminUserProgressPage'));
// ─── F6 labs, execution engine & AI Mentor ────────────────────────────────
const LearnLabPage = lazy(() => import('@/features/labs/pages/LearnLabPage'));
// ─── F9 billing (learner portal) and pricing checkout ─────────────────
const BillingPage = lazy(() => import('@/features/billing/pages/BillingPage'));
const AdminBillingPage = lazy(() => import('@/features/admin/billing/pages/AdminBillingPage'));
const AdminPlansPage = lazy(() => import('@/features/admin/billing/pages/AdminPlansPage'));
// ─── F7 achievements, gamification & certification ─────────────────────────
const AchievementsPage = lazy(() => import('@/features/achievements/pages/AchievementsPage'));
const LeaderboardPage = lazy(() => import('@/features/leaderboard/pages/LeaderboardPage'));
const SeasonLeaderboardPage = lazy(
  () => import('@/features/leaderboard/pages/SeasonLeaderboardPage'),
);
const CohortLeaderboardPage = lazy(
  () => import('@/features/leaderboard/pages/CohortLeaderboardPage'),
);
const VerifyCertificatePage = lazy(
  () => import('@/features/certificates/pages/VerifyCertificatePage'),
);
const AdminGamificationHubPage = lazy(
  () => import('@/features/admin/gamification/pages/AdminGamificationHubPage'),
);
// ─── F8 analytics, notifications & platform operations ─────────────────────
const NotificationInboxPage = lazy(
  () => import('@/features/notifications/pages/NotificationInboxPage'),
);
const AnnouncementsPage = lazy(() => import('@/features/notifications/pages/AnnouncementsPage'));
const EventsPage = lazy(() => import('@/features/operations/pages/EventsPage'));
const AdminAnnouncementsPage = lazy(
  () => import('@/features/admin/announcements/pages/AdminAnnouncementsPage'),
);
const AdminEventsPage = lazy(() => import('@/features/admin/events/pages/AdminEventsPage'));
const AdminEmailTemplatesPage = lazy(
  () => import('@/features/admin/email-templates/pages/AdminEmailTemplatesPage'),
);
const AdminAnalyticsPage = lazy(
  () => import('@/features/admin/analytics/pages/AdminAnalyticsPage'),
);
const AdminFilesPage = lazy(() => import('@/features/admin/files/pages/AdminFilesPage'));
// ─── Public site pages (public, no auth) — add one per session ─────────────────
const CurriculumPage = lazy(() => import('@/pages/site/CurriculumPage'));
const PricingPage = lazy(() => import('@/pages/site/PricingPage'));
const AboutPage = lazy(() => import('@/pages/site/AboutPage'));
const ContactPage = lazy(() => import('@/pages/site/ContactPage'));
const SecurityTrustPage = lazy(() => import('@/pages/site/SecurityTrustPage'));
const FaqPage = lazy(() => import('@/pages/site/FaqPage'));
// ─── Secondary site pages (footer destinations) ──────────────────────────────
const CareersPage = lazy(() => import('@/pages/site/CareersPage'));
const OrganizationsPage = lazy(() => import('@/pages/site/OrganizationsPage'));
const DocumentationPage = lazy(() => import('@/pages/site/DocumentationPage'));
const PrivacyPage = lazy(() => import('@/pages/site/PrivacyPage'));
const TermsPage = lazy(() => import('@/pages/site/TermsPage'));

/** Locked previews shown to guest accounts where learner-only pages would otherwise 404. */
const GUEST_PREVIEWS = {
  learn: {
    icon: 'curriculum',
    title: 'Learn',
    description: 'Browse the courses, modules and labs that come with a learner account.',
  },
  course: {
    icon: 'curriculum',
    title: 'Course',
    description: 'Lessons, labs and quizzes for this course unlock with a learner account.',
  },
  achievements: {
    icon: 'award',
    title: 'Achievements',
    description: 'Earn badges and certificates as you finish courses and labs.',
  },
} as const satisfies Record<string, GuestPreviewProps>;

/** Old lab URLs (`/labs/:labSlug...`) open the Labs tab of the Learn hub filtered to that lab. */
function LegacyLabRedirect() {
  const { labSlug } = useParams<{ labSlug: string }>();
  const query = new URLSearchParams({ tab: 'labs' });
  if (labSlug) query.set('q', labSlug);
  return <Navigate to={`${ROUTES.LEARN}?${query.toString()}`} replace />;
}

/**
 * Route Suspense boundary. Pages with a layout-matching `skeleton` show it; the rest show the logo
 * loader with a `label` that says what is opening ("Loading leaderboard"), never a bare "Loading".
 */
function LazyPage({
  children,
  skeleton,
  label = 'Opening the page',
}: {
  children: ReactNode;
  skeleton?: ReactNode;
  label?: string;
}) {
  return <Suspense fallback={skeleton ?? <LogoLoader fill label={label} />}>{children}</Suspense>;
}

/** Suspense boundary for public site pages: the particle-morph logo loader. */
function SiteLazyPage({ children, label = 'the page' }: { children: ReactNode; label?: string }) {
  return <Suspense fallback={<ParticleLogoLoader label={label} />}>{children}</Suspense>;
}

export function AppRoutes() {
  return (
    <>
      <RouteTitle />
      <Routes>
        <Route
          path={ROUTES.LOGIN}
          element={
            <LazyPage skeleton={<AuthPageSkeleton />}>
              <LoginPage />
            </LazyPage>
          }
        />

        <Route
          path={ROUTES.SIGNUP}
          element={
            <LazyPage skeleton={<AuthPageSkeleton />}>
              <SignupPage />
            </LazyPage>
          }
        />

        <Route
          path={ROUTES.VERIFY_EMAIL}
          element={
            <LazyPage skeleton={<AuthPageSkeleton />}>
              <VerifyEmailPage />
            </LazyPage>
          }
        />

        <Route
          path={ROUTES.ONBOARDING}
          element={
            <LazyPage skeleton={<AuthPageSkeleton />}>
              <OnboardingPage />
            </LazyPage>
          }
        />

        <Route
          path={ROUTES.FORGOT_PASSWORD}
          element={
            <LazyPage skeleton={<AuthPageSkeleton />}>
              <ForgotPasswordPage />
            </LazyPage>
          }
        />

        <Route
          path={ROUTES.RESET_PASSWORD}
          element={
            <LazyPage skeleton={<AuthPageSkeleton />}>
              <ResetPasswordPage />
            </LazyPage>
          }
        />

        <Route
          path={ROUTES.AUTH_COMPLETE}
          element={
            <LazyPage skeleton={<AuthPageSkeleton />}>
              <AuthCompletePage />
            </LazyPage>
          }
        />

        {/* /billing is not a page: billing lives under settings (the page adapts to the role). */}
        <Route path={ROUTES.BILLING_ALIAS} element={<Navigate to={ROUTES.BILLING} replace />} />

        {/* /admin/login is deprecated — admins use the shared /login gateway */}
        <Route path={ROUTES.ADMIN_LOGIN} element={<Navigate to={ROUTES.LOGIN} replace />} />

        <Route
          path={ROUTES.ADMIN_ACCEPT_INVITE}
          element={
            <LazyPage label="Checking your admin invitation">
              <AdminAcceptInvitePage />
            </LazyPage>
          }
        />

        {/* ─── F2 public: any visitor, respects is_public server-side ─────── */}
        {/* One AppShell for every app route (public and protected), so moving between top-bar
          tabs keeps the chrome mounted and the tab indicator slides instead of remounting. */}
        <Route element={<AppShell />}>
          <Route
            path={ROUTES.PROFILE_VIEW}
            element={
              <LazyPage label="Loading this profile">
                <PublicProfilePage />
              </LazyPage>
            }
          />
          {/* ─── F7 global + season leaderboards: public (§09 guard = Public,
             unauthenticated visitors may view; own row simply unhighlighted) ── */}
          <Route
            path={ROUTES.LEADERBOARD}
            element={
              <StaffHomeRedirect to={ROUTES.LEADERBOARD_COHORT}>
                <LazyPage label="Loading leaderboard">
                  <LeaderboardPage />
                </LazyPage>
              </StaffHomeRedirect>
            }
          />
          <Route
            path={ROUTES.LEADERBOARD_SEASON}
            element={
              <LazyPage label="Loading season leaderboard">
                <SeasonLeaderboardPage />
              </LazyPage>
            }
          />
          {/* ─── F8 announcements + events: public (§09 guard = Public,
             register/report actions require a session) ────────────── */}
          <Route
            path={ROUTES.ANNOUNCEMENTS}
            element={
              <LazyPage label="Loading announcements">
                <AnnouncementsPage />
              </LazyPage>
            }
          />
          <Route
            path={ROUTES.EVENTS}
            element={
              <LazyPage label="Loading events">
                <EventsPage />
              </LazyPage>
            }
          />
          <Route
            path={ROUTES.EVENT_DETAIL}
            element={
              <LazyPage label="Loading events">
                <EventsPage />
              </LazyPage>
            }
          />
          <Route element={<ProtectedRoute />}>
            <Route
              path={ROUTES.DASHBOARD}
              element={
                <StaffHomeRedirect>
                  <LazyPage skeleton={<DashboardPageSkeleton />}>
                    <DashboardPage />
                  </LazyPage>
                </StaffHomeRedirect>
              }
            />
            <Route path={ROUTES.USERS} element={<Navigate to={ROUTES.ADMIN_USERS} replace />} />
            <Route
              path={ROUTES.ROLES}
              element={<Navigate to={`${ROUTES.ADMIN_ACCESS}?tab=roles`} replace />}
            />
            <Route
              path={ROUTES.REPORTS}
              element={<Navigate to={`${ROUTES.ADMIN_MODERATION}?view=reports`} replace />}
            />
            <Route
              path={ROUTES.SETTINGS}
              element={
                <LazyPage skeleton={<DetailFormSkeleton />}>
                  <SettingsPage />
                </LazyPage>
              }
            />
            <Route
              path={ROUTES.PREFERENCES}
              element={<Navigate to={`${ROUTES.SETTINGS}?section=preferences`} replace />}
            />
            <Route
              path={ROUTES.SECURITY}
              element={<Navigate to={`${ROUTES.SETTINGS}?section=security`} replace />}
            />
            <Route
              path={ROUTES.LOGIN_HISTORY}
              element={<Navigate to={`${ROUTES.SETTINGS}?section=security`} replace />}
            />
            <Route
              path={ROUTES.API_TOKENS}
              element={<Navigate to={`${ROUTES.SETTINGS}?section=api-tokens`} replace />}
            />
            <Route
              path={ROUTES.PROFILE_EDIT}
              element={<Navigate to={`${ROUTES.SETTINGS}?section=profile`} replace />}
            />
            <Route
              path={ROUTES.APPEAL}
              element={
                <LazyPage skeleton={<LearnPageSkeleton />}>
                  <AppealPage />
                </LazyPage>
              }
            />
            <Route
              path={ROUTES.STUDENT_MY_CLASS}
              element={
                <PermissionRouteGuard permission="enrollment:read" roles="org_student">
                  <LazyPage skeleton={<LearnPageSkeleton />}>
                    <StudentClassDashboardPage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            {/* ─── F4 learner curriculum (AppShell, permission-gated) ─────── */}
            <Route
              path={ROUTES.LEARN}
              element={
                <PermissionRouteGuard
                  permission={['curriculum.read', 'curriculum:read']}
                  guestPreview={GUEST_PREVIEWS.learn}
                >
                  <LazyPage skeleton={<LearnPageSkeleton />}>
                    <LearnPage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            <Route
              path={ROUTES.LEARN_COURSE}
              element={
                <PermissionRouteGuard
                  permission={['curriculum.read', 'curriculum:read']}
                  guestPreview={GUEST_PREVIEWS.course}
                >
                  <LazyPage skeleton={<LearnCoursePageSkeleton />}>
                    <LearnCoursePage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            <Route
              path={ROUTES.LEARN_MODULE}
              element={
                <PermissionRouteGuard permission={['curriculum.read', 'curriculum:read']}>
                  <LazyPage skeleton={<LearnModulePageSkeleton />}>
                    <LearnModulePage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            <Route
              path={ROUTES.LEARN_LESSON}
              element={
                <PermissionRouteGuard permission={['curriculum.read', 'curriculum:read']}>
                  <LazyPage skeleton={<LessonPageSkeleton />}>
                    <LearnLessonPage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            <Route
              path={ROUTES.LEARN_LAB}
              element={
                <PermissionRouteGuard permission={['curriculum.read', 'curriculum:read']}>
                  <LazyPage skeleton={<LabWorkspacePageSkeleton />}>
                    <LearnLabPage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            {/* ─── F5 quiz attempt (AppShell, permission-gated) ──────────── */}
            <Route
              path={ROUTES.LEARN_QUIZ}
              element={
                <PermissionRouteGuard permission="progress.self.read">
                  <LazyPage skeleton={<QuizPageSkeleton />}>
                    <QuizPage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            {/* ─── F5 professor class analytics (AppShell, permission-gated) ─ */}
            <Route path={ROUTES.PROFESSOR_CLASS_PROGRESS} element={<ClassProgressRedirect />} />
            {/* ─── F6 labs catalog & tracks deprecated — redirected to unified learner curriculum ── */}
            <Route path={ROUTES.LABS} element={<Navigate to={ROUTES.LEARN} replace />} />
            <Route path={ROUTES.LAB_DETAIL} element={<LegacyLabRedirect />} />
            <Route path={ROUTES.SHERLOCK_DIAGNOSTIC} element={<LegacyLabRedirect />} />
            <Route path={ROUTES.TRACKS} element={<Navigate to={ROUTES.LEARN} replace />} />
            <Route path={ROUTES.TRACK_DETAIL} element={<Navigate to={ROUTES.LEARN} replace />} />
            <Route
              path={ROUTES.VPN_SETTINGS}
              element={<Navigate to={`${ROUTES.SETTINGS}?section=vpn`} replace />}
            />
            {/* ─── F7 learner achievements (AppShell, permission-gated) ──── */}
            <Route
              path={ROUTES.ACHIEVEMENTS}
              element={
                <PermissionRouteGuard
                  permission="gamification:profile:read"
                  guestPreview={GUEST_PREVIEWS.achievements}
                >
                  <LazyPage label="Loading your achievements">
                    <AchievementsPage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            {/* ─── F7 cohort leaderboard (AppShell, any-of permission-gated) ── */}
            <Route
              path={ROUTES.LEADERBOARD_COHORT}
              element={
                <PermissionRouteGuard
                  permission={[
                    'gamification:class:read',
                    'gamification:org:read',
                    'platform.gamification.manage',
                  ]}
                >
                  <LazyPage label="Loading cohort leaderboard">
                    <CohortLeaderboardPage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            {/* ─── F8 notification inbox (AppShell, permission-gated) ───── */}
            <Route
              path={ROUTES.NOTIFICATIONS}
              element={
                <PermissionRouteGuard permission="notifications:inbox:read">
                  <LazyPage label="Loading your notifications">
                    <NotificationInboxPage />
                  </LazyPage>
                </PermissionRouteGuard>
              }
            />
            {/* ─── F8 notification preferences (AppShell, permission-gated) ── */}
            <Route
              path={ROUTES.NOTIFICATION_PREFERENCES}
              element={<Navigate to={`${ROUTES.SETTINGS}?section=notifications`} replace />}
            />
            {/* ─── F9 billing hub (AppShell, permission-gated) ────────────── */}
            <Route
              path={ROUTES.BILLING}
              element={
                <LazyPage label="Loading your billing details">
                  <BillingPage />
                </LazyPage>
              }
            />
            <Route
              path={ROUTES.BILLING_PAYMENT_METHODS}
              element={<Navigate to={`${ROUTES.BILLING}?section=payment-methods`} replace />}
            />
            <Route
              path={ROUTES.BILLING_HISTORY}
              element={<Navigate to={`${ROUTES.BILLING}?section=history`} replace />}
            />
          </Route>
        </Route>

        {/* ─── F3 enrollment: public invitation accept (optional auth) ─── */}
        <Route
          path={ROUTES.ENROLL_ACCEPT}
          element={
            <LazyPage label="Checking your class invitation">
              <EnrollAcceptPage />
            </LazyPage>
          }
        />

        {/* ─── F7 certificate verification: public, no shell (SCR-F7-05) ── */}
        <Route
          path={ROUTES.VERIFY_CERTIFICATE}
          element={
            <LazyPage label="Verifying certificate">
              <VerifyCertificatePage />
            </LazyPage>
          }
        />

        <Route element={<ProtectedRoute />}>
          {/* Legacy lab session URL: opens the Labs tab filtered to that lab. */}
          <Route path={ROUTES.LAB_SESSION} element={<LegacyLabRedirect />} />
        </Route>

        {/* ─── F2 admin console (AdminShell layout, permission-gated) ─────── */}
        <Route
          path={ROUTES.ADMIN_DASHBOARD}
          element={
            <PermissionRouteGuard permission="platform.admin.access">
              <AdminShell>
                <LazyPage skeleton={<AdminDashboardSkeleton />}>
                  <AdminDashboardPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_USERS}
          element={
            <PermissionRouteGuard permission="platform.users.read">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminUsersPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_USER_DETAIL}
          element={
            <PermissionRouteGuard permission="platform.users.read">
              <AdminShell>
                <LazyPage skeleton={<DetailFormSkeleton />}>
                  <AdminUserDetailPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* ─── F5 admin user progress detail (AdminShell, permission-gated) ── */}
        <Route
          path={ROUTES.ADMIN_USER_PROGRESS}
          element={
            <PermissionRouteGuard permission="platform.progress.read">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminUserProgressPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_SETTINGS}
          element={
            <PermissionRouteGuard permission="platform.settings.manage">
              <AdminShell>
                <LazyPage skeleton={<DetailFormSkeleton />}>
                  <AdminSettingsPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_AUDIT_LOGS}
          element={
            <PermissionRouteGuard permission="platform.admin.access">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminAuditLogsPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* ─── F8 admin announcements (AdminShell, permission-gated) ─── */}
        <Route
          path={ROUTES.ADMIN_ANNOUNCEMENTS}
          element={
            <PermissionRouteGuard permission="platform.content.moderate">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminAnnouncementsPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* ─── F8 admin events (AdminShell, permission-gated) ─────────── */}
        <Route
          path={ROUTES.ADMIN_EVENTS}
          element={
            <PermissionRouteGuard permission="platform.admin.access">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminEventsPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* ─── F8 admin moderation (AdminShell, permission-gated) ─────── */}
        <Route
          path={ROUTES.ADMIN_MODERATION}
          element={
            <PermissionRouteGuard permission="platform.content.moderate">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminModerationHubPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_ACCESS}
          element={
            <PermissionRouteGuard permission="platform.admin.invite">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminAccessPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* ─── F8 admin report queue (AdminShell, permission-gated) ───── */}
        <Route
          path={ROUTES.ADMIN_REPORTS}
          element={<Navigate to={`${ROUTES.ADMIN_MODERATION}?view=reports`} replace />}
        />
        {/* ─── F8 admin email templates (AdminShell, permission-gated) ── */}
        <Route
          path={ROUTES.ADMIN_EMAIL_TEMPLATES}
          element={
            <PermissionRouteGuard permission="platform.admin.access">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminEmailTemplatesPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* ─── F8 admin analytics (AdminShell, permission-gated) ──────── */}
        <Route
          path={ROUTES.ADMIN_ANALYTICS}
          element={
            <PermissionRouteGuard permission="platform.analytics.read">
              <AdminShell>
                <LazyPage skeleton={<AnalyticsPageSkeleton />}>
                  <AdminAnalyticsPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* ─── F8 admin file library (AdminShell, permission-gated) ───── */}
        <Route
          path={ROUTES.ADMIN_FILES}
          element={
            <PermissionRouteGuard permission="platform.admin.access">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminFilesPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* ─── F9 admin billing (AdminShell, permission-gated) ─────────── */}
        <Route
          path={ROUTES.ADMIN_BILLING}
          element={
            <PermissionRouteGuard permission="platform.billing.manage">
              <AdminShell>
                <LazyPage skeleton={<DetailFormSkeleton />}>
                  <AdminBillingPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_PLANS}
          element={
            <PermissionRouteGuard permission="platform.billing.manage">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminPlansPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_PLATFORM_ADMINS}
          element={<Navigate to={ROUTES.ADMIN_ACCESS} replace />}
        />
        {/* ─── F6 labs admin (AdminShell, permission-gated) ──────────────── */}
        <Route
          path={ROUTES.ADMIN_LABS}
          element={
            <PermissionRouteGuard permission={['platform.labs.manage', 'platform.labs.admin']}>
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminLabsHubPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_TRACKS}
          element={<Navigate to={`${ROUTES.ADMIN_CURRICULUM}?tab=tracks`} replace />}
        />
        <Route
          path={ROUTES.ADMIN_LAB_INSTANCES}
          element={<Navigate to={`${ROUTES.ADMIN_LABS}?view=instances`} replace />}
        />

        {/* ─── F3 platform-admin organization management (AdminShell) ─────── */}
        <Route
          path={ROUTES.ADMIN_ORGANIZATIONS}
          element={
            <PermissionRouteGuard permission="platform.organizations.read">
              <AdminShell>
                <LazyPage skeleton={<TablePageSkeleton />}>
                  <AdminOrganizationsPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* Legacy org-admin invitation links: redirect to the public enrollment page. */}
        <Route
          path={ROUTES.ORG_ADMIN_ACCEPT}
          element={
            <LazyPage skeleton={<DetailFormSkeleton />}>
              <OrgAdminAcceptPage />
            </LazyPage>
          }
        />
        <Route
          path={ROUTES.ADMIN_ORGANIZATION_DETAIL}
          element={
            <PermissionRouteGuard permission="platform.organizations.read">
              <AdminShell>
                <LazyPage skeleton={<DetailFormSkeleton />}>
                  <AdminOrganizationDetailPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />

        {/* ─── F4 curriculum management (AdminShell, permission-gated) ─────── */}
        <Route
          path={ROUTES.ADMIN_CURRICULUM}
          element={
            <PermissionRouteGuard permission="platform.curriculum.manage">
              <AdminShell>
                <LazyPage skeleton={<LearnPageSkeleton />}>
                  <AdminCurriculumPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_CURRICULUM_MODULE}
          element={
            <PermissionRouteGuard permission="platform.curriculum.manage">
              <AdminShell>
                <LazyPage skeleton={<LearnPageSkeleton />}>
                  <AdminCurriculumPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_CURRICULUM_LESSON}
          element={
            <PermissionRouteGuard permission="platform.curriculum.manage">
              <AdminShell>
                <LazyPage skeleton={<LearnPageSkeleton />}>
                  <AdminCurriculumPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ADMIN_CURRICULUM_QUIZ}
          element={
            <PermissionRouteGuard permission="platform.curriculum.manage">
              <AdminShell>
                <LazyPage skeleton={<LearnPageSkeleton />}>
                  <AdminCurriculumPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />

        {/* ─── F3 org workspace (OrgAdminShell, permission-gated) ─────────── */}
        <Route
          path={ROUTES.PROFESSOR_DASHBOARD}
          element={
            <PermissionRouteGuard
              permission={[
                'org:manage',
                'org:classes:manage',
                'class:manage',
                'progress.class.read',
              ]}
            >
              <Suspense fallback={<OrgDashboardSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<OrgDashboardSkeleton />}>
                    <ProfessorDashboardPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ORG_DASHBOARD}
          element={
            <PermissionRouteGuard permission={['org:manage', 'org:classes:manage', 'class:manage']}>
              <Suspense fallback={<OrgDashboardSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<OrgDashboardSkeleton />}>
                    <OrgDashboardPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ORG_CLASSES}
          element={
            <PermissionRouteGuard permission={['org:manage', 'org:classes:manage', 'class:manage']}>
              <Suspense fallback={<TablePageSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<TablePageSkeleton />}>
                    <OrgClassesPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ORG_CLASS_NEW}
          element={
            <PermissionRouteGuard permission={['org:classes:manage', 'class:manage']}>
              <Suspense fallback={<DetailFormSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<DetailFormSkeleton />}>
                    <OrgClassCreatePage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ORG_CLASS_DETAIL}
          element={
            <PermissionRouteGuard permission={['org:manage', 'org:classes:manage', 'class:manage']}>
              <Suspense fallback={<TablePageSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<TablePageSkeleton />}>
                    <OrgClassDetailPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ORG_CLASS_ROSTER}
          element={
            <PermissionRouteGuard permission={['class:students:read', 'org:manage']}>
              <Suspense fallback={<TablePageSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<TablePageSkeleton />}>
                    <OrgClassRosterPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ORG_CLASS_INVITE}
          element={
            <PermissionRouteGuard permission={['class:students:invite', 'org:students:invite']}>
              <Suspense fallback={<DetailFormSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<DetailFormSkeleton />}>
                    <OrgClassInvitePage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ORG_PROFESSORS}
          element={
            <PermissionRouteGuard permission="org:manage">
              <Suspense fallback={<TablePageSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<TablePageSkeleton />}>
                    <OrgProfessorsPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ORG_SETTINGS}
          element={
            <PermissionRouteGuard permission="org:manage">
              <Suspense fallback={<DetailFormSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<DetailFormSkeleton />}>
                    <OrgSettingsPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        <Route
          path={ROUTES.ORG_MODERATION}
          element={
            <PermissionRouteGuard permission={['org:manage', 'org:classes:manage', 'class:manage']}>
              <Suspense fallback={<TablePageSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<TablePageSkeleton />}>
                    <OrgModerationPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        {/* Read-only curriculum for org staff, with assign-to-class. */}
        <Route
          path={ROUTES.ORG_CURRICULUM}
          element={
            <PermissionRouteGuard permission={['curriculum.read', 'curriculum:read']}>
              <Suspense fallback={<OrgCurriculumPageSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<OrgCurriculumPageSkeleton />}>
                    <OrgCurriculumPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />
        {/* ─── F5 org-admin student analytics (OrgAdminShell, permission-gated) ─ */}
        <Route
          path={ROUTES.ORG_STUDENTS_PROGRESS}
          element={
            <PermissionRouteGuard permission="progress.org.read">
              <Suspense fallback={<TablePageSkeleton />}>
                <OrgAdminShell>
                  <LazyPage skeleton={<TablePageSkeleton />}>
                    <OrgStudentsProgressPage />
                  </LazyPage>
                </OrgAdminShell>
              </Suspense>
            </PermissionRouteGuard>
          }
        />

        {/* ─── F7 gamification: one hub page with URL-driven tabs ─────────── */}
        <Route
          path={ROUTES.ADMIN_GAMIFICATION}
          element={
            <PermissionRouteGuard permission="platform.gamification.manage">
              <AdminShell>
                <LazyPage skeleton={<DetailFormSkeleton />}>
                  <AdminGamificationHubPage />
                </LazyPage>
              </AdminShell>
            </PermissionRouteGuard>
          }
        />
        {/* Legacy deep links stay valid and land on the matching hub tab. */}
        <Route
          path={ROUTES.ADMIN_BADGES}
          element={<Navigate to={`${ROUTES.ADMIN_GAMIFICATION}?tab=badges`} replace />}
        />
        <Route
          path={ROUTES.ADMIN_ACHIEVEMENTS}
          element={<Navigate to={`${ROUTES.ADMIN_GAMIFICATION}?tab=achievements`} replace />}
        />
        <Route
          path={ROUTES.ADMIN_SEASONS}
          element={<Navigate to={`${ROUTES.ADMIN_GAMIFICATION}?tab=seasons`} replace />}
        />

        {/* Public site: one persistent header (SiteShell) across every site page. */}
        <Route element={<SiteShell />}>
          <Route path={ROUTES.HOME} element={<HomePage />} />
          {/* ─── Public site routes — one added per session ──────────────── */}
          <Route
            path={ROUTES.CURRICULUM}
            element={
              <SiteLazyPage label="Loading the curriculum">
                <CurriculumPage />
              </SiteLazyPage>
            }
          />
          <Route
            path={ROUTES.PRICING}
            element={
              <SiteLazyPage label="Loading plans and pricing">
                <PricingPage />
              </SiteLazyPage>
            }
          />
          <Route
            path={ROUTES.ABOUT}
            element={
              <SiteLazyPage label="Opening the About page">
                <AboutPage />
              </SiteLazyPage>
            }
          />
          <Route
            path={ROUTES.CONTACT}
            element={
              <SiteLazyPage label="Opening the contact form">
                <ContactPage />
              </SiteLazyPage>
            }
          />
          <Route
            path={ROUTES.SECURITY_TRUST}
            element={
              <SiteLazyPage label="Opening Security and trust">
                <SecurityTrustPage />
              </SiteLazyPage>
            }
          />
          <Route
            path={ROUTES.FAQ}
            element={
              <SiteLazyPage label="Loading frequently asked questions">
                <FaqPage />
              </SiteLazyPage>
            }
          />
          <Route
            path={ROUTES.ORGANIZATIONS}
            element={
              <LazyPage label="Opening Organizations">
                <OrganizationsPage />
              </LazyPage>
            }
          />
          <Route
            path={ROUTES.CAREERS}
            element={
              <SiteLazyPage label="Opening Careers">
                <CareersPage />
              </SiteLazyPage>
            }
          />
          <Route
            path={ROUTES.DOCUMENTATION}
            element={
              <SiteLazyPage label="Opening the documentation">
                <DocumentationPage />
              </SiteLazyPage>
            }
          />
          <Route
            path={ROUTES.MODULE_CATALOG}
            element={<Navigate to={ROUTES.CURRICULUM} replace />}
          />
          <Route
            path={ROUTES.LEARNING_PATH}
            element={<Navigate to={ROUTES.CURRICULUM} replace />}
          />
          <Route
            path={ROUTES.PRIVACY}
            element={
              <SiteLazyPage label="Opening the privacy policy">
                <PrivacyPage />
              </SiteLazyPage>
            }
          />
          <Route
            path={ROUTES.TERMS}
            element={
              <SiteLazyPage label="Opening the terms of service">
                <TermsPage />
              </SiteLazyPage>
            }
          />
        </Route>

        {/* Unknown paths: signed-out visitors redirect or see the public 404; signed-in users get the
          404 inside their own app shell (see NotFoundRoute). */}
        <Route path="*" element={<NotFoundRoute />} />
      </Routes>
    </>
  );
}
