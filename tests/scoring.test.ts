import assert from 'node:assert/strict';
import test from 'node:test';
import { assess, formatGap, hamrLevel, planGoal, resultSummary } from '../src/engine/assess';
import { BLANK, fitEntry, fromLegacy, readResult, savedProfile, typedFrom } from '../src/engine/entry';
import { waistRatio } from '../src/engine/waist';
import { SEXES } from '../src/standards/standards';
import { CHART, entryFor, part, score, type Setup } from './helpers';

const TOP = { run20: '13:25', pushups: 67, situps: 58 };

test('top results earn 100 and Fit to Fight', () => {
  const result = score({ did: TOP });
  assert.equal(result.score, 100);
  assert.equal(result.rating, 'Fit to Fight');
  assert.equal(result.passed, true);
});

test('rows match the published chart, including the steep drop near each minimum', () => {
  const cases: [string, string | number, number][] = [
    ['pushups', 33, 10], ['pushups', 32, 7], ['pushups', 31, 4], ['pushups', 30, 1], ['pushups', 29, 0],
    ['hrPushups', 40, 20], ['hrPushups', 15, 10], ['hrPushups', 14, 0],
    ['situps', 41, 9], ['situps', 39, 3], ['situps', 38, 0],
    ['crunches', 49, 20], ['crunches', 21, 10], ['crunches', 20, 0],
    ['plank', '3:35', 20], ['plank', '1:05', 10], ['plank', '1:04', 0],
    ['hamr', 87, 60], ['hamr', 84, 59], ['hamr', 42, 35], ['hamr', 41, 0],
    ['run20', '13:25', 60], ['run20', '13:26', 59], ['run20', '19:45', 35], ['run20', '19:46', 0],
  ];
  for (const [event, value, points] of cases) {
    const got = score({ did: { [event]: value } }).components.find(item => item.event?.id === event)!;
    assert.equal(got.points, points, `${event} ${value}`);
    assert.equal(got.metMinimum, points > 0, `${event} ${value}`);
  }
  assert.equal(score({ sex: 'female', did: { run20: '15:30', pushups: 47, situps: 54 } }).score, 100);
  assert.equal(part(score({ sex: 'female', age: '35-39', did: { plank: '0:45' } }), 'core').points, 10.3);
});

test('a failed minimum fails the assessment even with a passing total', () => {
  const result = score({ did: { ...TOP, pushups: 29 } });
  assert.equal(result.score, 80);
  assert.equal(result.passed, false);
  assert.equal(result.rating, 'Health Concern');
  assert.deepEqual(result.belowMinimum.map(item => item.component.id), ['strength']);
});

test('75 passes and anything less does not', () => {
  assert.equal(score({ did: { ...TOP, run20: '19:45' } }).score, 75);
  assert.equal(score({ did: { ...TOP, run20: '19:45' } }).passed, true);
  assert.equal(score({ did: { ...TOP, run20: '19:45', pushups: 66 } }).passed, false);
});

test('altitude changes the scored result by the published amount', () => {
  const adjust = (time: number, group: string) => CHART.adjustment('run20', time, group);
  assert.deepEqual(['normal', 'group1', 'group2', 'group3', 'group4'].map(group => adjust(805, group)), [0, 2, 6, 11, 18]);
  assert.equal(adjust(15 * 60 + 10, 'group3'), 12);
  assert.equal(adjust(25 * 60, 'group4'), 62);
  assert.equal(part(score({ altitude: 'group3', did: { run20: '19:55' } }), 'cardio').points, 38);
  assert.equal(part(score({ age: '25-29', altitude: 'group3', did: { hamr: 39 } }), 'cardio').points, 35);
  assert.equal(part(score({ altitude: 'group4', did: { hamr: 0 } }), 'cardio').scored, 0, 'no bonus for no shuttles');
});

test('the walk is pass or fail, with a longer limit at altitude', () => {
  const walk = (time: string, altitude: string) => score({ altitude, did: { walk: time, pushups: 67, situps: 58 } });
  assert.equal(walk('16:16', 'normal').passed, true);
  assert.equal(walk('16:17', 'normal').passed, false);
  assert.equal(walk('16:25', 'group3').passed, true);
  assert.equal(walk('16:16', 'normal').score, 100, 'scored on the other 40 points');
});

test('exempt components scale the total to what remains', () => {
  assert.equal(score({ age: '25-29', exempt: ['cardio'], did: { pushups: 45, situps: 56 } }).score, 90.5);
  const all = score({ exempt: ['cardio', 'strength', 'core'] });
  assert.equal(all.score, null);
  assert.equal(all.passed, true);
});

