import { readFileSync } from 'node:fs';
import { assess, type Assessment } from '../src/engine/assess';
import { fitEntry, typedFrom, type Entry } from '../src/engine/entry';
import { loadStandards, toNumber, type StandardsFile } from '../src/standards/standards';

/**
 * The scoring tests run on a frozen copy of the February 2026 chart, so they keep
 * proving the engine is right after new standards replace current.json.
 */
export const readChart = (): StandardsFile => JSON.parse(readFileSync(new URL('./chart-2026-02-04.json', import.meta.url), 'utf8'));
export const CHART = loadStandards(readChart());

export interface Setup {
  sex?: Entry['sex'];
  age?: string;
  altitude?: string;
  /** Event id to result, such as { run20: '15:10', pushups: 52 }. Chooses those events. */
  did?: Record<string, string | number>;
  exempt?: string[];
}

export function entryFor({ sex = 'male', age = 'under25', altitude = 'normal', did = {}, exempt = [] }: Setup, standards = CHART): Entry {
  const events = Object.keys(did).map(id => standards.events.find(event => event.id === id)!);
  const choice = { ...Object.fromEntries(events.map(event => [event.component, event.id])), ...Object.fromEntries(exempt.map(id => [id, 'exempt'])) };
  const entry = fitEntry(standards, { sex, age, altitude, choice });
  for (const event of events) entry.results[event.id] = typedFrom(event, toNumber(did[event.id]));
  return entry;
}

export const score = (setup: Setup, standards = CHART): Assessment => assess(standards, entryFor(setup, standards));
export const part = (result: Assessment, id: string) => result.components.find(item => item.component.id === id)!;
