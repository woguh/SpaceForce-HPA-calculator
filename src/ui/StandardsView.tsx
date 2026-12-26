import { useState } from 'preact/hooks';
import { formatResult, PARTIAL_RATING } from '../engine/assess';
import type { Entry } from '../engine/entry';
import { altitudeLabel, formatDate, SEXES, type Sex, type Standards } from '../standards/standards';
import { waistBands } from './Calculator';
import { Select, unbroken } from './fields';

export function StandardsView({ standards, entry }: { standards: Standards; entry: Entry }) {
  return <>
    <Scoresheets standards={standards} entry={entry} />
    <Rules standards={standards} />
    <Altitude standards={standards} />
  </>;
}

function Scoresheets({ standards, entry }: { standards: Standards; entry: Entry }) {
  const [sex, setSex] = useState<string>(entry.sex);
  const [age, setAge] = useState(entry.age);
  const [chosen, setChosen] = useState('all');
  const events = standards.events.filter(event => !event.passFail && (chosen === 'all' || event.id === chosen));
  const sheets = SEXES.filter(item => sex === 'all' || item === sex).flatMap(who =>
    standards.ageBrackets.filter(item => age === 'all' || item.id === age).flatMap(bracket => events.map(event => ({ who, bracket, event }))));
  return <section aria-labelledby="sheets-heading">
    <h2 id="sheets-heading">Scoresheets</h2>
    <p class="hint">Chart dated {formatDate(standards.effectiveDate)}, before any altitude adjustment. The calculator scores from these same rows.</p>
    <div class="filters">
      <Select label="Sex" value={sex} onChange={setSex}><option value="male">Male</option><option value="female">Female</option><option value="all">Both</option></Select>
      <Select label="Age" value={age} onChange={setAge}>{standards.ageBrackets.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}<option value="all">All ages</option></Select>
      <Select label="Event" value={chosen} onChange={setChosen}><option value="all">All events</option>{standards.events.filter(event => !event.passFail).map(event => <option key={event.id} value={event.id}>{event.name}</option>)}</Select>
    </div>
    <div class="sheets">{sheets.map(({ who, bracket, event }) => {
      const rows = standards.rows(who, bracket.id, event.id);
      return <table key={`${who} ${bracket.id} ${event.id}`}>
        <caption>{unbroken(event.name)}<span>{who === 'male' ? 'Male' : 'Female'}, {bracket.label.toLowerCase()}</span></caption>
        <thead><tr><th scope="col">Result</th><th scope="col">Points</th></tr></thead>
        <tbody>{rows.map(([result, points]) => <tr key={result}><td>{event.unit === 'time' ? formatResult(event, result) : result}</td><td>{points.toFixed(1)}</td></tr>)}</tbody>
      </table>;
    })}</div>
  </section>;
}

function Rules({ standards }: { standards: Standards }) {
  const parts = standards.components.map(component => `${component.points} for ${component.name.toLowerCase()}`).join(', ');
  return <section aria-labelledby="rules-heading">
    <h2 id="rules-heading">How scoring works</h2>
    <ul>
      <li>There are 100 points: {parts}. A total of {standards.passingScore} passes.</li>
      <li>Every event also has its own minimum, the last row of its scoresheet. Missing one fails the assessment whatever the total.</li>
      <li>A result between two rows earns the lower row’s points.</li>
      <li>Exempt components are left out, and the total is scaled to the points that remain.</li>
      <li>The walk is a medical alternative. It is pass or fail and earns no points.</li>
      <li>With an exempt component or the walk, a passing total is rated {PARTIAL_RATING}, not {standards.ratings.filter(rating => rating.from >= standards.passingScore).map(rating => rating.name).join(' or ')}.</li>
      <li>Waist to height is a separate check. The ratio is cut to two decimals, not rounded. {waistBands(standards.waistRatio)}</li>
    </ul>
    <h3>Sources</h3>
    <ul>{standards.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.name}</a></li>)}</ul>
  </section>;
}

function Altitude({ standards }: { standards: Standards }) {
  const groups = standards.altitudeGroups;
  const head = (first: string) => <thead><tr><th scope="col">{first}</th>{groups.map(group => <th scope="col" key={group.id}>{group.name}</th>)}</tr></thead>;
  return <section aria-labelledby="altitude-heading">
    <h2 id="altitude-heading">Altitude</h2>
    <ul>{groups.map(group => <li key={group.id}>{altitudeLabel(standards, group.id)}</li>)}</ul>
    {standards.events.map(event => {
      const rule = standards.file.altitudeAdjustments[event.id];
      const limits = standards.file.passLimits[event.id];
      if (limits) return SEXES.map((sex: Sex) => <div class="scroll" key={event.id + sex}><table>
        <caption>{event.name} time limits, {sex}</caption>{head('Age')}
        <tbody>{standards.ageBrackets.map(bracket => <tr key={bracket.id}><th scope="row">{bracket.label}</th>{groups.map(group => <td key={group.id}>{limits[sex][bracket.id][group.id]}</td>)}</tr>)}</tbody>
      </table></div>);
      if (!rule) return null;
      return <div class="scroll" key={event.id}><table>
        <caption>{event.name}, {'addCount' in rule ? `${event.unit} added` : 'seconds taken off'}</caption>{head('addCount' in rule ? 'Result' : 'Time up to')}
        <tbody>{'addCount' in rule
          ? <tr><th scope="row">Any</th>{groups.map(group => <td key={group.id}>{rule.addCount[group.id]}</td>)}</tr>
          : rule.subtractSeconds.map(band => <tr key={band.upTo}><th scope="row">{band.upTo ?? 'Slower'}</th>{groups.map(group => <td key={group.id}>{band[group.id]}</td>)}</tr>)}</tbody>
      </table></div>;
    })}
  </section>;
}
