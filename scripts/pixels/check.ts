// @ts-nocheck: a Node script, not app code
// Checks every Picture Puzzle: shape, colors, and whether logic alone solves it.
// Run: node --experimental-strip-types scripts/pixels/check.ts [preview.json]
import { PICTURES_5, PICTURES_7, PICTURES_10, PIXEL_COLORS, solutionOf } from '../../src/lib/pixelPictures.ts';
import { cluesOf, solveByLogic, isSolvedGrid } from '../../src/lib/nonogram.ts';
import * as fs from 'fs';

let bad = 0;
const out: unknown[] = [];
for (const [size, set] of [[5, PICTURES_5], [7, PICTURES_7], [10, PICTURES_10]] as const) {
  for (const p of set) {
    const problems: string[] = [];
    if (p.rows.length !== size) problems.push(`${p.rows.length} rows`);
    p.rows.forEach((r, i) => {
      if (r.length !== size) problems.push(`row ${i} is ${r.length} long`);
      for (const ch of r) if (ch !== '.' && !PIXEL_COLORS[ch]) problems.push(`unknown color ${ch}`);
    });
    const sol = solutionOf(p);
    const { rows, cols } = cluesOf(sol);
    const g = solveByLogic(rows, cols);
    const solved = isSolvedGrid(g) && g.every((row, r) => row.every((c, k) => (c === 1) === sol[r][k]));
    const unknown = g.flat().filter((c) => c === 0).length;
    if (problems.length) bad++;
    console.log(`${solved ? 'OK  ' : 'GUESS'} ${size}x${size} ${p.id.padEnd(12)} ${problems.join(', ')}${solved ? '' : ` (${unknown} squares need a guess)`}`);
    out.push({ id: p.id, size, rows: p.rows, solved });
  }
}
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ colors: PIXEL_COLORS, pics: out }));
process.exit(bad ? 1 : 0);
