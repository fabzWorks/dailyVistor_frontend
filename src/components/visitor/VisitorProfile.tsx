import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Phone, Plus, Trash2, Edit3, ChevronRight,
  LogOut, CheckCircle2, X, Briefcase, Shield, Star,
  Users, UserPlus, MapPin, User, Mail,
} from 'lucide-react';
import { Button } from '../ui/common';
import { EditProfile } from '../shared/EditProfile';
import { useAppState } from '../providers/AppState';
import { useFullProfile, formatAddress } from '../../lib/useFullProfile';
import type { VisitorAlternate } from '../../data/mock';
import type { NearbyProviderDto } from '../../lib/communityApi';
import { toast } from 'sonner';

interface VisitorProfileProps {
  alternates: VisitorAlternate[];
  onAlternatesChange: (alternates: VisitorAlternate[]) => void;
  onLogout: () => void;
  openAddAlternate?: boolean;
  onOpenAddAlternateDone?: () => void;
  onSaveAlternate?: (value: { name: string; phone: string; address?: string }) => Promise<void>;
  onDeleteAlternate?: (id: number) => Promise<void>;
  nearbyProviders: NearbyProviderDto[];
  onLoadNearbyProviders: () => Promise<NearbyProviderDto[]>;
  onInviteProvider: (inviteeId: number) => Promise<void>;
}

type ProfileStep = 'main' | 'discover' | 'edit';

