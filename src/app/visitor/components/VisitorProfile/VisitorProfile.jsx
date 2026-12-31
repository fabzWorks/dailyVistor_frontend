import { CommunityPanel } from '@/global/components/CommunityPanel/CommunityPanel';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Phone,
  Plus,
  Trash2,
  ChevronRight,
  LogOut,
  CheckCircle2,
  X,
  Briefcase,
  Shield,
  Users,
  UserPlus,
  MapPin,
  User,
  Mail,
} from 'lucide-react';

import { EditProfile, AlternateRadiusSearch, useAlternateRadiusSearch } from '@/global/components';
import { formatAddress } from '../../../../lib/communityMappers';

import { toast } from 'sonner';
import './VisitorProfile.css';

export const VisitorProfile = ({
  sessionUser,
  accountProfile: me,
  shifts = null,
  shiftsUnavailable = false,
  onProfileChange,
  onUserChange,
  alternates = [],
  onLogout,
  openAddAlternate,
  invitationStatuses,
  onOpenAddAlternateDone,
  onDeleteAlternate,
  onLoadNearbyProviders,
  onInviteProvider,
}) => {
  const [step, setStep] = useState('main');
  const [activeTab, setActiveTab] = useState('profile');
  const [sameServiceOnly, setSameServiceOnly] = useState(true);

  const search = useAlternateRadiusSearch(step === 'discover', onLoadNearbyProviders, me?.provider?.serviceRadiusKm);
  const profile = {
    id: `V-${me?.provider?.providerId ?? sessionUser?.userId ?? ''}`,
    name: me?.name ?? sessionUser?.name ?? '',
    profession: me?.provider?.serviceName ?? '',
    radiusKm: me?.provider?.serviceRadiusKm ?? 0,
  };
  let shiftSummary = shiftsUnavailable ? 'Shifts could not be loaded' : 'Loading shifts…';
  if (Array.isArray(shifts)) {
    shiftSummary = shifts.length
      ? shifts.map((shift) => `${shift.label} · ${shift.from}–${shift.to} · ${shift.days.join(', ')}`).join('\n')
      : 'No shifts';
  }

  useEffect(() => {
    if (openAddAlternate) {
      setActiveTab('alternatives');
      setStep('discover');
      onOpenAddAlternateDone?.();
    }
  }, [openAddAlternate]);

  const openAdd = () => {
    setStep('discover');
  };

  const sendAlternateRequest = async (provider) => {
    try {
      await onInviteProvider(provider.userId, search.radiusKm);
      toast.success(`Coworker request sent to ${provider.name}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Request send nahi hui');
    }
  };

  const handleDelete = async (id) => {
    try {
      if (onDeleteAlternate && Number.isFinite(Number(id))) await onDeleteAlternate(Number(id));
      toast.success('Coworker removed');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not remove coworker');
    }
  };
  if (step === 'edit' && sessionUser) {
    return (
      <EditProfile
        userId={sessionUser.userId}
        theme="teal"
        onClose={() => setStep('main')}
        onSaved={(saved) => {
          onUserChange({ ...sessionUser, name: saved.name, email: saved.email });
          onProfileChange(saved);
        }}
      />
    );
  }

  if (step === 'discover') {
    const nearbyProviders = search.rows.filter((provider) => !sameServiceOnly || provider.sameService);
    return (
      <div className="visitor-profile-column">
        <div className="visitor-profile-row">
          <button onClick={() => setStep('main')} className="visitor-profile-button">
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
            <p className="visitor-profile-text">
              Providers appear in your Coworkers list after accepting your request.
            </p>
          </div>

          <div className="visitor-profile-row-3">
            <p className="visitor-profile-closest-first-text">Closest first</p>
            <button
              type="button"
              onClick={() => setSameServiceOnly((v) => !v)}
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
          {nearbyProviders
            .map((provider) => {
              const status = invitationStatuses.get(provider.userId);
              const pending = status === 'PENDING';
              const alreadyAdded = status === 'ACCEPTED' || alternates.some((a) => a.phone && a.phone === provider.phone);
              return (
                <div key={provider.userId} className="visitor-profile-panel-3">
                  <div className="visitor-profile-row-4">
                    <div className="visitor-profile-row-5">
                      {provider.name
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                    <div className="visitor-profile-panel-4">
                      <div className="visitor-profile-row-6">
                        <p className="visitor-profile-text-2">{provider.name}</p>
                        <CheckCircle2 className="visitor-profile-size-checkcircle2" />
                      </div>
                      <p className="visitor-profile-km-text">
                        {provider.serviceName} · {provider.distanceKm} km
                      </p>
                      {provider.address && <p className="visitor-profile-text-3">{provider.address}</p>}
                    </div>
                  </div>
                  <button
                    disabled={pending || alreadyAdded}
                    onClick={() => void sendAlternateRequest(provider)}
                    className={`visitor-profile-button-3 ${
                      pending || alreadyAdded ? 'visitor-profile-button-4' : 'visitor-profile-button-5'
                    }`}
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

  return (
    <div className="visitor-profile-column-2">
      <div className="visitor-profile-panel-5">
        <div className="visitor-profile-row-7">
          <div className="visitor-profile-row-8">
            <span className="visitor-profile-label">
              {profile.name
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')}
            </span>
          </div>
          <div className="visitor-profile-panel-6">
            <h1 className="visitor-profile-title">{profile.name}</h1>
            <div className="visitor-profile-row-9">
              <Briefcase className="visitor-profile-size-briefcase" />
              <p className="visitor-profile-text-4">{profile.profession}</p>
            </div>
            <div className="visitor-profile-row-10">
              <span className="visitor-profile-visitor-label">
                <Shield className="visitor-profile-size-shield" /> Visitor
              </span>
            </div>
          </div>
        </div>

        <div className="visitor-profile-grid">
          {[
            { label: 'Visitor ID', value: profile.id.toUpperCase() },
            { label: 'Radius', value: `${profile.radiusKm} km` },
            { label: 'Coworkers', value: `${alternates.length}` },
          ].map((stat) => (
            <div key={stat.label} className="visitor-profile-panel-7">
              <p className="visitor-profile-text-5">{stat.value}</p>
              <p className="visitor-profile-text-6">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="visitor-profile-row-11">
          {['profile', 'alternatives'].map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`visitor-profile-button-6 ${
                activeTab === t ? 'visitor-profile-button-7' : 'visitor-profile-button-8'
              }`}
            >
              {t === 'alternatives' ? `Coworkers (${alternates.length})` : 'Profile'}
            </button>
          ))}
        </div>
      </div>

      <div className="visitor-profile-panel-8">
        {activeTab === 'profile' ? (
          <div className="visitor-profile-panel-9">
            <div>
              <h2 className="visitor-profile-account-heading">Account</h2>
              <div className="visitor-profile-panel-10">
                {[
                  {
                    icon: Briefcase,
                    label: 'Edit Profile',
                    sub: 'Name, email, phone, gender, location, radius and shifts',
                    bg: 'visitor-profile-visitorprofile-bg',
                    onClick: () => setStep('edit'),
                  },

                ].map((item, i) => (
                  <button
                    key={item.label}
                    onClick={'onClick' in item ? item.onClick : undefined}
                    className={`visitor-profile-button-9 ${i < 2 ? 'visitor-profile-button-10' : ''}`}
                  >
                    <div className={`visitor-profile-panel-11 ${item.bg} visitor-profile-row-12`}>
                      <item.icon className="visitor-profile-icon" />
                    </div>
                    <div className="visitor-profile-panel-6">
                      <p className="visitor-profile-text-7">{item.label}</p>
                      <p className="visitor-profile-text-8">{item.sub}</p>
                    </div>
                    <ChevronRight className="visitor-profile-size-chevronright" />
                  </button>
                ))}
              </div>
            </div>

            {me && (
              <div>
                <h2 className="visitor-profile-account-heading">My Details</h2>
                <div className="visitor-profile-panel-12">
                  {[
                    { icon: Mail, label: 'Email', value: me.email || sessionUser?.email || 'Not added' },
                    { icon: Phone, label: 'Phone', value: me.contactNo || 'Not added' },
                    { icon: User, label: 'Gender', value: me.gender || 'Not added' },
                    { icon: MapPin, label: 'Location', value: formatAddress(me) || 'Not added' },
                    { icon: Briefcase, label: 'Shifts', value: shiftSummary },
                  ].map((row) => (
                    <div key={row.label} className="visitor-profile-row-13">
                      <row.icon className="visitor-profile-icon-2" />
                      <div className="visitor-profile-panel-13">
                        <p className="visitor-profile-text-9">{row.label}</p>
                        <p className="visitor-profile-text-10">{row.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <CommunityPanel userId={sessionUser.userId} provider />

            <button
              onClick={onLogout}
              className="visitor-profile-sign-out-button"
            >
              <LogOut className="visitor-profile-icon" />
              Sign Out
            </button>

            <p className="visitor-profile-smart-visitor-management-v1-0-text">Smart Visitor Management v1.0</p>
          </div>
        ) : (
          <div className="visitor-profile-panel-14">
            <div className="visitor-profile-row-3">
              <div>
                <h2 className="visitor-profile-my-coworkers-heading">My Coworkers</h2>
                <p className="visitor-profile-km-text">Cover your jobs when you are unavailable</p>
              </div>
              <button
                onClick={openAdd}
                className="visitor-profile-add-coworker-button"
              >
                <Plus className="visitor-profile-size-plus" />
                Add Coworker
              </button>
            </div>

            {alternates.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="visitor-profile-panel-15"
              >
                <div className="visitor-profile-row-14">
                  <UserPlus className="visitor-profile-size-userplus" />
                </div>
                <p className="visitor-profile-no-coworkers-yet-text">No coworkers yet</p>
                <p className="visitor-profile-text-11">
                  Add someone who can cover your jobs when you are out of station
                </p>
                <button
                  onClick={openAdd}
                  className="visitor-profile-add-your-first-coworker-button"
                >
                  <Plus className="visitor-profile-size-plus" />
                  Add Your First Coworker
                </button>
              </motion.div>
            ) : (
              <div className="visitor-profile-panel-16">
                <AnimatePresence>
                  {alternates.map((alt, i) => (
                    <motion.div
                      key={alt.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ delay: i * 0.04 }}
                      className="visitor-profile-panel-3"
                    >
                      <div className="visitor-profile-row-4">
                        <div className="visitor-profile-row-15">
                          <span className="visitor-profile-label-2">
                            {alt.name
                              .split(' ')
                              .map((w) => w[0])
                              .slice(0, 2)
                              .join('')}
                          </span>
                        </div>
                        <div className="visitor-profile-panel-4">
                          <p className="visitor-profile-text-12">{alt.name}</p>
                          <div className="visitor-profile-row-9">
                            <Phone className="visitor-profile-size-phone" />
                            <span className="visitor-profile-nearby-providers-with-your-service-text">{alt.phone}</span>
                          </div>
                          <div className="visitor-profile-row-16">
                            <span className="visitor-profile-label-3">
                              {alt.profession}
                            </span>
                            <span className="visitor-profile-label-4">
                              {alt.relationship}
                            </span>
                          </div>
                          {alt.address && <div className="visitor-profile-row-16">
                            <MapPin className="visitor-profile-size-mappin" />
                            <span className="visitor-profile-label-4">{alt.address}</span>
                          </div>}
                        </div>
                        <div className="visitor-profile-column-3">
                          <button
                            onClick={() => handleDelete(alt.id)}
                            className="visitor-profile-button-11"
                          >
                            <Trash2 className="visitor-profile-size-trash2" />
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
