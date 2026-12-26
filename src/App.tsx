import type { FunctionComponent } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BASES } from './data/bases';
import { assess, resultSummary } from './engine/assess';
import { fitEntry, savedProfile, type Entry } from './engine/entry';
import { BLANK_WAIST } from './engine/waist';
import type { Sky } from './sky/sky';
import { CURRENT as standards } from './standards/current';
import { formatDate } from './standards/standards';
import { keep, loadProfile, PROFILE_KEY, THEME_KEY } from './storage';
import { Calculator } from './ui/Calculator';
import { CopyButton, GitHubIcon, useSettled } from './ui/fields';
import { GoalPlanner } from './ui/GoalPlanner';
import { describe, Readout, type Status } from './ui/Readout';
import type { StandardsView as StandardsViewType } from './ui/StandardsView';

const TABS = [['calculator', 'Calculator'], ['goal', 'Goal planner'], ['standards', 'Standards']] as const;
type Tab = (typeof TABS)[number][0];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
/** The browser's own toolbar on phones, matched to --night. */
const tintToolbar = (theme: string) => { document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = theme === 'light' ? '#f1f1f1' : '#000000'; };

export function App() {
  const [entry, setEntry] = useState<Entry>(() => fitEntry(standards, loadProfile()));
  const [waist, setWaist] = useState(BLANK_WAIST);
  const [target, setTarget] = useState(90);
  const [tab, setTab] = useState<Tab>('calculator');
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme!);
  const [paused, setPaused] = useState(false);
  /** With reduced motion the sky never moves, so there is nothing to pause. */
  const [still, setStill] = useState(REDUCED.matches);
  useEffect(() => { const change = () => setStill(REDUCED.matches); REDUCED.addEventListener('change', change); return () => REDUCED.removeEventListener('change', change); }, []);
  const sheet = useRef<HTMLElement>(null);

  const result = useMemo(() => assess(standards, entry), [entry]);
  const status = describe(standards, result);

  const update = (patch: Partial<Entry>) => setEntry(previous => ({ ...previous, ...patch }));
  // Set on the page first, because the sky reads its colours from there.
  const chooseTheme = (next: string) => { document.documentElement.dataset.theme = next; tintToolbar(next); keep(THEME_KEY, next); setTheme(next); };
  const open = (next: Tab) => {
    setTab(next);
    // The button that was pressed may be about to go, so keep the keyboard's place on the tab it leads to.
    sheet.current!.querySelectorAll<HTMLElement>('nav button')[TABS.findIndex(([id]) => id === next)].focus({ preventScroll: true });
    if (sheet.current!.getBoundingClientRect().top < 0) sheet.current!.scrollIntoView();
  };

  const profile = JSON.stringify(savedProfile(entry));
  useEffect(() => keep(PROFILE_KEY, profile), [profile]);

  const words = `${result.stage === 'start' ? '' : result.score === null ? 'No total. ' : `Score ${result.score.toFixed(1)}. `}${status.title}. ${status.detail}`;
  const announcement = useSettled(words);

  // Preact skips a component it is handed back unchanged. That spares the readout while a target is dragged,
  // and up to three thousand table rows when the theme or the sky is switched.
  const readout = useMemo(() => <Readout standards={standards} result={result} status={status} />, [result]);
  const sheets = useMemo(() => <LazyStandards standards={standards} entry={entry} />, [entry]);

  return <div class="layout">
    <SkyCanvas key={String(still)} entry={entry} theme={theme} still={still} paused={paused} flight={result.stage !== 'complete' || result.score === null ? 'none' : result.passed ? 'orbit' : 'fall'} score={result.score ?? 0} />
    <p class="hidden" role="status">{announcement}</p>

    <div class="rail">
      <header data-sky-clear>
        <h1 tabIndex={-1}>Space Force HPA calculator</h1>
        <p>Scores from the {formatDate(standards.effectiveDate)} chart</p>
      </header>
      {readout}
      <div class="copy" data-sky-clear><CopyButton label="Copy results" disabled={result.stage !== 'complete'} text={() => resultSummary(standards, entry, result)} /></div>
    </div>

    <ScoreBar score={result.stage === 'start' ? null : result.score} status={status} pass={standards.passingScore} scored={result.components.some(item => item.available)} />

    <main class="sheet" ref={sheet}>
      <div class="bar">
        <nav aria-label="Views">{TABS.map(([id, label]) => <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => open(id)}>{label}</button>)}</nav>
        <div class="tools">
          <button type="button" class="link" onClick={() => chooseTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</button>
          {!still && <button type="button" class="link" aria-label={paused ? 'Resume the sky animation' : 'Pause the sky animation'} onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>}
          <a class="link" href="https://github.com/woguh/SpaceForce-HPA-calculator" target="_blank" rel="noopener noreferrer" aria-label="Source code on GitHub" title="Source code on GitHub"><GitHubIcon /></a>
        </div>
      </div>
      {tab === 'calculator' && <Calculator
        standards={standards} entry={entry} result={result} waist={waist} onChange={update} onWaist={setWaist} onPlan={() => open('goal')}
        onReset={() => { setEntry(fitEntry(standards)); setWaist(BLANK_WAIST); }}
      />}
      {tab === 'goal' && <GoalPlanner standards={standards} entry={entry} target={Math.max(standards.passingScore, target)} onTarget={setTarget} onBack={() => open('calculator')} />}
      {tab === 'standards' && sheets}
      <p class="fine">Independent project, not an official Space Force site. Check results against current official standards. The Earth shows live day and night. Its orbits are to scale and run 60 times faster than real ones.</p>
    </main>
  </div>;
}

