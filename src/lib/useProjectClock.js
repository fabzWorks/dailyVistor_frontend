'use client';

import { useSyncExternalStore } from 'react';

import {
  isProjectClockReady, projectCalendarVersion, projectClockSecond,
  subscribeToProjectClock,
} from './projectClock';

export const useProjectClockReady = () => useSyncExternalStore(subscribeToProjectClock, isProjectClockReady, () => false);
export const useProjectClockSecond = () => useSyncExternalStore(subscribeToProjectClock, projectClockSecond, () => null);
export const useProjectCalendarVersion = () => useSyncExternalStore(subscribeToProjectClock, projectCalendarVersion, () => '');
