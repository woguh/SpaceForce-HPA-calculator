/** Rare sights: one at a time, a while apart, drawn with the same characters as the rest of the sky. */
export type Tint = 'star' | 'dim' | 'land' | 'orbit' | 'craft';

export interface Grid {
  rows: number;
  /** Columns of sky before the calculator covers it. */
  width: number;
  /** Whether a cell is empty sky: on screen, not under text, not over the Earth. */
  open(x: number, y: number): boolean;
  /** Whether anything drawn in front of the Earth would show here. */
  seen(x: number, y: number): boolean;
}

/** Writes text at a cell. Anything not in front passes behind the Earth. */
export type Put = (x: number, y: number, text: string, tint: Tint, front?: boolean) => void;

export interface Scene {
  seconds: number;
  draw(time: number, put: Put): void;
}

type Sight = (grid: Grid) => Scene | null;

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Somewhere with this much empty sky, or null when there is no room. */
function place(grid: Grid, width: number, height: number): { x: number; y: number } | null {
  for (let tries = 0; tries < 150; tries++) {
    const x = Math.floor(Math.random() * (grid.width - width)), y = Math.floor(Math.random() * (grid.rows - height));
    let free = x >= 0 && y >= 0;
    for (let row = 0; row < height && free; row++) for (let column = 0; column < width && free; column++) free = grid.open(x + column, y + row);
    if (free) return { x, y };
  }
  return null;
}

/** A row to cross the sky on, chosen from those least covered by text. */
function lane(grid: Grid, height: number, visible: Grid['open']): number {
  const rows = Array.from({ length: Math.max(1, grid.rows - height - 2) }, (_, i) => {
    let shown = 0;
    for (let row = 0; row < height; row++) for (let x = 0; x < grid.width; x++) if (visible(x, i + 1 + row)) shown++;
    return { y: i + 1, shown };
  });
  const best = Math.max(...rows.map(row => row.shown));
  return pick(rows.filter(row => row.shown >= best * 0.97)).y;
}

/** Leading spaces are skipped, so stars show through around the shape. */
function sprite(put: Put, x: number, y: number, lines: string[], tint: Tint, front = false) {
  lines.forEach((line, row) => put(x + line.search(/\S/), y + row, line.trim(), tint, front));
}

/** Dim while arriving and leaving. */
const fade = (time: number, seconds: number, tint: Tint): Tint => (time < 1.2 || time > seconds - 1.2 ? 'dim' : tint);

function meteor(grid: Grid, lean = pick([-1, 1])): Scene | null {
  const middle = place(grid, 3, 3);
  if (!middle) return null;
  const length = 18, seconds = 1.3;
  return {
    seconds,
    draw(time, put) {
      const head = Math.floor((time / seconds) * (length + 8));
      for (let i = 8; i >= 0; i--) {
        const at = head - i;
        if (at >= 0 && at < length) put(middle.x + lean * (at - length / 2), middle.y + at - length / 2, i === 0 ? '*' : i > 5 ? '.' : lean > 0 ? '\\' : '/', i > 3 ? 'dim' : 'star');
      }
    },
  };
}

function shower(grid: Grid): Scene | null {
  // Meteors in a shower fall the same way, away from one point in the sky.
  const lean = pick([-1, 1]);
  const all = Array.from({ length: 12 }, () => meteor(grid, lean)).filter(item => item !== null);
  if (all.length < 6) return null;
  const starts = all.map((_, i) => i * 0.7 + Math.random() * 0.5);
  return { seconds: 11, draw: (time, put) => all.forEach((item, i) => { if (time > starts[i] && time < starts[i] + item.seconds) item.draw(time - starts[i], put); }) };
}

