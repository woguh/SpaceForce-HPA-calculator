import { BASES } from '../data/bases';
import { formatGap, formatResult, hamrLevel, type Assessment, type ComponentScore } from '../engine/assess';
import { altitudeGroup, BLANK, LIMITS, typedFrom, type Entry, type Typed } from '../engine/entry';
import { BLANK_WAIST, waistRatio, type WaistEntry } from '../engine/waist';
import { altitudeLabel, formatFeet, formatTime, type EventSpec, type Sex, type Standards } from '../standards/standards';
import { NumberField, Radios, Select, Slider, useSettled } from './fields';

interface CalculatorProps {
  standards: Standards;
  entry: Entry;
  result: Assessment;
  waist: WaistEntry;
  onChange: (patch: Partial<Entry>) => void;
  onWaist: (waist: WaistEntry) => void;
  onReset: () => void;
  onPlan: () => void;
}

export function Calculator({ standards, entry, result, waist, onChange, onWaist, onReset, onPlan }: CalculatorProps) {
  const places = [...new Set(BASES.map(base => base.place))];
  const base = BASES.find(item => item.id === entry.base)!;
  return <>
    <section class="profile" aria-label="Your details">
      <div class="field"><span>Sex</span>
        <Radios label="Sex" value={entry.sex} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} onChange={sex => onChange({ sex: sex as Sex })} />
      </div>
      <Select label="Age" value={entry.age} onChange={age => onChange({ age })}>
        {standards.ageBrackets.map(bracket => <option key={bracket.id} value={bracket.id}>{bracket.label}</option>)}
      </Select>
      <Select label="Base" value={entry.base} onChange={id => onChange({ base: id, altitude: null })}>
        {places.map(place => <optgroup key={place} label={place}>
          {BASES.filter(item => item.place === place).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </optgroup>)}
      </Select>
      <Select label="Test altitude" value={entry.altitude ?? ''} onChange={id => onChange({ altitude: id || null })}>
        <option value="">{formatFeet(base.feet)} ft, {standards.altitudeGroups.find(group => group.id === standards.groupForFeet(base.feet))!.name.toLowerCase()}</option>
        {standards.altitudeGroups.map(group => <option key={group.id} value={group.id}>{altitudeLabel(standards, group.id)}</option>)}
      </Select>
    </section>

    {result.components.map(score => <EventSection key={score.component.id} standards={standards} entry={entry} score={score} onChange={onChange} />)}

    <WaistSection waist={waist} rules={standards.waistRatio} onChange={onWaist} />

    <div class="actions">
      <button type="button" class="button" onClick={onPlan}>Plan a target score</button>
      <button type="button" class="button plain" onClick={onReset}>Clear everything</button>
    </div>
  </>;
}

function EventSection({ standards, entry, score, onChange }: { standards: Standards; entry: Entry; score: ComponentScore; onChange: CalculatorProps['onChange'] }) {
  const { component, event } = score;
  const events = standards.events.filter(item => item.component === component.id);
  const heading = `${component.id}-heading`;
  return <section aria-labelledby={heading}>
    <header>
      <h2 id={heading}>{component.name}</h2>
      <p class={`points ${!event || score.entered === null ? '' : !score.metMinimum ? 'fail' : score.points === score.available ? 'pass' : ''}`}>
        {!event ? 'Exempt' : event.passFail ? score.entered === null ? 'Pass or fail' : score.metMinimum ? 'Pass' : 'Fail'
          : score.entered === null ? `Up to ${score.available} points` : <><strong>{score.points.toFixed(1)}</strong> of {score.available}</>}
      </p>
    </header>
    <Radios
      label={`${component.name} event`} value={entry.choice[component.id]}
      options={[...events.map(item => ({ value: item.id, label: item.name })), { value: 'exempt', label: 'Exempt' }]}
      onChange={id => onChange({ choice: { ...entry.choice, [component.id]: id } })}
    />
    {event
      ? <ResultEntry key={event.id} standards={standards} entry={entry} event={event} score={score} onChange={onChange} />
      : <p class="hint">Medically exempt. Your total comes from the events you take.</p>}
  </section>;
}

