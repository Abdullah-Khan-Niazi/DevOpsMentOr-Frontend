import { ErrorState, LoadingState } from '@/shared/components';
import { useMyProfile } from '../hooks';
import { MediaUpload } from './MediaUpload';
import { ProfileForm } from './ProfileForm';
import { SkillsManager } from './SkillsManager';

/** Account settings, Profile section: photos, public profile details and skills. */
export function ProfileSection() {
  const { me, profile, isLoading, isError, error, refetch } = useMyProfile();

  if (isError) {
    return (
      <ErrorState message={error?.message ?? 'Unable to load your profile.'} onRetry={refetch} />
    );
  }
  if (isLoading || !me || !profile) return <LoadingState label="Loading profile" />;

  return (
    <>
      <section data-settings-block>
        <h3 className="settings-block__title">Photos</h3>
        <MediaUpload avatarUrl={profile.avatarUrl} coverPhotoUrl={profile.coverPhotoUrl} />
      </section>
      <section data-settings-block>
        <h3 className="settings-block__title">Profile details</h3>
        <ProfileForm userId={me.userId} initial={profile} />
      </section>
      <section data-settings-block>
        <h3 className="settings-block__title">Skills</h3>
        <SkillsManager />
      </section>
    </>
  );
}

export default ProfileSection;
