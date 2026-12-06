import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  Drawer,
  Input,
  InlineAlert,
  PropertyList,
  StatBlocks,
  ToggleBlock,
  toast,
} from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import {
  useAdjustPoints,
  useAdminAchievements,
  useAdminBadges,
  useAdminSeasons,
  useInvalidateCertificate,
  useRecomputeLeaderboard,
} from '../hooks/useAdminGamification';

export type GamificationSection = 'badges' | 'achievements' | 'seasons';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

interface AdjustDraft {
  targetUserId: string;
  pointsChange: string;
  description: string;
}

const EMPTY_DRAFT: AdjustDraft = { targetUserId: '', pointsChange: '', description: '' };
const MIN_DESCRIPTION_LENGTH = 5;

interface AdjustErrors {
  targetUserId?: string;
  pointsChange?: string;
  description?: string;
}

/** Returns the exact fix for each invalid field, or an empty object when the draft is valid. */
function validateAdjustDraft(draft: AdjustDraft): AdjustErrors {
  const errors: AdjustErrors = {};
  const userId = Number(draft.targetUserId);
  if (!Number.isInteger(userId) || userId <= 0) {
    errors.targetUserId = 'Enter a user ID as a whole number, like 42';
  }
  const points = Number(draft.pointsChange);
  if (!Number.isInteger(points) || points === 0) {
    errors.pointsChange = "Enter a whole number that isn't 0, like -25 or +100";
  }
  const reasonLength = draft.description.trim().length;
  if (reasonLength < MIN_DESCRIPTION_LENGTH) {
    const more = MIN_DESCRIPTION_LENGTH - reasonLength;
    errors.description = `Add ${more} more ${more === 1 ? 'character' : 'characters'} to the reason`;
  }
  return errors;
}

