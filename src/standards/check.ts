import { SEXES, toNumber, type FileRow, type StandardsFile } from './standards';

/**
 * Everything that could make a standards file score people wrongly or crash the
 * calculator, in words that say where to look. An empty list means it is safe to load.
 * A clean result cannot prove the numbers were copied correctly from the chart.
 */
export function checkStandards(input: unknown): string[] {
  const problems: string[] = [];
  const say = (problem: string) => { problems.push(problem); };
  const isObject = (value: unknown): value is Record<string, any> => typeof value === 'object' && value !== null && !Array.isArray(value);
  if (!isObject(input)) return ['The file is not a standards file: it should be a JSON object.'];
  if (input.format !== 1) return ['"format" should be 1. Start from a copy of the current standards file.'];

  const file = input as Record<keyof StandardsFile, any>;
  for (const key of ['id', 'name'] as const) if (typeof file[key] !== 'string' || !file[key].trim()) say(`"${key}" is missing.`);
  if (typeof file.effectiveDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(file.effectiveDate) || Number.isNaN(Date.parse(file.effectiveDate))) say('"effectiveDate" should look like 2026-02-04.');
  if (!Array.isArray(file.sources) || !file.sources.every(source => isObject(source) && typeof source.name === 'string' && /^https:\/\//.test(source.url))) say('"sources" should be a list with a name and an https:// address for each.');

  const list = (key: 'ratings' | 'components' | 'events' | 'ageBrackets' | 'altitudeGroups', id: string | null) => {
    const value = file[key];
    if (!Array.isArray(value) || !value.length || !value.every(isObject)) { say(`"${key}" should be a list with at least one entry.`); return false; }
    if (id && !value.every(item => typeof item[id] === 'string' && /^[\w-]+$/.test(item[id]))) { say(`Every entry in "${key}" needs a simple "${id}" (letters, digits, dashes).`); return false; }
    if (id && new Set(value.map(item => item[id])).size !== value.length) { say(`"${key}" uses the same "${id}" twice.`); return false; }
    return true;
  };
  const listsOk = [list('ratings', null), list('components', 'id'), list('events', 'id'), list('ageBrackets', 'id'), list('altitudeGroups', 'id')].every(Boolean);
  for (const key of ['scores', 'passLimits', 'altitudeAdjustments', 'waistRatio'] as const) if (!isObject(file[key])) say(`"${key}" is missing.`);
  // The remaining checks read these sections, so they need the basic shape first.
  if (!listsOk || problems.some(problem => problem.endsWith('is missing.'))) return problems;

  const inRange = (value: unknown, low: number, high: number) => typeof value === 'number' && Number.isFinite(value) && value >= low && value <= high;
  if (!inRange(file.passingScore, 1, 100)) say('"passingScore" should be between 1 and 100.');
  if (!inRange(file.waistRatio.failAtOrAbove, 0.3, 1)) say('"waistRatio.failAtOrAbove" should be a ratio such as 0.55.');
  const fat = file.waistRatio.bodyFatLimits;
  if (fat !== undefined && !(isObject(fat) && SEXES.every(sex => inRange(fat[sex], 1, 100)))) say('"waistRatio.bodyFatLimits" should give a percentage for male and female.');
  const bands = file.waistRatio.ratings;
  if (!Array.isArray(bands) || !bands.length || !bands.every((band, i) => isObject(band) && typeof band.name === 'string' && inRange(band.from, 0, 1) && (i === 0 || band.from < bands[i - 1].from)) || bands.at(-1).from !== 0) say('"waistRatio.ratings" should list a name and a "from" ratio for each, highest first, ending at 0.');
  else if (bands.length > 1 && !bands.some(band => band.from === file.waistRatio.failAtOrAbove)) say('One of "waistRatio.ratings" should start at the failing ratio.');
  file.ratings.forEach((rating: any, i: number) => {
    if (typeof rating.name !== 'string' || !inRange(rating.from, 0, 100) || (i > 0 && rating.from >= file.ratings[i - 1].from)) say(`Rating ${i + 1} needs a name and a "from" score lower than the rating above it.`);
  });
  if (file.ratings.at(-1).from !== 0) say('The last rating should start from 0 so every score has a rating.');
  for (const bracket of file.ageBrackets) if (typeof bracket.label !== 'string' || !bracket.label) say(`Age bracket "${bracket.id}" needs a label.`);
  file.altitudeGroups.forEach((group: any, i: number) => {
    if (typeof group.name !== 'string' || !inRange(group.fromFeet, 0, 30000) || (i === 0 ? group.fromFeet !== 0 : group.fromFeet <= file.altitudeGroups[i - 1].fromFeet)) say(`Altitude group "${group.id}" needs a name and a "fromFeet" above the group before it. The first group starts at 0.`);
  });

  for (const [id, rule] of Object.entries(file.altitudeAdjustments)) if (!isObject(rule)) say(`${id} altitude: use "subtractSeconds" for a run time or "addCount" for a count.`);

  const components = new Map<string, any>(file.components.map((component: any) => [component.id, component]));
  for (const component of file.components) {
    if (typeof component.name !== 'string' || !inRange(component.points, 1, 100)) say(`Component "${component.id}" needs a name and points between 1 and 100.`);
    if (!file.events.some((event: any) => event.component === component.id && !event.passFail)) say(`Component "${component.id}" has no scored event.`);
  }
  const total = file.components.reduce((sum: number, component: any) => sum + component.points, 0);
  if (total !== 100) say(`Component points add up to ${total}, not 100.`);

  const groups: string[] = file.altitudeGroups.map((group: any) => group.id);
  const ages: string[] = file.ageBrackets.map((bracket: any) => bracket.id);

  for (const event of file.events) {
    const component = components.get(event.component);
    if (typeof event.name !== 'string' || !component || !['time', 'reps', 'shuttles'].includes(event.unit) || !['lower', 'higher'].includes(event.better)) {
      say(`Event "${event.id}" needs a name, a known component, a unit (time, reps or shuttles) and better (lower or higher).`);
      continue;
    }
    const readable = (value: unknown) => (event.unit === 'time' ? typeof value === 'string' : Number.isInteger(value)) && toNumber(value) >= 0;
    const expected = event.unit === 'time' ? 'a time such as "13:25"' : 'a whole number';

    for (const sex of SEXES) for (const age of ages) {
      const where = `${sex} ${age} ${event.id}`;
      if (event.passFail) {
        const limits = file.passLimits[event.id]?.[sex]?.[age];
        for (const group of groups) if (!readable(limits?.[group])) say(`${where}: the pass limit for altitude group "${group}" should be ${expected}.`);
        continue;
      }
      const rows = file.scores[sex]?.[age]?.[event.id];
      if (!Array.isArray(rows) || rows.length < 2) { say(`${where}: the scoresheet is missing or has fewer than two rows.`); continue; }
      rows.forEach((row: FileRow, i: number) => {
        const line = `${where}, row ${i + 1}`;
        if (!Array.isArray(row) || row.length !== 2 || !readable(row[0])) { say(`${line}: the result should be ${expected}.`); return; }
        if (!inRange(row[1], 0.1, component.points)) say(`${line}: points should be between 0.1 and ${component.points}, not ${row[1]}.`);
        if (i === 0) { if (row[1] !== component.points) say(`${line}: the best row should earn the full ${component.points} points, not ${row[1]}.`); return; }
        if (!Array.isArray(rows[i - 1])) return;
        const [previous, previousPoints] = rows[i - 1];
        const gap = toNumber(row[0]) - toNumber(previous);
        if (event.better === 'lower' ? gap <= 0 : gap >= 0) say(`${line}: ${row[0]} is out of order after ${previous}. List the best result first.`);
        if (row[1] > previousPoints) say(`${line}: ${row[1]} points is more than the better result above it (${previousPoints}).`);
      });
    }

    const rule = file.altitudeAdjustments[event.id];
    if (!isObject(rule)) continue;
    if (event.passFail) say(`${event.id}: a pass/fail event uses altitude limits in "passLimits", not an adjustment.`);
    else if (isObject(rule.addCount) && event.better === 'higher') {
      for (const group of groups) if (!Number.isInteger(rule.addCount[group]) || rule.addCount[group] < 0) say(`${event.id} altitude: group "${group}" should add a whole number.`);
    } else if (Array.isArray(rule.subtractSeconds) && rule.subtractSeconds.length && event.unit === 'time' && event.better === 'lower') {
      rule.subtractSeconds.forEach((band: any, i: number) => {
        if (!isObject(band)) { say(`${event.id} altitude, row ${i + 1}: should list "upTo" and the seconds for each altitude group.`); return; }
        const last = i === rule.subtractSeconds.length - 1;
        if (last ? band.upTo !== null : !(toNumber(band.upTo) > (i ? toNumber(rule.subtractSeconds[i - 1]?.upTo) : 0))) say(`${event.id} altitude, row ${i + 1}: "upTo" should be a time later than the row above, and null on the last row.`);
        for (const group of groups) if (!Number.isInteger(band[group]) || band[group] < 0) say(`${event.id} altitude, row ${i + 1}: group "${group}" should be a whole number of seconds.`);
      });
    } else say(`${event.id} altitude: use "subtractSeconds" for a run time or "addCount" for a count.`);
  }
  return problems;
}

/** What a new file changes, for reviewing against the published chart. */
export function compareStandards(before: StandardsFile, after: StandardsFile): string[] {
  const changes: string[] = [];
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const label = (rows: FileRow[]) => `best ${rows[0][0]}, minimum ${rows.at(-1)![0]}`;
  const labels: [keyof StandardsFile, string][] = [
    ['id', 'Chart id'], ['name', 'Name'], ['sources', 'Sources'], ['effectiveDate', 'Effective date'], ['passingScore', 'Passing score'], ['ratings', 'Ratings'], ['components', 'Component points'], ['events', 'Events'],
    ['ageBrackets', 'Age brackets'], ['altitudeGroups', 'Altitude groups'], ['altitudeAdjustments', 'Altitude adjustments'], ['passLimits', 'Pass/fail limits'], ['waistRatio', 'Waist ratio'],
  ];
  for (const [key, name] of labels) {
    if (same(before[key], after[key])) continue;
    changes.push(typeof after[key] === 'object' ? `${name} changed.` : `${name}: ${before[key]} is now ${after[key]}.`);
  }
  for (const event of after.events) if (!event.passFail) for (const sex of SEXES) for (const { id: age, label: ageLabel } of after.ageBrackets) {
    const old = before.scores[sex]?.[age]?.[event.id];
    const rows = after.scores[sex][age][event.id];
    if (same(old, rows)) continue;
    const who = `${event.name}, ${sex}, ${ageLabel}`;
    changes.push(old ? `${who}: ${label(old)} is now ${label(rows)}.` : `${who}: new scoresheet (${label(rows)}).`);
  }
  return changes;
}

/** One scoresheet per line, so a change to one chart is one line in a diff. */
export function formatStandards(file: StandardsFile): string {
  const indent = (depth: number) => '  '.repeat(depth);
  const deep = new Set(['scores', 'passLimits', 'altitudeAdjustments']);
  const write = (value: unknown, depth: number, limit: number): string => {
    if (depth > limit || typeof value !== 'object' || value === null) return JSON.stringify(value);
    const [open, close] = Array.isArray(value) ? '[]' : '{}';
    const items = Array.isArray(value)
      ? value.map(item => indent(depth) + write(item, depth + 1, limit))
      : Object.entries(value).map(([key, item]) => `${indent(depth)}${JSON.stringify(key)}: ${write(item, depth + 1, limit)}`);
    return `${open}\n${items.join(',\n')}\n${indent(depth - 1)}${close}`;
  };
  const body = Object.entries(file).map(([key, value]) => `  ${JSON.stringify(key)}: ${write(value, 2, deep.has(key) ? 4 : 2)}`);
  return `{\n${body.join(',\n')}\n}\n`;
}
