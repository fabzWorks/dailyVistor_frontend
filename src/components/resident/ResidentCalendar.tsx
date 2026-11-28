import React, { useState } from 'react';
import { Card, Badge, Button } from '../ui/common';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { MOCK_JOBS } from '../../data/mock';
import { motion, AnimatePresence } from 'motion/react';

export const ResidentCalendar: React.FC = () => {
  const [view, setView] = useState<'day' | 'week' | 'month'>('week');
  const [selectedDate, setSelectedDate] = useState(new Date());

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay() + i);
    return d;
  });

  const timeSlots = Array.from({ length: 8 }, (_, i) => `${i + 9}:00 AM`);

  return (
    <div className="p-6 h-full flex flex-col bg-slate-50">
       <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Schedule</h1>
      </div>

      <div className="bg-slate-200 p-1 rounded-xl flex mb-6">
         {(['day', 'week', 'month'] as const).map((v) => (
            <button
               key={v}
               onClick={() => setView(v)}
               className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all capitalize ${view === v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
               {v}
            </button>
         ))}
      </div>

      <Card className="p-4 mb-6 border-slate-200/60 shadow-sm bg-white">
        <div className="flex justify-between items-center mb-4">
          <ChevronLeft className="w-5 h-5 text-slate-400" />
          <span className="font-semibold text-slate-700">
             {selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </span>
          <ChevronRight className="w-5 h-5 text-slate-400" />
        </div>
        
        {view === 'week' && (
           <div className="grid grid-cols-7 gap-1 text-center">
             {days.map((date, i) => {
                const isToday = date.getDate() === new Date().getDate();
                const isSelected = date.getDate() === selectedDate.getDate();
                return (
                  <button 
                     key={i} 
                     onClick={() => setSelectedDate(date)}
                     className={`flex flex-col items-center p-2 rounded-xl transition-all ${isSelected ? 'bg-blue-600 text-white shadow-md scale-105' : isToday ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                     <span className={`text-[10px] font-bold mb-1 ${isSelected ? 'opacity-80' : 'opacity-50'}`}>{['S','M','T','W','T','F','S'][i]}</span>
                     <span className="text-sm font-semibold">{date.getDate()}</span>
                     {isToday && !isSelected && <div className="w-1 h-1 bg-blue-600 rounded-full mt-1"></div>}
                  </button>
                );
             })}
           </div>
        )}

        {view === 'month' && (
           <div className="grid grid-cols-7 gap-2 text-center text-xs">
              <span className="col-span-7 py-8 text-slate-400">No schedule records available</span>
           </div>
        )}

        {view === 'day' && (
           <div className="text-center py-4">
              <span className="text-2xl font-bold text-slate-900">{selectedDate.toLocaleDateString('en-US', { weekday: 'long' })}</span>
              <p className="text-slate-500 text-sm">{selectedDate.toLocaleDateString('en-US', { day: 'numeric', month: 'long' })}</p>
           </div>
        )}
      </Card>

      <div className="space-y-4 flex-1 overflow-y-auto pb-20">
         <h3 className="font-bold text-slate-900 mb-2">
            {view === 'day' ? "Today's Schedule" : "Upcoming Services"}
         </h3>
         
         <div className="space-y-4 relative">
             {/* Timeline Line */}
             <div className="absolute left-4 top-2 bottom-2 w-0.5 bg-slate-200"></div>

             {MOCK_JOBS.map((job, i) => (
                <div key={job.id} className="relative pl-10">
                   <div className={`absolute left-[11px] top-3 w-3 h-3 rounded-full border-2 border-white shadow-sm z-10 ${job.status === 'completed' ? 'bg-green-500' : job.status === 'current' ? 'bg-blue-500' : 'bg-slate-300'}`}></div>
                   <Card className="p-4 hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                         <div>
                            <h4 className="font-bold text-slate-900 text-sm">{job.type}</h4>
                            <p className="text-xs text-slate-500 mt-0.5">{job.title}</p>
                            <div className="flex items-center gap-1 mt-2 text-xs font-medium text-slate-600">
                               <Clock className="w-3 h-3 text-slate-400" />
                               {job.startTime} - {job.endTime}
                            </div>
                         </div>
                         <Badge variant={job.status === 'completed' ? 'default' : 'secondary'}>
                            {job.status}
                         </Badge>
                      </div>
                   </Card>
                </div>
             ))}
         </div>
         
         {MOCK_JOBS.length === 0 && (
            <div className="p-4 rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 py-8">
               <CalendarIcon className="w-8 h-8 mb-2 opacity-50" />
               <span className="text-sm">No services scheduled</span>
            </div>
         )}
      </div>
    </div>
  );
};
