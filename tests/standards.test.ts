import assert from 'node:assert/strict';
import test from 'node:test';
import { BASES } from '../src/data/bases';
import { checkStandards, compareStandards, formatStandards } from '../src/standards/check';
import { CURRENT } from '../src/standards/current';
import { pack, unpack } from '../src/standards/pack';
import { loadStandards, SEXES, type StandardsFile } from '../src/standards/standards';
import { CHART, part, readChart, score } from './helpers';

const broken = (change: (file: any) => void) => { const file = readChart(); change(file); return checkStandards(file); };

test('the published standards are sound', () => {
  assert.deepEqual(checkStandards(CURRENT.file), []);
  for (const base of BASES) assert.ok(CURRENT.groupForFeet(base.feet));
});

test('bases fall in the right altitude group', () => {
  const group = (id: string) => CHART.groupForFeet(BASES.find(base => base.id === id)!.feet);
  assert.deepEqual(['patrick-sfb', 'kirtland-afb', 'buckley-sfb', 'peterson-sfb', 'usafa'].map(group), ['normal', 'group1', 'group2', 'group3', 'group4']);
  assert.deepEqual([5249, 5250, 6599, 6600].map(CHART.groupForFeet), ['normal', 'group1', 'group3', 'group4']);
});

test('mistakes in a new file are caught and located', () => {
  const cases: [RegExp, (file: any) => void][] = [
    [/male under25 run20, row 2: the result should be a time/, file => { file.scores.male.under25.run20[1][0] = 824; }],
    [/row 2: 13:20 is out of order after 13:25/, file => { file.scores.male.under25.run20[1][0] = '13:20'; }],
    [/female 40-44 plank: the scoresheet is missing/, file => { delete file.scores.female['40-44'].plank; }],
    [/the best row should earn the full 20 points, not 19/, file => { file.scores.male['25-29'].pushups[0][1] = 19; }],
    [/row 3: 25 points|points should be between 0.1 and 20, not 25/, file => { file.scores.male['25-29'].pushups[2][1] = 25; }],
    [/Component points add up to 110/, file => { file.components[1].points = 30; }],
    [/"effectiveDate" should look like/, file => { file.effectiveDate = 'Feb 2027'; }],
    [/pass limit for altitude group "group2"/, file => { delete file.passLimits.walk.male['60plus'].group2; }],
    [/run20 altitude, row 35/, file => { file.altitudeAdjustments.run20.subtractSeconds.at(-1).upTo = '25:00'; }],
    [/run20 altitude: use "subtractSeconds"/, file => { file.altitudeAdjustments.run20 = null; }],
    [/run20 altitude, row 1: should list/, file => { file.altitudeAdjustments.run20.subtractSeconds[0] = null; }],
    [/male under25 run20, row 2: the result should be a time/, file => { file.scores.male.under25.run20[1] = null; }],
    [/"waistRatio.bodyFatLimits" should give/, file => { file.waistRatio.bodyFatLimits = { male: 26 }; }],
    [/The first group starts at 0/, file => { file.altitudeGroups[0].fromFeet = 10; }],
  ];
  for (const [message, change] of cases) assert.match(broken(change).join('\n'), message);
  for (const junk of [null, 5, [], {}, { format: 1 }, { format: 1, events: [{}], scores: 3 }]) assert.ok(checkStandards(junk).length, 'junk never throws');
  for (const key of Object.keys(readChart())) assert.ok(broken(file => { delete file[key]; }).length, `${key} is required`);
});

test('a new chart takes effect from the file alone', () => {
  const file = readChart() as any;
  file.id = 'ussf-hpa-2027'; file.effectiveDate = '2027-01-01'; file.passingScore = 80;
  file.components = [{ id: 'cardio', name: 'Cardio', points: 50 }, { id: 'strength', name: 'Strength', points: 20 }, { id: 'core', name: 'Core', points: 20 }, { id: 'power', name: 'Power', points: 10 }];
  file.events.push({ id: 'jump', component: 'power', name: 'Broad jump', unit: 'reps', better: 'higher' });
  for (const sex of ['male', 'female']) for (const age of Object.keys(file.scores[sex])) {
    const sheets = file.scores[sex][age];
    for (const id of ['run20', 'hamr']) sheets[id] = sheets[id].map(([result, points]: [string, number]) => [result, points * 50 / 60]);
    sheets.jump = [[9, 10], [7, 8], [5, 5]];
  }
  assert.deepEqual(checkStandards(file), []);
  const next = loadStandards(file as StandardsFile);
  const result = score({ did: { run20: '13:25', pushups: 67, situps: 58, jump: 7 } }, next);
  assert.equal(result.score, 98);
  assert.equal(part(result, 'power').next!.result, 9);
  assert.equal(score({ did: { run20: '13:25', pushups: 67, situps: 58 } }, next).stage, 'partial');
  assert.ok(compareStandards(readChart(), file).includes('Passing score: 75 is now 80.'));
});

test('changes are described for review, and files survive formatting', () => {
  const file = readChart();
  file.scores.male['25-29'].pushups.pop();
  assert.deepEqual(compareStandards(readChart(), file).length, 1);
  assert.match(compareStandards(readChart(), file)[0], /^Push-ups, 1 min, male, 25 to 29: best \d+, minimum \d+ is now best \d+, minimum \d+\.$/);
  const renamed = { ...readChart(), name: 'New charts', sources: [] };
  assert.deepEqual(compareStandards(readChart(), renamed), ['Name: USSF HPA scoring charts is now New charts.', 'Sources changed.']);
  assert.deepEqual(JSON.parse(formatStandards(file)), file);
  assert.deepEqual(compareStandards(readChart(), readChart()), []);
});

test('packed scoresheets come back exactly', () => {
  const file = readChart();
  const shipped = loadStandards({ ...file, scores: unpack(JSON.parse(JSON.stringify(pack(file.scores)))) });
  for (const sex of SEXES) for (const { id: age } of file.ageBrackets) for (const event of file.events) {
    if (!event.passFail) assert.deepEqual(shipped.rows(sex, age, event.id), CHART.rows(sex, age, event.id));
  }
});
