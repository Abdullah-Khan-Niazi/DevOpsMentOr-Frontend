import { useState } from 'react';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  InlineAlert,
  LoadingState,
  Modal,
  PageHeader,
  toast,
} from '@/shared/components';
import { precise } from '@/shared/validation';

import { useApiTokens } from '@/features/auth/hooks';
import { ApiTokenRevealModal } from '@/features/auth/components/ApiTokenRevealModal';
import { asApiError, describeAuthFailure } from '@/shared/utils';
import type { ApiToken } from '@/features/auth/types';
import '@/shared/styles/app.css';
import './SettingsSecurity.css';

const TOKEN_NAME_LIMIT = 100;
const tokenNameCheck = precise.validator(
  precise.requiredText('Token name', { max: TOKEN_NAME_LIMIT }),
);

/** Expiry in days: empty means no expiry; otherwise a whole number of 1 or more. */
function expiryIssue(raw: string): string | null {
  const value = raw.trim();
  if (value === '') return null;
  const days = Number(value);
  if (!Number.isInteger(days)) return 'Enter a whole number of days, like 30';
  if (days < 1) return 'Enter at least 1 day, or leave empty for no expiry';
  return null;
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

export default function ApiTokensPage() {
  const { list, create, revoke, refetch } = useApiTokens();
  const [createOpen, setCreateOpen] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<{ name: string; rawToken: string } | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiToken | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const nameError = tokenName.trim() === '' ? null : tokenNameCheck(tokenName);
  const expiryError = expiryIssue(expiresInDays);
  const canCreate = tokenName.trim() !== '' && !nameError && !expiryError;

  const openCreate = () => {
    setTokenName('');
    setExpiresInDays('');
    setCreateError(null);
    setCreateOpen(true);
  };

  const handleCreate = () => {
    if (!canCreate) return;
    setCreateError(null);
    create.mutate(
      {
        tokenName: tokenName.trim(),
        expiresInDays: expiresInDays ? Number(expiresInDays) : undefined,
      },
      {
        onSuccess: (created) => {
          setCreateOpen(false);
          setRevealed({ name: created.tokenName, rawToken: created.rawToken });
          void refetch();
        },
        onError: (error) => {
          setCreateError(describeAuthFailure(asApiError(error), 'create the token'));
        },
      },
    );
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevokeError(null);
    try {
      await revoke.mutateAsync(revokeTarget.tokenId);
      toast.success(`Token "${revokeTarget.tokenName}" revoked`);
      setRevokeTarget(null);
      void refetch();
    } catch (error) {
      const apiError = asApiError(error);
      setRevokeError(describeAuthFailure(apiError, `revoke "${revokeTarget.tokenName}"`));
      throw error;
    }
  };

  if (list.isLoading) return <LoadingState label="Loading API tokens" />;

  return (
    <div>
      <PageHeader title="API tokens" />

      <div className="settings-stack">
        {revokeError ? (
          <InlineAlert tone="error" title="Token not revoked">
            {revokeError}
          </InlineAlert>
        ) : null}

        <Card className="settings-card">
          <h2 className="settings-card__title">Your tokens</h2>
          <div className="settings-card__body">
            {list.isError ? (
              <ErrorState
                error={list.error}
                onRetry={() => void refetch()}
                retrying={list.isRefetching}
              />
            ) : list.data && list.data.length === 0 ? (
              <EmptyState title="No API tokens created." icon="key" />
            ) : (
              <div className="token-list enter-stagger">
                {list.data?.map((token) => (
                  <div key={token.tokenId} className="token-list__row">
                    <div className="token-list__info">
                      <span className="token-list__name">{token.tokenName}</span>
                      <span className="token-list__meta">
                        <span>Created {formatDate(token.createdAt)}</span>
                        <span>Expires {formatDate(token.expiresAt)}</span>
                        <span>Last used {formatDate(token.lastUsedAt)}</span>
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setRevokeError(null);
                        setRevokeTarget(token);
                      }}
                    >
                      Revoke
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <Button type="button" onClick={openCreate}>
              Create token
            </Button>
          </div>
        </Card>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create API token">
        <div className="flex flex-col gap-4">
          {createError ? (
            <InlineAlert tone="error" title="Token not created">
              {createError}
            </InlineAlert>
          ) : null}
          <Input
            label="Token name"
            type="text"
            placeholder="ci-deploy-agent"
            value={tokenName}
            error={nameError ?? undefined}
            validate={tokenNameCheck}
            showCount
            softMaxLength={TOKEN_NAME_LIMIT}
            onChange={(event) => setTokenName(event.target.value)}
          />
          <Input
            label="Expires in (days)"
            type="number"
            min={1}
            placeholder="Leave empty for no expiry"
            value={expiresInDays}
            error={expiryError ?? undefined}
            validate={expiryIssue}
            onChange={(event) => setExpiresInDays(event.target.value)}
          />

          <div className="modal-panel__actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={create.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleCreate}
              status={create.isPending ? 'loading' : 'idle'}
              statusLabels={{ loading: 'Creating token…' }}
              disabled={!canCreate}
            >
              Create
            </Button>
          </div>
        </div>
      </Modal>

      <ApiTokenRevealModal
        open={revealed !== null}
        tokenName={revealed?.name ?? ''}
        rawToken={revealed?.rawToken ?? ''}
        onClose={() => setRevealed(null)}
      />

      <ConfirmDialog
        open={revokeTarget !== null}
        title={`Revoke "${revokeTarget?.tokenName ?? ''}"?`}
        message="Anything that uses this token will stop working straight away."
        consequence="Scripts, CI jobs and integrations that use this token will fail on their next request. A revoked token cannot be restored; you would need to create a new one and update every place it is used."
        tone="danger"
        confirmLabel="Revoke token"
        statusLabels={{ loading: 'Revoking…', success: 'Revoked', error: "Couldn't revoke" }}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={confirmRevoke}
      />
    </div>
  );
}