/** SCR-F7-06: admin gamification overview: catalogue totals, the live season and corrections. */
export function AdminGamificationPage({
  onOpenSection,
}: {
  onOpenSection?: (section: GamificationSection) => void;
} = {}) {
  // Captured once per mount: live/next season classification needs a stable clock during render.
  const [now] = useState(() => Date.now());
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [invalidateOpen, setInvalidateOpen] = useState(false);
  const badges = useAdminBadges().query;
  const achievements = useAdminAchievements().query;
  const seasons = useAdminSeasons().query;
  const [draft, setDraft] = useState<AdjustDraft>(EMPTY_DRAFT);
  const [adjustErrors, setAdjustErrors] = useState<AdjustErrors>({});
  const [confirmAdjust, setConfirmAdjust] = useState(false);
  const [invalidateId, setInvalidateId] = useState('');
  const [invalidateError, setInvalidateError] = useState<string | undefined>(undefined);
  const [confirmInvalidate, setConfirmInvalidate] = useState(false);
  const [confirmRecompute, setConfirmRecompute] = useState(false);

  const adjust = useAdjustPoints();
  const invalidate = useInvalidateCertificate();
  const recompute = useRecomputeLeaderboard();

  const reviewAdjustment = (): void => {
    const errors = validateAdjustDraft(draft);
    setAdjustErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setConfirmAdjust(true);
  };

  const applyAdjustment = (): Promise<void> =>
    adjust
      .mutateAsync({
        targetUserId: Number(draft.targetUserId),
        pointsChange: Number(draft.pointsChange),
        description: draft.description.trim(),
      })
      .then((result) => {
        setConfirmAdjust(false);
        setAdjustOpen(false);
        setDraft(EMPTY_DRAFT);
        toast.success(`Adjustment applied. New balance: ${result.newBalance} pts.`);
      });

  const reviewInvalidate = (): void => {
    const certId = Number(invalidateId);
    if (!Number.isInteger(certId) || certId <= 0) {
      setInvalidateError('Enter a certificate ID as a whole number, like 12');
      return;
    }
    setInvalidateError(undefined);
    setConfirmInvalidate(true);
  };

  const invalidateNow = (): Promise<void> =>
    invalidate.mutateAsync(Number(invalidateId)).then(() => {
      setConfirmInvalidate(false);
      setInvalidateOpen(false);
      setInvalidateId('');
      toast.success('Certificate invalidated.');
    });

  const recomputeNow = (): Promise<void> =>
    recompute.mutateAsync().then((result) => {
      setConfirmRecompute(false);
      toast.success(
        `Leaderboard recomputed. ${result.processedUsers} user${result.processedUsers === 1 ? '' : 's'}, ${result.snapshotRows} history row${result.snapshotRows === 1 ? '' : 's'}.`,
      );
    });

  const adjustAmount = Number(draft.pointsChange);
  const adjustSummary =
    Number.isInteger(adjustAmount) && adjustAmount !== 0
      ? `${adjustAmount > 0 ? 'Add' : 'Remove'} ${Math.abs(adjustAmount)} points ${adjustAmount > 0 ? 'to' : 'from'} user ${draft.targetUserId}.`
      : '';

  const allSeasons = seasons.data ?? [];
  const liveSeason = allSeasons.find(
    (season) =>
      season.isActive &&
      new Date(season.startDate).getTime() <= now &&
      new Date(season.endDate).getTime() >= now,
  );
  const nextSeason = allSeasons
    .filter((season) => season.isActive && new Date(season.startDate).getTime() > now)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const badgeRows = badges.data ?? [];
  const achievementRows = achievements.data ?? [];

  return (
    <div className="grid gap-8">
      <StatBlocks
        loading={badges.isLoading || achievements.isLoading || seasons.isLoading}
        items={[
          {
            label: 'Badges',
            value: badgeRows.length,
            hint: `${badgeRows.filter((b) => b.isHidden).length} hidden`,
            onClick: onOpenSection ? () => onOpenSection('badges') : undefined,
          },
          {
            label: 'Achievements',
            value: achievementRows.length,
            hint: `${achievementRows.filter((a) => a.isActive).length} active`,
            onClick: onOpenSection ? () => onOpenSection('achievements') : undefined,
          },
          {
            label: 'Current season',
            value: liveSeason ? liveSeason.seasonName : 'None',
            hint: liveSeason
              ? `Ends ${formatDate(liveSeason.endDate)}`
              : nextSeason
                ? `${nextSeason.seasonName} starts ${formatDate(nextSeason.startDate)}`
                : 'No season scheduled',
            tone: liveSeason ? 'neutral' : 'warning',
            onClick: onOpenSection ? () => onOpenSection('seasons') : undefined,
          },
        ]}
      />

      <ToggleBlock title="Corrections" icon="edit">
        <PropertyList
          items={[
            {
              label: 'Adjust points',
              icon: 'star',
              value: (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted">
                    Add or remove points for one learner. Every change is a permanent ledger entry.
                  </span>
                  <Button variant="secondary" size="sm" onClick={() => setAdjustOpen(true)}>
                    Adjust points
                  </Button>
                </div>
              ),
            },
            {
              label: 'Invalidate certificate',
              icon: 'verified',
              value: (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted">
                    Mark an issued certificate as invalid. Verification keeps working but reports it
                    as invalid.
                  </span>
                  <Button variant="secondary" size="sm" onClick={() => setInvalidateOpen(true)}>
                    Invalidate
                  </Button>
                </div>
              ),
            },
            {
              label: 'Recompute leaderboard',
              icon: 'leaderboard',
              value: (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted">
                    Rebuild global standings from the points ledger now instead of waiting for the
                    scheduled run.
                  </span>
                  <Button variant="secondary" size="sm" onClick={() => setConfirmRecompute(true)}>
                    Recompute
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </ToggleBlock>

      <Drawer
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Adjust points"
        dirty={JSON.stringify(draft) !== JSON.stringify(EMPTY_DRAFT)}
        footer={(requestClose) => (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={requestClose}>
              Cancel
            </Button>
            <Button onClick={reviewAdjustment}>Review adjustment</Button>
          </div>
        )}
      >
        <div className="grid gap-4">
          <InlineAlert tone="warning">
            Corrections are ledger entries, so every adjustment is permanent.
          </InlineAlert>
          <Input
            label="User ID"
            name="targetUserId"
            type="number"
            placeholder="42"
            hint="The number in the user's admin page address, /admin/users/42."
            value={draft.targetUserId}
            error={adjustErrors.targetUserId}
            onChange={(e) => {
              setDraft({ ...draft, targetUserId: e.target.value });
              setAdjustErrors((prev) => ({ ...prev, targetUserId: undefined }));
            }}
          />
          <Input
            label="Points change"
            name="pointsChange"
            type="number"
            placeholder="-25 or +100"
            value={draft.pointsChange}
            error={adjustErrors.pointsChange}
            onChange={(e) => {
              setDraft({ ...draft, pointsChange: e.target.value });
              setAdjustErrors((prev) => ({ ...prev, pointsChange: undefined }));
            }}
          />
          <Input
            label="Reason"
            name="description"
            placeholder="Why the balance changes"
            value={draft.description}
            error={adjustErrors.description}
            onChange={(e) => {
              setDraft({ ...draft, description: e.target.value });
              setAdjustErrors((prev) => ({ ...prev, description: undefined }));
            }}
          />
        </div>
      </Drawer>

      <Drawer
        open={invalidateOpen}
        onClose={() => setInvalidateOpen(false)}
        title="Invalidate a certificate"
        dirty={invalidateId !== ''}
        footer={(requestClose) => (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={requestClose}>
              Cancel
            </Button>
            <Button variant="danger" onClick={reviewInvalidate}>
              Invalidate certificate
            </Button>
          </div>
        )}
      >
        <Input
          label="Certificate ID"
          name="certId"
          type="number"
          placeholder="12"
          value={invalidateId}
          error={invalidateError}
          onChange={(e) => {
            setInvalidateId(e.target.value);
            setInvalidateError(undefined);
          }}
        />
      </Drawer>

      <ConfirmDialog
        open={confirmAdjust}
        tone="warning"
        title="Apply this adjustment?"
        message={adjustSummary}
        consequence="Corrections are ledger entries, so every adjustment is permanent."
        confirmLabel="Apply adjustment"
        statusLabels={{ loading: 'Applying…', success: 'Applied', error: "Couldn't apply" }}
        onCancel={() => setConfirmAdjust(false)}
        onConfirm={applyAdjustment}
        onError={(error) =>
          toast.error(getErrorMessage(error, 'Could not apply the adjustment. Try again.'))
        }
      />
      <ConfirmDialog
        open={confirmInvalidate}
        tone="danger"
        title="Invalidate this certificate?"
        message={`Certificate #${invalidateId} will be marked as invalid.`}
        consequence="Verification requests will still return the holder details but report the certificate as invalid. This cannot be undone."
        confirmLabel="Invalidate certificate"
        statusLabels={{
          loading: 'Invalidating…',
          success: 'Invalidated',
          error: "Couldn't invalidate",
        }}
        onCancel={() => setConfirmInvalidate(false)}
        onConfirm={invalidateNow}
        onError={(error) =>
          toast.error(getErrorMessage(error, 'Could not invalidate the certificate. Try again.'))
        }
      />
      <ConfirmDialog
        open={confirmRecompute}
        tone="default"
        title="Recompute global leaderboard?"
        message="Recalculate global standings from the points ledger now instead of waiting for the scheduled run."
        consequence="This also writes a leaderboard history snapshot."
        confirmLabel="Recompute"
        statusLabels={{ loading: 'Recomputing…', success: 'Done', error: "Couldn't recompute" }}
        onCancel={() => setConfirmRecompute(false)}
        onConfirm={recomputeNow}
        onError={(error) =>
          toast.error(getErrorMessage(error, 'Could not recompute the leaderboard. Try again.'))
        }
      />
    </div>
  );
}

export default AdminGamificationPage;
