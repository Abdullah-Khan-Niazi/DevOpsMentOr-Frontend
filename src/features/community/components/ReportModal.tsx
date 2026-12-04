import '../styles/community.css';
import { useId, useState } from 'react';
import {
  Button,
  InlineAlert,
  Modal,
  Select,
  Textarea,
  toast,
  type ButtonStatus,
} from '@/shared/components';
import { precise } from '@/shared/validation';

import { asApiError, describeAuthFailure } from '@/shared/utils';
import { useCreateReport } from '../hooks/useCommunity';
import { REPORT_REASONS } from '../types';
import type { ReportTargetType } from '../types';

const DETAILS_LIMIT = 1000;
const detailsCheck = precise.validator(precise.length({ max: DETAILS_LIMIT }));

// SCR-F8-07: report-content modal. `reportReason` comes from a fixed
// select (reasons seeded in `system_settings.reports.reason_categories`);
// the reported content is never echoed back (backend never returns it).

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: number;
}

export function ReportModal({ open, onClose, targetType, targetId }: ReportModalProps) {
  const reasonId = useId();
  const createReport = useCreateReport();
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ButtonStatus>('idle');
  const [failure, setFailure] = useState<string | null>(null);

  const detailsError = detailsCheck(description);

  const handleSubmit = () => {
    if (detailsError) return;
    setFailure(null);
    setStatus('loading');
    createReport.mutate(
      {
        targetType,
        targetId,
        reportReason,
        description: description.trim() || null,
      },
      {
        onSuccess: () => {
          setStatus('idle');
          setDescription('');
          toast.success('Report filed. Moderators will review it shortly.');
          onClose();
        },
        onError: (error) => {
          setStatus('error');
          setFailure(describeAuthFailure(asApiError(error), 'file the report'));
        },
      },
    );
  };

  return (
    <Modal open={open} onClose={onClose} title="Report content">
      <div className="report-modal">
        <Select
          id={reasonId}
          label="Reason"
          value={reportReason}
          onChange={(event) => setReportReason(event.target.value)}
          options={REPORT_REASONS.map((reason) => ({ value: reason, label: reason }))}
        />
        <Textarea
          label="Details (optional)"
          rows={4}
          hint="Add anything that helps moderators, up to 1000 characters."
          showCount
          softMaxLength={DETAILS_LIMIT}
          validate={detailsCheck}
          error={detailsError ?? undefined}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        {failure ? (
          <InlineAlert tone="error" title="Report not filed">
            {failure}
          </InlineAlert>
        ) : null}
        <div className="report-modal__actions">
          <Button variant="secondary" onClick={onClose} disabled={createReport.isPending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleSubmit}
            status={status}
            statusLabels={{ loading: 'Filing…', success: 'Filed', error: "Couldn't file" }}
            onStatusSettled={() => setStatus('idle')}
            disabled={Boolean(detailsError)}
          >
            Submit report
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default ReportModal;
