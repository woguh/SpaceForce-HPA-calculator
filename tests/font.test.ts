import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';

test('the font has every character the site shows', () => {
  // The same list as in src/font/README.md. The sky draws with system fonts.
  const missing = /[^\n\r\x20-\x7e\xa0\u2013\u2014\u2018\u2019\u201c\u201d\u2026]/gu;
  const text = (path: string) => readFileSync(path, 'utf8').replace(/(?<!:)\/\/.*|\/\*[^]*?\*\//g, '');
  for (const path of ['index.html', 'src/standards/current.json', ...globSync('src/**/*.{ts,tsx,css}')]) assert.deepEqual([path, text(path).match(missing)], [path, null]);
});
