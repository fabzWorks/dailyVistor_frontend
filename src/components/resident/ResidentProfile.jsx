import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, MapPin, Phone, Plus, Trash2, ChevronRight, LogOut, X, Home, Shield, Users, Mail } from 'lucide-react';

import { EditProfile } from '@/components/shared/EditProfile';
import { AlternateRadiusSearch, useAlternateRadiusSearch } from '@/components/shared/AlternateRadiusSearch';
import { useAppState } from '@/context/AppState';
import { useFullProfile, formatAddress } from '@/hooks/useFullProfile';

import { toast } from 'sonner';

export const ResidentProfile = ({
  neighbours,
  onNeighboursChange,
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openAddAlternate]);

  // Real profile from the database (name, address, email, phone ...)
  const { sessionUser, setSessionUser } = useAppState();
  const { profile: me, reload: reloadProfile } = useFullProfile(sessionUser?.userId);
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
      onNeighboursChange(neighbours.filter((n) => n.id !== id));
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

  // ─── EDIT PROFILE ───────────────────────────────────────────────────────
  if (step === 'edit' && sessionUser) {
    return (
      <EditProfile
        userId={sessionUser.userId}
        theme="blue"
        onClose={() => setStep('main')}
        onSaved={(saved) => {
          setSessionUser({ ...sessionUser, name: saved.name, email: saved.email });
          void reloadProfile();
        }}
      />
    );
  }

  // ─── NEARBY RESIDENT DISCOVERY ──────────────────────────────────────────
  if (step === 'discover') {
    return (
      <div className="h-full bg-slate-50 flex flex-col">
        <div className="p-4 bg-white border-b border-slate-100 flex items-center gap-3 shadow-sm sticky top-0 z-20">
          <button onClick={() => setStep('main')} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
            <X className="w-5 h-5 text-slate-600" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Add Neighbour</h1>
            <p className="text-xs text-slate-500">Residents near your saved location</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 pb-24">
          <AlternateRadiusSearch search={search} theme="blue" />
          <div className="bg-blue-50 rounded-2xl border border-blue-100 p-4 flex items-start gap-3">
            <Users className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-700 leading-relaxed">
              Registered residents near your saved location can receive a neighbour request. They appear in your Out of Station neighbour list after accepting it.
            </p>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Closest first</p>
          </div>

          <button onClick={() => void addManualAlternate()} className="w-full rounded-xl bg-blue-600 text-white p-3 text-sm font-semibold">
            Add Neighbour Manually
          </button>
          {!search.loading && !search.error && search.rows.length === 0 && (
            <p className="rounded-xl bg-white p-4 text-sm text-slate-500">
              No residents found within {search.radiusKm} km of your saved location.
            </p>
          )}
          {search.rows.map((resident) => {
            const status = invitationStatuses.get(resident.userId);
            const pending = status === 'PENDING';
            const alreadyAdded = status === 'ACCEPTED' || neighbours.some((n) => n.phone && n.phone === resident.phone);
            return (
              <div key={resident.userId} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-blue-100 text-sm font-bold text-blue-700">
                    {resident.name
                      .split(' ')
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-slate-900">{resident.name}</p>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{resident.distanceKm.toFixed(2)} km away</p>
                    <p className="mt-1 truncate text-[11px] text-slate-400">{resident.address}</p>
                  </div>
                </div>
                <button
                  disabled={pending || alreadyAdded}
                  onClick={() => void sendAlternateRequest(resident)}
                  className={`mt-3 w-full rounded-xl py-2.5 text-xs font-bold transition-colors ${
                    pending || alreadyAdded ? 'bg-slate-100 text-slate-400' : 'bg-blue-600 text-white hover:bg-blue-700'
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

  // ─── MAIN PROFILE ────────────────────────────────────────────────────────
  return (
    <div className="h-full bg-slate-50 flex flex-col overflow-hidden">
      {/* Profile Header */}
      <div className="bg-gradient-to-br from-blue-600 to-blue-800 pt-10 pb-5 px-5 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-[72px] h-[72px] bg-white/20 rounded-2xl flex items-center justify-center shadow-lg ring-4 ring-white/30 flex-shrink-0">
            <span className="text-2xl font-bold text-white">
              {profile.name
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-white">{profile.name}</h1>
            <div className="flex items-start gap-1.5 mt-1">
              <MapPin className="w-3.5 h-3.5 text-blue-200 flex-shrink-0 mt-0.5" />
              <p className="text-blue-200 text-xs leading-snug">{profile.address}</p>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <span className="px-2 py-0.5 bg-white/20 rounded-full text-[10px] font-semibold text-white flex items-center gap-1">
                <Shield className="w-3 h-3" /> Resident
              </span>
              <span className="px-2 py-0.5 bg-green-400/30 rounded-full text-[10px] font-semibold text-green-200">Verified</span>
            </div>
          </div>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-3 mt-5">
          {[
            { label: 'Member ID', value: profile.id.toUpperCase() },
            { label: 'Neighbours', value: `${neighbours.length}` },
            { label: 'Services', value: `${servicesCount} Active` },
          ].map((stat) => (
            <div key={stat.label} className="bg-white/10 rounded-xl p-2.5 text-center">
              <p className="text-white font-bold text-sm">{stat.value}</p>
              <p className="text-blue-200 text-[10px] mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-5 bg-white/10 rounded-xl p-1">
          {['profile', 'neighbours'].map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold capitalize transition-all ${
                activeTab === t ? 'bg-white text-blue-700 shadow-sm' : 'text-blue-100 hover:text-white'
              }`}
            >
              {t === 'neighbours' ? `Neighbours (${neighbours.length})` : 'Profile'}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'profile' ? (
          <div className="p-5 space-y-5 pb-24">
            {/* Account Settings */}
            <div>
              <h2 className="text-base font-bold text-slate-900 mb-3">Account</h2>
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                {[
                  {
                    icon: User,
                    label: 'Edit Profile',
                    sub: 'Name, email, phone, gender, password and location',
                    color: 'text-blue-600',
                    bg: 'bg-blue-50',
                    onClick: () => setStep('edit'),
                  },
                ].map((item, i) => (
                  <button
                    key={item.label}
                    onClick={item.onClick}
                    className={`w-full flex items-center gap-3 p-4 hover:bg-slate-50 transition-colors text-left ${i < 2 ? 'border-b border-slate-100' : ''}`}
                  >
                    <div className={`w-9 h-9 ${item.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                      <item.icon className="w-[18px] h-[18px]" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                      <p className="text-xs text-slate-400">{item.sub}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </button>
                ))}
              </div>
            </div>

            {/* My details (from the database) */}
            {me && (
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-3">My Details</h2>
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm divide-y divide-slate-100">
                  {[
                    { icon: Mail, label: 'Email', value: me.email },
                    { icon: Phone, label: 'Phone', value: me.contactNo || 'Not added' },
                    { icon: User, label: 'Gender', value: me.gender || 'Not added' },
                    { icon: MapPin, label: 'Location', value: formatAddress(me) || 'Not added' },
                  ].map((row) => (
                    <div key={row.label} className="flex items-start gap-3 p-4">
                      <row.icon className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{row.label}</p>
                        <p className="text-sm text-slate-800 break-words">{row.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Logout */}
            <button
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 font-semibold text-sm hover:bg-red-100 transition-colors"
            >
              <LogOut className="w-[18px] h-[18px]" />
              Sign Out
            </button>

            <p className="text-center text-xs text-slate-400">Smart Visitor Management v1.0</p>
          </div>
        ) : (
          <div className="p-5 space-y-4 pb-24">
            {/* Header row */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">My Neighbours</h2>
                <p className="text-xs text-slate-500 mt-0.5">Receive your deliveries when you are out of station</p>
              </div>
              <button
                onClick={openAdd}
                className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-700 transition-colors shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Neighbour
              </button>
            </div>

            {neighbours.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-8 bg-white rounded-2xl border border-slate-100 text-center"
              >
                <div className="w-14 h-14 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Home className="w-7 h-7 text-blue-300" />
                </div>
                <p className="font-semibold text-slate-700 text-sm">No Neighbours Added</p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Add neighbours so they can receive your deliveries when you are away
                </p>
                <button
                  onClick={openAdd}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Neighbour
                </button>
              </motion.div>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {neighbours.map((nb, i) => (
                    <motion.div
                      key={nb.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ delay: i * 0.04 }}
                      className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                          <span className="text-sm font-bold text-blue-600">
                            {nb.name
                              .split(' ')
                              .map((w) => w[0])
                              .slice(0, 2)
                              .join('')}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-900 text-sm">{nb.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span className="text-xs text-slate-500">{nb.phone}</span>
                          </div>
                          <div className="flex items-start gap-1.5 mt-1">
                            <MapPin className="w-3 h-3 text-slate-400 mt-0.5 flex-shrink-0" />
                            <span className="text-xs text-slate-500 leading-snug">{nb.address}</span>
                          </div>
                          {nb.location && nb.location !== nb.address && (
                            <span className="mt-1.5 inline-block px-2 py-0.5 bg-blue-50 text-blue-600 text-[10px] font-semibold rounded-lg">
                              {nb.location}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col gap-1.5 flex-shrink-0">
                          <button
                            onClick={() => handleDeleteNeighbour(nb.id)}
                            className="w-8 h-8 bg-slate-100 hover:bg-red-100 rounded-lg flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-slate-500" />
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
