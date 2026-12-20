import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { motion } from 'motion/react';
import './OutOfStationCalendar.css';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}
function getFirstDayOfMonth(year, month) {
  return new Date(year, month, 1).getDay();
}
function CalendarGrid({ calYear, calMonth, todayStr, oosPickedDates, prevCalMonth, nextCalMonth, toggleDate }) {
  const buildCalendarCells = () => {
    const daysInMonth = getDaysInMonth(calYear, calMonth);
    const firstDay = getFirstDayOfMonth(calYear, calMonth);
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, dateStr: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  };

  const calendarCells = buildCalendarCells();

  return (
    <div className="out-of-station-calendar-panel">
      <div className="out-of-station-calendar-row">
        <button
          onClick={prevCalMonth}
          className="out-of-station-calendar-button"
        >
          <ChevronLeft className="out-of-station-calendar-size-chevronleft" />
        </button>
        <span className="out-of-station-calendar-label">
          {MONTH_NAMES[calMonth]} {calYear}
        </span>
        <button
          onClick={nextCalMonth}
          className="out-of-station-calendar-button"
        >
          <ChevronRight className="out-of-station-calendar-size-chevronleft" />
        </button>
      </div>

      <div className="out-of-station-calendar-grid">
        {DAY_LABELS.map((l, i) => (
          <div key={i} className="out-of-station-calendar-panel-2">
            {l}
          </div>
        ))}
      </div>

      <div className="out-of-station-calendar-grid-2">
        {calendarCells.map((cell, i) => {
          if (!cell.day) return <div key={`e-${i}`} />;
          const isPast = cell.dateStr < todayStr;
          const isToday = cell.dateStr === todayStr;
          const isSelected = oosPickedDates.includes(cell.dateStr);

          let cls = 'out-of-station-calendar-element ';
          if (isPast) cls += 'out-of-station-calendar-appearance';
          else if (isSelected) cls += 'out-of-station-calendar-appearance-2';
          else if (isToday) cls += 'out-of-station-calendar-appearance-3';
          else cls += 'out-of-station-calendar-appearance-4';

          return (
            <div key={cell.dateStr} className={cls} onClick={() => !isPast && toggleDate(cell.dateStr)}>
              {cell.day}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Calendar(props) {
  const { oosPickedDates, toggleDate } = props;
  return (
    <>
      <CalendarGrid {...props} />

      <div className="out-of-station-calendar-row-2">
        <div className="out-of-station-calendar-row-3">
          <div className="out-of-station-calendar-panel-3" />
          <span className="out-of-station-calendar-selected-label">Selected</span>
        </div>
        <div className="out-of-station-calendar-row-3">
          <div className="out-of-station-calendar-panel-4" />
          <span className="out-of-station-calendar-selected-label">Today</span>
        </div>
      </div>

      {oosPickedDates.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="out-of-station-calendar-panel-5"
        >
          <p className="out-of-station-calendar-selected-text">
            Selected: {oosPickedDates.length} {oosPickedDates.length === 1 ? 'day' : 'days'}
          </p>
          <div className="out-of-station-calendar-row-4">
            {[...oosPickedDates].sort().map((d) => (
              <span
                key={d}
                onClick={() => toggleDate(d)}
                className="out-of-station-calendar-label-2"
              >
                {new Date(d + 'T00:00:00').toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })}
                <X className="out-of-station-calendar-size-x" />
              </span>
            ))}
          </div>
        </motion.div>
      )}
    </>
  );
}

export function formatOosDates(dates, emptyText = 'No dates selected') {
  if (dates.length === 0) return emptyText;
  const sorted = [...dates].sort();
  const formatted = sorted.map((d) => {
    const dt = new Date(d + 'T00:00:00');
    return dt.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' });
  });
  if (formatted.length <= 4) return formatted.join(', ');
  return `${formatted.slice(0, 3).join(', ')} + ${formatted.length - 3} more`;
}
