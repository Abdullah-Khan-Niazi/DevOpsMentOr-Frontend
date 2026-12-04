import { Button, type ButtonStatus, Card, Icon } from '@/shared/components';
import { useCopyToClipboard } from '@/shared/hooks';
import type { CertificateDto } from '../types';

// SCR-F7-01 certificate card: course title, validity (coloured icon plus text, no pill),
// certificate number, long issue date, grade, and owner actions. Download shows its own
// transient status on the button; copying the share link swaps the button label, no toast.

interface CertificateCardProps {
  certificate: CertificateDto;
  /** Download request state for this certificate (`loading` while the link is fetched). */
  downloadStatus?: ButtonStatus;
  onDownload: (certId: number) => void;
}

export function CertificateCard({
  certificate,
  downloadStatus = 'idle',
  onDownload,
}: CertificateCardProps) {
  const { copy, status: copyStatus } = useCopyToClipboard();
  const issued = new Date(certificate.issuedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <Card className="certificate-card spotlight-card spot">
      <div className="certificate-card__header">
        <h3 className="certificate-card__title">{certificate.courseTitle}</h3>
        <span
          className={`certificate-card__status certificate-card__status--${
            certificate.isValid ? 'valid' : 'invalid'
          }`}
        >
          <Icon
            name={certificate.isValid ? 'check-circle' : 'x-circle'}
            size={16}
            className={certificate.isValid ? 'text-success' : 'text-error'}
          />
          {certificate.isValid ? 'Valid' : 'Invalidated'}
        </span>
      </div>
      <p className="certificate-card__number">{certificate.certificateNumber}</p>
      <p className="certificate-card__meta">
        Issued {issued}
        {certificate.grade !== null ? ` · Grade ${certificate.grade}%` : ''}
      </p>
      <div className="certificate-card__actions">
        <Button
          size="sm"
          status={downloadStatus}
          statusLabels={{ loading: 'Starting download…', error: "Couldn't download" }}
          onClick={() => onDownload(certificate.certificateId)}
        >
          Download
        </Button>
        <Button
          size="sm"
          variant="secondary"
          status={copyStatus}
          statusLabels={{ success: 'Link copied', error: "Couldn't copy" }}
          onClick={() =>
            void copy(`${window.location.origin}/verify/${certificate.certificateNumber}`)
          }
        >
          Copy share link
        </Button>
      </div>
    </Card>
  );
}

export default CertificateCard;
