// Bundle inventory.ts for node (app modules real, every package stubbed) and run it.
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';

import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.join(HERE, '.out.cjs');
const EXPORTS = {
  'NumbersGame.tsx': ['buildNumbersQuestions'],
  'PatternsGame.tsx': ['buildPatternQuestions', 'spokenPattern'],
  'LogicGame.tsx': ['QUESTIONS'],
  'SortingGame.tsx': ['QUESTIONS'],
  'ShapesGame.tsx': ['QUESTIONS'],
  'ColoringGame.tsx': ['promptFor'],
};
const resolveTs = (p) => {
  for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) if (fs.existsSync(p + ext) && fs.statSync(p + ext).isFile()) return p + ext;
  return null;
};

await esbuild.build({
  entryPoints: [path.join(HERE, 'inventory.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: OUT,
  jsx: 'automatic',
  logLevel: 'warning',
  define: { __DEV__: 'false' },
  loader: { '.png': 'empty', '.wav': 'empty', '.jpg': 'empty', '.mp3': 'empty', '.ttf': 'empty', '.m4a': 'empty' },
  plugins: [{
    name: 'inv',
    setup(b) {
      b.onResolve({ filter: /.*/ }, (a) => {
        if (a.path === 'fs') return { path: 'fs', external: true };
        let p = null;
        if (a.path.startsWith('@/')) p = resolveTs(path.join(ROOT, 'src', a.path.slice(2)));
        else if (a.path.startsWith('.')) p = resolveTs(path.resolve(a.resolveDir, a.path));
        else if (a.kind === 'entry-point') return { path: a.path };
        if (p && /\.(png|wav|jpg|mp3|ttf|m4a)$/.test(p)) return { path: p, namespace: 'stub' };
        if (p) return { path: p };
        return { path: a.path, namespace: 'stub' };
      });
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
        contents: `
          const h = { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === '__esModule' ? false : k === 'then' ? undefined : P,
            apply: () => P, construct: () => P, getPrototypeOf: () => O };
          const O = new Proxy({}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : P });
          const P = new Proxy(function () {}, h);
          module.exports = P;`,
        loader: 'js',
      }));
      b.onLoad({ filter: /\.tsx?$/ }, (a) => {
        let src = fs.readFileSync(a.path, 'utf8');
        const names = EXPORTS[path.basename(a.path)];
        if (names) src += `\nexport const __inv = { ${names.join(', ')} };\n`;
        return { contents: src, loader: a.path.endsWith('x') ? 'tsx' : 'ts' };
      });
    },
  }],
});

execFileSync('node', [OUT, path.join(HERE, 'lines.json')], { stdio: 'inherit' });
fs.rmSync(OUT);
