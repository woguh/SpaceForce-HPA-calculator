# Updating the HPA standards

Every scoring number lives in one file: [`src/standards/current.json`](src/standards/current.json). The calculator, goal planner, slider limits and Standards tab all read it, so updating that file updates the whole site.

## Steps

1. Copy `src/standards/current.json` to a new file, such as `new.json`, and edit it to match the new chart.
2. Check it, then put it in place:

   ```
   npm run standards check new.json
   npm run standards use new.json
   ```

   `check` lists anything that looks wrong and where it is. `use` runs the same check, replaces `current.json`, and lists every change so you can compare it with the published chart.
3. Run `npm test` and `npm run build`, then commit `src/standards/current.json`.

You can also edit `current.json` directly on GitHub. `npm run build` runs the check first, so a broken file stops the deployment and the live site stays as it was.

The check finds typos, missing rows and values out of order. It cannot tell whether a believable number was copied wrongly, so read the list of changes against the chart.

## What is in the file

| Section | What it holds |
| --- | --- |
| `id`, `name`, `effectiveDate`, `sources` | Which chart this is. The date is shown at the top of the site. |
| `passingScore`, `ratings` | The passing total and the name of each score range, highest first. With an exempt component or the walk, a pass is rated Passing instead. |
| `components` | Cardio, strength and core, and the points each is worth. They must add up to 100. |
| `events` | Each event, the component it belongs to, its `unit` (`time`, `reps` or `shuttles`) and whether `lower` or `higher` is better. `passFail` events have a limit instead of points. |
| `ageBrackets` | Age groups, youngest first. |
| `altitudeGroups` | Altitude groups and the elevation in feet where each starts. |
| `altitudeAdjustments` | Seconds taken off a time, by run time and altitude group, or shuttles added. |
| `passLimits` | The slowest passing time for pass or fail events, by sex, age and altitude group. |
| `waistRatio` | The waist-to-height ratio that fails, after cutting it to two decimals without rounding, and the name of each range, highest first. A passing range other than the last is shown in yellow. `bodyFatLimits` is the highest body fat percentage allowed when the ratio is over the limit. |
| `scores` | The scoresheets, by sex, age and event. |

Each scoresheet row is `[result, points]`, best result first. The last row is the minimum to pass:

```json
"pushups": [[67,20],[66,19.8],[65,19.6]]
"run20": [["13:25",60],["13:44",59],["14:03",58.5]]
```

Times are written `"minutes:seconds"`. A result earns the points of the best row it reaches.

New events, age groups, ratings and point splits need no code changes, as long as every section that lists them is updated too. The check says which ones are missing.

## When code does need to change

Only when the rules themselves change, not the numbers. For example, a new way to combine scores, or a new kind of altitude adjustment. Those rules are in [`src/engine/assess.ts`](src/engine/assess.ts).

Bases and their elevations are in [`src/data/bases.ts`](src/data/bases.ts). A base's altitude group is worked out from its elevation.

The scoring tests use their own frozen copy of the February 4, 2026 chart, so they keep checking the math after the standards change. Leave `tests/chart-2026-02-04.json` as it is.
