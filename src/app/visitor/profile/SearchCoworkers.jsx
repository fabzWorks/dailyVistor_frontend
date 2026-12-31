import { CheckCircle2, Users, X } from 'lucide-react';
import { AlternateRadiusSearch } from '@/global/components';
import { toast } from 'sonner';

export function SearchCoworkers({ search, profile, alternates, invitationStatuses, sameServiceOnly, onToggleSameService, onClose, onInviteProvider }) {
  const currentService = String(profile.profession || '').trim().toLocaleLowerCase();
  const nearbyProviders = search.rows.filter((provider) => {
    if (!sameServiceOnly) return true;
    const providerService = String(provider.serviceName || '').trim().toLocaleLowerCase();
    return currentService !== '' && providerService === currentService;
  });

  async function sendRequest(provider) {
    try {
      await onInviteProvider(provider.userId, search.radiusKm);
      toast.success(`Coworker request sent to ${provider.name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Request send nahi hui');
    }
  }

  return (
    <div className="visitor-profile-column">
      <div className="visitor-profile-row">
        <button onClick={onClose} className="visitor-profile-button">
          <X className="visitor-profile-size-x" />
        </button>
        <div>
          <h1 className="visitor-profile-add-coworker-title">Add Coworker</h1>
          <p className="visitor-profile-nearby-providers-with-your-service-text">Nearby providers with your service</p>
        </div>
      </div>
      <div className="visitor-profile-panel">
        <AlternateRadiusSearch search={search} theme="teal" />
        <div className="visitor-profile-row-2">
          <Users className="visitor-profile-size-users" />
          <p className="visitor-profile-text">Providers appear in your Coworkers list after accepting your request.</p>
        </div>
        <div className="visitor-profile-row-3">
          <p className="visitor-profile-closest-first-text">Closest first</p>
          <button
            type="button"
            onClick={onToggleSameService}
            className={`visitor-profile-button-2 ${sameServiceOnly ? 'visitor-profile-button-sameserviceonly' : 'visitor-profile-button-not-sameserviceonly'}`}
          >
            {sameServiceOnly ? `Only ${profile.profession || 'same service'}` : 'All services'}
          </button>
        </div>
        {!search.loading && !search.error && nearbyProviders.length === 0 && (
          <div className="visitor-profile-panel-2">
            <p className="visitor-profile-no-provider-found-in-your-radius-text">No provider found in your radius</p>
          </div>
        )}
        {nearbyProviders.map((provider) => {
          const status = invitationStatuses.get(provider.userId);
          const pending = status === 'PENDING';
          const alreadyAdded = status === 'ACCEPTED' || alternates.some((alt) => alt.phone && alt.phone === provider.phone);
          return (
            <div key={provider.userId} className="visitor-profile-panel-3">
              <div className="visitor-profile-row-4">
                <div className="visitor-profile-row-5">
                  {provider.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}
                </div>
                <div className="visitor-profile-panel-4">
                  <div className="visitor-profile-row-6">
                    <p className="visitor-profile-text-2">{provider.name}</p>
                    <CheckCircle2 className="visitor-profile-size-checkcircle2" />
                  </div>
                  <p className="visitor-profile-km-text">{provider.serviceName} · {provider.distanceKm} km</p>
                  {provider.address && <p className="visitor-profile-text-3">{provider.address}</p>}
                </div>
              </div>
              <button
                disabled={pending || alreadyAdded}
                onClick={() => void sendRequest(provider)}
                className={`visitor-profile-button-3 ${pending || alreadyAdded ? 'visitor-profile-button-4' : 'visitor-profile-button-5'}`}
              >
                {alreadyAdded ? 'Already a coworker' : pending ? 'Request sent' : 'Send coworker request'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
