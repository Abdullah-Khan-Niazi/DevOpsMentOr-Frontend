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
  const other = isFollowing ? follow : unfollow;
  const mutation = other.isPending || other.isSuccess ? other : active;
  const status: ButtonStatus =
    mutation.status === 'pending'
      ? 'loading'
      : mutation.status === 'success'
        ? 'success'
        : mutation.status === 'error'
          ? 'error'
          : 'idle';

  const handleClick = () => {
    follow.reset();
    unfollow.reset();
    active.mutate(undefined, { onError: (error) => toast.error(error.message) });
  };

  return (
    <Button
      type="button"
      variant={isFollowing ? 'secondary' : 'primary'}
      size="sm"
      status={status}
      statusLabels={{
        loading: isFollowing ? 'Unfollowing…' : 'Following…',
        success: isFollowing ? 'Following' : 'Unfollowed',
        error: "Couldn't update",
      }}
      onStatusSettled={() => {
        follow.reset();
        unfollow.reset();
      }}
      onClick={handleClick}
    >
      {isFollowing ? 'Following' : 'Follow'}
    </Button>
  );
}

export default FollowButton;
