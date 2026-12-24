import { BASES } from '../data/bases';
import type { EventSpec, Sex, Standards } from '../standards/standards';

/** A typed result. Time events fill both fields; counts use only the first. Null means blank. */
export interface Typed {
  main: number | null;
  seconds: number | null;
}
export const BLANK: Typed = { main: null, seconds: null };

export interface Entry {
  sex: Sex;
  age: string;
  base: string;
  /** An altitude group chosen by hand, or null to use the base's elevation. */
  altitude: string | null;
  /** Chosen event for each component, or 'exempt'. */
  choice: Record<string, string>;
  /** Kept per event, so switching events never carries a result across. */
  results: Record<string, Typed>;
}

export const LIMITS = { time: 3599, reps: 200, shuttles: 250 } as const;

/** The usable result, or null while the entry is blank, half typed or out of range. */
export function readResult(event: EventSpec, typed: Typed = BLANK): number | null {
  const { main, seconds } = typed;
  if (main === null || !Number.isInteger(main) || main < 0) return null;
  if (event.unit !== 'time') return main <= LIMITS[event.unit] ? main : null;
  if (seconds === null || !Number.isInteger(seconds) || seconds < 0 || seconds > 59) return null;
  const total = main * 60 + seconds;
  // Nobody runs two miles in 0:00, but a plank can honestly be zero.
  return total <= LIMITS.time && (total > 0 || event.better === 'higher') ? total : null;
}

export function typedFrom(event: EventSpec, value: number): Typed {
  return event.unit === 'time' ? { main: Math.floor(value / 60), seconds: value % 60 } : { main: value, seconds: null };
}

export function altitudeGroup(standards: Standards, entry: Pick<Entry, 'base' | 'altitude'>): string {
  return entry.altitude ?? standards.groupForFeet(BASES.find(base => base.id === entry.base)!.feet);
}

/** Fill gaps and drop anything the installed standards no longer offer. */
export function fitEntry(standards: Standards, saved: Partial<Entry> = {}): Entry {
  const has = (list: { id: string }[], id: unknown) => list.some(item => item.id === id);
  const choice: Entry['choice'] = {};
  for (const component of standards.components) {
    const events = standards.events.filter(event => event.component === component.id);
    const wanted = saved.choice?.[component.id];
    choice[component.id] = wanted === 'exempt' || has(events, wanted) ? wanted! : events.find(event => !event.passFail)!.id;
  }
  return {
    sex: saved.sex === 'female' ? 'female' : 'male',
    age: has(standards.ageBrackets, saved.age) ? saved.age! : standards.ageBrackets[0].id,
    base: has(BASES, saved.base) ? saved.base! : BASES[0].id,
    altitude: has(standards.altitudeGroups, saved.altitude) ? saved.altitude! : null,
    choice,
    results: Object.fromEntries(standards.events.map(event => [event.id, saved.results?.[event.id] ?? BLANK])),
  };
}

/** What is remembered between visits: the profile and event choices, never the results. */
export function savedProfile({ results: _results, ...profile }: Entry): Omit<Entry, 'results'> {
  return profile;
}

/** Settings saved by the previous version of the calculator. */
export function fromLegacy(old: Record<string, unknown>): Partial<Entry> {
  const rename: Record<string, string> = { run_2_0: 'run20', run_1_5: 'run20', walk_2km: 'walk', hr_pushups: 'hrPushups' };
  const choice: Record<string, string> = {};
  for (const component of ['cardio', 'strength', 'core']) {
    const event = String(old[`${component}Event`]);
    choice[component] = old[`${component}Exempt`] ? 'exempt' : rename[event] ?? event;
  }
  return {
    sex: old.sex as Sex,
    base: old.installationId as string,
    altitude: old.isManualAltitude ? old.altitudeGroup as string : null,
    choice,
  };
}
