import { Clock, MapPin, User } from 'lucide-react';
import { CoverageRequestCard } from '../CoverageRequestCard/CoverageRequestCard';
import { time12 } from '../../../lib/deliveryTime';

const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' });

export function ScheduledServices({
  selected, selectedKey, todayKey, selectedAssignments, list, extraServiceRequests = [], pausedSubscriptions,
  redirects, viewer, badges, onOpen, cancellations,
  splitStops, residentSplits, milkStops,
}) {
  return (
    <>
      <div className="month-services-panel-2">
        <h3 aria-live="polite" className="month-services-heading">
          {dateLabel.format(selected)}
          {selectedKey === todayKey && <span className="month-services-today-label">Today</span>}
        </h3>

        {selectedAssignments.length > 0 && (
          <div className="month-services-panel-3">
            {selectedAssignments.map((assignment) => (
              <CoverageRequestCard key={assignment.decisionId} request={assignment} assigned />
            ))}
          </div>
        )}
        {list.length === 0 && selectedAssignments.length === 0 && splitStops.length === 0 && milkStops.length === 0 ? (
          <p className="month-services-no-services-scheduled-for-this-date-text">No services scheduled for this date.</p>
        ) : (
          <div className="month-services-panel-4">
            {milkStops.map((request) => (
              <article key={`milk-${request.extraServiceRequestId}`} className="month-services-panel-5 month-services-cardstyle-3">
                <div className="month-services-row-3">
                  <div>
                    <p className="month-services-text">Extra milk</p>
                    <p className="month-services-text-2">{request.recipientName}</p>
                  </div>
                  <span className="month-services-label-3">Accepted</span>
                </div>
                <p className="month-services-text-4"><MapPin className="month-services-size-mappin" />{request.recipientAddress}</p>
                {request.visitTime && <p className="month-services-text-3"><Clock className="month-services-size-clock" /> {time12(request.visitTime)}</p>}
                <div className="month-services-row-5">
                  {(request.items ?? []).map((item) => (
                    <span key={item.productId} className="month-services-label-6">{item.productName} × {item.quantity} {item.unit}</span>
                  ))}
                </div>
              </article>
            ))}
            {splitStops.map(({ splitServiceId, neighbour, serviceName, residentName, visitTime, visitEndTime, group }) => (
              <article key={`split-${splitServiceId}-${neighbour.userId}`} className="month-services-panel-5 month-services-split-assigned">
                <div className="month-services-row-3">
                  <div>
                    <p className="month-services-text">{serviceName} · 50%</p>
                    <p className="month-services-text-2">{neighbour.name}</p>
                  </div>
                  <span className="month-services-label-3">Assigned</span>
                </div>
                <p className="month-services-text-3">Receiving for {residentName} · {time12(group?.from ?? visitTime)} – {time12(group?.to ?? visitEndTime)}</p>
                <p className="month-services-text-4"><MapPin className="month-services-size-mappin" />{neighbour.address ?? 'Delivery address unavailable'}</p>
                {group?.items?.length > 0 && (
                  <div className="month-services-row-5">
                    {group.items.map((item) => (
                      <span key={item.productId ?? item.productName} className="month-services-label-6">
                        {item.productName} × {Number(item.quantity) / 2}{item.unit && ` ${item.unit}`}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
            {list.map(({ sub, group, adjusted, canOpen = true }, i) => {
              const split = residentSplits.get(String(sub.id));
              const paused = Boolean(split) || pausedSubscriptions.has(String(sub.id));
              const redirect = paused && viewer === 'resident' ? undefined : redirects.get(String(sub.id));
              const replacement = viewer === 'resident' ? redirect : undefined;
              const name = redirect?.recipientName ?? (viewer === 'provider' ? sub.residentName : sub.visitorName);
              const address = viewer === 'provider'
                ? (redirect ? redirect.recipientAddress || 'Delivery address unavailable' : sub.residentAddress)
                : (replacement ? null : sub.providerAddress);
              const splitLabel = split && {
                ASSIGNED: 'Split assigned',
                SKIPPED: 'Delivery skipped',
                PROVIDER_PENDING: 'Waiting for visitor approval',
                NEIGHBOURS_PENDING: 'Waiting for neighbours',
              }[split.status];
              const badge = splitLabel ?? (paused ? 'Paused' : badges[sub.id + ':' + selectedKey] ?? badges[sub.id]);
              const openService = canOpen && onOpen ? () => onOpen(sub) : undefined;
              const extraRequests = extraServiceRequests.filter((request) => String(request.subscriptionId) === String(sub.id));
              const cardStyle = paused ? 'month-services-cardstyle'
                : replacement ? 'month-services-cardstyle-2' : 'month-services-cardstyle-3';
              return (
                <div
                  key={`${sub.id}-${i}`}
                  onClick={openService}
                  className={`month-services-panel-5 ${cardStyle} ${openService ? 'month-services-panel-openservice' : ''}`}
                >
                  <div className="month-services-row-3">
                    <div className="month-services-panel-6">
                      <p className={`month-services-text ${paused ? 'month-services-text-paused' : replacement ? 'month-services-text-replacement' : 'month-services-text-not-replacement'}`}>{sub.serviceType}</p>
                      <p className={`month-services-text-2 ${paused ? 'month-services-text-paused-2' : 'month-services-text-not-paused'}`}>
                        <User className={`month-services-size-user ${paused ? 'month-services-user-paused' : 'month-services-user-not-paused'}`} />
                        {name}
                      </p>
                    </div>
                    <span className={`month-services-label-2 ${paused ? 'month-services-label-paused' : 'month-services-label-not-paused'}`}>
                      <Clock className="month-services-size-clock" />
                      {time12(group.from)} – {time12(group.to)}
                    </span>
                  </div>
                  {redirect && (
                    <div className="month-services-row-4">
                      <span className="month-services-label-3">{replacement ? 'Alternate visitor' : 'Assigned'}</span>
                      <p className="month-services-text-3">
                        {replacement ? `Covering for ${replacement.senderName}` : `Receiving for ${sub.residentName}`}
                      </p>
                    </div>
                  )}
                  {address && (
                    <p className="month-services-text-4">
                      <MapPin className="month-services-size-mappin" />
                      {address}
                    </p>
                  )}
                  {adjusted ? (
                    <div className="month-services-panel-7">
                      <p className="month-services-change-accepted-for-this-date-text">Change accepted for this date</p>
                      <ul aria-label="Approved quantities" className="month-services-approved-quantities-list">
                        {group.items.map((item) => (
                          <li key={item.productId ?? item.productName} className="month-services-item">
                            <span className="month-services-label-4">{item.productName}</span>
                            <span className="month-services-label-5">{item.quantity}{item.unit ? ` ${item.unit}` : ''}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : group.items.length > 0 && (
                    <div className="month-services-row-5">
                      {group.items.map((item) => (
                        <span key={item.productName} className="month-services-label-6">
                          {item.productName} × {item.quantity}{item.unit ? ` ${item.unit}` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                  {extraRequests.map((request) => (
                    <div key={`extra-service-${request.extraServiceRequestId}`} className="month-services-extra-service-panel">
                      <p className="month-services-extra-service-heading">Extra service accepted · Rs. {Number(request.totalAmount).toLocaleString('en-PK')}</p>
                      <ul>
                        {(request.items ?? []).map((item) => (
                          <li key={`${request.extraServiceRequestId}-${item.productId}`}>
                            {item.productName} × {item.quantity} {item.unit} · Rs. {Number(item.totalPrice).toLocaleString('en-PK')}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {badge && <p className="month-services-text-5">{badge}</p>}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {cancellations.length > 0 && (
        <section className="month-services-section">
          <h3 className="month-services-cancellations-heading">Cancellations</h3>
          {cancellations.map((sub) => (
            <button key={sub.id} type="button" onClick={() => onOpen?.(sub)} className="month-services-button-2">
              <span className="month-services-label-7">{sub.serviceType} · {viewer === 'provider' ? sub.residentName : sub.visitorName}</span>
              <span className="month-services-text-3">Awaiting payment clearance</span>
            </button>
          ))}
        </section>
      )}
    </>
  );
}
