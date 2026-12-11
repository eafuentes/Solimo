/**
 * Just enough SVG path geometry for finger painting: flatten a region's path
 * into polygons, ask which region a point is on, and sample each region so
 * we can tell how much of it has been painted.
 */
import type { Picture } from './pictures';

type Pt = [number, number];

const TOKENS = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/g;

/** Flatten a path into one polygon per subpath (curves become short lines) */
export function flattenPath(d: string): Pt[][] {
  const toks: Array<string | number> = [];
  for (const m of d.matchAll(TOKENS)) toks.push(m[1] ?? parseFloat(m[2]));
  const polys: Pt[][] = [];
  let cur: Pt[] = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let cmd = '';
  let lastCtrl: Pt | null = null;
  let lastCmd = '';
  let i = 0;
  const num = () => toks[i++] as number;
  const push = (p: Pt) => cur.push(p);
  const close = () => {
    if (cur.length > 2) polys.push(cur);
    cur = [];
  };
  const bezier = (pts: Pt[], steps = 12) => {
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      let layer = pts;
      while (layer.length > 1) {
        const next: Pt[] = [];
        for (let j = 0; j < layer.length - 1; j++) {
          next.push([layer[j][0] + (layer[j + 1][0] - layer[j][0]) * t, layer[j][1] + (layer[j + 1][1] - layer[j][1]) * t]);
        }
        layer = next;
      }
      push(layer[0]);
    }
  };
  const arc = (rx: number, ry: number, rot: number, large: number, sweep: number, x2: number, y2: number) => {
    const x1 = x;
    const y1 = y;
    if (rx === 0 || ry === 0) return push([x2, y2]);
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    const phi = (rot * Math.PI) / 180;
    const cos = Math.cos(phi);
    const sin = Math.sin(phi);
    const dx = (x1 - x2) / 2;
    const dy = (y1 - y2) / 2;
    const x1p = cos * dx + sin * dy;
    const y1p = -sin * dx + cos * dy;
    const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lambda > 1) {
      rx *= Math.sqrt(lambda);
      ry *= Math.sqrt(lambda);
    }
    const num2 = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    let coef = Math.sqrt(Math.max(0, num2 / den));
    if (large === sweep) coef = -coef;
    const cxp = (coef * rx * y1p) / ry;
    const cyp = (-coef * ry * x1p) / rx;
    const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
    const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
    const ang = (ux: number, uy: number, vx: number, vy: number) => {
      const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      return a;
    };
    const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!sweep && dt > 0) dt -= 2 * Math.PI;
    if (sweep && dt < 0) dt += 2 * Math.PI;
    const steps = Math.max(8, Math.ceil(Math.abs(dt) / (Math.PI / 16)));
    for (let k = 1; k <= steps; k++) {
      const t = t1 + (dt * k) / steps;
      const ex = rx * Math.cos(t);
      const ey = ry * Math.sin(t);
      push([cos * ex - sin * ey + cx, sin * ex + cos * ey + cy]);
    }
  };

  while (i < toks.length) {
    if (typeof toks[i] === 'string') cmd = toks[i++] as string;
    else if (cmd === 'M') cmd = 'L';
    else if (cmd === 'm') cmd = 'l';
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    let ctrl: Pt | null = null;
    switch (cmd.toUpperCase()) {
      case 'M':
        close();
        x = ox + num();
        y = oy + num();
        sx = x;
        sy = y;
        push([x, y]);
        break;
      case 'L':
        x = ox + num();
        y = oy + num();
        push([x, y]);
        break;
      case 'H':
        x = ox + num();
        push([x, y]);
        break;
      case 'V':
        y = oy + num();
        push([x, y]);
        break;
      case 'C': {
        const c1: Pt = [ox + num(), oy + num()];
        const c2: Pt = [ox + num(), oy + num()];
        const e: Pt = [ox + num(), oy + num()];
        bezier([[x, y], c1, c2, e]);
        ctrl = c2;
        [x, y] = e;
        break;
      }
      case 'S': {
        const c1: Pt = lastCtrl && 'CcSs'.includes(lastCmd) ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]] : [x, y];
        const c2: Pt = [ox + num(), oy + num()];
        const e: Pt = [ox + num(), oy + num()];
        bezier([[x, y], c1, c2, e]);
        ctrl = c2;
        [x, y] = e;
        break;
      }
      case 'Q': {
        const c: Pt = [ox + num(), oy + num()];
        const e: Pt = [ox + num(), oy + num()];
        bezier([[x, y], c, e]);
        ctrl = c;
        [x, y] = e;
        break;
      }
      case 'T': {
        const c: Pt = lastCtrl && 'QqTt'.includes(lastCmd) ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]] : [x, y];
        const e: Pt = [ox + num(), oy + num()];
        bezier([[x, y], c, e]);
        ctrl = c;
        [x, y] = e;
        break;
      }
      case 'A': {
        const rx = num();
        const ry = num();
        const rot = num();
        const large = num();
        const sweep = num();
        const ex = ox + num();
        const ey = oy + num();
        arc(rx, ry, rot, large, sweep, ex, ey);
        x = ex;
        y = ey;
        break;
      }
      case 'Z':
        x = sx;
        y = sy;
        close();
        break;
      default:
        i++; // unknown: skip
    }
    lastCtrl = ctrl;
    lastCmd = cmd;
  }
  close();
  return polys;
}

function inPolygon(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** A region is drawn piece by piece, so a point is in it when it's in any piece */
function inPieces(p: Pt, pieces: Pt[][]): boolean {
  return pieces.some((poly) => inPolygon(p, poly));
}

export interface PaintMap {
  /** Which region is on top at a point (picture coordinates), or null */
  regionAt: (x: number, y: number) => string | null;
  /** Grid samples that show each region (where it is on top) */
  samples: Record<string, Pt[]>;
}

const STEP = 4;
const cache = new Map<string, PaintMap>();

/** Hit testing and coverage samples for a picture (built once, then cached) */
export function paintMapFor(picture: Picture): PaintMap {
  let m = cache.get(picture.id);
  if (m) return m;
  const shapes = picture.regions.map((r) => ({ id: r.id, pieces: flattenPath(r.d) }));
  // Later regions are drawn on top: look from the top down
  const regionAt = (x: number, y: number) => {
    for (let k = shapes.length - 1; k >= 0; k--) if (inPieces([x, y], shapes[k].pieces)) return shapes[k].id;
    return null;
  };
  const samples: Record<string, Pt[]> = Object.fromEntries(shapes.map((s) => [s.id, [] as Pt[]]));
  for (let y = STEP / 2; y < 240; y += STEP) {
    for (let x = STEP / 2; x < 300; x += STEP) {
      const id = regionAt(x, y);
      if (id) samples[id].push([x, y]);
    }
  }
  // A tiny region might fall between grid points: give it its center
  picture.regions.forEach((r) => {
    if (samples[r.id].length === 0) samples[r.id].push(r.c);
  });
  m = { regionAt, samples };
  cache.set(picture.id, m);
  return m;
}