/** The scoresheets and file checker are only fetched when someone opens them. */
function LazyStandards(props: Parameters<typeof StandardsViewType>[0]) {
  const [View, setView] = useState<FunctionComponent<typeof props> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    import('./ui/StandardsView').then(module => setView(() => module.StandardsView), () => setFailed(true));
  }, []);
  if (failed) return <section><p class="hint">The standards could not be loaded. Check your connection and reload the page.</p></section>;
  return View ? <View {...props} /> : <section class="loading"><p class="hint">Loading standards</p></section>;
}

/** On phones, holds the score at the top of the screen once the main readout has scrolled away. */
function ScoreBar({ score, status, pass, scored }: { score: number | null; status: Status; pass: number; scored: boolean }) {
  const [away, setAway] = useState(false);
  const bar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([readout]) => setAway(!readout.isIntersecting && readout.boundingClientRect.top < 0));
    observer.observe(document.querySelector('.readout .status')!);
    return () => observer.disconnect();
  }, []);
  // An open keyboard can push the page up behind the top edge on iPhones, so follow the part still in view.
  useEffect(() => {
    const view = window.visualViewport;
    if (!away || !view) return;
    const follow = () => { if (bar.current) bar.current.style.top = view.scale > 1.01 ? '' : `${Math.max(0, view.offsetTop)}px`; };
    follow();
    view.addEventListener('scroll', follow);
    view.addEventListener('resize', follow);
    return () => { view.removeEventListener('scroll', follow); view.removeEventListener('resize', follow); };
  }, [away]);
  if (!away) return null;
  return <button ref={bar} type="button" class={`scorebar ${status.tone}${scored ? ' scored' : ''}`} style={{ '--score': `${score ?? 0}%`, '--mark': `${pass}%` }} onClick={() => { window.scrollTo({ top: 0 }); document.querySelector('h1')!.focus({ preventScroll: true }); }}>
    {score !== null && <strong>{score.toFixed(1)}</strong>}
    <span><b>{status.title}</b><small>{status.detail}</small></span>
    <span class="hidden">Back to the top</span>
  </button>;
}

function SkyCanvas({ entry, theme, still, paused, flight, score }: { entry: Entry; theme: string; still: boolean; paused: boolean; flight: 'none' | 'orbit' | 'fall'; score: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [sky, setSky] = useState<Sky | null>(null);

  // The sky is decoration, so it loads after the calculator is ready to use.
  useEffect(() => {
    let made: Sky | null = null;
    let observer: ResizeObserver | null = null;
    let gone = false;
    Promise.all([import('./sky/sky'), document.fonts.ready]).then(([{ createSky }]) => {
      if (gone) return;
      made = createSky(canvas.current!, still);
      let waiting = 0;
      observer = new ResizeObserver(() => { cancelAnimationFrame(waiting); waiting = requestAnimationFrame(() => made?.layout()); });
      observer.observe(canvas.current!);
      document.querySelectorAll('[data-sky-clear], .readout').forEach(element => observer!.observe(element));
      setSky(made);
    }).catch(() => { /* The calculator works without its sky. */ });
    return () => { gone = true; observer?.disconnect(); made?.destroy(); };
  }, []);

  useEffect(() => {
    const base = BASES.find(item => item.id === entry.base)!;
    sky?.setBase({ lat: base.lat, lon: base.lon, label: base.short });
  }, [sky, entry.base]);
  useEffect(() => sky?.recolor(), [sky, theme]);
  useEffect(() => sky?.setFlight(flight, score), [sky, flight, score]);
  useEffect(() => {
    if (!sky) return;
    // Stop when nobody can see it: a hidden tab, or a phone scrolled past it.
    let seen = true;
    const apply = () => sky.setRunning(!paused && seen && !document.hidden);
    const observer = new IntersectionObserver(([view]) => { seen = view.isIntersecting; apply(); });
    observer.observe(canvas.current!);
    document.addEventListener('visibilitychange', apply);
    apply();
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', apply); };
  }, [sky, paused]);

  return <canvas class="sky" ref={canvas} aria-hidden="true" />;
}