test('a pass with an exempt component or the walk is Passing, whatever the total', () => {
  const rating = (setup: Setup) => { const result = score(setup); return [result.score, result.passed, result.rating]; };
  assert.deepEqual(rating({ exempt: ['cardio'], did: { pushups: 67, situps: 58 } }), [100, true, 'Passing']);
  assert.deepEqual(rating({ exempt: ['core'], did: { run20: '19:45', pushups: 67 } }), [68.8, false, 'Health Concern']);
  assert.deepEqual(rating({ did: { walk: '16:16', pushups: 67, situps: 58 } }), [100, true, 'Passing']);
  assert.deepEqual(rating({ did: { walk: '16:17', pushups: 67, situps: 58 } }), [100, false, 'Health Concern']);
  assert.deepEqual(rating({ did: { run20: '17:13', pushups: 53, situps: 49 } }), [87.9, true, 'Health Maintenance'], 'a full assessment keeps its rating');
});

test('scaled totals round halves up', () => {
  const total = (pushups: number, core: Record<string, string | number>) => score({ exempt: ['cardio'], did: { pushups, ...core } }).score;
  assert.equal(total(50, { crunches: 41 }), 84.8, '33.9 of 40 is 84.75');
  assert.equal(total(49, { plank: '2:55' }), 83.3, '33.3 of 40 is 83.25');
  assert.equal(total(53, { situps: 46 }), 81, '32.4 of 40 is 81 exactly');
});

test('blank, zero and half-typed results are told apart', () => {
  const event = (id: string) => CHART.events.find(item => item.id === id)!;
  assert.equal(readResult(event('pushups'), BLANK), null);
  assert.equal(readResult(event('pushups'), { main: 0, seconds: null }), 0);
  assert.equal(readResult(event('run20'), { main: 15, seconds: null }), null);
  assert.equal(readResult(event('run20'), { main: 15, seconds: 0 }), 900);
  assert.equal(readResult(event('run20'), { main: 15, seconds: 60 }), null);
  assert.equal(readResult(event('run20'), { main: 0, seconds: 0 }), null);
  assert.equal(readResult(event('plank'), { main: 0, seconds: 0 }), 0);
  assert.equal(score({}).stage, 'start');
  assert.equal(score({ did: { pushups: 0 } }).stage, 'partial');
  assert.equal(score({ did: TOP }).stage, 'complete');
});

test('every minimum, maximum and next step scores exactly what it promises', () => {
  for (const sex of SEXES) for (const { id: age } of CHART.ageBrackets) for (const { id: altitude } of CHART.altitudeGroups) for (const event of CHART.events) {
    if (event.passFail) continue;
    const at = (value: number) => score({ sex, age, altitude, did: { [event.id]: value } }).components.find(item => item.event?.id === event.id)!;
    const middle = at(event.better === 'lower' ? 1100 : 25);
    const name = `${sex} ${age} ${altitude} ${event.id}`;
    for (const step of [middle.minimum!, middle.maximum!, middle.next]) if (step) assert.ok(at(step.result).points >= step.points, name);
    const past = middle.minimum!.result + (event.better === 'lower' ? 1 : -1);
    if (past >= 0) assert.equal(at(past).points, 0, `${name} just past the minimum`);
  }
});

test('nobody is told to slow down where the altitude table jumps', () => {
  // At group 4 a 23:15 run scores as 22:29 and misses, while 23:16 scores as 22:27 and passes.
  const setup = { age: '45-49', altitude: 'group4', did: { run20: '23:15' } };
  assert.equal(part(score(setup), 'cardio').next!.result, 23 * 60 + 13);
  for (const sex of SEXES) for (const { id: age } of CHART.ageBrackets) for (const { id: altitude } of CHART.altitudeGroups) for (let raw = 780; raw <= 1800; raw++) {
    const entry = entryFor({ sex, age, altitude, did: { run20: 780 } });
    entry.results.run20 = typedFrom(CHART.events[0], raw);
    const { next } = part(assess(CHART, entry), 'cardio');
    if (!next) continue;
    assert.ok(next.result < raw, `${sex} ${age} ${altitude} ${raw}`);
    entry.results.run20 = typedFrom(CHART.events[0], next.result);
    assert.equal(part(assess(CHART, entry), 'cardio').points, next.points);
  }
});

test('goal plans reach the target when followed', () => {
  const setup = { altitude: 'group3', did: { run20: '17:10', pushups: 45, situps: 47 } };
  for (const target of [80, 85, 90, 95, 100]) {
    const entry = entryFor(setup);
    const plan = planGoal(CHART, entry, target);
    const everyone = structuredClone(entry);
    for (const step of plan.steps) {
      everyone.results[step.score.event!.id] = typedFrom(step.score.event!, step.balanced.result);
      if (step.alone === null || typeof step.alone === 'string') continue;
      const one = structuredClone(entry);
      one.results[step.score.event!.id] = typedFrom(step.score.event!, step.alone.result);
      assert.ok(assess(CHART, one).score! >= target);
    }
    assert.ok(assess(CHART, everyone).score! >= target, `balanced ${target}`);
  }
});

