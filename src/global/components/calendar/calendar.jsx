'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { projectNow } from '../../../lib/projectClock';

import { cn } from '../../../lib/classNames';
import { buttonVariants } from '../button/button';
import './calendar.css';

// Parent props come from MonthServices (src/global/components/MonthServices/MonthServices.jsx).
function Calendar({ className, classNames, components, showOutsideDays = true, ...props }) {
  return (
    // Child props go to DayPicker (react-day-picker).
    <DayPicker
      today={projectNow()}
      showOutsideDays={showOutsideDays}
      className={cn('calendar-daypicker', className)}
      classNames={{
        months: 'calendar-months',
        month: 'calendar-month',
        caption: 'calendar-size-caption',
        caption_label: 'calendar-caption-label',
        nav: 'calendar-nav',
        nav_button: cn(buttonVariants({ variant: 'outline' }), 'calendar-size-nav-button'),
        nav_button_previous: 'calendar-nav-button-previous',
        nav_button_next: 'calendar-nav-button-next',
        table: 'calendar-size-table',
        head_row: 'calendar-head-row',
        head_cell: 'calendar-size-head-cell',
        row: 'calendar-size-row',
        cell: cn(
          'calendar-cell',
          props.mode === 'range'
            ? 'calendar-daypicker-range'
            : 'calendar-daypicker-not-range',
        ),
        day: cn(buttonVariants({ variant: 'ghost' }), 'calendar-size-day'),
        day_range_start: 'calendar-day-range-start day-range-start',
        day_range_end: 'calendar-day-range-start day-range-end',
        day_selected:
          'calendar-day-selected',
        day_today: 'calendar-day-today',
        day_outside: 'calendar-day-outside day-outside',
        day_disabled: 'calendar-day-disabled',
        day_range_middle: 'calendar-day-range-middle',
        day_hidden: 'calendar-day-hidden',
        ...classNames,
      }}
      components={{
        // Parent props come from DayPicker (react-day-picker) for IconLeft in calendar.jsx.
        IconLeft: ({ className, ...props }) => /* Child props go to ChevronLeft (lucide-react). */ <ChevronLeft className={cn('calendar-size-chevronleft', className)} {...props} />,
        // Parent props come from DayPicker (react-day-picker) for IconRight in calendar.jsx.
        IconRight: ({ className, ...props }) => /* Child props go to ChevronRight (lucide-react). */ <ChevronRight className={cn('calendar-size-chevronleft', className)} {...props} />,
        ...components,
      }}
      {...props}
    />
  );
}

export { Calendar };