export const VisitorProfile: React.FC<VisitorProfileProps> = ({
  alternates,
  onAlternatesChange,
  onLogout,
  openAddAlternate,
  onOpenAddAlternateDone,
  onSaveAlternate,
  onDeleteAlternate,
  nearbyProviders, onLoadNearbyProviders, onInviteProvider,
}) => {
  const [step, setStep] = useState<ProfileStep>('main');
  const [activeTab, setActiveTab] = useState<'profile' | 'alternatives'>('profile');
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [sameServiceOnly, setSameServiceOnly] = useState(true);
  const [loadingNearby, setLoadingNearby] = useState(false);

  // Real profile from the database (name, service, rating, radius ...)
  const { sessionUser, setSessionUser } = useAppState();
  const { profile: me, reload: reloadProfile } = useFullProfile(sessionUser?.userId);
  const profile = {
    id: `V-${me?.provider?.providerId ?? sessionUser?.userId ?? ''}`,
    name: me?.name ?? sessionUser?.name ?? '',
    // the service he REALLY provides (from the database), never a generic label
    profession: me?.provider?.serviceName ?? '',
    rating: me?.provider?.rating ?? 0,
    radiusKm: me?.provider?.serviceRadiusKm ?? 0,
  };

  useEffect(() => {
    if (openAddAlternate) {
      setActiveTab('alternatives');
      setStep('discover');
      onOpenAddAlternateDone?.();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openAddAlternate]);

  const openAdd = () => {
    setStep('discover');
  };

  // Real providers (registered users) inside MY service radius
  useEffect(() => {
    if (step !== 'discover') return;
    setLoadingNearby(true);
    onLoadNearbyProviders()
      .catch(e => toast.error(e instanceof Error ? e.message : 'Nearby providers load nahi huay'))
      .finally(() => setLoadingNearby(false));
  }, [step, onLoadNearbyProviders]);

  const sendAlternateRequest = async (provider: NearbyProviderDto) => {
    try {
      await onInviteProvider(provider.userId);
      setPendingIds(prev => [...prev, String(provider.userId)]);
      toast.success(`Coverage request sent to ${provider.name}`);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Request send nahi hui'); }
  };

  const handleDelete = async (id: string) => {
    try {
      if (onDeleteAlternate && Number.isFinite(Number(id))) await onDeleteAlternate(Number(id));
      onAlternatesChange(alternates.filter(a => a.id !== id));
      toast.success('Alternate removed');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not remove alternate'); }
  };
  // ─── EDIT PROFILE ───────────────────────────────────────────────────────
  if (step === 'edit' && sessionUser) {
    return (
      <EditProfile
        userId={sessionUser.userId}
        theme="teal"
        onClose={() => setStep('main')}
        onSaved={saved => {
          setSessionUser({ ...sessionUser, name: saved.name, email: saved.email });
          void reloadProfile();
        }}
      />
    );
  }

  // ─── NEARBY VISITOR DISCOVERY ───────────────────────────────────────────
  if (step === 'discover') {
    return (
      <div className="h-full bg-slate-50 flex flex-col">
        <div className="p-4 bg-white border-b border-slate-100 flex items-center gap-3 shadow-sm sticky top-0 z-20">
          <button
            onClick={() => setStep('main')}
            className="p-2 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-slate-600" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Add Alternate</h1>
            <p className="text-xs text-slate-500">Nearby providers with your service</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 pb-24">
          <div className="bg-teal-50 rounded-2xl border border-teal-100 p-4 flex items-start gap-3">
            <Users className="w-4 h-4 text-teal-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-teal-700 leading-relaxed">
              Only registered providers of this app who live inside your service radius ({me?.provider?.serviceRadiusKm ?? 0} km) are shown.
              They are added only after they accept.
            </p>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Closest first</p>
            <button type="button" onClick={() => setSameServiceOnly(v => !v)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${sameServiceOnly ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {sameServiceOnly ? `Only ${profile.profession || 'same service'}` : 'All services'}
            </button>
          </div>

          {loadingNearby && <p className="py-6 text-center text-sm text-slate-500">Searching providers near you...</p>}
          {!loadingNearby && nearbyProviders.filter(p => !sameServiceOnly || !!p.sameService).length === 0 && (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 py-10 text-center">
              <p className="text-sm font-bold text-slate-700">No provider found in your radius</p>
              <p className="mx-auto mt-1 max-w-[260px] text-xs text-slate-400">Other providers will appear here as soon as they sign up inside your service radius.</p>
            </div>
          )}
          {nearbyProviders.filter(p => !sameServiceOnly || !!p.sameService).map(provider => {
            const status = provider.invitationStatus;
            const pending = pendingIds.includes(String(provider.userId)) || status === 'PENDING';
            const alreadyAdded = status === 'ACCEPTED' || alternates.some(a => a.phone && a.phone === provider.phone);
            return (
              <div key={provider.userId} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-teal-100 text-sm font-bold text-teal-700">
                    {provider.name.split(' ').map(w => w[0]).slice(0, 2).join('')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-slate-900">{provider.name}</p>
                      <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-teal-500" />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{provider.serviceName} · {provider.distanceKm} km</p>
                    {provider.address && <p className="mt-0.5 truncate text-[11px] text-slate-400">{provider.address}</p>}
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                      <Star className="h-3 w-3 fill-current" /> {provider.rating ?? '—'}
                    </p>
                  </div>
                </div>
                <button
                  disabled={pending || alreadyAdded}
                  onClick={() => void sendAlternateRequest(provider)}
                  className={`mt-3 w-full rounded-xl py-2.5 text-xs font-bold transition-colors ${
                    pending || alreadyAdded ? 'bg-slate-100 text-slate-400' : 'bg-teal-600 text-white hover:bg-teal-700'
                  }`}
                >
                  {alreadyAdded ? 'Already an alternate' : pending ? 'Request sent' : 'Send alternate request'}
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
      <div className="bg-gradient-to-br from-teal-600 to-teal-800 pt-10 pb-5 px-5 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-[72px] h-[72px] bg-white/20 rounded-2xl flex items-center justify-center shadow-lg ring-4 ring-white/30 flex-shrink-0">
            <span className="text-2xl font-bold text-white">
              {profile.name.split(' ').map(w => w[0]).slice(0, 2).join('')}
            </span>
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-white">{profile.name}</h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Briefcase className="w-3.5 h-3.5 text-teal-200" />
              <p className="text-teal-200 text-xs">{profile.profession}</p>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <span className="px-2 py-0.5 bg-white/20 rounded-full text-[10px] font-semibold text-white flex items-center gap-1">
                <Shield className="w-3 h-3" /> Visitor
              </span>
              <span className="px-2 py-0.5 bg-amber-400/30 rounded-full text-[10px] font-semibold text-amber-200 flex items-center gap-1">
                <Star className="w-3 h-3" /> {profile.rating}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-5">
          {[
            { label: 'Visitor ID', value: profile.id.toUpperCase() },
            { label: 'Radius', value: `${profile.radiusKm} km` },
            { label: 'Alternatives', value: `${alternates.length}` },
          ].map(stat => (
            <div key={stat.label} className="bg-white/10 rounded-xl p-2.5 text-center">
              <p className="text-white font-bold text-sm">{stat.value}</p>
              <p className="text-teal-200 text-[10px] mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-5 bg-white/10 rounded-xl p-1">
          {(['profile', 'alternatives'] as const).map(t => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold capitalize transition-all ${
                activeTab === t
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-teal-100 hover:text-white'
              }`}
            >
              {t === 'alternatives' ? `Alternatives (${alternates.length})` : 'Profile'}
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
                  { icon: Briefcase, label: 'Edit Profile', sub: 'Name, email, phone, gender, location, radius and shifts', bg: 'bg-teal-50', onClick: () => setStep('edit') },
                  { icon: Shield, label: 'Privacy & Security', sub: 'Manage your account security', bg: 'bg-purple-50' },
                  { icon: Star, label: 'Rate Our App', sub: 'Share your feedback', bg: 'bg-amber-50' },
                ].map((item, i) => (
                  <button
                    key={item.label}
                    onClick={'onClick' in item ? item.onClick : undefined}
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
                    { icon: Briefcase, label: 'Shifts', value: me.shifts.length ? me.shifts.map(s => `${s.label ?? 'Shift'} · ${s.startTime}-${s.endTime} · ${s.days}`).join('\n') : 'No shifts' },
                  ].map(row => (
                    <div key={row.label} className="flex items-start gap-3 p-4">
                      <row.icon className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{row.label}</p>
                        <p className="text-sm text-slate-800 break-words whitespace-pre-line">{row.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                <h2 className="text-base font-bold text-slate-900">My Alternatives</h2>
                <p className="text-xs text-slate-500 mt-0.5">Cover your jobs when you are unavailable</p>
              </div>
              <button
                onClick={openAdd}
                className="flex items-center gap-1.5 px-3 py-2 bg-teal-600 text-white rounded-xl text-xs font-semibold hover:bg-teal-700 transition-colors shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Add New
              </button>
            </div>

            {alternates.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-8 bg-white rounded-2xl border border-slate-100 text-center"
              >
                <div className="w-14 h-14 bg-teal-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <UserPlus className="w-7 h-7 text-teal-300" />
                </div>
                <p className="font-semibold text-slate-700 text-sm">No Alternatives Added</p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Add someone who can cover your jobs when you are out of station
                </p>
                <button
                  onClick={openAdd}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 bg-teal-600 text-white rounded-xl text-xs font-semibold hover:bg-teal-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Your First Alternative
                </button>
              </motion.div>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {alternates.map((alt, i) => (
                    <motion.div
                      key={alt.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ delay: i * 0.04 }}
                      className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center flex-shrink-0">
                          <span className="text-sm font-bold text-teal-600">
                            {alt.name.split(' ').map(w => w[0]).slice(0, 2).join('')}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-900 text-sm">{alt.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span className="text-xs text-slate-500">{alt.phone}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            <span className="px-2 py-0.5 bg-teal-50 text-teal-700 text-[10px] font-semibold rounded-lg">
                              {alt.profession}
                            </span>
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-semibold rounded-lg">
                              {alt.relationship}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col gap-1.5 flex-shrink-0">
                          <button
                            onClick={() => handleDelete(alt.id)}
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
