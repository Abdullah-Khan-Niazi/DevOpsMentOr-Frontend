import { Navigate, useLocation } from 'react-router-dom';
import { LoginForm } from '../components/LoginForm';
import { AuthLayout } from '../components/AuthLayout';
import { InlineAlert } from '@/shared/components';
import { useAuthStore } from '../stores/authStore';
import { getDefaultRouteForUser } from '../utils/rbac';
import '../styles/auth.css';

export default function LoginPage() {
  const { isAuthenticated, user } = useAuthStore();
  const location = useLocation();
  const navState = location.state as { verified?: boolean; notice?: string } | null;
  const verified = navState?.verified;
  const notice = navState?.notice;

  if (isAuthenticated) {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Pick up where you left off." scene="login">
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
