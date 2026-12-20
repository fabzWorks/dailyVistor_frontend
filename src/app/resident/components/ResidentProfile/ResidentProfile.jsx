import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, MapPin, Phone, Plus, Trash2, ChevronRight, LogOut, X, Home, Shield, Users, Mail } from 'lucide-react';

import { EditProfile, AlternateRadiusSearch, useAlternateRadiusSearch } from '@/global/components';
import { formatAddress } from '../../../../lib/communityMappers';

import { toast } from 'sonner';
import './ResidentProfile.css';

export const ResidentProfile = ({
  sessionUser,
  accountProfile: me,
  onProfileChange,
  onUserChange,
  neighbours,
  onLogout,
  openAddAlternate,
  invitationStatuses,
  onOpenAddAlternateDone,
  onSaveAlternate,
  onDeleteAlternate,
  onLoadNearbyResidents,
  onInviteAlternate,
  servicesCount = 0,
}) => {
  const [step, setStep] = useState('main');
  const [activeTab, setActiveTab] = useState('profile');

  const search = useAlternateRadiusSearch(step === 'discover', onLoadNearbyResidents, 5);

  useEffect(() => {
    if (openAddAlternate) {
      setActiveTab('neighbours');
      setStep('discover');
      onOpenAddAlternateDone?.();
    }
  }, [openAddAlternate]);

  const profile = {
    id: `R-${sessionUser?.userId ?? ''}`,
    name: me?.name ?? sessionUser?.name ?? '',
    address: formatAddress(me) || 'Address not added',
  };

  const openAdd = () => {
    setStep('discover');
  };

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

  const addManualAlternate = async () => {
    const name = window.prompt('Neighbour ka naam:')?.trim();
    if (!name) return;
    const phone = window.prompt('Neighbour ka phone number:')?.trim();
    if (!phone) return;
    const address = window.prompt('Address (optional):')?.trim() || undefined;
    try {
      if (!onSaveAlternate) throw new Error('Could not connect to save the neighbour.');
      await onSaveAlternate({ name, phone, address });
      toast.success('Neighbour database mein save ho gaya');
      setStep('main');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save neighbour');
    }
  };

  if (step === 'edit' && sessionUser) {
    return (
      <EditProfile
        userId={sessionUser.userId}
        theme="blue"
        onClose={() => setStep('main')}
        onSaved={(saved) => {
          onUserChange({ ...sessionUser, name: saved.name, email: saved.email });
          onProfileChange(saved);
        }}
      />
    );
  }

  if (step === 'discover') {
    return (
      <div className="resident-profile-column">
        <div className="resident-profile-row">
          <button onClick={() => setStep('main')} className="resident-profile-button">
            <X className="resident-profile-size-x" />
          </button>
          <div>
            <h1 className="resident-profile-add-neighbour-title">Add Neighbour</h1>
            <p className="resident-profile-residents-near-your-saved-location-text">Residents near your saved location</p>
          </div>
        </div>

        <div className="resident-profile-panel">
          <AlternateRadiusSearch search={search} theme="blue" />
          <div className="resident-profile-row-2">
            <Users className="resident-profile-size-users" />
            <p className="resident-profile-text">
              Registered residents near your saved location can receive a neighbour request. They appear in your Out of Station neighbour list after accepting it.
            </p>
          </div>

          <div className="resident-profile-row-3">
            <p className="resident-profile-closest-first-text">Closest first</p>
          </div>

          <button onClick={() => void addManualAlternate()} className="resident-profile-add-neighbour-manually-button">
            Add Neighbour Manually
          </button>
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
    <div className="resident-profile-column-2">
      <div className="resident-profile-panel-4">
        <div className="resident-profile-row-7">
          <div className="resident-profile-row-8">
            <span className="resident-profile-label">
              {profile.name
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')}
            </span>
          </div>
          <div className="resident-profile-panel-3">
            <h1 className="resident-profile-title">{profile.name}</h1>
            <div className="resident-profile-row-9">
              <MapPin className="resident-profile-size-mappin" />
              <p className="resident-profile-text-5">{profile.address}</p>
            </div>
            <div className="resident-profile-row-10">
              <span className="resident-profile-resident-label">
                <Shield className="resident-profile-size-shield" /> Resident
              </span>
              <span className="resident-profile-verified-label">Verified</span>
            </div>
          </div>
        </div>

        <div className="resident-profile-grid">
          {[
            { label: 'Member ID', value: profile.id.toUpperCase() },
            { label: 'Neighbours', value: `${neighbours.length}` },
            { label: 'Services', value: `${servicesCount} Active` },
          ].map((stat) => (
            <div key={stat.label} className="resident-profile-panel-5">
              <p className="resident-profile-text-6">{stat.value}</p>
              <p className="resident-profile-text-7">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="resident-profile-row-11">
          {['profile', 'neighbours'].map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`resident-profile-button-5 ${
                activeTab === t ? 'resident-profile-button-6' : 'resident-profile-button-7'
              }`}
            >
              {t === 'neighbours' ? `Neighbours (${neighbours.length})` : 'Profile'}
            </button>
          ))}
        </div>
      </div>

      <div className="resident-profile-panel-6">
        {activeTab === 'profile' ? (
          <div className="resident-profile-panel-7">
            <div>
              <h2 className="resident-profile-account-heading">Account</h2>
              <div className="resident-profile-panel-8">
                {[
                  {
                    icon: User,
                    label: 'Edit Profile',
                    sub: 'Name, email, phone, gender, password and location',
                    color: 'resident-profile-residentprofile-color',
                    bg: 'resident-profile-residentprofile-bg',
                    onClick: () => setStep('edit'),
                  },
                ].map((item, i) => (
                  <button
                    key={item.label}
                    onClick={item.onClick}
                    className={`resident-profile-button-8 ${i < 2 ? 'resident-profile-button-9' : ''}`}
                  >
                    <div className={`resident-profile-panel-9 ${item.bg} resident-profile-row-12`}>
                      <item.icon className="resident-profile-icon" />
                    </div>
                    <div className="resident-profile-panel-10">
                      <p className="resident-profile-text-8">{item.label}</p>
                      <p className="resident-profile-text-9">{item.sub}</p>
                    </div>
                    <ChevronRight className="resident-profile-size-chevronright" />
                  </button>
                ))}
              </div>
            </div>

            {me && (
              <div>
                <h2 className="resident-profile-account-heading">My Details</h2>
                <div className="resident-profile-panel-11">
                  {[
                    { icon: Mail, label: 'Email', value: me.email },
                    { icon: Phone, label: 'Phone', value: me.contactNo || 'Not added' },
                    { icon: User, label: 'Gender', value: me.gender || 'Not added' },
                    { icon: MapPin, label: 'Location', value: formatAddress(me) || 'Not added' },
                  ].map((row) => (
                    <div key={row.label} className="resident-profile-row-13">
                      <row.icon className="resident-profile-icon-2" />
                      <div className="resident-profile-panel-12">
                        <p className="resident-profile-text-10">{row.label}</p>
                        <p className="resident-profile-text-11">{row.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={onLogout}
              className="resident-profile-sign-out-button"
            >
              <LogOut className="resident-profile-icon" />
              Sign Out
            </button>

            <p className="resident-profile-smart-visitor-management-v1-0-text">Smart Visitor Management v1.0</p>
          </div>
        ) : (
          <div className="resident-profile-panel-13">
            <div className="resident-profile-row-3">
              <div>
                <h2 className="resident-profile-my-neighbours-heading">My Neighbours</h2>
                <p className="resident-profile-km-away-text">Receive your deliveries when you are out of station</p>
              </div>
              <button
                onClick={openAdd}
                className="resident-profile-add-neighbour-button"
              >
                <Plus className="resident-profile-size-plus" />
                Add Neighbour
              </button>
            </div>

            {neighbours.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="resident-profile-panel-14"
              >
                <div className="resident-profile-row-14">
                  <Home className="resident-profile-size-home" />
                </div>
                <p className="resident-profile-no-neighbours-added-text">No Neighbours Added</p>
                <p className="resident-profile-text-12">
                  Add neighbours so they can receive your deliveries when you are away
                </p>
                <button
                  onClick={openAdd}
                  className="resident-profile-add-neighbour-button-2"
                >
                  <Plus className="resident-profile-size-plus" />
                  Add Neighbour
                </button>
              </motion.div>
            ) : (
              <div className="resident-profile-panel-15">
                <AnimatePresence>
                  {neighbours.map((nb, i) => (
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
                            <Phone className="resident-profile-size-phone" />
                            <span className="resident-profile-residents-near-your-saved-location-text">{nb.phone}</span>
                          </div>
                          <div className="resident-profile-row-9">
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
        )}
      </div>
    </div>
  );
};
