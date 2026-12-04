import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SiteLogo } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { usePointerTilt } from '@/shared/hooks/usePointerTilt';
import { useTypewriter } from '@/shared/hooks/useTypewriter';
import { MentorOrb, type MentorOrbState } from '@/features/labs/components/MentorOrb';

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
  command: string;
  orb: MentorOrbState;
}

const SCENES: Record<AuthScene, SceneCopy> = {
  login: {
    say: 'Welcome back. Your lab VM missed you.',
    command: 'kubectl get pods --watch',
    orb: 'rest',
  },
  signup: {
    say: "Hi, I'm your Mentor. Let's get your first cluster running.",
    command: 'kind create cluster',
    orb: 'listening',
  },
  'account-type': {
    say: 'Pick the path that fits. You can change it later.',
    command: 'git checkout -b my-path',
    orb: 'thinking',
  },
  organization: {
    say: 'A team workspace. Nice. Give it a name people will recognise.',
    command: 'terraform plan -out=team',
    orb: 'working',
  },
  invitation: {
    say: 'Got an invite? Paste it and you are in.',
    command: 'ssh-add ~/.ssh/invite',
    orb: 'listening',
  },
  verify: {
    say: 'Check your inbox. Six digits and you are through.',
    command: 'echo $OTP | verify --email',
    orb: 'thinking',
  },
  finish: {
    say: 'Pipeline green. Your workspace is ready.',
    command: 'kubectl rollout status deploy/you',
    orb: 'success',
  },
  complete: {
    say: 'Hold on, wiring up your session.',
    command: 'docker compose up -d',
    orb: 'working',
  },
  error: {
    say: "That one didn't deploy. It happens to everyone. Try again.",
    command: 'kubectl logs --previous',
    orb: 'error',
  },
  recover: {
    say: 'Locked out? Every engineer has been there. We will fix it.',
    command: 'sudo systemctl restart you',
    orb: 'thinking',
  },
  generic: {
    say: 'Practice on real infrastructure. I will keep you company.',
    command: 'kubectl get nodes',
    orb: 'rest',
  },
};

export function AuthContextPanel({ scene = 'generic' }: { scene?: AuthScene }) {
  const copy = SCENES[scene];
  const panelRef = useRef<HTMLElement | null>(null);
  const orbRef = usePointerTilt<HTMLDivElement>({ max: 0, scale: 1, trackRef: panelRef });
  const [hovered, setHovered] = useState(false);
  const { typed, done } = useTypewriter(copy.command);

  return (
    <aside
      className="auth-context"
      ref={panelRef}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <div className="auth-context__inner">
        <Link
          to={ROUTES.HOME}
          className="auth-context__logo-link"
          title="Return to DevOpsMentOr Homepage"
        >
          <SiteLogo />
        </Link>

        <div className="auth-mascot">
          <div className="auth-mascot__orb" ref={orbRef}>
            <MentorOrb state={copy.orb} size="lg" hovered={hovered} />
          </div>
          <p key={scene} className="auth-mascot__bubble motion-axis-y-enter" role="status">
            {copy.say}
          </p>
        </div>

        <div className="auth-terminal" aria-hidden="true">
          <span className="auth-terminal__prompt">$</span>
          <span className="auth-terminal__text">{typed}</span>
          <span className="auth-terminal__caret" data-done={done || undefined} />
        </div>
      </div>
    </aside>
  );
}
