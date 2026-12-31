import { ChevronLeft, ChevronRight } from 'lucide-react';
import './VisitorOutOfStationCalendar.css';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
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

function toDateStr(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Parent props come from VisitorSchedule (src/app/visitor/schedule/VisitorSchedule.jsx).
export function VisitorOutOfStationCalendar({ calendarMonth, setCalendarMonth, today, selectedDate, onSelectDate }) {
  const calendarCells = (() => {
    const y = calendarMonth.getFullYear();
    const m = calendarMonth.getMonth();
    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  })();

  return (
    <div className="visitor-out-of-station-calendar-panel">
      <div className="visitor-out-of-station-calendar-row">
        <button
          onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
          className="visitor-out-of-station-calendar-button"
        >
          {/* Child props go to ChevronLeft (lucide-react). */}
          <ChevronLeft className="visitor-out-of-station-calendar-size-chevronleft" />
        </button>
        <span className="visitor-out-of-station-calendar-label">
          {MONTH_NAMES[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
        </span>
        <button
          onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
          className="visitor-out-of-station-calendar-button"
        >
          {/* Child props go to ChevronRight (lucide-react). */}
          <ChevronRight className="visitor-out-of-station-calendar-size-chevronleft" />
        </button>
      </div>
      <div className="visitor-out-of-station-calendar-grid">
        {DAY_LABELS.map((d) => (
          <div key={d} className="visitor-out-of-station-calendar-panel-2">
            {d}
          </div>
        ))}
      </div>
      <div className="visitor-out-of-station-calendar-grid-2">
        {calendarCells.map((day, i) => {
          if (!day) return <div key={i} />;
          const ds = toDateStr(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
          const isToday = ds === today;
          const isSelected = selectedDate === ds;
          const isPast = ds < today;
          return (
            <button
              key={i}
              disabled={isPast}
              onClick={() => onSelectDate(isSelected ? null : ds)}
              className={`visitor-out-of-station-calendar-button-2 ${
                isPast
                  ? 'visitor-out-of-station-calendar-button-ispast'
                  : isSelected
                    ? 'visitor-out-of-station-calendar-button-isselected'
                    : isToday
                      ? 'visitor-out-of-station-calendar-button-istoday'
                      : 'visitor-out-of-station-calendar-button-not-istoday'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
