import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';

interface Option {
  value: string;
  label: string;
}

export function Radios({ label, value, options, onChange }: { label: string; value: string; options: Option[]; onChange: (value: string) => void }) {
  const name = useId();
  return <fieldset class="radios">
    <legend class="hidden">{label}</legend>
    {options.map(option => <label key={option.value}>
      <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} />
      <span>{option.label}</span>
    </label>)}
  </fieldset>;
}

export function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ComponentChildren }) {
  return <label class="field">
    <span>{label}</span>
    <select value={value} onChange={event => onChange(event.currentTarget.value)}>{children}</select>
  </label>;
}

interface NumberFieldProps {
  label: string;
  /** Full name for screen readers when the visible label is short, such as "min". */
  name?: string;
  value: number | null;
  max: number;
  onChange: (value: number | null) => void;
  /** Called when a whole time such as 13:25 is pasted or typed. */
  onTime?: (minutes: number, seconds: number) => void;
}

export function NumberField({ label, name, value, max, onChange, onTime }: NumberFieldProps) {
  const id = useId();
  const tooHigh = value !== null && value > max;
  return <div class="number">
    <label>
      <input
        type="text" inputMode="numeric" autoComplete="off" placeholder={onTime ? '00' : '0'} value={value ?? ''}
        aria-label={name} aria-invalid={tooHigh} aria-describedby={tooHigh ? id : undefined}
        onInput={event => {
          const box = event.currentTarget;
          const time = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(box.value);
          if (time && onTime) { onTime(Number(time[1]), Number(time[2])); return; }
          // Typing the colon in 13:25 moves on to the seconds.
          if (onTime && /^\d{1,2}:$/.test(box.value)) box.closest('.typing')?.querySelectorAll('input')[1].select();
          const digits = box.value.replace(/\D/g, '').slice(0, 3);
          // Letters leave the value unchanged, so the box needs correcting here.
          box.value = digits;
          onChange(digits ? Number(digits) : null);
        }}
        onKeyDown={event => {
          const change = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
          if (!change) return;
          event.preventDefault();
          onChange(Math.min(max, Math.max(0, (value ?? 0) + change)));
        }}
      />
      <span aria-hidden={name ? true : undefined}>{label}</span>
    </label>
    {tooHigh && <p id={id} class="error">Enter {max} or less.</p>}
  </div>;
}

export interface Mark {
  value: number;
  text: string;
}

interface SliderProps {
  label: string;
  value: number | null;
  /** Where the thumb rests while nothing is entered. */
  rest: number;
  low: number;
  high: number;
  step?: number;
  spoken: string;
  /** Results between these two score points; past `best` earns no more. */
  worst?: Mark;
  best?: Mark;
  onChange: (value: number) => void;
}

export function Slider({ label, value, rest, low, high, step = 1, spoken, worst, best, onChange }: SliderProps) {
  const place = (at: number) => `${(Math.min(1, Math.max(0, (at - low) / (high - low))) * 100).toFixed(2)}%`;
  const shown = Math.min(high, Math.max(low, value ?? rest));
  const flipped = Boolean(worst && best && best.value < worst.value);
  const track = worst && best
    ? { '--at': place(shown), '--from': place(Math.min(worst.value, best.value)), '--to': place(Math.max(worst.value, best.value)) }
    : { '--from': '0%', '--to': place(shown) };
  return <div class={`slider${worst ? ' zones' : ''}${flipped ? ' flipped' : ''}`} style={track}>
    <input
      type="range" aria-label={label} aria-valuetext={spoken} min={low} max={high} step={step} value={shown} data-blank={value === null}
      onInput={event => onChange(Number(event.currentTarget.value))}
      onPointerUp={event => { if (value === null) onChange(Number(event.currentTarget.value)); }}
    />
    {worst && best && <div class="marks" aria-hidden="true">
      {/* Centred on its point, but never past either end of the track. */}
      {[worst, best].map(mark => <span key={mark.text} style={{ left: `clamp(${mark.text.length / 2}ch, ${place(mark.value)}, 100% - ${mark.text.length / 2}ch)` }}>{mark.text}</span>)}
    </div>}
  </div>;
}

export function GitHubIcon() {
  return <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg>;
}

/** A button that reports what happened in its own label. */
export function CopyButton({ label, text, disabled }: { label: string; text: () => string; disabled?: boolean }) {
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready');
  return <>
    <button type="button" class="button" disabled={disabled} onClick={async () => {
      try {
        await navigator.clipboard.writeText(text());
        setState('copied');
        setTimeout(() => setState('ready'), 2000);
      } catch {
        setState('manual');
      }
    }}>{state === 'copied' ? 'Copied' : label}</button>
    {state === 'manual' && !disabled && <label class="manual">
      <span>This browser blocked copying. Select the text and copy it.</span>
      <textarea readOnly rows={8} onFocus={event => event.currentTarget.select()}>{text()}</textarea>
    </label>}
  </>;
}
