import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { LoginForm } from '../components/LoginForm';
import { AuthLayout } from '../components/AuthLayout';
import { InlineAlert } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { safeRedirectPath } from '@/shared/utils/safeUrl';
import { useAuthStore } from '../stores/authStore';
import { getDefaultRouteForUser } from '../utils/rbac';
import '../styles/auth.css';

export default function LoginPage() {
  const { isAuthenticated, user } = useAuthStore();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const requested = safeRedirectPath(searchParams.get('redirect'));
  const redirectTarget = requested && requested !== ROUTES.DASHBOARD ? requested : null;
  // Sent here from an invitation link: say what happens next.
  const fromInvitation = (searchParams.get('redirect') ?? '').startsWith(ROUTES.ENROLL_ACCEPT);
  const navState = location.state as { verified?: boolean; notice?: string } | null;
  const verified = navState?.verified;
  const notice = navState?.notice;

  if (isAuthenticated) {
    // A signed-in visitor (or one who just signed in) continues to where they were headed.
    return <Navigate to={redirectTarget ?? getDefaultRouteForUser(user)} replace />;
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Pick up where you left off." scene="login">
      {fromInvitation ? (
        <InlineAlert tone="info" className="mb-4">
          Sign in with the email your invitation was sent to. You will come straight back to accept
          it.
        </InlineAlert>
      ) : null}
      {notice ? (
        <InlineAlert tone="error" title="Sign-in not completed">
          {notice}
        </InlineAlert>
      ) : null}
      {verified ? (
        <p className="auth-alert auth-alert--success auth-alert--margin" role="status">
          Email verified. Sign in to continue.
        </p>
      ) : null}
      <LoginForm />
    </AuthLayout>
  );
}
