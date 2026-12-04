import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useScrollReveal } from './hooks';
import { SiteLayout } from './components/SiteLayout';
import { Button, Card, Icon, Input, Textarea, type ButtonStatus } from '@/shared/components';
import { precise } from '@/shared/validation';
import { NodeGraph } from './components/NodeGraph';
import './ContactPage.css';

// Simulated submit latency (client-side stub, no backend call yet).
const SUBMIT_DELAY_MS = 600;
// How long the "Sent" label stays on the button before the success state cross-fades in.
const SENT_FLASH_MS = 700;

// ─── Zod Schemas (§5.6.2 inline validation, precise messages) ─────────────────

const institutionalSchema = z.object({
  fullName: precise.requiredText('Full name', { min: 2, max: 100 }),
  email: precise.email({ requiredMessage: 'Enter your institutional email address' }),
  institution: precise.requiredText('Institution', {
    min: 2,
    max: 150,
    message: 'Enter your institution name',
  }),
  message: precise.requiredText('Message', { min: 10, max: 2000, message: 'Enter a message' }),
});

const individualSchema = z.object({
  fullName: precise.requiredText('Full name', { min: 2, max: 100 }),
  email: precise.email(),
  message: precise.requiredText('Message', { min: 10, max: 2000, message: 'Enter a message' }),
});

type InstitutionalFormData = z.infer<typeof institutionalSchema>;
type IndividualFormData = z.infer<typeof individualSchema>;
type ContactPath = 'institutional' | 'individual';

