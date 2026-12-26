import { toNumber, type FileRow, type StandardsFile } from './standards';

/**
 * The scoresheets were the largest part of the script, because pairs of numbers compress badly.
 * The build sends each sheet as steps instead: every result less the one before it, then
 * every point value the same way, in tenths. See vite.config.ts.
 */
type Scores = StandardsFile['scores'];

const eachSheet = (value: any, change: (sheet: any) => unknown): any => Array.isArray(value) ? change(value)
  : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, eachSheet(item, change)]));

export function pack(scores: Scores): unknown {
  const steps = (list: number[]) => list.map((value, i) => (list[i - 1] ?? 0) - value);
  return eachSheet(scores, (rows: FileRow[]) => [...steps(rows.map(row => toNumber(row[0]))), ...steps(rows.map(row => Math.round(row[1] * 10)))]);
}

/** Times come back in seconds, which the loader reads just as well. */
export function unpack(packed: unknown): Scores {
  return eachSheet(packed, (steps: number[]) => {
    const half = steps.length / 2;
    let result = 0, points = 0;
    return steps.slice(0, half).map((step, i) => [result -= step, (points -= steps[half + i]) / 10]);
  });
}
