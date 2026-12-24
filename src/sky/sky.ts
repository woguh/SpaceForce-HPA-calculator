import { CITIES } from './cities';
import { createEvents, type Grid, type Put } from './events';
import { LAND_COLUMNS, LAND_ROWS, unpackLand } from './land';
import { locate, ORBITS, sunDirection, type Vector } from './orbits';

/**
 * The ASCII sky. A grid of character cells on one canvas: each frame is composed in a
 * typed array, and only cells that differ from the last frame are redrawn.
 */
export type Flight = 'none' | 'orbit' | 'fall';

export interface Sky {
  setBase(base: { lat: number; lon: number; label: string }): void;
  /** Launch from the base: into an orbit that rises with the score, or up and back down. */
  setFlight(flight: Flight, score: number): void;
  setRunning(running: boolean): void;
  /** Re-read colours after a theme change. */
  recolor(): void;
  layout(): void;
  destroy(): void;
}

const FRAME = 1000 / 12;
/** Satellites run at 60 times real speed. */
const SPEED = 60;
const RAD = Math.PI / 180;
const TINTS = ['star', 'dim', 'sea', 'land', 'night', 'air', 'craft', 'you', 'orbit', 'fall', 'city'] as const;
const TINT = Object.fromEntries(TINTS.map((name, i) => [name, i << 7])) as Record<(typeof TINTS)[number], number>;
const cell = (glyph: string, tint: number) => glyph.charCodeAt(0) | tint;

