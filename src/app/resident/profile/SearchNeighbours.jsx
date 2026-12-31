import { motion, AnimatePresence } from 'motion/react';
import { MapPin, Phone, Plus, Trash2, X, Home, Users } from 'lucide-react';
import { AlternateRadiusSearch } from '@/global/components';
import { toast } from 'sonner';
import { AddNeighbour } from './AddNeighbour';

// Parent props come from ResidentProfile (src/app/resident/profile/ResidentProfile.jsx).
export function ResidentNeighbours({
  discovering = false, search, neighbours, invitationStatuses,
  onOpenDiscovery, onCloseDiscovery, onSaveAlternate, onDeleteAlternate, onInviteAlternate,
}) {
  const sendAlternateRequest = async (resident) => {
    try {
      await onInviteAlternate(resident.userId, search.radiusKm);
      toast.success(`Neighbour request sent to ${resident.name}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Invitation send nahi hui');
    }
  };

  const handleDeleteNeighbour = async (id) => {
    try {
      if (onDeleteAlternate && Number.isFinite(Number(id))) await onDeleteAlternate(Number(id));
      toast.success('Neighbour removed');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not remove neighbour');
    }
  };

  if (discovering) {
    return (
      <div className="resident-profile-column">
        <div className="resident-profile-row">
          <button onClick={onCloseDiscovery} className="resident-profile-button">
            {/* Child props go to X (lucide-react). */}
            <X className="resident-profile-size-x" />
          </button>
          <div>
            <h1 className="resident-profile-add-neighbour-title">Add Neighbour</h1>
            <p className="resident-profile-residents-near-your-saved-location-text">Residents near your saved location</p>
          </div>
        </div>

        <div className="resident-profile-panel">
          {/* Child props go to AlternateRadiusSearch (src/global/components/AlternateRadiusSearch/AlternateRadiusSearch.jsx). */}
          <AlternateRadiusSearch search={search} theme="blue" />
          <div className="resident-profile-row-2">
            {/* Child props go to Users (lucide-react). */}
            <Users className="resident-profile-size-users" />
            <p className="resident-profile-text">
              Registered residents near your saved location can receive a neighbour request. They appear in your Out of Station neighbour list after accepting it.
            </p>
          </div>

          <div className="resident-profile-row-3">
            <p className="resident-profile-closest-first-text">Closest first</p>
          </div>

          <AddNeighbour onSave={onSaveAlternate} onDone={onCloseDiscovery} />
          {!search.loading && !search.error && search.rows.length === 0 && (
            <p className="resident-profile-text-2">
              No residents found within {search.radiusKm} km of your saved location.
            </p>
          )}
          {search.rows.map((resident) => {
            const status = invitationStatuses.get(resident.userId);
            const pending = status === 'PENDING';
            const alreadyAdded = status === 'ACCEPTED' ||
              neighbours.some((n) => n.linkedUserId != null && Number(n.linkedUserId) === Number(resident.userId));
            return (
              <div key={resident.userId} className="resident-profile-panel-2">
                <div className="resident-profile-row-4">
                  <div className="resident-profile-row-5">
                    {resident.name
                      .split(' ')
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div className="resident-profile-panel-3">
                    <div className="resident-profile-row-6">
                      <p className="resident-profile-text-3">{resident.name}</p>
                    </div>
                    <p className="resident-profile-km-away-text">{resident.distanceKm.toFixed(2)} km away</p>
                    <p className="resident-profile-text-4">{resident.address}</p>
                  </div>
                </div>
                <button
                  disabled={pending || alreadyAdded}
                  onClick={() => void sendAlternateRequest(resident)}
                  className={`resident-profile-button-2 ${
                    pending || alreadyAdded ? 'resident-profile-button-3' : 'resident-profile-button-4'
                  }`}
                >
                  {alreadyAdded ? 'Already added' : pending ? 'Request sent' : 'Send neighbour request'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="resident-profile-panel-13">
      <div className="resident-profile-row-3">
        <div>
          <h2 className="resident-profile-my-neighbours-heading">My Neighbours</h2>
          <p className="resident-profile-km-away-text">Receive your deliveries when you are out of station</p>
        </div>
        <button
          onClick={onOpenDiscovery}
          className="resident-profile-add-neighbour-button"
        >
          {/* Child props go to Plus (lucide-react). */}
          <Plus className="resident-profile-size-plus" />
          Add Neighbour
        </button>
      </div>

      {neighbours.length === 0 ? (
        // Child props go to motion.div (motion/react).
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="resident-profile-panel-14"
        >
          <div className="resident-profile-row-14">
            {/* Child props go to Home (lucide-react). */}
            <Home className="resident-profile-size-home" />
          </div>
          <p className="resident-profile-no-neighbours-added-text">No Neighbours Added</p>
          <p className="resident-profile-text-12">
            Add neighbours so they can receive your deliveries when you are away
          </p>
          <button
            onClick={onOpenDiscovery}
            className="resident-profile-add-neighbour-button-2"
          >
            {/* Child props go to Plus (lucide-react). */}
            <Plus className="resident-profile-size-plus" />
            Add Neighbour
          </button>
        </motion.div>
      ) : (
        <div className="resident-profile-panel-15">
          {/* Child props go to AnimatePresence (motion/react). */}
          <AnimatePresence>
            {neighbours.map((nb, i) => (
              // Child props go to motion.div (motion/react).
              <motion.div
                key={nb.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ delay: i * 0.04 }}
                className="resident-profile-panel-2"
              >
                <div className="resident-profile-row-4">
                  <div className="resident-profile-row-15">
                    <span className="resident-profile-label-2">
                      {nb.name
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                  </div>
                  <div className="resident-profile-panel-3">
                    <p className="resident-profile-text-13">{nb.name}</p>
                    <div className="resident-profile-row-16">
                      {/* Child props go to Phone (lucide-react). */}
                      <Phone className="resident-profile-size-phone" />
                      <span className="resident-profile-residents-near-your-saved-location-text">{nb.phone}</span>
                    </div>
                    <div className="resident-profile-row-9">
                      {/* Child props go to MapPin (lucide-react). */}
                      <MapPin className="resident-profile-size-mappin-2" />
                      <span className="resident-profile-label-3">{nb.address}</span>
                    </div>
                    {nb.location && nb.location !== nb.address && (
                      <span className="resident-profile-label-4">
                        {nb.location}
                      </span>
                    )}
                  </div>
                  <div className="resident-profile-column-3">
                    <button
                      onClick={() => handleDeleteNeighbour(nb.id)}
                      className="resident-profile-button-10"
                    >
                      {/* Child props go to Trash2 (lucide-react). */}
                      <Trash2 className="resident-profile-size-trash2" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
