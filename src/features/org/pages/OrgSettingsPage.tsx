import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  ErrorState,
  Input,
  InlineAlert,
  NotionPage,
  NotionPageSkeleton,
  NotionTitle,
  PropertyList,
  Textarea,
  type ButtonStatus,
} from '@/shared/components';
import type { MyOrgDto } from '../types';
import { useMyOrg } from '../hooks';
import { ROUTES } from '@/shared/constants';

interface FormHelpers {
  onSuccess: () => void;
  onError: (error: { message?: string }) => void;
}

interface OrgSettingsFormProps {
  org: MyOrgDto;
  onSaveWithHelpers: (
    payload: {
      name: string;
      description?: string | null;
      website?: string | null;
      industry?: string | null;
      billingEmail?: string | null;
    },
    helpers: FormHelpers,
  ) => void;
  onSaveDomain: (domain: string | null, helpers: FormHelpers) => void;
  savePending: boolean;
  domainPending: boolean;
}

function OrgSettingsForm({
  org,
  onSaveWithHelpers,
  onSaveDomain,
  savePending,
  domainPending,
}: OrgSettingsFormProps) {
  const [name, setName] = useState(org.name);
  const [description, setDescription] = useState(org.description ?? '');
  const [website, setWebsite] = useState(org.website ?? '');
  const [industry, setIndustry] = useState(org.industry ?? '');
  const [billingEmail, setBillingEmail] = useState(org.billingEmail ?? '');
  const [emailDomain, setEmailDomainLocal] = useState(org.emailDomain ?? '');
  const [nameError, setNameError] = useState<string | undefined>();
  const [detailsStatus, setDetailsStatus] = useState<ButtonStatus>('idle');
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [domainError, setDomainError] = useState<string | undefined>();
  const [domainStatus, setDomainStatus] = useState<ButtonStatus>('idle');
  const [domainServerError, setDomainServerError] = useState<string | null>(null);

  const saveDetails = () => {
    if (!name.trim()) {
      setNameError('Enter an organization name. It cannot be empty.');
      return;
    }
    setNameError(undefined);
    setDetailsError(null);
    setDetailsStatus('loading');
    onSaveWithHelpers(
      {
        name: name.trim(),
        description: description.trim() || null,
        website: website.trim() || null,
        industry: industry.trim() || null,
        billingEmail: billingEmail.trim() || null,
      },
      {
        onSuccess: () => {
          setDetailsStatus('success');
        },
        onError: (error) => {
          setDetailsStatus('error');
          setDetailsError(error.message ?? 'The details were not saved. Try again.');
        },
      },
    );
  };

  const saveDomain = () => {
    const value = (emailDomain.trim() || '').replace(/^@/, '');
    if (value && !/^[a-zA-Z0-9.-]+$/.test(value)) {
      setDomainError(
        'The domain can only use letters, numbers, dots and hyphens, for example example.edu',
      );
      return;
    }
    setDomainError(undefined);
    setDomainServerError(null);
    setDomainStatus('loading');
    onSaveDomain(value || null, {
      onSuccess: () => {
        setDomainStatus('success');
      },
      onError: (error) => {
        setDomainStatus('error');
        setDomainServerError(error.message ?? 'The domain was not saved. Try again.');
      },
    });
  };

  return (
    <NotionPage>
      <NotionTitle icon="settings" title="Organization settings" />

      <PropertyList
        items={[
          {
            label: 'Workspace URL',
            icon: 'link',
            value: <span className="font-mono">{org.slug}</span>,
          },
          {
            label: 'Verification',
            icon: 'verified',
            value: org.isVerified ? 'Verified by DevOpsMentor' : 'Not verified yet',
          },
          {
            label: 'Created',
            icon: 'calendar',
            value: new Date(org.createdAt).toLocaleDateString(),
          },
          {
            label: 'Seats and plan',
            icon: 'card',
            value: (
              <Link
                to={ROUTES.BILLING}
                className="inline-block py-1 font-medium underline underline-offset-2"
              >
                Billing & seats
              </Link>
            ),
          },
        ]}
      />

      <section className="grid max-w-3xl gap-4">
        <h2 className="m-0 text-lg font-semibold text-card-foreground">Organization details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(undefined);
            }}
            error={nameError}
            required
          />
          <Input label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
        </div>
        <Textarea
          id="org-desc"
          label="Description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Website" value={website} onChange={(e) => setWebsite(e.target.value)} />
          <Input
            label="Billing email"
            type="email"
            value={billingEmail}
            onChange={(e) => setBillingEmail(e.target.value)}
          />
        </div>
        {detailsError ? <InlineAlert tone="error">{detailsError}</InlineAlert> : null}
        <div className="flex justify-end">
          <Button
            onClick={saveDetails}
            status={savePending ? 'loading' : detailsStatus}
            statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
            onStatusSettled={() => setDetailsStatus('idle')}
          >
            Save details
          </Button>
        </div>
      </section>

      <section className="grid max-w-3xl gap-4">
        <h2 className="m-0 text-lg font-semibold text-card-foreground">Enrollment</h2>
        <Input
          label="Domain"
          placeholder="example.edu"
          value={emailDomain}
          onChange={(e) => {
            setEmailDomainLocal(e.target.value);
            if (domainError) setDomainError(undefined);
          }}
          error={domainError}
          hint="When set, only students with an email at this domain can accept invitations. Leave empty to allow any email domain."
        />
        {domainServerError ? <InlineAlert tone="error">{domainServerError}</InlineAlert> : null}
        <div className="flex justify-end">
          <Button
            onClick={saveDomain}
            variant="secondary"
            status={domainPending ? 'loading' : domainStatus}
            statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
            onStatusSettled={() => setDomainStatus('idle')}
          >
            Save domain
          </Button>
        </div>
      </section>
    </NotionPage>
  );
}

/** F3 contract §09 SCR-F3-03 settings: update org details + email domain (ORG-06/07). */
export function OrgSettingsPage() {
  const { query, update, setEmailDomain } = useMyOrg();

  if (query.isLoading) {
    return <NotionPageSkeleton label="Loading organization settings" stats={0} sections={2} />;
  }

  if (query.isError || !query.data) {
    return (
      <NotionPage>
        <NotionTitle icon="settings" title="Organization settings" />
        <ErrorState
          message={query.error?.message ?? 'Unable to load organization settings.'}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      </NotionPage>
    );
  }

  return (
    <OrgSettingsForm
      key={query.data.organizationId}
      org={query.data}
      onSaveWithHelpers={(payload, helpers) =>
        update.mutate(payload, {
          onSuccess: helpers.onSuccess,
          onError: (error) => helpers.onError(error as { message?: string }),
        })
      }
      onSaveDomain={(domain, helpers) =>
        setEmailDomain.mutate(domain, {
          onSuccess: helpers.onSuccess,
          onError: (error) => helpers.onError(error as { message?: string }),
        })
      }
      savePending={update.isPending}
      domainPending={setEmailDomain.isPending}
    />
  );
}

export default OrgSettingsPage;