export function createSky(canvas: HTMLCanvasElement, still: boolean): Sky {
  const pen = canvas.getContext('2d')!;
  const atlas = document.createElement('canvas');
  const land = unpackLand();
  for (let i = 0; i < CITIES.length; i += 2) {
    const at = Math.floor(((90 - CITIES[i]) * LAND_ROWS) / 180) * LAND_COLUMNS + Math.floor(((CITIES[i + 1] + 180) * LAND_COLUMNS) / 360);
    if (land[at]) land[at] = 2;
  }
  const spot: Vector = [0, 0, 0];

  let cellWidth = 7, cellHeight = 13, ratio = 1;
  let columns = 0, rows = 0;
  let centreX = 0, centreY = 0, radius = 1;
  let backdrop = new Uint16Array(0), frame = new Uint16Array(0), shown = new Uint16Array(0);
  /** Cells under text, left empty so the words stay readable. */
  let clear = new Uint8Array(0);
  let earth = new Uint8Array(0);
  /** Cells on the Earth's disc, with the direction each one faces. */
  let disc: { at: Int32Array; x: Float32Array; y: Float32Array; z: Float32Array } = { at: new Int32Array(0), x: new Float32Array(0), y: new Float32Array(0), z: new Float32Array(0) };
  let twinkles: number[] = [];

  const events = createEvents();
  const grid: Grid = {
    rows: 0, width: 0,
    seen: (x, y) => x >= 0 && x < columns && y >= 0 && y < rows && !clear[y * columns + x],
    open: (x, y) => x >= 0 && x < columns && y >= 0 && y < rows && !clear[y * columns + x] && !earth[y * columns + x],
  };
  const putEvent: Put = (x, y, text, tint, front = false) => {
    if (y < 0 || y >= rows) return;
    for (let i = 0; i < text.length; i++) {
      const at = y * columns + x + i;
      if (x + i >= 0 && x + i < columns && !clear[at] && (front || !earth[at])) frame[at] = text[i] === ' ' ? 0 : cell(text[i], TINT[tint]);
    }
  };

  let label = '';
  let base: Vector = [1, 0, 0], heading: Vector = [0, 1, 0];
  let targetLat = 0, targetLon = 0, lat = NaN, lon = 0;
  let drawnLat = NaN, drawnLon = NaN;
  let sun = sunDirection(new Date()), sunAt = 0;
  /** On a pale page ink is shadow, so daylight is drawn light and night heavy. */
  let paper = false;
  let forward: Vector = [1, 0, 0], right: Vector = [0, 1, 0], up: Vector = [0, 0, 1];

  let flight: Flight = 'none', launched = 0, height = 1.3;
  let running = false, timer = 0, request = 0, clock = 0, last = 0;

  function paintAtlas() {
    const style = getComputedStyle(canvas);
    paper = style.colorScheme === 'light';
    atlas.width = Math.ceil(cellWidth * ratio) * 128;
    atlas.height = Math.ceil(cellHeight * ratio) * TINTS.length;
    const ink = atlas.getContext('2d')!;
    ink.font = `${paper ? 700 : 500} ${11 * ratio}px ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, "Roboto Mono", monospace`;
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    TINTS.forEach((tint, row) => {
      ink.fillStyle = style.getPropertyValue(`--sky-${tint}`);
      for (let code = 33; code < 127; code++) ink.fillText(String.fromCharCode(code), (code + 0.5) * cellWidth * ratio, (row + 0.5) * cellHeight * ratio);
    });
    shown.fill(0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
  }

  function layout() {
    const { clientWidth: width, clientHeight: tall } = canvas;
    if (!width || !tall) return;
    const sharp = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
    const resized = canvas.width !== width * sharp || canvas.height !== tall * sharp;
    ratio = sharp;
    columns = Math.ceil(width / cellWidth);
    rows = Math.ceil(tall / cellHeight);

    const covered = new Uint8Array(columns * rows);
    const origin = canvas.getBoundingClientRect();
    document.querySelectorAll('[data-sky-clear]').forEach(element => {
      const box = element.getBoundingClientRect();
      if (!box.width) return;
      const from = Math.max(0, Math.floor((box.left - origin.left) / cellWidth) - 1), to = Math.min(columns, Math.ceil((box.right - origin.left) / cellWidth) + 1);
      for (let row = Math.max(0, Math.floor((box.top - origin.top) / cellHeight)); row < Math.min(rows, Math.ceil((box.bottom - origin.top) / cellHeight)); row++) covered.fill(1, row * columns + from, row * columns + Math.max(from, to));
    });
    // Nothing shows through the calculator, so nothing is drawn under it.
    const sheet = document.querySelector('.sheet')!.getBoundingClientRect();
    const beside = sheet.left - origin.left > cellWidth;
    const seenColumns = beside ? Math.floor((sheet.left - origin.left) / cellWidth) + 1 : columns;
    const seenRows = beside ? rows : Math.min(rows, Math.max(0, Math.floor((sheet.top - origin.top) / cellHeight) + 1));
    if (beside) for (let row = 0; row < rows; row++) covered.fill(1, row * columns + seenColumns, row * columns + Math.max(seenColumns, Math.floor((sheet.right - origin.left) / cellWidth)));
    else covered.fill(1, seenRows * columns);
    if (!resized && covered.length === clear.length && covered.every((value, i) => value === clear[i])) return;

    clear = covered;
    earth = new Uint8Array(columns * rows);
    backdrop = new Uint16Array(columns * rows);
    frame = new Uint16Array(columns * rows);
    if (grid.width !== seenColumns || grid.rows !== seenRows) events.reset(clock);
    grid.width = seenColumns;
    grid.rows = seenRows;
    const style = getComputedStyle(canvas);
    const size = (name: string) => Number.parseFloat(style.getPropertyValue(name)) / 100;
    centreX = size('--earth-x') * width;
    centreY = size('--earth-y') * tall;
    radius = size('--earth-size') * Math.min(tall, width * 1.4);

    const at: number[] = [], xs: number[] = [], ys: number[] = [], zs: number[] = [];
    twinkles = [];
    for (let row = 0, i = 0; row < rows; row++) for (let column = 0; column < columns; column++, i++) {
      if (clear[i]) continue;
      const x = ((column + 0.5) * cellWidth - centreX) / radius;
      const y = (centreY - (row + 0.5) * cellHeight) / radius;
      const reach = x * x + y * y;
      if (reach <= 1) { earth[i] = 1; at.push(i); xs.push(x); ys.push(y); zs.push(Math.sqrt(1 - reach)); continue; }
      const height = Math.sqrt(reach) - 1;
      // Airglow: the thin shell of light around the limb.
      if (height < 0.022) { backdrop[i] = cell(':', TINT.air); continue; }
      if (height < 0.05) { backdrop[i] = cell('.', TINT.air); continue; }
      const seed = Math.imul(column * 374761393 + row * 668265263, 1274126177) >>> 0;
      if (seed % 97 === 0) {
        const bright = (seed >>> 8) % 12;
        backdrop[i] = bright === 0 ? cell('*', TINT.star) : bright < 4 ? cell('+', TINT.dim) : cell('.', bright < 7 ? TINT.star : TINT.dim);
        if (bright < 3) twinkles.push(i);
      }
    }
    disc = { at: Int32Array.from(at), x: Float32Array.from(xs), y: Float32Array.from(ys), z: Float32Array.from(zs) };
    drawnLat = NaN;
    if (resized) {
      shown = new Uint16Array(columns * rows);
      canvas.width = width * ratio;
      canvas.height = tall * ratio;
      paintAtlas();
    }
    draw();
  }

  function aim() {
    const a = lat * RAD, o = lon * RAD;
    forward = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)];
    right = [-Math.sin(o), Math.cos(o), 0];
    up = [-Math.sin(a) * Math.cos(o), -Math.sin(a) * Math.sin(o), Math.cos(a)];
  }

  function drawEarth() {
    sunAt = Date.now();
    sun = sunDirection(new Date(sunAt));
    const { at, x, y, z } = disc;
    for (let n = 0; n < at.length; n++) {
      const px = x[n] * right[0] + y[n] * up[0] + z[n] * forward[0];
      const py = x[n] * right[1] + y[n] * up[1] + z[n] * forward[1];
      const pz = y[n] * up[2] + z[n] * forward[2];
      const latitude = Math.asin(Math.max(-1, Math.min(1, pz))) / RAD;
      const longitude = Math.atan2(py, px) / RAD;
      const column = Math.min(LAND_COLUMNS - 1, ((longitude + 180) * LAND_COLUMNS / 360) | 0);
      const row = Math.min(LAND_ROWS - 1, ((90 - latitude) * LAND_ROWS / 180) | 0);
      const light = px * sun[0] + py * sun[1] + pz * sun[2];
      const ground = land[row * LAND_COLUMNS + column];
      const checker = (at[n] + ((at[n] / columns) | 0)) % 2;
      let value = 0;
      if (ground === 2 && light < -0.02) value = cell('*', TINT.city);
      else if (ground && paper) value = light > 0.08 ? cell('#', TINT.land) : cell('@', TINT.night);
      else if (ground) value = light > 0.6 ? cell('@', TINT.land) : light > 0.3 ? cell('#', TINT.land) : light > 0.08 ? cell('*', TINT.land) : light > -0.08 ? cell('+', TINT.night) : cell(':', TINT.night);
      else if (paper) value = checker ? cell(light < 0.08 ? '~' : '.', TINT.sea) : 0;
      else if (light > 0 && checker) value = cell(light > 0.35 ? '~' : '.', TINT.sea);
      backdrop[at[n]] = value;
    }
    drawnLat = lat;
    drawnLon = lon;
  }

  /** Screen cell for a point in space, or -1 when it is off screen or behind the Earth. */
  function project(point: Vector): number {
    const x = point[0] * right[0] + point[1] * right[1];
    const y = point[0] * up[0] + point[1] * up[1] + point[2] * up[2];
    if (x * x + y * y < 1 && point[0] * forward[0] + point[1] * forward[1] + point[2] * forward[2] < 0) return -1;
    const column = Math.floor((centreX + x * radius) / cellWidth), row = Math.floor((centreY - y * radius) / cellHeight);
    return column >= 0 && column < columns && row >= 0 && row < rows ? row * columns + column : -1;
  }

  function put(at: number, text: string, tint: number, offset = 0) {
    if (at < 0) return;
    const row = Math.floor(at / columns);
    for (let i = 0; i < text.length; i++) {
      const target = at + offset + i;
      if (Math.floor(target / columns) === row && !clear[target]) frame[target] = text[i] === ' ' ? 0 : cell(text[i], tint);
    }
  }

  /** The craft's place along its flight: an angle around the Earth from the base, and a height. */
  function craftAt(seconds: number, out: Vector): Vector {
    const climb = flight === 'orbit' ? 1 - Math.exp(-seconds / 5) : Math.sin(Math.min(1, seconds / 9) * Math.PI) * 0.8;
    const distance = 1 + (flight === 'orbit' ? height - 1 : 0.28) * climb;
    const angle = flight === 'orbit' ? 0.16 * Math.max(0, seconds - 1.5) * (1 - Math.exp(-seconds / 4)) : 0.09 * Math.min(9, seconds);
    for (let i = 0; i < 3; i++) out[i] = distance * (base[i] * Math.cos(angle) + heading[i] * Math.sin(angle));
    return out;
  }

  function draw() {
    if (!columns) return;
    if (Number.isNaN(drawnLat) || Date.now() - sunAt > 60_000 || Math.abs(lat - drawnLat) + Math.abs(lon - drawnLon) > 0.25) drawEarth();
    frame.set(backdrop);
    if (!still) for (const at of twinkles) if (((clock * 1.3 + at * 0.37) | 0) % 7 === 0) frame[at] = cell('.', TINT.dim);

    const time = clock * SPEED;
    for (const orbit of ORBITS) {
      if (orbit.trail) for (let i = 4; i > 0; i--) put(project(locate(orbit, time - i * orbit.trail, spot)), '.', TINT.dim);
      put(project(locate(orbit, time, spot)), orbit.sprite, TINT.craft, -1);
    }

    if (!still) events.draw(clock, grid, putEvent);

    if (flight !== 'none') {
      const age = still ? 14 : clock - launched;
      const tint = flight === 'orbit' ? TINT.orbit : TINT.fall;
      for (let i = 18; i > 0; i--) if (age - i * 0.35 > 0) put(project(craftAt(age - i * 0.35, spot)), i > 9 ? '.' : ':', tint);
      const landed = flight === 'fall' && age > 9;
      put(project(craftAt(age, spot)), landed ? 'x' : flight === 'orbit' ? '<A>' : 'A', tint, landed || flight === 'fall' ? 0 : -1);
    }

    const home = project(base);
    put(home, '[x]', TINT.you, -1);
    // The name goes on whichever side has room, or is left out rather than cut short.
    const altitude = Math.asin(base[0] * sun[0] + base[1] * sun[1] + base[2] * sun[2]) / RAD;
    const name = `${label}${altitude > -0.8 ? 'day' : altitude > -6 ? 'twilight' : 'night'} `;
    const fits = (offset: number) => [...name].every((_, i) => grid.seen((home % columns) + offset + i, Math.floor(home / columns)));
    if (home >= 0) for (const offset of [2, -1 - name.length]) if (fits(offset)) { put(home, name, TINT.you, offset); break; }

    // Paint only what changed.
    const width = cellWidth * ratio, tall = cellHeight * ratio;
    for (let i = 0; i < frame.length; i++) {
      const value = frame[i];
      if (value === shown[i]) continue;
      shown[i] = value;
      const x = (i % columns) * width, y = Math.floor(i / columns) * tall;
      pen.clearRect(x, y, width, tall);
      if (value) pen.drawImage(atlas, (value & 127) * width, (value >> 7) * tall, width, tall, x, y, width, tall);
    }
  }

  function step(now: number) {
    request = 0;
    if (!running) return;
    // A tab that was asleep picks up where it left off instead of jumping.
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    clock += elapsed;
    const sway = targetLon + 14 * Math.sin(clock / 22);
    lat += (targetLat - lat) * 0.09;
    lon += (((sway - lon + 540) % 360) - 180) * 0.09;
    aim();
    draw();
    timer = window.setTimeout(() => { request = requestAnimationFrame(step); }, FRAME - 8);
  }

  return {
    setBase({ lat: baseLat, lon: baseLon, label: name }) {
      const a = baseLat * RAD, o = baseLon * RAD;
      base = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)];
      // Launch north-west, over the pole, where the flight stays in view.
      heading = [-0.8 * Math.sin(a) * Math.cos(o) + 0.6 * Math.sin(o), -0.8 * Math.sin(a) * Math.sin(o) - 0.6 * Math.cos(o), 0.8 * Math.cos(a)];
      label = ` ${name}, `;
      // Look from south of the base so it sits in the upper half of the disc.
      const first = Number.isNaN(lat);
      targetLat = baseLat - 26;
      targetLon = baseLon + 6;
      if (first || still || !running) { lat = targetLat; lon = targetLon; }
      aim();
      draw();
    },
    setFlight(next, score) {
      height = 1.08 + Math.max(0, score - 75) * 0.012;
      // Without motion, show the flight already under way.
      if (next !== flight) { flight = next; launched = running ? clock : clock - 14; }
      if (!running) draw();
    },
    setRunning(next) {
      if (still || next === running) return;
      running = next;
      clearTimeout(timer);
      cancelAnimationFrame(request);
      if (running) { last = performance.now(); request = requestAnimationFrame(step); }
    },
    recolor() { if (columns) { paintAtlas(); drawnLat = NaN; draw(); } },
    layout,
    destroy() { running = false; clearTimeout(timer); cancelAnimationFrame(request); },
  };
}
