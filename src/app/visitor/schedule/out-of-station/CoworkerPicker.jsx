import { AlertTriangle, ChevronRight, X } from 'lucide-react';
import { motion } from 'motion/react';
import { createPortal } from 'react-dom';
import './CoworkerPicker.css';

// Parent props come from VisitorSchedule (src/app/visitor/schedule/VisitorSchedule.jsx).
export function CoworkerPicker({
  providerFlow, servicesForDay, alternates, matchesService,
  serviceAlternateIds, cancelProviderFlow, selectProvider, submitProviderRequest,
}) {
  const sub = servicesForDay.find((item) => item.id === providerFlow.subId);
  if (!sub) return null;
  const matchingProviders = alternates.filter((provider) => provider.linkedUserId && matchesService(provider.profession, sub.serviceType));
  const selectedProvider = alternates.find((provider) => provider.id === serviceAlternateIds[sub.id]);

  return createPortal(
    <div className="coworker-picker-row">
      {/* Child props go to motion.div (motion/react). */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="coworker-picker-panel"
      >
        <div className="coworker-picker-row-2">
          <div>
            <p className="coworker-picker-text">
              {providerFlow.step === 'select' ? 'Choose coworker' : 'Confirm service transfer'}
            </p>
            <p className="coworker-picker-text-2">
              {providerFlow.step === 'select'
                ? `Only providers offering ${sub.serviceType}`
                : `${sub.residentName} · ${sub.visitTime}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => cancelProviderFlow(sub.id)}
            className="coworker-picker-button"
            aria-label="Close"
          >
            {/* Child props go to X (lucide-react). */}
            <X className="coworker-picker-size-x" />
          </button>
        </div>

        <div className="coworker-picker-panel-2">
          {providerFlow.step === 'select' &&
            (matchingProviders.length > 0 ? (
              <div className="coworker-picker-panel-3">
                {matchingProviders.map((provider) => (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => selectProvider(sub.id, provider.id)}
                    className="coworker-picker-button-2"
                  >
                    <span className="coworker-picker-label">
                      {provider.name
                        .split(' ')
                        .map((word) => word[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <span className="coworker-picker-label-2">
                      <span className="coworker-picker-label-3">{provider.name}</span>
                      <span className="coworker-picker-label-4">
                        {provider.profession} · {provider.relationship}
                      </span>
                    </span>
                    {/* Child props go to ChevronRight (lucide-react). */}
                    <ChevronRight className="coworker-picker-size-chevronright" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="coworker-picker-panel-4">
                {/* Child props go to AlertTriangle (lucide-react). */}
                <AlertTriangle className="coworker-picker-size-alerttriangle" />
                <p className="coworker-picker-no-matching-coworkers-text">No matching coworkers</p>
                <p className="coworker-picker-invite-a-coworker-who-provides-text">
                  Invite a coworker who provides {sub.serviceType}.
                </p>
              </div>
            ))}

          {providerFlow.step === 'confirm' && selectedProvider && (
            <div className="coworker-picker-panel-5">
              <div className="coworker-picker-panel-6">
                <p className="coworker-picker-specific-service-text">Specific service</p>
                <p className="coworker-picker-text-3">{sub.serviceType}</p>
                <p className="coworker-picker-text-4">{sub.residentName}</p>
                <p className="coworker-picker-text-2">{sub.residentAddress}</p>
                <div className="coworker-picker-panel-7" />
                <p className="coworker-picker-specific-service-text">Transfer to</p>
                <div className="coworker-picker-row-3">
                  <span className="coworker-picker-label-5">
                    {selectedProvider.name
                      .split(' ')
                      .map((word) => word[0])
                      .slice(0, 2)
                      .join('')}
                  </span>
                  <div>
                    <p className="coworker-picker-text-5">{selectedProvider.name}</p>
                    <p className="coworker-picker-text-6">{selectedProvider.profession}</p>
                  </div>
                </div>
              </div>

              <p className="coworker-picker-text-7">
                Confirm the changes to send a coverage request for this resident.
              </p>

              <div className="coworker-picker-grid">
                <button
                  type="button"
                  onClick={() => cancelProviderFlow(sub.id)}
                  className="coworker-picker-button-3"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => submitProviderRequest(sub.id)}
                  className="coworker-picker-button-4"
                >
                  Confirm assignment
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}
