import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { AuthContextPanel } from './AuthContextPanel';

interface AuthLayoutProps {
  title: string;
  children: ReactNode;
}

export function AuthLayout({ title, children }: AuthLayoutProps) {
  return (
    <div className="auth-page">
      <AuthContextPanel />

      <main className="auth-panel">
        <div className="auth-panel__inner">
          <div className="mb-4">
            <Link to={ROUTES.HOME} className="auth-back-link">
              <Icon name="arrow-left" size={16} className="auth-back-link__icon" />
              <span>Back to Homepage</span>
            </Link>
          </div>
          <h1 className="auth-title">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
