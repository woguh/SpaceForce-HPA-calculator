import type { StandardsFile } from '../standards/standards';

export interface WaistEntry {
  feet: string;
  inches: string;
  waist: string;
}
export const BLANK_WAIST: WaistEntry = { feet: '', inches: '', waist: '' };

export interface WaistResult {
  /** caution: passes, but not in the healthiest range. fail: over the ratio limit, which may lead to a body fat check. */
  status: 'blank' | 'invalid' | 'pass' | 'caution' | 'fail';
  ratio: number | null;
  rating: string;
}

const read = (text: string) => (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text.trim()) ? Number(text) : NaN);

/** Waist divided by height, cut to two decimals and never rounded: 0.5486 is 0.54 (SPFMAN 36-2905, chapter 9). Earns no HPA points. */
export function waistRatio({ feet, inches, waist }: WaistEntry, { failAtOrAbove, ratings }: StandardsFile['waistRatio']): WaistResult {
  const typed = [feet, inches, waist].filter(text => text.trim());
  if (typed.some(text => Number.isNaN(read(text)))) return { status: 'invalid', ratio: null, rating: '' };
  const height = (read(feet) || 0) * 12 + (read(inches) || 0);
  // 5 ft 70 in and 130 in are slips, and nobody that tall would fail.
  if (height >= 108 || (read(feet) > 0 && read(inches) >= 12)) return { status: 'invalid', ratio: null, rating: '' };
  // Either height box may be left empty: 5 ft, or 70 in with no feet.
  if (!waist.trim() || !(feet.trim() || inches.trim())) return { status: 'blank', ratio: null, rating: '' };
  // The tiny addition keeps an exact 0.55 from being stored as 0.5499999 and cut to 0.54.
  const ratio = Math.floor((read(waist) * 100) / height + 1e-9) / 100;
  if (!(height > 0) || !(read(waist) > 0) || !Number.isFinite(ratio)) return { status: 'invalid', ratio: null, rating: '' };
  const rating = ratings.find(item => ratio >= item.from)!;
  return { status: ratio >= failAtOrAbove ? 'fail' : rating === ratings.at(-1) ? 'pass' : 'caution', ratio, rating: rating.name };
}