function comet(grid: Grid): Scene {
  const top = lane(grid, 3, grid.open);
  const upper = '. .  .-~~=', lower = '.  .  . .--~~~===@';
  const speed = 3.2;
  return {
    seconds: (grid.width + lower.length) / speed,
    draw(time, put) {
      const x = Math.floor(time * speed) - lower.length, y = top + Math.floor(time / 9);
      put(x + 3, y - 1, upper, 'dim');
      put(x, y, lower.slice(0, 11), 'dim');
      put(x + 11, y, lower.slice(11), 'star');
    },
  };
}

function saucer(grid: Grid): Scene | null {
  const spot = place(grid, 9, 3);
  if (!spot) return null;
  return {
    seconds: 13,
    draw(time, put) {
      const arrive = Math.min(1, time / 3.5), leave = Math.max(0, time - 11);
      const x = Math.round(spot.x - (spot.x + 9) * (1 - arrive) ** 3 + leave * leave * 45);
      const y = Math.round(spot.y + (leave ? -leave * leave * 9 : Math.sin(time * 1.6)));
      sprite(put, x, y, ['  .-.', Math.floor(time * 3) % 2 ? '<=o=o=>' : '<o=o=o>'], 'orbit', true);
    },
  };
}

function voyager(grid: Grid): Scene {
  const y = lane(grid, 5, grid.seen);
  const speed = 2.6;
  return {
    seconds: (grid.width + 14) / speed,
    draw(time, put) {
      const x = Math.floor(time * speed) - 14, row = y + Math.floor(time / 8);
      sprite(put, x, row, [' \\', '  )=[#]------', ' /   \\'], 'land', true);
      put(x + 7, row + 2, 'Voyager 1', 'craft', true);
    },
  };
}

function astronaut(grid: Grid): Scene {
  const y = lane(grid, 7, grid.seen) + 2;
  const speed = 2.2;
  return {
    seconds: (grid.width + 8) / speed,
    draw(time, put) {
      const pose = Math.floor(time / 0.7) % 8;
      const lines = pose === 5 || pose === 7 ? [' (") _', '/|#|/', ' / \\'] : pose === 6 ? [' (") /', '/|#|/', ' / \\'] : [' (")', '/|#|\\', ' / \\'];
      sprite(put, grid.width - Math.floor(time * speed), Math.round(y + 1.4 * Math.sin(time / 3)), lines, 'land', true);
    },
  };
}

function saturn(grid: Grid): Scene | null {
  const spot = place(grid, 16, 5);
  if (!spot) return null;
  const seconds = 24;
  return {
    seconds,
    draw(time, put) {
      const angle = time * 0.5, tint = fade(time, seconds, 'land');
      const titan = () => put(spot.x + Math.round(7.5 + 7.5 * Math.cos(angle)), spot.y + Math.round(2 + 1.6 * Math.sin(angle)), 'o', 'dim');
      if (Math.sin(angle) < 0) titan();
      sprite(put, spot.x + 3, spot.y + 1, ['   .--.', '-=(====)=-', "   '--'"], tint);
      if (Math.sin(angle) >= 0) titan();
    },
  };
}

function supernova(grid: Grid): Scene | null {
  const spot = place(grid, 15, 7);
  if (!spot) return null;
  return {
    seconds: 7,
    draw(time, put) {
      const x = spot.x + 7, y = spot.y + 3;
      const reach = Math.min(3.2, (time - 1.6) * 0.9);
      if (reach > 0.6 && time < 6.4) for (let i = 0; i < 28; i++) {
        const angle = (i / 28) * 2 * Math.PI;
        put(x + Math.round(reach * 2 * Math.cos(angle)), y + Math.round(reach * Math.sin(angle)), time < 3.2 ? '*' : time < 4.6 ? '+' : '.', time < 4.6 ? 'star' : 'dim');
      }
      if (time > 1 && time < 1.9) { put(x, y - 1, '|', 'star'); put(x - 3, y, '--#--'.padStart(6), 'star'); put(x, y + 1, '|', 'star'); }
      put(x, y, time < 0.5 ? '.' : time < 1 ? '+' : time < 1.9 ? '#' : time < 4 ? '*' : '.', time < 0.5 ? 'dim' : 'star');
    },
  };
}

