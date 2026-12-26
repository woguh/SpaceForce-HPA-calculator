import type { Assessment } from '../engine/assess';
import { formatDifference } from '../engine/assess';
import type { Standards } from '../standards/standards';

/** Dot-matrix numerals, seven rows each. */
const DIGITS: Record<string, string[]> = {
  0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  1: ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'],
  2: ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  3: ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
};

/** Solid strokes, textured with the numeral itself. Dots are two characters wide to come out square. */
function Digits({ text }: { text: string }) {
  const rows = Array.from({ length: 7 }, (_, row) => [...text].map(digit =>
    digit === '.' ? (row === 6 ? '..' : '  ') : [...DIGITS[digit][row]].map(dot => (dot === '#' ? digit + digit : '  ')).join(''),
  ).join('  '));
  return <pre class="digits" aria-hidden="true" data-sky-clear data-score={text}>
    {rows.map((row, i) => <div key={i}>{row.split(/( +)/).map(run => (run.trim() ? <b>{run}</b> : run))}</div>)}
  </pre>;
}

const GLYPHS = ['=', '+', '*', '%', 'o', '~'];

/** Fifty characters, two points each, so the total reads as a stack of its parts. */
function Gauge({ standards, result }: { standards: Standards; result: Assessment }) {
  const available = result.components.reduce((sum, item) => sum + item.available, 0) || 1;
  let points = 0;
  let filled = 0;
  const parts = result.components.map(({ component, points: earned }, i) => {
    points += (earned / available) * 100;
    const upTo = Math.floor(points / 2 + 0.001);
    const text = GLYPHS[i % GLYPHS.length].repeat(upTo - filled);
    filled = upTo;
    return <b key={component.id} class={`part-${i % 3}`}>{text}</b>;
  });
  const top = standards.ratings[0].from;
  const pass = standards.passingScore;
  const at = (score: number) => Math.round(score / 2);
  const ticks = `${' '.repeat(at(pass))}^${pass}`;
  return <pre class="gauge" aria-hidden="true" data-sky-clear>[{parts}{'-'.repeat(50 - filled)}]{'\n'}{top > pass ? `${ticks.padEnd(at(top))}^${top}` : ticks}</pre>;
}

export interface Status {
  tone: 'idle' | 'pass' | 'fail';
  title: string;
  detail: string;
}

export function describe(standards: Standards, result: Assessment): Status {
  const names = (list: string[]) => list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0];
  if (result.stage === 'start') return { tone: 'idle', title: 'Enter your results', detail: `100 is the most you can score. ${standards.passingScore} passes.` };
  const [low] = result.belowMinimum;
  const below = low && low.next && `${low.component.name} misses its minimum by ${formatDifference(low.event!, low.entered!, low.next.result)}.`;
  if (result.stage === 'partial') {
    const left = result.components.filter(item => item.event && item.entered === null).map(item => item.component.name.toLowerCase());
    return { tone: low ? 'fail' : 'idle', title: result.score === null ? 'Enter your results' : 'Points so far', detail: below || `Still needs ${names(left)}.` };
  }
  if (low) return { tone: 'fail', title: 'Does not pass', detail: below! };
  if (result.score === null) return { tone: 'pass', title: 'Pass', detail: 'No point-scored events, so there is no total.' };
  if (!result.passed) return { tone: 'fail', title: result.rating, detail: `Does not pass. ${(standards.passingScore - result.score).toFixed(1)} more points needed.` };
  const partial = result.components.some(item => !item.available);
  return { tone: 'pass', title: result.rating, detail: partial ? 'Scored on the remaining events.' : 'Pass. Every event minimum is met.' };
}

export function Readout({ standards, result, status }: { standards: Standards; result: Assessment; status: Status }) {
  const score = result.stage === 'start' ? 100 : result.score;
  return <div class={`readout ${status.tone}`} data-stage={result.stage}>
    <p class="hidden">Score: {result.stage === 'start' ? 'none yet' : score === null ? 'none' : `${score.toFixed(1)} out of 100`}</p>
    {score !== null && <Digits text={score.toFixed(1)} />}
    <p class="status" data-sky-clear><strong>{status.title}</strong><span>{status.detail}</span></p>
    {result.components.some(item => item.available) && <Gauge standards={standards} result={result} />}
    <dl data-sky-clear>
      {result.components.map((item, i) => <div key={item.component.id}>
        <dt><b class={`part-${i % 3}`} aria-hidden="true">{GLYPHS[i % GLYPHS.length]}</b> <span>{item.component.name}</span></dt>
        <dd>{!item.event ? 'Exempt'
          : item.entered === null ? <span class="quiet">{item.available ? `of ${item.available}` : 'Pass or fail'}</span>
          : item.available ? <>{item.points.toFixed(1)} <span class="quiet">of {item.available}</span></>
          : item.metMinimum ? 'Pass' : 'Fail'}</dd>
      </div>)}
    </dl>
  </div>;
}
