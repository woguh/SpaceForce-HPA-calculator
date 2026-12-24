import { formatTime, type ComponentSpec, type EventSpec, type Row, type Standards } from '../standards/standards';
import { altitudeGroup, readResult, type Entry } from './entry';

const tenth = (value: number) => Math.round(value * 10) / 10;

export interface Step {
  /** Raw result needed at the test altitude. */
  result: number;
  points: number;
}

export interface ComponentScore {
  component: ComponentSpec;
  /** Null when the component is exempt. */
  event: EventSpec | null;
  /** Points this component can earn: 0 when exempt or pass/fail. */
  available: number;
  entered: number | null;
  /** The result after the altitude adjustment, which is what the chart scores. */
  scored: number | null;
  adjustment: number;
  points: number;
  metMinimum: boolean;
  /** Raw results at this altitude for the lowest passing row and the top row. */
  minimum: Step | null;
  maximum: Step | null;
  /** The easiest improvement that earns more points. Null at the maximum. */
  next: Step | null;
}

export interface Assessment {
  components: ComponentScore[];
  /** start: nothing typed. partial: some events missing. complete: every event in or exempt. */
  stage: 'start' | 'partial' | 'complete';
  /** Complete: the composite. Partial: points so far out of 100. Null when nothing is point-scored. */
  score: number | null;
  passed: boolean;
  rating: string;
  /** Components with a result below the event minimum. */
  belowMinimum: ComponentScore[];
}

interface Context {
  standards: Standards;
  entry: Entry;
  group: string;
}

const meets = (event: EventSpec, result: number, target: number) => (event.better === 'lower' ? result <= target : result >= target);

function adjust(standards: Standards, event: EventSpec, raw: number, group: string): number {
  const amount = standards.adjustment(event.id, raw, group);
  return event.better === 'lower' ? raw - amount : raw + amount;
}

/** The least demanding raw result that reaches a chart row at this altitude. */
export function rawFor(standards: Standards, event: EventSpec, target: number, group: string): number {
  if (event.better === 'higher') {
    // The altitude bonus only applies once something has been completed.
    const bonus = target > 0 ? standards.adjustment(event.id, target, group) : 0;
    return bonus ? Math.max(1, target - bonus) : target;
  }
  // The allowance grows with the raw time, so step up until the adjusted time is too slow.
  let raw = target;
  for (let seconds = target; seconds <= target + 180; seconds++) if (adjust(standards, event, seconds, group) <= target) raw = seconds;
  return raw;
}

function scoreComponent({ standards, entry, group }: Context, component: ComponentSpec): ComponentScore {
  const event = standards.events.find(item => item.id === entry.choice[component.id]) ?? null;
  const blank = { component, event, available: 0, entered: null, scored: null, adjustment: 0, points: 0, metMinimum: true, minimum: null, maximum: null, next: null };
  if (!event) return blank;

  const entered = readResult(event, entry.results[event.id]);
  if (event.passFail) {
    const limit = standards.passLimit(event.id, entry.sex, entry.age, group);
    const metMinimum = entered !== null && meets(event, entered, limit);
    const step = { result: limit, points: 0 };
    return {
      ...blank, entered, scored: entered, metMinimum, minimum: step, next: metMinimum ? null : step,
      adjustment: Math.abs(limit - standards.passLimit(event.id, entry.sex, entry.age, standards.altitudeGroups[0].id)),
    };
  }

  const rows = standards.rows(entry.sex, entry.age, event.id);
  const toStep = ([target, points]: Row): Step => ({ result: rawFor(standards, event, target, group), points });
  const scored = entered === null ? null : adjust(standards, event, entered, group);
  const points = scored === null ? 0 : rows.find(([target]) => meets(event, scored, target))?.[1] ?? 0;
  const better = rows.findLast(row => row[1] > points);
  return {
    component, event, available: component.points, entered, scored, points,
    adjustment: entered === null ? 0 : standards.adjustment(event.id, entered, group),
    metMinimum: points > 0, minimum: toStep(rows.at(-1)!), maximum: toStep(rows[0]), next: better ? toStep(better) : null,
  };
}

export function assess(standards: Standards, entry: Entry): Assessment {
  const context = { standards, entry, group: altitudeGroup(standards, entry) };
  const components = standards.components.map(component => scoreComponent(context, component));
  const available = components.reduce((sum, item) => sum + item.available, 0);
  const earned = tenth(components.reduce((sum, item) => sum + item.points, 0));
  const complete = components.every(item => !item.event || item.entered !== null);
  const started = components.some(({ event }) => event && (entry.results[event.id].main !== null || entry.results[event.id].seconds !== null));
  const score = available > 0 ? tenth((earned / available) * 100) : null;
  const belowMinimum = components.filter(item => item.event && item.entered !== null && !item.metMinimum);
  const passed = complete && !belowMinimum.length && (score === null || score >= standards.passingScore);
  return {
    components, score, passed, belowMinimum,
    stage: complete ? 'complete' : started ? 'partial' : 'start',
    // A failed minimum fails the assessment whatever the total, so it takes the lowest rating.
    rating: (passed && score !== null ? standards.ratings.find(rating => score >= rating.from) : standards.ratings.at(-1))!.name,
  };
}

