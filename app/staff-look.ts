'use client';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { THEME_KEY } from './staff-theme-script';

/** The look of the staff area only: guests' pages keep their own. */
export type StaffTheme = 'light' | 'dark';
/** Lite: the daily jobs, large. Advanced: every page. */
export type StaffMode = 'lite' | 'advanced';

const MODE_KEY = 'winds-staff-mode:';

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing: the choice lasts until the page is closed.
  }
}

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function useStaffTheme() {
  const [theme, setTheme] = useState<StaffTheme>('light');
  const apply = useCallback((next: StaffTheme) => {
    document.documentElement.dataset.staff = next;
    document.documentElement.classList.toggle('dark', next === 'dark');
    setTheme(next);
  }, []);
  useBrowserLayoutEffect(() => {
    const saved = read(THEME_KEY);
    apply(
      saved === 'light' || saved === 'dark'
        ? saved
        : matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light',
    );
    return () => {
      delete document.documentElement.dataset.staff;
      document.documentElement.classList.add('dark');
    };
  }, [apply]);
  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    write(THEME_KEY, next);
    apply(next);
  }, [theme, apply]);
  return { theme, toggle };
}

/** Kept per person on each device: one tablet serves the whole team. */
export function savedMode(person: string, fallback: StaffMode): StaffMode {
  const saved = read(MODE_KEY + person);
  return saved === 'lite' || saved === 'advanced' ? saved : fallback;
}
export const saveMode = (person: string, mode: StaffMode) => write(MODE_KEY + person, mode);

/** Amounts a guest is likely to hand over: the exact total, then the next round notes. */
export function quickCash(total: number) {
  if (total <= 0) return [];
  const notes = [10_000, 20_000, 50_000, 100_000].map((n) => Math.ceil(total / n) * n);
  return [total, ...new Set(notes.filter((n) => n > total).sort((a, b) => a - b))].slice(0, 4);
}
