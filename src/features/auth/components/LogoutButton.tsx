import { useLogout } from '../hooks';
import { Button } from '@/shared/components';

export function LogoutButton() {
  const logout = useLogout();

  return (
    <Button
      variant="ghost"
      size="sm"
      status={logout.isPending ? 'loading' : 'idle'}
      statusLabels={{ loading: 'Signing out…' }}
      disabled={logout.isPending}
      onClick={() => logout.mutate()}
      aria-label="Log out"
    >
      Log out
    </Button>
  );
}
