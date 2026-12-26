/**
 * The shape of a standards file, and the loader that turns one into numbers
 * the calculator can use. Everything that comes from a published chart lives in
 * current.json. Nothing in the app hard-codes a score, weight, event or age.
 */
export type Sex = 'male' | 'female';
export const SEXES: Sex[] = ['male', 'female'];

/** Times are written the way the chart prints them: "13:25". Counts are plain numbers. */
export type FileRow = [result: string | number, points: number];

export interface EventSpec {
  id: string;
  component: string;
  name: string;
  unit: 'time' | 'reps' | 'shuttles';
  /** Whether a lower result (a run time) or a higher one (repetitions) scores more. */
  better: 'lower' | 'higher';
  /** Pass/fail events earn no points and use passLimits instead of scores. */
  passFail?: boolean;
}

export interface ComponentSpec {
  id: string;
  name: string;
  points: number;
}

export type AltitudeAdjustment =
  | { subtractSeconds: ({ upTo: string | null } & Record<string, number | string | null>)[] }
  | { addCount: Record<string, number> };

export interface StandardsFile {
  format: 1;
  id: string;
  name: string;
  effectiveDate: string;
  sources: { name: string; url: string }[];
  passingScore: number;
  ratings: { from: number; name: string }[];
  components: ComponentSpec[];
  events: EventSpec[];
  ageBrackets: { id: string; label: string }[];
  altitudeGroups: { id: string; name: string; fromFeet: number }[];
  altitudeAdjustments: Record<string, AltitudeAdjustment>;
  passLimits: Record<string, Record<Sex, Record<string, Record<string, string | number>>>>;
  scores: Record<Sex, Record<string, Record<string, FileRow[]>>>;
  /** Ratings go highest ratio first. The last is the healthiest; any other passing one is shown as a caution. */
  waistRatio: {
    failAtOrAbove: number;
    /** Highest body fat percentage that still meets the standard. When given, a failing ratio leads to a body fat check instead of a fail. */
    bodyFatLimits?: Record<Sex, number>;
    ratings: { from: number; name: string }[];
  };
}

/** Best result first, exactly as the chart lists them. */
export type Row = readonly [result: number, points: number];

export interface Standards extends Omit<StandardsFile, 'scores' | 'passLimits' | 'altitudeAdjustments'> {
  file: StandardsFile;
  rows(sex: Sex, age: string, event: string): readonly Row[];
  passLimit(event: string, sex: Sex, age: string, group: string): number;
  /** Seconds removed from, or repetitions added to, a raw result at altitude. */
  adjustment(event: string, raw: number, group: string): number;
  groupForFeet(feet: number): string;
}

/** "13:25" → 805. Numbers pass through. Anything else is NaN. */
export function toNumber(value: unknown): number {
  if (typeof value === 'number') return value;
  const match = typeof value === 'string' ? /^(\d{1,3}):([0-5]\d)$/.exec(value) : null;
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function loadStandards(file: StandardsFile): Standards {
  const sheets = new Map<string, Row[]>();
  const rows = (sex: Sex, age: string, event: string): Row[] => {
    const key = `${sex} ${age} ${event}`;
    let sheet = sheets.get(key);
    if (!sheet) sheets.set(key, sheet = file.scores[sex][age][event].map(([result, points]) => [toNumber(result), points]));
    return sheet;
  };

  const runBands = new Map<string, { upTo: number; by: Record<string, unknown> }[]>();
  for (const [event, rule] of Object.entries(file.altitudeAdjustments)) {
    if ('subtractSeconds' in rule) {
      runBands.set(event, rule.subtractSeconds.map(band => ({ upTo: band.upTo === null ? Infinity : toNumber(band.upTo), by: band })));
    }
  }

  return {
    ...file,
    file,
    rows,
    passLimit: (event, sex, age, group) => toNumber(file.passLimits[event][sex][age][group]),
    adjustment(event, raw, group) {
      const rule = file.altitudeAdjustments[event];
      if (!rule || raw <= 0) return 0;
      if ('addCount' in rule) return rule.addCount[group] ?? 0;
      const band = runBands.get(event)!.find(({ upTo }) => raw <= upTo);
      return Number(band?.by[group] ?? 0);
    },
    groupForFeet: feet => file.altitudeGroups.filter(group => feet >= group.fromFeet).at(-1)!.id,
  };
}

/**
 * "6,160". This and formatDate are spelled out because the first use of the browser's own
 * number and date formatting loads its language data, which was one of the slowest parts of starting up.
 */
export const formatFeet = (feet: number): string => String(feet).replace(/\B(?=(\d{3})+$)/g, ',');

/** "Group 3 (6,000–6,599 ft)" */
export function altitudeLabel(standards: Pick<Standards, 'altitudeGroups'>, id: string): string {
  const groups = standards.altitudeGroups;
  const index = groups.findIndex(group => group.id === id);
  const { name, fromFeet } = groups[index];
  const next = groups[index + 1];
  if (!next) return `${name} (${formatFeet(fromFeet)} ft and up)`;
  return index === 0 ? `${name} (below ${formatFeet(next.fromFeet)} ft)` : `${name} (${formatFeet(fromFeet)}–${formatFeet(next.fromFeet - 1)} ft)`;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "February 4, 2026" */
export function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}