function pulsar(grid: Grid): Scene | null {
  const spot = place(grid, 14, 3);
  if (!spot) return null;
  const seconds = 18;
  return {
    seconds,
    draw(time, put) {
      // The first pulsar found, at its real rhythm.
      const beat = time % 1.337;
      if (beat < 0.17) put(spot.x + 4, spot.y, '((*))', 'star');
      else if (beat < 0.34) put(spot.x + 2, spot.y, '( ( * ) )', 'craft');
      else put(spot.x + 6, spot.y, '*', 'dim');
      put(spot.x, spot.y + 2, 'PSR B1919+21', fade(time, seconds, 'craft'));
    },
  };
}

/** Stars as column and row, then the lines that join them. */
const CONSTELLATIONS: { name: string; stars: [number, number][]; lines: [number, number][] }[] = [
  { name: 'Ursa Major', stars: [[0, 2], [6, 0], [10, 1], [14, 2], [15, 5], [22, 5], [23, 1]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
  { name: 'Orion', stars: [[2, 0], [13, 1], [6, 5], [8, 5], [10, 4], [3, 9], [14, 9]], lines: [[0, 1], [0, 2], [1, 4], [2, 5], [4, 6]] },
  { name: 'Cassiopeia', stars: [[0, 0], [5, 4], [10, 1], [15, 5], [21, 2]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
];

function constellation(grid: Grid): Scene | null {
  const { name, stars, lines } = pick(CONSTELLATIONS);
  const width = Math.max(...stars.map(star => star[0])) + 1, height = Math.max(...stars.map(star => star[1])) + 3;
  const spot = place(grid, width, height);
  if (!spot) return null;
  const seconds = 16;
  return {
    seconds,
    draw(time, put) {
      lines.forEach(([from, to], i) => {
        const [x, y] = stars[from], [dx, dy] = [stars[to][0] - x, stars[to][1] - y];
        const dots = Math.max(Math.round(Math.abs(dx) / 2), Math.abs(dy));
        const drawn = Math.min(1, (time - 1 - i * 0.5) * 2);
        for (let dot = 1; dot < dots * drawn; dot++) put(spot.x + x + Math.round((dx * dot) / dots), spot.y + y + Math.round((dy * dot) / dots), '.', 'dim');
      });
      for (const [x, y] of stars) put(spot.x + x, spot.y + y, '*', fade(time, seconds, 'star'));
      if (time > 4.5) put(spot.x + Math.max(0, (width - name.length) >> 1), spot.y + height - 1, name, fade(time - 4.5, seconds - 4.5, 'craft'));
    },
  };
}

export const SIGHTS: Record<string, Sight> = { meteor: grid => meteor(grid), shower, comet, saucer, voyager, astronaut, saturn, supernova, pulsar, constellation };

/** Picks what appears next. Every sight gets a turn before any repeats. */
export function createEvents() {
  let deck: string[] = [];
  let scene: Scene | null = null;
  let since = 0, next = 6 + Math.random() * 8;
  return {
    draw(clock: number, grid: Grid, put: Put) {
      if (!scene && clock >= next) {
        if (!deck.length) deck = Object.keys(SIGHTS).sort(() => Math.random() - 0.5);
        scene = SIGHTS[deck.pop()!](grid);
        since = clock;
        // No room for that one here, so try another shortly.
        if (!scene) next = clock + 1;
      }
      if (!scene) return;
      if (clock - since < scene.seconds) scene.draw(clock - since, put);
      else { scene = null; next = clock + 18 + Math.random() * 27; }
    },
    /** The sky changed shape, so whatever was showing is out of place. */
    reset(clock: number) {
      if (scene) { scene = null; next = clock + 5; }
    },
  };
}
