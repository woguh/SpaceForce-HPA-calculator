/** Real orbit shapes, in Earth radii and degrees. Positions along them are illustrative, not live tracking. */
export interface Orbit {
  /** Semi-major axis. */
  a: number;
  eccentricity: number;
  inclination: number;
  /** Where the orbit crosses the equator going north. */
  node: number;
  perigee: number;
  /** Starting position along the orbit. */
  phase: number;
  sprite: string;
  /** Seconds between trail dots, in simulated time. */
  trail: number;
}

export type Vector = [number, number, number];

const RAD = Math.PI / 180;
/** Orbital period at one Earth radius: 84.5 minutes. */
const SURFACE_PERIOD = 5069;
export const SIDEREAL_DAY = 86164;

export const ORBITS: Orbit[] = [
  // The GPS constellation: 24 satellites, four in each of six planes, 12-hour orbits.
  ...Array.from({ length: 24 }, (_, i): Orbit => ({
    a: 4.164, eccentricity: 0, inclination: 55, node: Math.floor(i / 4) * 60, perigee: 0,
    phase: (i % 4) * 90 + Math.floor(i / 4) * 15, sprite: '-o-', trail: 240,
  })),
  // Geosynchronous: 24-hour orbits that hang over one longitude.
  ...[-135, -105, -75, -40].map((node): Orbit => ({ a: 6.611, eccentricity: 0, inclination: 0.1, node: 0, perigee: 0, phase: node, sprite: '[=]', trail: 0 })),
  // Molniya: 12-hour orbits that linger high over the north.
  ...[0, 120, 240].map((node): Orbit => ({ a: 4.164, eccentricity: 0.74, inclination: 63.4, node, perigee: 270, phase: node, sprite: '<*>', trail: 150 })),
  // Low Earth orbit: the space station, and sun-synchronous weather satellites.
  { a: 1.066, eccentricity: 0, inclination: 51.6, node: 250, perigee: 0, phase: 20, sprite: '=H=', trail: 60 },
  ...[30, 120, 210, 300].map((node): Orbit => ({ a: 1.13, eccentricity: 0, inclination: 98.7, node, perigee: 0, phase: node * 2, sprite: '~+~', trail: 60 })),
];

/** Position after `time` seconds, turned into the frame that rotates with the Earth. */
export function locate(orbit: Orbit, time: number, out: Vector): Vector {
  const e = orbit.eccentricity;
  const mean = orbit.phase * RAD + (2 * Math.PI * time) / (SURFACE_PERIOD * orbit.a ** 1.5);
  let anomaly = e ? mean + e * Math.sin(mean) : mean;
  if (e) for (let i = 0; i < 6; i++) anomaly -= (anomaly - e * Math.sin(anomaly) - mean) / (1 - e * Math.cos(anomaly));
  const along = orbit.a * (Math.cos(anomaly) - e);
  const across = orbit.a * Math.sqrt(1 - e * e) * Math.sin(anomaly);
  const w = orbit.perigee * RAD;
  const x = along * Math.cos(w) - across * Math.sin(w);
  const y = along * Math.sin(w) + across * Math.cos(w);
  const node = orbit.node * RAD - (2 * Math.PI * time) / SIDEREAL_DAY;
  const tilt = orbit.inclination * RAD;
  out[0] = x * Math.cos(node) - y * Math.cos(tilt) * Math.sin(node);
  out[1] = x * Math.sin(node) + y * Math.cos(tilt) * Math.cos(node);
  out[2] = y * Math.sin(tilt);
  return out;
}

/** Direction of the sun over the real Earth, good to about a degree. */
export function sunDirection(date: Date): Vector {
  const days = date.getTime() / 86_400_000 - 10957.5;
  const anomaly = (357.528 + 0.9856003 * days) * RAD;
  const ecliptic = (280.46 + 0.9856474 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(ecliptic));
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(ecliptic), Math.cos(ecliptic));
  const longitude = ascension - (280.46062 + 360.98564737 * days) * RAD;
  return [Math.cos(declination) * Math.cos(longitude), Math.cos(declination) * Math.sin(longitude), Math.sin(declination)];
}

/** The next sunrise or sunset at a place, such as "sunset in 3 h 12 m". */
export function nextSun(sun: Vector, lat: number, lon: number): string {
  const tilt = Math.asin(sun[2]);
  // The sun counts as set once its upper edge, bent up by the air, drops out of sight.
  const reach = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * sun[2]) / (Math.cos(lat * RAD) * Math.cos(tilt));
  if (reach <= -1) return 'midnight sun';
  if (reach >= 1) return 'polar night';
  const half = Math.acos(reach) / RAD;
  /** Degrees past local noon, from 0 to 360. */
  const past = (lon - Math.atan2(sun[1], sun[0]) / RAD + 720) % 360;
  const day = past < half || past > 360 - half;
  const minutes = Math.round((((day ? half : 360 - half) - past + 360) % 360) * 4);
  const hours = Math.floor(minutes / 60);
  return `${day ? 'sunset' : 'sunrise'} in ${hours ? `${hours} h ` : ''}${minutes % 60} m`;
}
