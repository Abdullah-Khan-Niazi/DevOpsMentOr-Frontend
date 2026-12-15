export const QUERY_KEYS = {
  users: {
    all: ['users'] as const,
    detail: (id: string) => ['users', id] as const,
  },
  roles: {
    all: ['roles'] as const,
    detail: (id: string) => ['roles', id] as const,
  },
  reports: {
    all: ['reports'] as const,
    detail: (id: string) => ['reports', id] as const,
  },
  settings: {
    all: ['settings'] as const,
  },
  dashboard: {
    stats: ['dashboard', 'stats'] as const,
  },
  profile: {
    me: ['profile', 'me'] as const,
    public: (userId: string | number) => ['profile', String(userId)] as const,
    mySkills: ['profile', 'me', 'skills'] as const,
    skillsCatalog: ['profile', 'catalog', 'skills'] as const,
    countries: ['profile', 'catalog', 'countries'] as const,
  },
  preferences: {
    mySettings: ['preferences', 'my-settings'] as const,
  },
  admin: {
    users: (params: string) => ['admin', 'users', params] as const,
    userDetail: (userId: string | number) => ['admin', 'users', String(userId)] as const,
    dashboard: ['admin', 'dashboard'] as const,
    auditLogs: (params: string) => ['admin', 'audit-logs', params] as const,
    systemSettings: ['admin', 'system-settings'] as const,
    platformAdmins: ['admin', 'platform-admins'] as const,
    organizations: (params: string) => ['admin', 'organizations', params] as const,
    organizationDetail: (orgId: string | number) =>
      ['admin', 'organizations', String(orgId)] as const,
  },
  org: {
    me: ['org', 'me'] as const,
    /** Prefix for every org analytics query (`['org', 'analytics']`); invalidate this after roster or class changes. */
    analytics: ['org', 'analytics'] as const,
    /** Multi-org: every active membership for the signed-in user. */
    memberships: ['org', 'my-memberships'] as const,
    professors: ['org', 'professors'] as const,
    classes: ['org', 'classes'] as const,
    classDetail: (classId: string | number) => ['org', 'classes', String(classId)] as const,
    roster: (classId: string | number) => ['org', 'classes', String(classId), 'students'] as const,
    invitations: (classId: string | number) =>
      ['org', 'classes', String(classId), 'invitations'] as const,
    users: ['org', 'users'] as const,
    userDetail: (userId: string | number) => ['org', 'users', String(userId)] as const,
  },
  enrollment: {
    validate: (token: string) => ['enroll', 'validate', token] as const,
    /** Prefix key for every enrolled-class query (also invalidates details). */
    myClass: (classId?: string | number) =>
      classId === undefined
        ? (['student', 'my-class'] as const)
        : (['student', 'my-class', String(classId)] as const),
    myClasses: ['student', 'my-classes'] as const,
  },
  curriculum: {
    adminCourse: ['admin', 'curriculum', 'course'] as const,
    adminModules: (params: string) => ['admin', 'curriculum', 'modules', params] as const,
    moduleEditor: (moduleId: string | number) =>
      ['admin', 'curriculum', 'modules', String(moduleId)] as const,
    lessonEditor: (lessonId: string | number) =>
      ['admin', 'curriculum', 'lessons', String(lessonId)] as const,
    quizEditor: (quizId: string | number) =>
      ['admin', 'curriculum', 'quizzes', String(quizId)] as const,
    tags: ['admin', 'curriculum', 'tags'] as const,
  },
  /** Staff curriculum control panel (tracks, courses, modules, items). */
  curriculumAdmin: {
    all: ['admin', 'curriculum'] as const,
    courses: (params: string) => ['admin', 'curriculum', 'courses', params] as const,
    course: (courseId: number) => ['admin', 'curriculum', 'course', String(courseId)] as const,
    courseModules: (courseId: number) =>
      ['admin', 'curriculum', 'course', String(courseId), 'modules'] as const,
    /** `{ module, items }` */
    module: (moduleId: number) => ['admin', 'curriculum', 'module', String(moduleId)] as const,
    lesson: (lessonId: number) => ['admin', 'curriculum', 'lesson', String(lessonId)] as const,
    quiz: (quizId: number) => ['admin', 'curriculum', 'quiz', String(quizId)] as const,
    tags: ['admin', 'curriculum', 'tags'] as const,
    difficulties: ['admin', 'curriculum', 'difficulties'] as const,
    categories: ['admin', 'curriculum', 'categories'] as const,
  },
  learn: {
    overview: ['learn', 'overview'] as const,
    module: (moduleId: string | number) => ['learn', 'modules', String(moduleId)] as const,
    moduleLessons: (moduleId: string | number) =>
      ['learn', 'modules', String(moduleId), 'lessons'] as const,
    lesson: (lessonId: string | number) => ['learn', 'lessons', String(lessonId)] as const,
    /** AI mentor lesson context for an item. */
    lessonContext: (itemId: number) => ['learn', 'lessons', String(itemId), 'context'] as const,
    quizzes: (moduleId: string | number) =>
      ['learn', 'modules', String(moduleId), 'quizzes'] as const,
    courses: ['learn', 'courses'] as const,
    course: (courseId: number) => ['learn', 'courses', String(courseId)] as const,
    courseModules: (courseId: number) => ['learn', 'courses', String(courseId), 'modules'] as const,
    courseResources: (courseId: number) =>
      ['learn', 'courses', String(courseId), 'resources'] as const,
    moduleItems: (moduleId: number) => ['learn', 'modules', String(moduleId), 'items'] as const,
    labs: ['learn', 'labs'] as const,
  },
  progress: {
    course: ['progress', 'course'] as const,
    modules: ['progress', 'modules'] as const,
    continue: ['progress', 'continue'] as const,
    activity: (limit: number) => ['progress', 'activity', String(limit)] as const,
    quizMeta: (quizId: string | number) => ['progress', 'quizzes', String(quizId)] as const,
    quizQuestions: (quizId: string | number) =>
      ['progress', 'quizzes', String(quizId), 'questions'] as const,
    quizAttempts: (quizId: string | number) =>
      ['progress', 'quizzes', String(quizId), 'attempts'] as const,
    classStudents: (classId: string | number) =>
      ['progress', 'classes', String(classId), 'students'] as const,
    studentDetail: (classId: string | number, userId: number | null) =>
      ['progress', 'classes', String(classId), 'students', String(userId)] as const,
    orgStudents: (orgId: number | null) => ['progress', 'orgs', String(orgId), 'students'] as const,
    adminUser: (userId: string | number) => ['progress', 'admin', 'users', String(userId)] as const,
    courses: ['progress', 'courses'] as const,
    courseDetail: (courseId: number) => ['progress', 'courses', String(courseId)] as const,
    courseModules: (courseId: number) =>
      ['progress', 'courses', String(courseId), 'modules'] as const,
    moduleItems: (moduleId: number) => ['progress', 'modules', String(moduleId), 'items'] as const,
    quizStatus: (quizId: number) => ['progress', 'quizzes', String(quizId), 'status'] as const,
    quizAttempt: (attemptId: number) => ['progress', 'quiz-attempts', String(attemptId)] as const,
    quizReview: (attemptId: number) =>
      ['progress', 'quiz-attempts', String(attemptId), 'review'] as const,
  },
  labs: {
    all: ['labs'] as const,
    health: ['labs', 'health'] as const,
    detail: (labId: string | number) => ['labs', String(labId)] as const,
    detailBySlug: (slug: string) => ['labs', 'slug', slug] as const,
    activeInstance: ['labs', 'instances', 'active'] as const,
    vpnConfig: ['labs', 'vpn', 'config'] as const,
    tracks: ['tracks'] as const,
    trackDetail: (trackId: string | number) => ['tracks', String(trackId)] as const,
    trackProgress: (trackId: string | number) => ['tracks', String(trackId), 'progress'] as const,
    aiMentorSession: (lessonId: number) =>
      ['labs', 'ai-mentor', 'session', String(lessonId)] as const,
    /** Learner step state (`LabStepsStateDto`): the single source for step progress. */
    steps: (labId: number) => ['labs', String(labId), 'steps'] as const,
    /** Lab walkthrough markdown (`GET /labs/:labId/walkthrough`). */
    walkthrough: (labId: number) => ['labs', String(labId), 'walkthrough'] as const,
    /** Presigned slide deck URL (`GET /labs/:labId/slides`). */
    slides: (labId: number) => ['labs', String(labId), 'slides'] as const,
  },
  adminLabs: {
    tracks: (params: string) => ['admin', 'tracks', params] as const,
    instances: (params: string) => ['admin', 'lab-instances', params] as const,
    /** Prefix of every instances query (`['admin', 'lab-instances']`); invalidate after end/delete. */
    instancesRoot: ['admin', 'lab-instances'] as const,
    list: ['admin', 'labs', 'list'] as const,
    detail: (labId: number) => ['admin', 'labs', 'detail', String(labId)] as const,
    images: ['admin', 'lab-images'] as const,
    trackList: ['admin', 'tracks', 'list'] as const,
    track: (trackId: number) => ['admin', 'tracks', 'detail', String(trackId)] as const,
  },
  /** Admin R2 media library (`/admin/media`). Prefix `all` to refresh every view. */
  media: {
    all: ['admin', 'media'] as const,
    folder: (prefix: string) => ['admin', 'media', 'folder', prefix] as const,
    search: (params: string) => ['admin', 'media', 'search', params] as const,
    usage: (fileId: number) => ['admin', 'media', 'usage', String(fileId)] as const,
    previewUrl: (fileId: number) => ['admin', 'media', 'preview-url', String(fileId)] as const,
  },
  /** Decks, videos and attachments attached to a course, module or lab. */
  contentResources: {
    all: ['admin', 'content-resources'] as const,
    owner: (ownerType: string, ownerId: number) =>
      ['admin', 'content-resources', ownerType, String(ownerId)] as const,
  },
  // ─── F7 achievements, gamification & certification ───────────────────────
  gamification: {
    profile: ['gamification', 'me'] as const,
    badgeCatalog: ['gamification', 'badges'] as const,
    achievementCatalog: ['gamification', 'achievements'] as const,
    pointsHistory: (page: number) => ['gamification', 'points', 'history', String(page)] as const,
    /** Top bar XP chip (`GET /gamification/me/summary`). */
    summary: ['gamification', 'me', 'summary'] as const,
  },
  leaderboard: {
    seasons: ['leaderboard', 'seasons'] as const,
    seasonDetail: (seasonId: string | number) =>
      ['leaderboard', 'seasons', String(seasonId)] as const,
    global: (params: string) => ['leaderboard', 'global', params] as const,
    country: (countryCode: string, params: string) =>
      ['leaderboard', 'country', countryCode, params] as const,
    season: (seasonId: string | number, params: string) =>
      ['leaderboard', 'season', String(seasonId), params] as const,
    class: (classId: string | number) => ['leaderboard', 'class', String(classId)] as const,
    org: (orgId: string | number) => ['leaderboard', 'org', String(orgId)] as const,
  },
  certificates: {
    verify: (certNumber: string) => ['certificates', 'verify', certNumber] as const,
  },
  adminGamification: {
    badges: ['admin', 'gamification', 'badges'] as const,
    achievements: ['admin', 'gamification', 'achievements'] as const,
    seasons: ['admin', 'gamification', 'seasons'] as const,
  },
  // ─── F8 analytics, notifications & platform operations ───────────────────
  notifications: {
    inbox: (page: number, unreadOnly: boolean) =>
      ['notifications', 'inbox', String(page), String(unreadOnly)] as const,
    inboxPrefix: ['notifications', 'inbox'] as const,
    unreadCount: ['notifications', 'inbox', 'unread-count'] as const,
    preferences: ['notifications', 'preferences'] as const,
  },
  announcements: {
    published: ['announcements', 'published'] as const,
  },
  community: {
    reviews: (targetType: string, targetId: number) =>
      ['community', 'reviews', targetType, String(targetId)] as const,
    comments: (targetType: string, targetId: number) =>
      ['community', 'comments', targetType, String(targetId)] as const,
  },
  events: {
    list: (page: number, upcomingOnly: boolean) =>
      ['events', String(page), String(upcomingOnly)] as const,
    listPrefix: ['events'] as const,
  },
  adminNotifications: {
    announcements: ['admin', 'announcements'] as const,
  },
  adminEvents: {
    listPrefix: ['admin', 'events'] as const,
    attendees: (eventId: number, page = 1) =>
      ['admin', 'events', String(eventId), 'attendees', String(page)] as const,
  },
  adminModeration: {
    reviews: (status: string, page: number) =>
      ['admin', 'moderation', 'reviews', status, String(page)] as const,
    reviewsPrefix: ['admin', 'moderation', 'reviews'] as const,
    comments: (page: number) => ['admin', 'moderation', 'comments', String(page)] as const,
    commentsPrefix: ['admin', 'moderation', 'comments'] as const,
    reports: (status: string, page: number, scope: string = 'platform') =>
      ['admin', 'moderation', 'reports', status, String(page), scope] as const,
    reportsPrefix: ['admin', 'moderation', 'reports'] as const,
  },
  adminEmailTemplates: {
    list: ['admin', 'email-templates'] as const,
  },
  adminFiles: {
    list: (params: string) => ['admin', 'files', params] as const,
    listPrefix: ['admin', 'files'] as const,
  },
  adminAnalytics: {
    overview: ['admin', 'analytics', 'overview'] as const,
    activity: (days: number) => ['admin', 'analytics', 'activity', String(days)] as const,
    detailed: ['admin', 'analytics', 'detailed'] as const,
    observability: (range: string) => ['admin', 'analytics', 'observability', range] as const,
  },
  // ─── F9 billing, subscriptions & payment methods ───────────────────────
  billing: {
    current: ['billing', 'current'] as const,
    plans: ['billing', 'plans'] as const,
    paymentMethods: ['billing', 'payment-methods'] as const,
    orders: (page: number) => ['billing', 'orders', String(page)] as const,
    invoices: (page: number) => ['billing', 'invoices', String(page)] as const,
    portalSession: ['billing', 'portal-session'] as const,
    orgOverview: (page: number, pageSize: number) =>
      ['billing', 'org-overview', String(page), String(pageSize)] as const,
  },
  adminBilling: {
    overview: ['admin', 'billing', 'overview'] as const,
    subscriptions: (params: string) => ['admin', 'billing', 'subscriptions', params] as const,
    orders: (params: string) => ['admin', 'billing', 'orders', params] as const,
    coupons: (params: string) => ['admin', 'billing', 'coupons', params] as const,
  },
} as const;
