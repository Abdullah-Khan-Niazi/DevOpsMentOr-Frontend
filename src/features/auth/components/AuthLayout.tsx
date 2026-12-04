import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, IconButton, ProgressBar } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { AuthContextPanel, type AuthScene } from './AuthContextPanel';

interface AuthLayoutProps {
  title: string;
  /** One warm line under the title. */
  subtitle?: string;
  /** Drives the mascot line, orb state and terminal command on the left. */
  scene?: AuthScene;
  /** Wizard mode: a progress bar with a back arrow replaces the homepage link. */
  progress?: { value: number; max: number; label: string; onBack: () => void };
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, scene, progress, children }: AuthLayoutProps) {
  return (
    <div className="auth-page">
      <AuthContextPanel scene={scene} />

      <main className="auth-panel">
        <div className="auth-panel__inner">
          <div className="auth-topbar">
            {progress ? (
              <>
                <IconButton
                  icon="arrow-left"
                  label="Back"
                  onClick={progress.onBack}
                  showTooltip={false}
                />
                <ProgressBar
                  value={progress.value}
                  max={progress.max}
                  label={progress.label}
                  className="auth-topbar__progress"
                />
              </>
            ) : (
              <Link to={ROUTES.HOME} className="auth-back-link">
                <Icon name="arrow-left" size={16} className="auth-back-link__icon" />
                <span>Back to Homepage</span>
              </Link>
            )}
          </div>
          <div key={title} className="auth-heading motion-axis-x-enter">
            <h1 className="auth-title">{title}</h1>
            {subtitle ? <p className="auth-sub">{subtitle}</p> : null}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
