/**
 * Picture puzzles (nonograms): a grid hides a picture. The numbers beside
 * each row and above each column say how many squares in a row are filled
 * there, in order ("3 1" = three filled, a gap, then one).
 *
 * This file is the logic only: clues, and a line solver that works a puzzle
 * out the way a person does, one row or column at a time. It is used to
 * check every puzzle can be solved by thinking alone (no guessing), and for
 * the hint, which points at a square the child could have worked out next.
 */

/** A cell as the solver sees it: not known yet, filled, or known empty */
export type Cell = 0 | 1 | 2;
export const UNKNOWN: Cell = 0;
export const FILLED: Cell = 1;
export const EMPTY: Cell = 2;

/** Runs of filled squares in a line; [0] for an empty line */
export function lineClue(line: boolean[]): number[] {
  const runs: number[] = [];
  let run = 0;
  for (const f of line) {
    if (f) run++;
    else if (run) {
      runs.push(run);
      run = 0;
    }
  }
  if (run) runs.push(run);
  return runs.length ? runs : [0];
}

export function cluesOf(solution: boolean[][]): { rows: number[][]; cols: number[][] } {
  const n = solution.length;
  const m = solution[0].length;
  return {
    rows: solution.map(lineClue),
    cols: Array.from({ length: m }, (_, c) => lineClue(Array.from({ length: n }, (_, r) => solution[r][c]))),
  };
}

/**
 * Everything that is certain about one line, given its clue and what is
 * known: tries every way the runs can sit, keeps the ones that fit, and
 * returns the squares that are the same in all of them. null when nothing fits.
 */
export function solveLine(clue: number[], known: Cell[]): Cell[] | null {
  const len = known.length;
  const runs = clue.length === 1 && clue[0] === 0 ? [] : clue;
  let canFill: boolean[] | null = null;
  let canEmpty: boolean[] | null = null;
  let fits = 0;
  const cur: boolean[] = new Array(len).fill(false);

  const place = (ri: number, from: number) => {
    if (ri === runs.length) {
      for (let i = from; i < len; i++) if (known[i] === FILLED) return;
      fits++;
      if (!canFill) {
        canFill = new Array(len).fill(false);
        canEmpty = new Array(len).fill(false);
      }
      for (let i = 0; i < len; i++) {
        const f = cur[i] && i < len;
        if (f) canFill![i] = true;
        else canEmpty![i] = true;
      }
      return;
    }
    const run = runs[ri];
    const rest = runs.slice(ri + 1).reduce((a, b) => a + b + 1, 0);
    for (let start = from; start + run + rest <= len; start++) {
      // Squares skipped before this run must be able to be empty
      if (start > from && known[start - 1] === FILLED) break;
      let ok = true;
      for (let i = start; i < start + run; i++) if (known[i] === EMPTY) ok = false;
      if (!ok) continue;
      if (start + run < len && known[start + run] === FILLED) continue;
      for (let i = start; i < start + run; i++) cur[i] = true;
      place(ri + 1, start + run + 1);
      for (let i = start; i < start + run; i++) cur[i] = false;
    }
  };
  // The squares between runs are empty in `cur` already; place() checks them
  place(0, 0);
  if (!fits || !canFill || !canEmpty) return null;
  const f = canFill as boolean[];
  const e = canEmpty as boolean[];
  return known.map((k, i) => (k !== UNKNOWN ? k : f[i] && !e[i] ? FILLED : e[i] && !f[i] ? EMPTY : UNKNOWN));
}

/**
 * Works the puzzle out line by line from what is known. Returns the grid as
 * far as logic gets (fully solved when nothing is UNKNOWN).
 */
export function solveByLogic(rows: number[][], cols: number[][], start?: Cell[][]): Cell[][] {
  const n = rows.length;
  const m = cols.length;
  const g: Cell[][] = start ? start.map((r) => [...r]) : Array.from({ length: n }, () => new Array<Cell>(m).fill(UNKNOWN));
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < n; r++) {
      const out = solveLine(rows[r], g[r]);
      if (!out) return g;
      for (let c = 0; c < m; c++)
        if (out[c] !== g[r][c]) {
          g[r][c] = out[c];
          changed = true;
        }
    }
    for (let c = 0; c < m; c++) {
      const col = g.map((row) => row[c]);
      const out = solveLine(cols[c], col);
      if (!out) return g;
      for (let r = 0; r < n; r++)
        if (out[r] !== g[r][c]) {
          g[r][c] = out[r];
          changed = true;
        }
    }
  }
  return g;
}

export const isSolvedGrid = (g: Cell[][]) => g.every((row) => row.every((c) => c !== UNKNOWN));

/**
 * A hint: a filled square the child could work out next from what they have
 * (the first line that gives one away), or any unfilled one if logic alone
 * doesn't reach it. `filled` and `crossed` are what is on the board.
 */
export function hintCell(
  solution: boolean[][],
  filled: boolean[][],
  crossed: boolean[][]
): { r: number; c: number; line?: { kind: 'row' | 'col'; index: number } } | null {
  const { rows, cols } = cluesOf(solution);
  const n = solution.length;
  const m = solution[0].length;
  const known: Cell[][] = filled.map((row, r) => row.map((f, c) => (f ? FILLED : crossed[r][c] ? EMPTY : UNKNOWN)));
  for (let r = 0; r < n; r++) {
    const out = solveLine(rows[r], known[r]);
    const c = out ? out.findIndex((x, i) => x === FILLED && known[r][i] !== FILLED) : -1;
    if (c >= 0 && solution[r][c]) return { r, c, line: { kind: 'row', index: r } };
  }
  for (let c = 0; c < m; c++) {
    const out = solveLine(cols[c], known.map((row) => row[c]));
    const r = out ? out.findIndex((x, i) => x === FILLED && known[i][c] !== FILLED) : -1;
    if (r >= 0 && solution[r][c]) return { r, c, line: { kind: 'col', index: c } };
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) if (solution[r][c] && !filled[r][c]) return { r, c };
  return null;
}
