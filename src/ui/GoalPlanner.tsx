import { formatGap, formatResult, planGoal } from '../engine/assess';
import type { Entry } from '../engine/entry';
import type { Standards } from '../standards/standards';
import { Radios, Slider } from './fields';

export function GoalPlanner({ standards, entry, target, onTarget, onBack }: { standards: Standards; entry: Entry; target: number; onTarget: (target: number) => void; onBack: () => void }) {
  const plan = planGoal(standards, entry, target);
  const pass = standards.passingScore;
  const presets = [...new Set([pass, ...standards.ratings.map(rating => rating.from).filter(from => from > pass), 80, 85, 95, 100])].filter(score => score >= pass).sort((a, b) => a - b);
  const complete = plan.steps.some(step => step.alone !== null);
  return <>
    <section aria-labelledby="goal-heading">
      <header>
        <h2 id="goal-heading">Target score</h2>
        <p class="points"><strong>{target.toFixed(1)}</strong></p>
      </header>
      <Radios label="Common targets" value={String(target)} options={presets.map(score => ({ value: String(score), label: String(score) }))} onChange={score => onTarget(Number(score))} />
      <Slider label="Target score" value={target} rest={target} low={pass} high={100} step={0.5} spoken={`${target} points`} onChange={onTarget} />
    </section>
    <section aria-labelledby="plan-heading">
      <h2 id="plan-heading">{plan.reached ? 'You already reach this' : 'What it takes'}</h2>
      {!plan.steps.length ? <p class="hint">Every component is exempt or pass/fail. Choose a point-scored event to plan a target.</p> : <>
        <p class="hint">{plan.reached
          ? 'Your results meet this target and every event minimum.'
          : complete
            ? 'Do every “balanced” result, or improve a single event by the amount shown under “one event only”.'
            : 'Reach every result below to hit the target. Enter your own results to see how far off you are.'}
          {plan.unmet.map(({ event, minimum }) => ` You also need to finish the ${event!.name} in ${formatResult(event!, minimum!.result)} or faster.`)}</p>
        <div class="scroll"><table class="plan">
          <thead><tr><th scope="col">Event</th><th scope="col">Now</th><th scope="col">Balanced</th>{complete && <th scope="col">One event only</th>}</tr></thead>
          <tbody>{plan.steps.map(({ score, balanced, alone }) => {
            const event = score.event!;
            const gap = (result: number) => score.entered === null || (event.better === 'lower' ? score.entered <= result : score.entered >= result) ? null : formatGap(event, score.entered, result);
            const cell = (step: { result: number; points: number }) => <><strong>{formatResult(event, step.result)}</strong><span>{gap(step.result) ?? (score.entered === null ? `${step.points.toFixed(1)} points` : 'Already there')}</span></>;
            return <tr key={event.id}>
              <th scope="row"><strong>{score.component.name}</strong><span>{event.name}</span></th>
              <td data-label="Now">{score.entered === null ? <span>Not entered</span> : <><strong>{formatResult(event, score.entered)}</strong><span>{score.points.toFixed(1)} points</span></>}</td>
              <td data-label="Balanced">{cell(balanced)}</td>
              {complete && <td data-label="One event only">{alone === 'other-minimum' ? <span>Another event is below its minimum</span> : alone === 'not-enough' ? <span>Full points here are not enough</span> : alone && cell(alone)}</td>}
            </tr>;
          })}</tbody>
        </table></div>
      </>}
      {!complete && plan.steps.length > 0 && <div class="actions"><button type="button" class="button" onClick={onBack}>Enter your results</button></div>}
    </section>
  </>;
}
