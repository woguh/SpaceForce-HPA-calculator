import assert from 'node:assert/strict';
import test from 'node:test';
import { nextSun, sunDirection } from '../src/sky/orbits';

/** Minutes until the next sunrise or sunset, and which of the two it is. */
function ahead(date: string, lat: number, lon: number): [string, number] {
  const text = nextSun(sunDirection(new Date(date)), lat, lon);
  const [, kind, hours, minutes] = /^(\w+) in (?:(\d+) h )?(\d+) m$/.exec(text)!;
  return [kind, Number(hours ?? 0) * 60 + Number(minutes)];
}
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) <= 5, `${actual} is not within 5 minutes of ${expected}`);

test('an equinox day on the equator is about twelve hours long', () => {
  // Solar noon on March 20 at longitude 0 falls about 7 minutes after 12:00 UTC.
  const [kind, minutes] = ahead('2026-03-20T12:07:00Z', 0, 0);
  assert.equal(kind, 'sunset');
  near(minutes, 363);
  assert.equal(ahead('2026-03-20T20:00:00Z', 0, 0)[0], 'sunrise');
});

test('sunset and sunrise at Peterson in late December', () => {
  // About 16:42 and 07:16 local time, which is seven hours behind UTC.
  const [evening, untilSunset] = ahead('2026-12-25T18:00:00Z', 38.82, -104.7);
  assert.equal(evening, 'sunset');
  near(untilSunset, 342);
  const [morning, untilSunrise] = ahead('2026-12-26T06:00:00Z', 38.82, -104.7);
  assert.equal(morning, 'sunrise');
  near(untilSunrise, 496);
});

test('far northern bases have days without a sunrise or sunset', () => {
  assert.equal(nextSun(sunDirection(new Date('2026-12-21T12:00:00Z')), 76.5, -68.7), 'polar night');
  assert.equal(nextSun(sunDirection(new Date('2026-06-21T12:00:00Z')), 76.5, -68.7), 'midnight sun');
});