test('goal plans name a pass or fail event that still has to be passed', () => {
  const unmet = (walk: string) => planGoal(CHART, entryFor({ did: { walk, pushups: 67, situps: 58 } }), 90).unmet.map(item => item.event!.id);
  assert.deepEqual(unmet('18:00'), ['walk']);
  assert.deepEqual(unmet('16:00'), []);
  assert.deepEqual(planGoal(CHART, entryFor({ did: TOP }), 90).unmet, []);
});

test('one event cannot make up for another below its minimum', () => {
  const plan = planGoal(CHART, entryFor({ did: { ...TOP, pushups: 29 } }), 75);
  assert.equal(plan.reached, false);
  assert.deepEqual(plan.steps.map(step => typeof step.alone === 'object' ? step.alone?.result : step.alone), ['other-minimum', 30, 'other-minimum']);
  assert.equal(planGoal(CHART, entryFor({ did: TOP }), 90).reached, true);
  assert.deepEqual(planGoal(CHART, entryFor({}), 90).steps.map(step => step.alone), [null, null, null], 'plans without results');
});

test('waist to height is cut to two decimals, never rounded', () => {
  const check = (feet: string, inches: string, waist: string) => waistRatio({ feet, inches, waist }, CHART.waistRatio);
  assert.deepEqual(check('5', '10', '38.1'), { status: 'caution', ratio: 0.54, rating: 'Health Maintenance' });
  assert.deepEqual(check('6', '', '39.5'), { status: 'caution', ratio: 0.54, rating: 'Health Maintenance' }, 'the example in the manual: 0.5486 is 0.54');
  assert.deepEqual(check('', '70', '38.5'), { status: 'fail', ratio: 0.55, rating: 'Health Concern' });
  // Ratios that are exactly two decimals must not slip to the one below.
  for (let height = 48; height <= 84; height++) for (let tenths = 200; tenths <= 600; tenths++) {
    assert.equal(check('', String(height), String(tenths / 10)).ratio, Math.floor((tenths * 10) / height) / 100, `${tenths / 10} over ${height}`);
  }
  assert.deepEqual(check('6', '', '36'), { status: 'caution', ratio: 0.5, rating: 'Health Maintenance' });
  assert.deepEqual(check('6', '', '35.9'), { status: 'pass', ratio: 0.49, rating: 'Fit to Fight' });
  assert.equal(check('5', '10', '').status, 'blank');
  for (const waist of ['abc', '-3', '0']) assert.equal(check('5', '10', waist).status, 'invalid', waist);
  assert.equal(check('0', '0', '30').status, 'invalid');
  for (const [feet, inches] of [['5', '70'], ['70', ''], ['5', '12'], ['', '130'], ['0', '700']]) assert.equal(check(feet, inches, '40').status, 'invalid', `${feet} ft ${inches} in is not a height`);
  assert.equal(check('5', '11.5', '40').ratio, 0.55);
});

test('saved settings keep the profile, never the results, and survive old or damaged data', () => {
  assert.equal('results' in savedProfile(entryFor({ did: TOP })), false);
  const old = fitEntry(CHART, fromLegacy({ sex: 'female', installationId: 'buckley-sfb', altitudeGroup: 'group2', isManualAltitude: false, cardioEvent: 'walk_2km', strengthEvent: 'hr_pushups', coreEvent: 'plank', coreExempt: true }));
  assert.deepEqual([old.sex, old.base, old.altitude, old.choice], ['female', 'buckley-sfb', null, { cardio: 'walk', strength: 'hrPushups', core: 'exempt' }]);
  const damaged = fitEntry(CHART, { sex: 7, age: 'gone', base: null, choice: { cardio: 'swim' } } as never);
  assert.deepEqual([damaged.sex, damaged.age, damaged.base, damaged.choice.cardio], ['male', 'under25', 'peterson-sfb', 'run20']);
});

test('wording helpers', () => {
  const [run, hamr] = CHART.events;
  assert.equal(formatGap(run, 910, 893), '17 s faster');
  assert.equal(formatGap(hamr, 41, 42), '1 more shuttle');
  assert.equal(hamrLevel(8), 'level 2-1');
  assert.match(resultSummary(CHART, entryFor({ did: TOP }), score({ did: TOP })), /Cardio: 2-mile run, 13:25, 60\.0 of 60\n[\s\S]*Total: 100\.0 of 100, Fit to Fight$/);
});
