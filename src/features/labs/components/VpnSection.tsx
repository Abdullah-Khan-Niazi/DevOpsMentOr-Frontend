import '../styles/labs.css';
import { Button, EmptyState, ErrorState, LoadingState } from '@/shared/components';
import { useVpnConfig } from '../hooks';
import { formatDateTime } from '@/shared/utils';

const CONFIG_LINK_EXPIRY_NOTE = 'The download link expires one hour after it is issued.';

/** LAB-10: VPN assignment details with signed .ovpn download link. */
export function VpnSection() {
  const { data, isLoading, isError, error, refetch, isFetching } = useVpnConfig();

  return (
    <div className="vpn-settings">
      {isError ? (
        <ErrorState
          title="Could not load VPN config"
          message={error.message}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : (
        <section data-settings-block className="vpn-settings__card">
          <div aria-busy={isLoading || undefined}>
            {isLoading ? (
              <LoadingState
                stages={['Loading VPN settings', 'Checking your access profile', 'Almost ready']}
              />
            ) : data ? (
              <dl className="vpn-settings__meta">
                <div>
                  <dt>Server</dt>
                  <dd>{data.serverName}</dd>
                </div>
                <div>
                  <dt>Location</dt>
                  <dd>{data.serverLocation ?? 'Not disclosed'}</dd>
                </div>
                <div>
                  <dt>Region</dt>
                  <dd>{data.region}</dd>
                </div>
                <div>
                  <dt>Assigned</dt>
                  <dd>{formatDateTime(data.assignedAt)}</dd>
                </div>
                {data.expiresAt && (
                  <div>
                    <dt>Expires</dt>
                    <dd>{formatDateTime(data.expiresAt)}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <EmptyState title="No VPN assignment yet" icon="vpn" />
            )}
          </div>

          <div className="vpn-settings__actions">
            <Button
              variant="secondary"
              isLoading={isFetching}
              disabled={isLoading}
              onClick={() => void refetch()}
            >
              Refresh
            </Button>
            {data?.ovpnConfigUrl && (
              <Button
                href={data.ovpnConfigUrl}
                external
                title={CONFIG_LINK_EXPIRY_NOTE}
                aria-label={`Download OpenVPN config. ${CONFIG_LINK_EXPIRY_NOTE}`}
              >
                Download OpenVPN config
              </Button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default VpnSection;
