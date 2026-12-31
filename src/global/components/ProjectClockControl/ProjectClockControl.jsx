'use client';

import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import { Button } from '../button/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../dialog/dialog';
import { Input } from '../input/input';
import { useProjectClockSecond } from '../../../lib/useProjectClock';
import { applySavedProjectClock, PROJECT_TIME_ZONE, projectClockInput } from '../../../lib/projectClock';
import './ProjectClockControl.css';

const shortDate = new Intl.DateTimeFormat('en-PK', {
  timeZone: PROJECT_TIME_ZONE,
  day: 'numeric',
  month: 'short',
});
const fullDate = new Intl.DateTimeFormat('en-PK', {
  timeZone: PROJECT_TIME_ZONE,
  dateStyle: 'full',
});
const settingsOrigin = process.env.NEXT_PUBLIC_PROJECT_CLOCK_ORIGIN;

// Parent props come from DashboardShell (src/global/components/DashboardShell/DashboardShell.jsx).
export function ProjectClockControl({ compact = false }) {
  const seconds = useProjectClockSecond();
  const [fields, setFields] = useState({ date: '', time: '' });
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState(null);
  const [canEdit, setCanEdit] = useState(false);
  const liveTime = seconds === null ? '' : new Date(seconds * 1000).toISOString();
  const today = seconds === null ? null : new Date(seconds * 1000);
  const wallTime = today ? projectClockInput(seconds * 1000).time : '';

  function openSettings(open) {
    if (open) {
      setCanEdit(Boolean(settingsOrigin) && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname));
      setFields(seconds === null ? { date: '', time: '' } : projectClockInput());
      setStatus(null);
    }
  }

  async function saveClock(localTime) {
    setPending(true);
    setStatus(null);
    try {
      const { data: reading } = await axios.put(`${settingsOrigin}/project-clock/settings`, { localTime });
      if (!reading?.localTime) {
        throw new Error(reading?.message || 'Could not save the project clock.');
      }
      applySavedProjectClock(reading);
      setFields(projectClockInput());
      setStatus({ message: localTime ? 'Project time saved.' : 'Project clock is using real time.' });
    } catch (error) {
      setStatus({ message: error.response?.data?.message || error.message, error: true });
    } finally {
      setPending(false);
    }
  }

  return (
    // Child props go to Dialog (src/global/components/dialog/dialog.jsx).
    <Dialog onOpenChange={openSettings}>
      {/* Child props go to DialogTrigger (src/global/components/dialog/dialog.jsx). */}
      <DialogTrigger asChild>
        {/* Parent props come from DialogTrigger (src/global/components/dialog/dialog.jsx) via asChild. */}
        <button
          type="button"
          aria-label="Project Clock settings"
          title="Project Clock settings"
          className="project-clock-control-button"
        >
          {/* Child props go to CalendarClock (lucide-react). */}
          <CalendarClock aria-hidden="true" className="project-clock-control-size-calendarclock" />
          <span className={`project-clock-control-project-clock-label ${compact ? 'project-clock-control-project-clock-compact' : ''}`}>
            Project Clock
            {today && <time dateTime={liveTime} className="project-clock-control-time">{shortDate.format(today)} · {wallTime}</time>}
          </span>
        </button>
      </DialogTrigger>
      {/* Child props go to DialogContent (src/global/components/dialog/dialog.jsx). */}
      <DialogContent className="project-clock-control-dialogcontent">
        {/* Child props go to DialogHeader (src/global/components/dialog/dialog.jsx). */}
        <DialogHeader>
          {/* Child props go to DialogTitle (src/global/components/dialog/dialog.jsx). */}
          <DialogTitle>Project Clock</DialogTitle>
          {/* Child props go to DialogDescription (src/global/components/dialog/dialog.jsx). */}
          <DialogDescription>Delivery schedules and attendance follow this clock.</DialogDescription>
        </DialogHeader>
        <div className="project-clock-control-panel">
          <p className="project-clock-control-text">Current project time · Pakistan (PKT)</p>
          {today ? (
            <time dateTime={liveTime} className="project-clock-control-time-2">
              <span className="project-clock-control-label">{wallTime}</span>
              <span className="project-clock-control-label-2">{fullDate.format(today)}</span>
            </time>
          ) : <p className="project-clock-control-waiting-for-the-project-clock-text">Waiting for the project clock…</p>}
        </div>
        <form onSubmit={event => {
          event.preventDefault();
          void saveClock(`${fields.date}T${fields.time}`);
        }} className="project-clock-control-form">
          <div className="project-clock-control-grid">
            <label className="project-clock-control-date-label">
              Date
              {/* Child props go to Input (src/global/components/input/input.jsx). */}
              <Input type="date" required min="1971-01-01" max="2037-12-31" value={fields.date} onChange={event => setFields({ ...fields, date: event.target.value })} />
            </label>
            <label className="project-clock-control-date-label">
              Time
              {/* Child props go to Input (src/global/components/input/input.jsx). */}
              <Input type="time" required step="1" value={fields.time} onChange={event => setFields({ ...fields, time: event.target.value })} />
            </label>
          </div>
          <p className="project-clock-control-text-2">The clock keeps running from the time you set.</p>
          {status && <p role={status.error ? 'alert' : 'status'} className={status.error ? 'project-clock-control-text-3' : 'project-clock-control-text-4'}>{status.message}</p>}
          {!canEdit && <p className="project-clock-control-label-2">Open the app on localhost to edit the shared clock.</p>}
          {/* Child props go to DialogFooter (src/global/components/dialog/dialog.jsx). */}
          <DialogFooter>
            {/* Child props go to Button (src/global/components/button/button.jsx). */}
            <Button type="button" variant="outline" disabled={pending || !canEdit} onClick={() => void saveClock(null)}>Use real time</Button>
            {/* Child props go to Button (src/global/components/button/button.jsx). */}
            <Button type="submit" disabled={pending || !canEdit}>{pending ? 'Saving…' : 'Save date and time'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
