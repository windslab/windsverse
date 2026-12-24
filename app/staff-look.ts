'use client';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { LOOK_KEY, THEME_KEY } from './staff-theme-script';

/** The look of the staff area only: guests' pages keep their own. */
export type StaffTheme = 'light' | 'dark';
/** Classic: the look from before December 2026. Lite: the daily jobs, large. Advanced: every page. */
export type StaffMode = 'classic' | 'lite' | 'advanced';
export type StaffLook = ReturnType<typeof useStaffTheme>;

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

/** Classic leaves data-staff off, so app/staff.css does not apply and the old colours show. */
function paint(classic: boolean, theme: StaffTheme) {
  const root = document.documentElement;
  if (classic) delete root.dataset.staff;
  else root.dataset.staff = theme;
  root.classList.toggle('dark', classic || theme === 'dark');
}

export function useStaffTheme() {
  const [theme, setTheme] = useState<StaffTheme>('light');
  const [classic, setClassic] = useState(true);
  useBrowserLayoutEffect(() => {
    const saved = read(THEME_KEY);
    setTheme(
      saved === 'light' || saved === 'dark'
        ? saved
        : matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light',
    );
    setClassic(read(LOOK_KEY) !== 'new');
    return () => paint(true, 'dark');
  }, []);
  useBrowserLayoutEffect(() => paint(classic, theme), [classic, theme]);
  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    write(THEME_KEY, next);
    setTheme(next);
  }, [theme]);
  const showClassic = useCallback((next: boolean) => {
    write(LOOK_KEY, next ? 'classic' : 'new');
    setClassic(next);
  }, []);
  return { theme, toggle, classic, showClassic };
}

/** Kept per person on each device: one tablet serves the whole team. */
export function savedMode(person: string): StaffMode {
  const saved = read(MODE_KEY + person);
  // The new look is an extra: nobody's screen changes until they choose it.
  return saved === 'lite' || saved === 'advanced' ? saved : 'classic';
}
export const saveMode = (person: string, mode: StaffMode) => write(MODE_KEY + person, mode);

/** Amounts a guest is likely to hand over: the exact total, then the next round notes. */
export function quickCash(total: number) {
  if (total <= 0) return [];
  const notes = [10_000, 20_000, 50_000, 100_000].map((n) => Math.ceil(total / n) * n);
  return [total, ...new Set(notes.filter((n) => n > total).sort((a, b) => a - b))].slice(0, 4);
}
