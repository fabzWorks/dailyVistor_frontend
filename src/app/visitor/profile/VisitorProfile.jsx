import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Phone, Trash2, ChevronRight, Briefcase, Shield, UserPlus, MapPin, User, Mail, Star } from 'lucide-react';

import { useAlternateRadiusSearch } from '@/global/components';
import { formatAddress } from '../../../lib/communityMappers';

import { toast } from 'sonner';
import { UpdateVisitorProfile } from './UpdateVisitorProfile';
import { SearchCoworkers } from './SearchCoworkers';
import { AddCoworker } from './AddCoworker';
import { VisitorLogoutButton } from '../home/VisitorLogoutButton';
import { PermanentVisitorRemoval } from './permannetcvisitor removed';
import './VisitorProfile.css';

// Parent props come from VisitorApp (src/app/visitor/page.jsx).
export const VisitorProfile = ({
  sessionUser,
  accountProfile: me,
  shifts = null,
  shiftsUnavailable = false,
  onProfileChange,
  onUserChange,
  alternates = [],
  onLogout,
  accountRemoval,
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
    averageRating: Number(me?.provider?.rating ?? 0),
    ratingCount: Number(me?.provider?.ratingCount ?? 0),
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
      <UpdateVisitorProfile
        sessionUser={sessionUser}
        onUserChange={onUserChange}
        onProfileChange={onProfileChange}
        onClose={() => setStep('main')}
      />
    );
  }
  if (step === 'discover') {
    return (
      <SearchCoworkers
        search={search}
        profile={profile}
        alternates={alternates}
        invitationStatuses={invitationStatuses}
        sameServiceOnly={sameServiceOnly}
        onToggleSameService={() => setSameServiceOnly((value) => !value)}
        onClose={() => setStep('main')}
        onInviteProvider={onInviteProvider}
      />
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
              {/* Child props go to Briefcase (lucide-react). */}
              <Briefcase className="visitor-profile-size-briefcase" />
              <p className="visitor-profile-text-4">{profile.profession}</p>
            </div>
            <div className="visitor-profile-average-rating">
              <Star size={16} fill={profile.ratingCount ? 'currentColor' : 'none'} aria-hidden="true" />
              <span>{profile.ratingCount ? `${profile.averageRating.toFixed(1)} / 5 average from ${profile.ratingCount} resident rating${profile.ratingCount === 1 ? '' : 's'}` : 'No resident ratings yet'}</span>
            </div>
            <div className="visitor-profile-row-10">
              <span className="visitor-profile-visitor-label">
                {/* Child props go to Shield (lucide-react). */}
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
                      {/* Child props go to item.icon from the quick links in VisitorProfile.jsx (lucide-react). */}
                      <item.icon className="visitor-profile-icon" />
                    </div>
                    <div className="visitor-profile-panel-6">
                      <p className="visitor-profile-text-7">{item.label}</p>
                      <p className="visitor-profile-text-8">{item.sub}</p>
                    </div>
                    {/* Child props go to ChevronRight (lucide-react). */}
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
                      {/* Child props go to row.icon from the profile details in VisitorProfile.jsx (lucide-react). */}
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

            <PermanentVisitorRemoval accountRemoval={accountRemoval} />
            <VisitorLogoutButton onLogout={onLogout} />

            <p className="visitor-profile-smart-visitor-management-v1-0-text">Smart Visitor Management v1.0</p>
          </div>
        ) : (
          <div className="visitor-profile-panel-14">
            <div className="visitor-profile-row-3">
              <div>
                <h2 className="visitor-profile-my-coworkers-heading">My Coworkers</h2>
                <p className="visitor-profile-km-text">Cover your jobs when you are unavailable</p>
              </div>
              <AddCoworker onClick={openAdd} />
            </div>

            {alternates.length === 0 ? (
              // Child props go to motion.div (motion/react).
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="visitor-profile-panel-15"
              >
                <div className="visitor-profile-row-14">
                  {/* Child props go to UserPlus (lucide-react). */}
                  <UserPlus className="visitor-profile-size-userplus" />
                </div>
                <p className="visitor-profile-no-coworkers-yet-text">No coworkers yet</p>
                <p className="visitor-profile-text-11">
                  Add someone who can cover your jobs when you are out of station
                </p>
                <AddCoworker onClick={openAdd} label="Add Your First Coworker" className="visitor-profile-add-your-first-coworker-button" />
              </motion.div>
            ) : (
              <div className="visitor-profile-panel-16">
                {/* Child props go to AnimatePresence (motion/react). */}
                <AnimatePresence>
                  {alternates.map((alt, i) => (
                    // Child props go to motion.div (motion/react).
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
                            {/* Child props go to Phone (lucide-react). */}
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
                        </div>
                        <div className="visitor-profile-column-3">
                          <button
                            onClick={() => handleDelete(alt.id)}
                            className="visitor-profile-button-11"
                          >
                            {/* Child props go to Trash2 (lucide-react). */}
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


