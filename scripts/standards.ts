/**
 * npm run standards check [file]   Check a standards file. Defaults to the published one.
 * npm run standards use <file>     Check a new file, list what it changes, and publish it as current.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkStandards, compareStandards, formatStandards } from '../src/standards/check';
import type { StandardsFile } from '../src/standards/standards';

const CURRENT = fileURLToPath(new URL('../src/standards/current.json', import.meta.url));
const [command, path = CURRENT] = process.argv.slice(2);

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

function read(from: string): unknown {
  try {
    return JSON.parse(readFileSync(from, 'utf8'));
  } catch (error) {
    stop(`Could not read ${from}: ${(error as Error).message}`);
  }
}

if (command !== 'check' && !(command === 'use' && process.argv[3])) stop('Use one of:\n  npm run standards check [file]\n  npm run standards use <file>');

const file = read(path);
const problems = checkStandards(file);
if (problems.length) stop(`${path} has ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n${problems.map(problem => `  - ${problem}`).join('\n')}`);

const next = file as StandardsFile;
if (command === 'check') console.log(`Standards file is sound: ${next.name}, ${next.effectiveDate}.`);
else {
  const changes = compareStandards(read(CURRENT) as StandardsFile, next);
  writeFileSync(CURRENT, formatStandards(next));
  console.log(changes.length ? `Published ${next.name}, ${next.effectiveDate}. Compare these changes with the chart:\n${changes.map(change => `  - ${change}`).join('\n')}` : 'That file matches the published standards.');
}
