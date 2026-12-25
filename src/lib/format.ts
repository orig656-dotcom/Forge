import type { Units } from '@/types';

const DAY = 86_400_000;

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Date(iso).toLocaleDateString('he-IL', opts);
}

export function daysBetween(a: string, b: string) {
  return Math.round(Math.abs(new Date(b).getTime() - new Date(a).getTime()) / DAY);
}

export function startOfWeek(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function formatWeight(kg: number, units: Units = 'metric') {
  return units === 'metric' ? `${kg.toFixed(1)} ק"ג` : `${(kg * 2.20462).toFixed(1)} lb`;
}
