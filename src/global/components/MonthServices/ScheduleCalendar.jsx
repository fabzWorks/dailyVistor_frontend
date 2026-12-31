import { Calendar } from '../calendar/calendar';

function ScheduleDay({ date, activeModifiers }) {
  return (
    <>
      <span aria-hidden="true">{date.getDate()}</span>
      <span className="month-services-label">
        {new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' }).format(date)}
        {activeModifiers.hasServices && ', services scheduled'}
      </span>
    </>
  );
}

export function ScheduleCalendar({ selected, selectedKey, todayKey, setSelected, selectMonth, hasServices }) {
  return (
    <section aria-label="Monthly schedule" className="month-services-monthly-schedule-section">
      <div className="month-services-row">
        <h2 className="month-services-monthly-schedule-heading">Monthly Schedule</h2>
        {selectedKey !== todayKey && (
          <button type="button" onClick={() => setSelected(null)} className="month-services-button">
            Today
          </button>
        )}
      </div>
      <Calendar
        mode="single"
        required
        month={selected}
        selected={selected}
        onSelect={setSelected}
        onMonthChange={selectMonth}
        weekStartsOn={1}
        showOutsideDays={false}
        modifiers={{ hasServices }}
        modifiersClassNames={{ hasServices: 'month-services-monthservices-hasservices' }}
        components={{ DayContent: ScheduleDay }}
        className="month-services-calendar"
        classNames={{
          month: 'month-services-size-month',
          caption_label: 'month-services-caption-label',
          table: 'month-services-size-table',
          head_row: 'month-services-head-row',
          head_cell: 'month-services-head-cell',
          row: 'month-services-row-2',
          cell: 'month-services-cell',
          day: 'month-services-size-day',
          day_today: 'month-services-day-today',
          day_selected: 'month-services-day-selected',
        }}
      />
    </section>
  );
}