export default function ContactPage() {
  const [searchParams] = useSearchParams();
  const isInstitutionalQuery = searchParams.get('inquiry') === 'institution';

  const [submittedPath, setSubmittedPath] = useState<ContactPath | null>(null);
  const [sending, setSending] = useState<{ path: ContactPath; status: ButtonStatus } | null>(null);
  const isSubmitting = sending !== null;
  const successTitleRef = useRef<HTMLHeadingElement>(null);

  const headerRevealRef = useScrollReveal();
  const formsRevealRef = useScrollReveal();

  // Simulated submit: loading, then "Sent" on the button; the timer is cleared on unmount.
  useEffect(() => {
    if (sending?.status !== 'loading') return;
    const timer = window.setTimeout(
      () => setSending({ path: sending.path, status: 'success' }),
      SUBMIT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [sending]);

  // Move focus to the confirmation so keyboard and screen reader users land on it.
  useEffect(() => {
    if (submittedPath !== null) successTitleRef.current?.focus();
  }, [submittedPath]);

  // React Hook Form setups: validate on blur, then live once touched
  const {
    register: registerInst,
    handleSubmit: handleSubmitInst,
    formState: { errors: errorsInst },
  } = useForm<InstitutionalFormData>({
    resolver: zodResolver(institutionalSchema),
    mode: 'onTouched',
  });

  const {
    register: registerInd,
    handleSubmit: handleSubmitInd,
    formState: { errors: errorsInd },
  } = useForm<IndividualFormData>({
    resolver: zodResolver(individualSchema),
    mode: 'onTouched',
  });

  const onInstitutionalSubmit = (_data: InstitutionalFormData) =>
    setSending({ path: 'institutional', status: 'loading' });
  const onIndividualSubmit = (_data: IndividualFormData) =>
    setSending({ path: 'individual', status: 'loading' });

  const onSettled = () => {
    if (sending) setSubmittedPath(sending.path);
    setSending(null);
  };

  const formsHidden = submittedPath !== null;

  return (
    <SiteLayout>
      <div className="contact-page">
        {/* ── §5.6.1 Header ─────────────────────────────────────────────── */}
        <section
          className="contact-header-section site-section--void"
          aria-labelledby="contact-headline"
        >
          <div className="site-container">
            <div className="site-reveal" ref={headerRevealRef}>
              <h1 id="contact-headline" className="contact-headline">
                Contact
              </h1>
            </div>
          </div>
        </section>

        {/* ── §5.6.2 Two-Path Split & Success Cross-Fade Container ──────── */}
        <section className="contact-main-section site-section--base" aria-label="Contact options">
          <div className="site-container contact-main-container">
            {/* Background NodeGraph visual (§3.5 / §5.6.2 diverging preset) */}
            <div className="contact-nodegraph-bg" aria-hidden="true">
              <NodeGraph seed="contact-paths" preset="diverging" width={720} height={320} />
            </div>

            <div className="site-reveal contact-forms-wrapper" ref={formsRevealRef}>
              {/* Form Cards State */}
              <div
                className={`contact-forms-grid site-stagger ${
                  formsHidden ? 'contact-forms-grid--hidden' : ''
                }`}
                inert={formsHidden}
              >
                {/* ── Card 1: institutions ──────────────────────────────────── */}
                <Card highlighted={isInstitutionalQuery} className="contact-card spot">
                  <div className="contact-card__header">
                    <h2 className="contact-card__title">Institutional Inquiry</h2>
                  </div>

                  <form
                    onSubmit={handleSubmitInst(onInstitutionalSubmit)}
                    className="contact-form"
                    aria-busy={sending?.path === 'institutional' || undefined}
                    noValidate
                  >
                    <Input
                      id="inst-fullname"
                      type="text"
                      label="Full Name"
                      required
                      autoComplete="name"
                      placeholder="Dr. Jane Doe"
                      error={errorsInst.fullName?.message}
                      {...registerInst('fullName')}
                    />
                    <Input
                      id="inst-email"
                      type="email"
                      label="Institutional Email"
                      required
                      autoComplete="email"
                      placeholder="j.doe@university.edu"
                      error={errorsInst.email?.message}
                      {...registerInst('email')}
                    />
                    <Input
                      id="inst-name"
                      type="text"
                      label="Institution"
                      required
                      autoComplete="organization"
                      placeholder="FAST-NUCES CFD"
                      error={errorsInst.institution?.message}
                      {...registerInst('institution')}
                    />
                    <Textarea
                      id="inst-message"
                      label="Message"
                      required
                      rows={4}
                      placeholder="Details about your cohort size or platform requirements..."
                      error={errorsInst.message?.message}
                      {...registerInst('message')}
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      status={sending?.path === 'institutional' ? sending.status : 'idle'}
                      statusLabels={{ loading: 'Sending inquiry', success: 'Inquiry sent' }}
                      statusResetMs={SENT_FLASH_MS}
                      onStatusSettled={onSettled}
                      disabled={isSubmitting && sending?.path !== 'institutional'}
                      className="contact-submit-btn"
                    >
                      Send inquiry
                    </Button>
                  </form>
                </Card>

                {/* ── Card 2: individuals ────────────────────────────────────── */}
                <Card className="contact-card spot">
                  <div className="contact-card__header">
                    <h2 className="contact-card__title">General / Support</h2>
                  </div>

                  <form
                    onSubmit={handleSubmitInd(onIndividualSubmit)}
                    className="contact-form"
                    aria-busy={sending?.path === 'individual' || undefined}
                    noValidate
                  >
                    <Input
                      id="ind-fullname"
                      type="text"
                      label="Full Name"
                      required
                      autoComplete="name"
                      placeholder="Alex Smith"
                      error={errorsInd.fullName?.message}
                      {...registerInd('fullName')}
                    />
                    <Input
                      id="ind-email"
                      type="email"
                      label="Email Address"
                      required
                      autoComplete="email"
                      placeholder="alex@example.com"
                      error={errorsInd.email?.message}
                      {...registerInd('email')}
                    />
                    <Textarea
                      id="ind-message"
                      label="Message"
                      required
                      rows={4}
                      placeholder="Questions or feedback about student lab access..."
                      error={errorsInd.message?.message}
                      {...registerInd('message')}
                    />

                    <Button
                      type="submit"
                      variant="secondary"
                      status={sending?.path === 'individual' ? sending.status : 'idle'}
                      statusLabels={{ loading: 'Sending message', success: 'Message sent' }}
                      statusResetMs={SENT_FLASH_MS}
                      onStatusSettled={onSettled}
                      disabled={isSubmitting && sending?.path !== 'individual'}
                      className="contact-submit-btn"
                    >
                      Send message
                    </Button>
                  </form>
                </Card>
              </div>

              {/* ── §5.6.3 Success State Cross-Fade Layer ───────────────────── */}
              <div
                className={`contact-success-container ${
                  submittedPath === null ? 'contact-success-container--hidden' : ''
                }`}
                inert={submittedPath === null}
                aria-live="polite"
              >
                <Card className="contact-success-card">
                  <div className="contact-success-content">
                    <span className="contact-success-icon" aria-hidden="true">
                      <Icon name="check-circle" size={40} />
                    </span>
                    <h2 className="contact-success-title" ref={successTitleRef} tabIndex={-1}>
                      Received. We&apos;ll respond within 2 business days.
                    </h2>
                    <p className="contact-success-body">
                      {submittedPath === 'institutional'
                        ? 'Thank you for contacting DevOpsMentOr. Your institutional inquiry has been routed to our team.'
                        : 'Thank you for contacting DevOpsMentOr. Your message has been routed to our team.'}
                    </p>

                    <Button variant="ghost" onClick={() => setSubmittedPath(null)}>
                      Send another message
                    </Button>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}
