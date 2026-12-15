import { Button, toast, type ButtonStatus } from '@/shared/components';
import { useFollow } from '../hooks';

interface FollowButtonProps {
  userId: number;
  isFollowing: boolean;
  isOwn: boolean;
}

export function FollowButton({ userId, isFollowing, isOwn }: FollowButtonProps) {
  const { follow, unfollow } = useFollow(userId);

  if (isOwn) {
    return null;
  }

  const active = isFollowing ? unfollow : follow;
  // The profile is patched optimistically, so `isFollowing` already shows the new state while the
  // request runs: the loader label follows the mutation that was started, not the prop.
  const mutation = follow.status !== 'idle' ? follow : unfollow.status !== 'idle' ? unfollow : null;
  const kind = mutation === follow ? 'follow' : 'unfollow';
  const status: ButtonStatus =
    mutation === null
      ? 'idle'
      : mutation.status === 'pending'
        ? 'loading'
        : mutation.status === 'success'
          ? 'success'
          : 'error';

  const run = (target: typeof follow) => {
    follow.reset();
    unfollow.reset();
    const undoTarget = target === follow ? unfollow : follow;
    target.mutate(undefined, {
      onSuccess: () =>
        toast.success(target === follow ? 'You are now following this learner' : 'Unfollowed', {
          action: { label: 'Undo', onClick: () => undoTarget.mutate() },
        }),
      onError: () => toast.error("Couldn't update. Your follow status is unchanged."),
    });
  };

  return (
    <Button
      type="button"
      variant={isFollowing ? 'secondary' : 'primary'}
      size="sm"
      status={status}
      statusLabels={{
        loading: kind === 'follow' ? 'Following…' : 'Unfollowing…',
        success: kind === 'follow' ? 'Following' : 'Unfollowed',
        error: "Couldn't update",
      }}
      onStatusSettled={() => {
        follow.reset();
        unfollow.reset();
      }}
      onClick={() => run(active)}
    >
      {isFollowing ? 'Following' : 'Follow'}
    </Button>
  );
}

export default FollowButton;