function ResultEntry({ standards, entry, event, score, onChange }: { standards: Standards; entry: Entry; event: EventSpec; score: ComponentScore; onChange: CalculatorProps['onChange'] }) {
  const typed = entry.results[event.id] ?? BLANK;
  const set = (main: number | null, seconds: number | null) => onChange({ results: { ...entry.results, [event.id]: { main, seconds } } });
  const setValue = (value: number) => { const next = typedFrom(event, value); set(next.main, next.seconds); };

  const minimum = score.minimum!.result;
  const best = (score.maximum ?? score.minimum!).result;
  const time = event.unit === 'time';
  const lower = event.better === 'lower';
  // The slider covers the useful range of this chart, with a little room past each end.
  const low = lower ? Math.max(1, Math.floor((best * 0.93) / 10) * 10) : 0;
  const high = lower ? Math.ceil((minimum * 1.07) / 10) * 10 : Math.ceil(best * 1.12);
  const step = time ? 10 : 1;
  const largest = LIMITS[event.unit];
  const text = (value: number) => (time ? formatTime(value) : String(value));
  // Minutes on their own are enough to nudge from.
  const from = score.entered ?? (time && typed.main !== null && typed.main <= 59 && typed.seconds === null ? typed.main * 60 : null);

  return <div class="entry">
    <div class="typing">
      {time ? <>
        <NumberField label="min" name={`${event.name} minutes`} value={typed.main} max={Math.floor(LIMITS.time / 60)} onChange={main => set(main, typed.seconds)} onTime={set} />
        <NumberField label="sec" name={`${event.name} seconds`} value={typed.seconds} max={59} onChange={seconds => set(typed.main, seconds)} onTime={set} />
      </> : <NumberField label={event.unit} name={`${event.name}, ${event.unit}`} value={typed.main} max={largest} onChange={main => set(main, null)} />}
      <Hints standards={standards} entry={entry} event={event} score={score} typed={typed} />
      <div class="nudge">
        {[-step, step].map(amount => <button
          key={amount} type="button" class="button"
          aria-label={`${event.name}: ${step}${time ? ' seconds' : ''} ${amount < 0 ? 'less' : 'more'}`}
          onClick={() => setValue(Math.min(largest, Math.max(lower ? 1 : 0, from === null ? minimum : from + amount)))}
        >{amount < 0 ? '-' : '+'}{step}{time && ' s'}</button>)}
      </div>
    </div>
    <Slider
      label={`${event.name} slider`} value={score.entered} rest={minimum} low={low} high={high}
      spoken={score.entered === null ? 'Not entered' : formatResult(event, score.entered)}
      worst={{ value: minimum, text: `${text(minimum)} ${event.passFail ? 'limit' : 'minimum'}` }}
      best={{ value: score.maximum ? best : low, text: score.maximum ? `${text(best)} max` : '' }}
      onChange={setValue}
    />
  </div>;
}

function Hints({ standards, entry, event, score, typed }: { standards: Standards; entry: Entry; event: EventSpec; score: ComponentScore; typed: Typed }) {
  const { entered, scored, adjustment, next, metMinimum } = score;
  const groupId = altitudeGroup(standards, entry);
  const group = standards.altitudeGroups.find(item => item.id === groupId)!.name;
  // Room kept for the longest advice this event gives, so the slider below stays put.
  const high = groupId !== standards.altitudeGroups[0].id && (event.id in standards.file.altitudeAdjustments || event.id in standards.file.passLimits) ? 1 : 0;
  const level = event.id === 'hamr' && entered !== null ? ` ${formatResult(event, entered)} is ${hamrLevel(entered)}.` : '';
  let advice: string;
  if (entered === null && event.unit === 'time' && (typed.main === null) !== (typed.seconds === null)) advice = typed.main === null ? 'Add the minutes, or 0.' : 'Add the seconds, or 0.';
  else if (entered === null) advice = event.passFail ? `Finish in ${formatTime(score.minimum!.result)} or faster to pass.` : '';
  else if (!metMinimum) advice = `${formatGap(event, entered, next!.result)} ${event.passFail ? 'to pass' : 'for the minimum'}.`;
  else if (event.passFail) advice = 'Within the limit.';
  else if (next) advice = `${formatGap(event, entered, next.result)} for ${next.points.toFixed(1)} points.`;
  else advice = 'Full points.';

  let altitude = '';
  if (adjustment && entered !== null) {
    if (event.passFail) altitude = `${group} altitude allows ${adjustment} s more than normal.`;
    else if (event.better === 'lower') altitude = `${group} altitude takes off ${adjustment} s, so this scores as ${formatTime(scored!)}.`;
    else altitude = `${group} altitude adds ${adjustment}, so this scores as ${formatResult(event, scored!)}.`;
  }
  return <p class="hint" style={{ '--lines': (event.id === 'hamr' ? 2 : 1) + high, '--high': high }}>{entered === null ? advice : <strong>{advice}</strong>}{level}{altitude && ` ${altitude}`}</p>;
}

