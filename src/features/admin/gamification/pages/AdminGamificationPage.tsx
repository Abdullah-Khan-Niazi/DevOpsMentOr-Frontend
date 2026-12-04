import '../styles/gamification-admin.css';
import { useState } from 'react';
import {
  Button,
  Card,
  ConfirmDialog,
  Input,
  InlineAlert,
  PageHeader,
  toast,
} from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import {
  useAdjustPoints,
  useInvalidateCertificate,
  useRecomputeLeaderboard,
} from '../hooks/useAdminGamification';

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

/** SCR-F7-06: admin gamification dashboard - manual adjustments and oversight. */
export function AdminGamificationPage() {
  const [draft, setDraft] = useState<AdjustDraft>(EMPTY_DRAFT);
  const [adjustErrors, setAdjustErrors] = useState<AdjustErrors>({});
  const [adjustNotice, setAdjustNotice] = useState<string | null>(null);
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
    setAdjustNotice(null);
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
        setDraft(EMPTY_DRAFT);
        setAdjustNotice(`Adjustment applied. New balance: ${result.newBalance} pts.`);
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

  return (
    <div>
      <PageHeader title="Gamification" />

      <div className="gamification-admin__grid">
        <Card className="gamification-admin__card">
          <h2 className="gamification-admin__title">Adjust points</h2>
          <InlineAlert tone="warning">
            Corrections are ledger entries, so every adjustment is permanent.
          </InlineAlert>
          <Input
            label="User ID"
            name="targetUserId"
            type="number"
            placeholder="42"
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
            label="Description"
            name="description"
            placeholder="Reason for the adjustment"
            value={draft.description}
            error={adjustErrors.description}
            onChange={(e) => {
              setDraft({ ...draft, description: e.target.value });
              setAdjustErrors((prev) => ({ ...prev, description: undefined }));
            }}
          />
          {adjustNotice ? <InlineAlert tone="success">{adjustNotice}</InlineAlert> : null}
          <div className="gamification-admin__actions">
            <Button onClick={reviewAdjustment}>Apply adjustment</Button>
          </div>
        </Card>

        <Card className="gamification-admin__card">
          <h2 className="gamification-admin__title">Invalidate certificate</h2>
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
          <div className="gamification-admin__actions">
            <Button variant="danger" onClick={reviewInvalidate}>
              Invalidate certificate
            </Button>
          </div>
        </Card>

        <Card className="gamification-admin__card">
          <h2 className="gamification-admin__title">Recompute leaderboard</h2>
          <div className="gamification-admin__actions">
            <Button variant="secondary" onClick={() => setConfirmRecompute(true)}>
              Recompute now
            </Button>
          </div>
        </Card>
      </div>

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
