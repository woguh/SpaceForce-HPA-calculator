import type { StandardsFile } from '../standards/standards';

export interface WaistEntry {
  feet: string;
  inches: string;
  waist: string;
}
export const BLANK_WAIST: WaistEntry = { feet: '', inches: '', waist: '' };

export interface WaistResult {
  /** caution: passes, but not in the healthiest range. */
  status: 'blank' | 'invalid' | 'pass' | 'caution' | 'fail';
  ratio: number | null;
  rating: string;
}

const read = (text: string) => (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text.trim()) ? Number(text) : NaN);

/** Waist divided by height, rounded to two decimals as on the chart. Earns no HPA points. */
export function waistRatio({ feet, inches, waist }: WaistEntry, { failAtOrAbove, ratings }: StandardsFile['waistRatio']): WaistResult {
  const typed = [feet, inches, waist].filter(text => text.trim());
  if (typed.some(text => Number.isNaN(read(text)))) return { status: 'invalid', ratio: null, rating: '' };
  // Either height box may be left empty: 5 ft, or 70 in with no feet.
  if (!waist.trim() || !(feet.trim() || inches.trim())) return { status: 'blank', ratio: null, rating: '' };
  const height = (read(feet) || 0) * 12 + (read(inches) || 0);
  const ratio = Math.round((read(waist) / height + Number.EPSILON) * 100) / 100;
  if (!(height > 0) || !(read(waist) > 0) || !Number.isFinite(ratio)) return { status: 'invalid', ratio: null, rating: '' };
  const rating = ratings.find(item => ratio >= item.from)!;
  return { status: ratio >= failAtOrAbove ? 'fail' : rating === ratings.at(-1) ? 'pass' : 'caution', ratio, rating: rating.name };
}