/** "Below 0.50 is Fit to Fight, 0.50 to 0.54 is Health Maintenance, and 0.55 or more needs a body fat check. ..." */
export function waistBands({ failAtOrAbove, bodyFatLimits, ratings }: Standards['waistRatio']): string {
  const passing = ratings.filter(item => item.from < failAtOrAbove).reverse();
  const parts = passing.map((item, i) => {
    const end = passing[i + 1]?.from ?? failAtOrAbove;
    return `${i ? `${item.from.toFixed(2)} to ${(end - 0.01).toFixed(2)}` : `Below ${end.toFixed(2)}`} is ${item.name}`;
  });
  const over = `${parts.join(', ')}, and ${failAtOrAbove.toFixed(2)} or more`;
  if (!bodyFatLimits) return `${over} fails.`;
  return `${over} needs a body fat check. Men meet the standard at ${bodyFatLimits.male}% or less, women at ${bodyFatLimits.female}% or less.`;
}

const CHECK_WAIST = 'Check these numbers. Enter feet and inches, or inches alone.';

function WaistSection({ waist, rules, onChange }: { waist: WaistEntry; rules: Standards['waistRatio']; onChange: (waist: WaistEntry) => void }) {
  const { status, ratio, rating } = waistRatio(waist, rules);
  const spoken = useSettled(status === 'invalid' ? CHECK_WAIST : ratio === null ? '' : `Waist to height ${ratio.toFixed(2)}, ${rating}`);
  const boxes: [keyof WaistEntry, string, string][] = [['feet', 'ft', 'Height, feet'], ['inches', 'in tall', 'Height, inches'], ['waist', 'in waist', 'Waist, inches']];
  return <section aria-labelledby="waist-heading">
    <header>
      <h2 id="waist-heading">Waist to height</h2>
      <p class={`points ${status}`}>{ratio === null ? 'No points' : <><strong>{ratio.toFixed(2)}</strong> {rating}</>}</p>
    </header>
    <div class="typing waist">
      {boxes.map(([key, label, name]) => <div class="number" key={key}><label>
        <input type="text" inputMode="decimal" autoComplete="off" placeholder="0" maxLength={6} aria-label={name} aria-invalid={status === 'invalid'} aria-describedby="waist-result" value={waist[key]} onInput={event => onChange({ ...waist, [key]: event.currentTarget.value })} />
        <span aria-hidden="true">{label}</span>
      </label></div>)}
      {Object.values(waist).some(Boolean) && <button type="button" class="button plain" onClick={event => { event.currentTarget.closest('.waist')!.querySelector('input')!.focus(); onChange(BLANK_WAIST); }}>Clear</button>}
    </div>
    <p id="waist-result" class="hidden" role="status">{spoken}</p>
    <p class="hint">
      {status === 'invalid' && <strong class="error">{CHECK_WAIST} </strong>}
      {ratio !== null && <strong>{status !== 'fail' ? 'Passes. ' : rules.bodyFatLimits ? 'Not a fail yet. A body fat check comes next. ' : 'Does not pass. '}</strong>}
      {waistBands(rules)} It is a separate check that adds no points.
    </p>
  </section>;
}
