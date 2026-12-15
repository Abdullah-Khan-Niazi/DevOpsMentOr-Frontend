import { Link } from 'react-router-dom';
import { SiteLogo } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { Starfield } from '@/shared/components/Starfield';
import { LabClip } from '@/shared/components/LabClip/LabClip';

/** Details of the invitation being accepted, shown over the stars instead of the lab clip. */
export interface AuthInvitation {
  headline: string;
  rows: ReadonlyArray<readonly [label: string, value: string]>;
}

export type AuthScene =
  | 'login'
  | 'signup'
  | 'account-type'
  | 'organization'
  | 'invitation'
  | 'verify'
  | 'finish'
  | 'complete'
  | 'error'
  | 'recover'
  | 'generic';

interface SceneCopy {
  say: string;
}

const SCENES: Record<AuthScene, SceneCopy> = {
  login: {
    say: 'Welcome back. Your lab VM missed you.',
  },
  signup: {
    say: "Hi, I'm your Mentor. Let's get your first cluster running.",
  },
  'account-type': {
    say: 'Pick the path that fits. You can change it later.',
  },
  organization: {
    say: 'A team workspace. Nice. Give it a name people will recognise.',
  },
  invitation: {
    say: 'Got an invite? Paste it and you are in.',
  },
  verify: {
    say: 'Check your inbox. Six digits and you are through.',
  },
  finish: {
    say: 'Pipeline green. Your workspace is ready.',
  },
  complete: {
    say: 'Hold on, wiring up your session.',
  },
  error: {
    say: "That one didn't deploy. It happens to everyone. Try again.",
  },
  recover: {
    say: 'Locked out? Every engineer has been there. We will fix it.',
  },
  generic: {
    say: 'Practice on real infrastructure. I will keep you company.',
  },
};

export function AuthContextPanel({
  scene = 'generic',
  invitation,
}: {
  scene?: AuthScene;
  invitation?: AuthInvitation;
}) {
  const copy = SCENES[scene];
  return (
    <aside className="auth-context">
      <Starfield />
      <div className="auth-context__inner">
        <Link
          to={ROUTES.HOME}
          className="auth-context__logo-link"
          title="Return to DevOpsMentOr Homepage"
        >
          <SiteLogo />
        </Link>

        {invitation ? (
          <section className="auth-invite" aria-label="Invitation details">
            <p className="auth-invite__headline">{invitation.headline}</p>
            <dl className="auth-invite__rows">
              {invitation.rows.map(([label, value]) => (
                <div key={label} className="auth-invite__row">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : scene === 'invitation' ? null : (
          <div className="auth-stage">
            <LabClip
              className="auth-stage__clip"
              description="A recording of a lab workspace: the learner types sudo in the terminal, then asks the AI Mentor a question and gets an answer."
            />
            <p key={scene} className="auth-stage__say motion-axis-y-enter" role="status">
              {copy.say}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
