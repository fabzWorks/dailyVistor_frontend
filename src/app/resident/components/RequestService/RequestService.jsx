import { projectDateKey } from '../../../../lib/projectClock';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { BookingSummary } from './BookingSummary/BookingSummary';
import { ProviderPicker } from './ProviderPicker/ProviderPicker';
import { RequestDetails } from './RequestDetails/RequestDetails';
import { RequestSent } from './RequestSent/RequestSent';
import { SERVICE_OPTIONS, bookingError, newGroup, providerCards, requestGroups, serviceLabel } from './requestForm';
import axios from '../../../../lib/axios';
import './RequestService.css';

export function RequestService({ initialService, onClose, sessionUser }) {
  const [step, setStep] = useState('details');
  const [selectedVisitor, setSelectedVisitor] = useState(null);

  const initialOption = SERVICE_OPTIONS.find((option) => option.label === initialService);
  const [service, setService] = useState(initialOption?.id || '');
  const [pickedStartDate, setStartDate] = useState(null);
  const startDate = pickedStartDate ?? projectDateKey();
  const [groups, setGroups] = useState(() => [newGroup()]);
  const [notes, setNotes] = useState('');
  const [formSnapshot, setFormSnapshot] = useState(null);
  const [matchedVisitors, setMatchedVisitors] = useState([]);
  const [searchingProviders, setSearchingProviders] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);

  useEffect(() => {
    if (step !== 'confirm') return;
    const timer = window.setTimeout(onClose, 2200);
    return () => window.clearTimeout(timer);
  }, [step, onClose]);

  const updateGroup = (id, patch) => setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));

  const removeGroup = (id) => setGroups((prev) => prev.filter((g) => g.id !== id));
  const addGroup = () => setGroups((prev) => [...prev, newGroup()]);

  async function findMatchingProviders() {
    const error = bookingError(service, groups);
    if (error) {
      toast.error(error);
      return;
    }
    setFormSnapshot({ service, startDate, groups, notes });
    if (!sessionUser?.userId) {
      toast.error('Please login again. Resident session is missing.');
      return;
    }
    setSearchingProviders(true);
    try {
      const deliveryGroups = requestGroups(service, groups);
      const serviceType = serviceLabel(service);
      const matchesByGroup = await Promise.all(deliveryGroups.map(async (group) => {
        const { providers } = await axios.post('/serviceprovider/find-provider', {
          residentId: sessionUser.userId,
          startDate,
          serviceType,
          selectedDays: group.days,
          fromTime: group.from,
          toTime: group.to,
          selectedProducts: group.items.map((item) => item.productName),
        });
        return new Map(providers.map((provider) => [provider.providerId, provider]));
      }));
      const firstGroup = matchesByGroup[0];
      const matchingProviders = [...(firstGroup?.values() ?? [])].filter((provider) =>
        matchesByGroup.every((group) => group.has(provider.providerId)));
      const result = await Promise.all(matchingProviders.map(async (provider) => ({
        ...provider,
        priceList: await axios.get(`/catalog/providers/${provider.providerId}/prices`),
      })));
      const mapped = providerCards(result, deliveryGroups, serviceType);
      setMatchedVisitors(mapped);
      if (!mapped.length) toast.info('No nearby provider has availability during the requested hours on each selected day and offers the selected products.');
      setStep('visitors');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not find providers');
    } finally {
      setSearchingProviders(false);
    }
  }

  const selectedProvider = matchedVisitors.find((provider) => provider.id === selectedVisitor);

  async function sendBooking() {
    if (sendingRequest || !selectedProvider || !formSnapshot || !sessionUser?.userId) return;
    setSendingRequest(true);
    try {
      const bookingGroups = requestGroups(formSnapshot.service, formSnapshot.groups);
      const products = bookingGroups.map((group) =>
        group.items.map((item) => `${item.productName} (${item.quantity})`).join(', '),
      ).join(' | ');
      const schedule = bookingGroups.map((group, index) =>
        `Group ${index + 1}: ${group.days.join(',')} [${group.from}-${group.to}]`,
      ).join('; ');
      const note = formSnapshot.notes.trim();
      const details = [products, bookingGroups.length > 1 ? schedule : '', note ? `Note: ${note}` : '']
        .filter(Boolean).join(' • ');
      if (details.length > 500) throw new Error('The requested schedule and notes must be 500 characters or fewer.');
      const saved = await axios.post('/servicerequest/create', {
        residentId: sessionUser.userId,
        providerId: Number(selectedProvider.id),
        serviceType: serviceLabel(formSnapshot.service),
        startDate: formSnapshot.startDate,
        selectedDays: [...new Set(bookingGroups.flatMap((group) => group.days))],
        fromTime: bookingGroups.map((group) => group.from).sort()[0],
        toTime: bookingGroups.map((group) => group.to).sort().at(-1),
        notes: details,
      });
      toast.success(saved?.message || 'Service request saved to database');
      setStep('confirm');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save service request');
    } finally {
      setSendingRequest(false);
    }
  }

  let content;
  if (step === 'confirm') {
    content = <RequestSent onClose={onClose} />;
  } else if (step === 'summary') {
    content = (
      <BookingSummary
        selectedProvider={selectedProvider}
        formSnapshot={formSnapshot}
        setStep={setStep}
        onConfirm={sendBooking}
        sendingRequest={sendingRequest}
      />
    );
  } else if (step === 'visitors') {
    content = (
      <ProviderPicker
        matchedVisitors={matchedVisitors}
        searchingProviders={searchingProviders}
        selectedVisitor={selectedVisitor}
        setSelectedVisitor={setSelectedVisitor}
        setStep={setStep}
      />
    );
  } else {
    content = (
      <RequestDetails
        onClose={onClose}
        service={service}
        setService={setService}
        setGroups={setGroups}
        startDate={startDate}
        setStartDate={setStartDate}
        groups={groups}
        updateGroup={updateGroup}
        removeGroup={removeGroup}
        addGroup={addGroup}
        notes={notes}
        setNotes={setNotes}
        handleDetailsNext={findMatchingProviders}
      />
    );
  }

  return <div className="request-service">{content}</div>;
}
