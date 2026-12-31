import { useState, useEffect } from 'react';
import { User, MapPin, Phone, ChevronRight, Shield, Mail } from 'lucide-react';
import { useAlternateRadiusSearch } from '@/global/components';
import { formatAddress } from '@/lib/communityMappers';
import { ResidentNeighbours } from './SearchNeighbours';
import { UpdateResidentProfile } from './UpdateResidentProfile';
import { ResidentLogoutButton } from '../home/ResidentLogoutButton';
import './ResidentProfile.css';

// Parent props come from ResidentApp (src/app/resident/page.jsx).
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

  if (step === 'edit' && sessionUser) {
    return (
      <UpdateResidentProfile
        sessionUser={sessionUser}
        onUserChange={onUserChange}
        onProfileChange={onProfileChange}
        onClose={() => setStep('main')}
      />
    );
  }

  const neighbourProps = {
    search,
    neighbours,
    invitationStatuses,
    onOpenDiscovery: () => setStep('discover'),
    onCloseDiscovery: () => setStep('main'),
    onSaveAlternate,
    onDeleteAlternate,
    onInviteAlternate,
  };

  if (step === 'discover') {
    return (
      // Child props go to ResidentNeighbours (src/app/resident/profile/SearchNeighbours.jsx).
      <ResidentNeighbours {...neighbourProps} discovering />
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
              {/* Child props go to MapPin (lucide-react). */}
              <MapPin className="resident-profile-size-mappin" />
              <p className="resident-profile-text-5">{profile.address}</p>
            </div>
            <div className="resident-profile-row-10">
              <span className="resident-profile-resident-label">
                {/* Child props go to Shield (lucide-react). */}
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
                      {/* Child props go to item.icon from the quick links in ResidentProfile.jsx (lucide-react). */}
                      <item.icon className="resident-profile-icon" />
                    </div>
                    <div className="resident-profile-panel-10">
                      <p className="resident-profile-text-8">{item.label}</p>
                      <p className="resident-profile-text-9">{item.sub}</p>
                    </div>
                    {/* Child props go to ChevronRight (lucide-react). */}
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
                      {/* Child props go to row.icon from the profile details in ResidentProfile.jsx (lucide-react). */}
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

            <ResidentLogoutButton onLogout={onLogout} />

            <p className="resident-profile-smart-visitor-management-v1-0-text">Smart Visitor Management v1.0</p>
          </div>
        ) : (
          // Child props go to ResidentNeighbours (src/app/resident/profile/SearchNeighbours.jsx).
          <ResidentNeighbours {...neighbourProps} />
        )}
      </div>
    </div>
  );
};
