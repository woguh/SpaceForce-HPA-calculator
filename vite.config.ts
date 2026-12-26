import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { pack, unpack } from './src/standards/pack';
import { toNumber } from './src/standards/standards';

/** Ships the scoresheets packed. The dev server and the tests read current.json as it is written. */
const packStandards: Plugin = {
  name: 'pack-standards',
  apply: 'build',
  enforce: 'pre',
  resolveId: id => id === './current.json' ? '\0current-standards' : null,
  load(id) {
    if (id !== '\0current-standards') return null;
    const { scores, ...rest } = JSON.parse(readFileSync(new URL('./src/standards/current.json', import.meta.url), 'utf8'));
    const packed = JSON.stringify(pack(scores));
    const same = JSON.stringify(unpack(JSON.parse(packed))) === JSON.stringify(scores, (_, value) => typeof value === 'string' ? toNumber(value) : value);
    // A chart that does not come back exactly, such as one with hundredths of a point, is sent as written.
    if (!same) return `export default ${JSON.stringify({ ...rest, scores })};`;
    return `import { unpack } from '/src/standards/pack'; export default { ...${JSON.stringify(rest)}, scores: unpack(${packed}) };`;
  },
};

export default defineConfig({
  plugins: [packStandards],
  // Nothing is preloaded as a module, so the stand-in for browsers without that is left out.
  build: { target: 'es2023', modulePreload: { polyfill: false } },
  // Set DISABLE_HMR=true to stop the page reloading while files are being edited by a tool.
  server: process.env.DISABLE_HMR === 'true' ? { hmr: false, watch: null } : {},
});