export interface GoalStep {
  score: ComponentScore;
  /** This event's share if every event does its part. */
  balanced: Step;
  /** Reaching the target by improving only this event, or why that cannot work. */
  alone: Step | 'other-minimum' | 'not-enough' | null;
}

export interface GoalPlan {
  reached: boolean;
  steps: GoalStep[];
}

export function planGoal(standards: Standards, entry: Entry, target: number): GoalPlan {
  const current = assess(standards, entry);
  const group = altitudeGroup(standards, entry);
  const steps = current.components.filter(item => item.available > 0).map((item): GoalStep => {
    const event = item.event!;
    const rows = standards.rows(entry.sex, entry.age, event.id);
    const toStep = ([result, points]: Row): Step => ({ result: rawFor(standards, event, result, group), points });
    const wanted = Math.max(item.points, tenth((item.available * target) / 100));
    const balanced = toStep(rows.findLast(([, points]) => points >= wanted) ?? rows[0]);

    let alone: GoalStep['alone'] = null;
    if (current.stage === 'complete') {
      if (current.belowMinimum.some(other => other !== item)) alone = 'other-minimum';
      else {
        const others = tenth(current.components.reduce((sum, other) => sum + (other === item ? 0 : other.points), 0));
        const available = current.components.reduce((sum, other) => sum + other.available, 0);
        const row = rows.findLast(([, points]) => points >= item.points && tenth((tenth(others + points) / available) * 100) >= target);
        alone = row ? toStep(row) : 'not-enough';
      }
    }
    return { score: item, balanced, alone };
  });
  return {
    steps,
    reached: current.stage === 'complete' && current.score !== null && !current.belowMinimum.length && current.score >= target,
  };
}

/** The 20 m HAMR levels: shuttles in each, from level 1. */
const HAMR_LEVELS = [7, 8, 8, 9, 9, 10, 10, 11, 11, 11, 12, 12, 13, 13, 13, 14, 14, 15, 15, 16];

export function hamrLevel(shuttles: number): string {
  let left = shuttles;
  for (let i = 0; i < HAMR_LEVELS.length; i++) {
    if (left <= HAMR_LEVELS[i]) return left ? `level ${i + 1}-${left}` : 'level 0';
    left -= HAMR_LEVELS[i];
  }
  return 'past level 20';
}

export function formatResult(event: EventSpec, value: number): string {
  if (event.unit === 'time') return formatTime(value);
  return `${value} ${value === 1 ? event.unit.slice(0, -1) : event.unit}`;
}

/** "12 s", "3 reps" */
export function formatDifference(event: EventSpec, from: number, to: number): string {
  const gap = Math.abs(to - from);
  if (event.unit !== 'time') return formatResult(event, gap);
  return gap < 60 ? `${gap} s` : `${formatTime(gap)} min`;
}

/** "12 s faster", "3 more reps", "20 s longer" */
export function formatGap(event: EventSpec, from: number, to: number): string {
  const amount = formatDifference(event, from, to);
  if (event.unit !== 'time') return amount.replace(' ', ' more ');
  return `${amount} ${event.better === 'lower' ? 'faster' : 'longer'}`;
}

export function resultSummary(standards: Standards, entry: Entry, result: Assessment): string {
  const age = standards.ageBrackets.find(item => item.id === entry.age)!.label;
  const group = standards.altitudeGroups.find(item => item.id === altitudeGroup(standards, entry))!.name;
  return [
    `Space Force HPA, ${standards.effectiveDate} chart`,
    `${entry.sex === 'male' ? 'Male' : 'Female'}, age ${age.toLowerCase()}`,
    `Altitude: ${group}`,
    ...result.components.map(({ component, event, entered, points, available, metMinimum }) => {
      if (!event) return `${component.name}: exempt`;
      const done = entered === null ? 'not entered' : formatResult(event, entered);
      return `${component.name}: ${event.name}, ${done}, ${event.passFail ? (metMinimum ? 'pass' : 'fail') : `${points.toFixed(1)} of ${available}`}`;
    }),
    result.score === null ? `Result: ${result.passed ? 'pass' : 'does not pass'}` : `Total: ${result.score.toFixed(1)} of 100, ${result.passed ? result.rating : 'does not pass'}`,
  ].join('\n');
}
