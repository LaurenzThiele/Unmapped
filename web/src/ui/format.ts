import type { Settings } from '../state/storage';

const KM_PER_MI = 1.609344;

export function formatDistance(km: number, units: Settings['units']): string {
  const v = units === 'mi' ? km / KM_PER_MI : km;
  const unit = units === 'mi' ? 'mi' : 'km';
  if (v < 1) return `0 ${unit}`;
  if (v < 100) return `${Math.round(v)} ${unit}`;
  return `${(Math.round(v / 10) * 10).toLocaleString('en-US')} ${unit}`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

export function formatTemp(c: number): string {
  return `${c > 0 ? '' : c < 0 ? '−' : ''}${Math.abs(c).toFixed(0)} °C`;
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
