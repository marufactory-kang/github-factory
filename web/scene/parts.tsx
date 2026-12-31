// What the factory is built from: its colours, and the shapes used in more than one place.
import type { ReactNode } from 'react';
import { all, d, iso, kit, line, n, path, seg, U, type Kit, type Pt } from './kit.tsx';

export type Tone = readonly [top: string, left: string, right: string];
export const WHITE: Tone = ['#F5F6F6', '#DDE1E4', '#BEC6CD'], NAVY: Tone = ['#6C8EB3', '#607FA4', '#58718F'], DEEP: Tone = ['#4E6C91', '#466286', '#405A7C'], BLUE: Tone = ['#7BA5D2', '#6991BD', '#5E7FA6'];
export const YELLOW: Tone = ['#F8D47D', '#EBC16B', '#D3AC5F'], DARK: Tone = ['#5C6775', '#4A5563', '#3F4957'], STEEL: Tone = ['#D3D9DE', '#AEB7BF', '#8E99A3'], KRAFT: Tone = ['#DDB17C', '#C19260', '#A2774A'], WOOD: Tone = ['#D2A163', '#B78548', '#966A37'];
/** Safety yellow for lines on the floor, the navy of screens and mats, and the near-black of rollers. */
export const MARK = '#F3CA70', SCREEN = '#435F85', PIT = '#2B333E';

export const range = (count: number) => Array.from({ length: count }, (_, i) => i);
export const segs = (list: [Pt, Pt][], stroke: string, w: number) => <path d={list.map(([a, b]) => seg(a, b)).join('')} stroke={stroke} strokeWidth={w} fill="none" strokeLinecap="round" />;

/** A box with light on its edges and a soft fall-off down its sides. The fall-off is defined with the floor (see Shades). */
export const block = (k: Kit) => (x: number, y: number, z: number, dx: number, dy: number, dz: number, m: Tone, glow = 0.55) => {
  const X = x + dx, Y = y + dy, Z = z + dz, { P } = k;
  return all(k.box(x, y, z, dx, dy, dz, m), k.wy(x, z, dx, dz, Y, 'url(#fall)'), k.wx(y, z, dy, dz, X, 'url(#fall)'), line([P(x, Y, Z), P(X, Y, Z), P(X, y, Z)], '#FFFFFF', 1, { opacity: glow, strokeLinejoin: 'round' }), line([P(X, Y, z), P(X, Y, Z)], '#FFFFFF', 0.8, { opacity: glow * 0.5 }));
};
export const Shades = () => (
  <defs>
    <filter id="near" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="4" /></filter><filter id="far" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="17" /></filter>
    <linearGradient id="fall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".14" /><stop offset=".45" stopColor="#1D2939" stopOpacity="0" /><stop offset="1" stopColor="#1D2939" stopOpacity=".2" /></linearGradient>
    <linearGradient id="steel"><stop offset="0" stopColor="#A5AFB8" /><stop offset=".3" stopColor="#EDF0F2" /><stop offset=".65" stopColor="#B9C2CA" /><stop offset="1" stopColor="#7F8B97" /></linearGradient>
    <linearGradient id="yellow"><stop offset="0" stopColor="#E3BA65" /><stop offset=".35" stopColor="#FADA8A" /><stop offset="1" stopColor="#CBA55B" /></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#BFD8EE" stopOpacity=".3" /><stop offset="1" stopColor="#91B5DA" stopOpacity=".12" /></linearGradient>
  </defs>
);

export const P = iso(U, 472, 201), K = kit(P), blk = block(K);
const { box, flat, wy, wx } = K;

/** Upright round things: chimneys, posts, lamps. */
export const drum = (x: number, y: number, z: number, r: number, h: number, side: string, top: string, hole = '') => {
  const [a, b] = P(x, y, z), [, t] = P(x, y, z + h), rx = r * U * 1.2247, ry = r * U * 0.7071;
  return all(<path d={`M${n(a - rx)} ${n(t)}V${n(b)}A${n(rx)} ${n(ry)} 0 0 0 ${n(a + rx)} ${n(b)}V${n(t)}z`} fill={side} />, <ellipse cx={n(a)} cy={n(t)} rx={n(rx)} ry={n(ry)} fill={top} />, hole ? <ellipse cx={n(a)} cy={n(t)} rx={n(rx * 0.68)} ry={n(ry * 0.68)} fill={hole} /> : null);
};
export const vents = (x: number, z: number, dx: number, rows: number, y: number) => segs(range(rows).map((i) => [P(x, y, z + i * 0.06), P(x + dx, y, z + i * 0.06)]), '#7F8B97', 1.6);
export const fan = (x: number, y: number, z: number, s: number) => {
  const [a, b] = P(x + s / 2, y + s / 2, z), ring = (r: number, fill: string) => <ellipse cx={n(a)} cy={n(b)} rx={n(s * U * r)} ry={n(s * U * r * 0.577)} fill={fill} />;
  return all(flat(x, y, s, s, z, PIT), ring(0.5, '#48535F'), ring(0.2, '#1F262F'));
};
export const lights = (x: number, z: number, y: number, colours: string[]) => all(...colours.map((c, i) => wy(x + i * 0.1, z, 0.055, 0.055, y, c)));

/** Yellow safety rail: posts, a top rail and one in the middle. */
const bar = (pts: Pt[], w = 4.4) => all(line(pts, '#CBA55B', w, { strokeLinejoin: 'round', strokeLinecap: 'round' }), line(pts.map(([a, b]) => [a, b - 0.7] as Pt), '#F9D884', w - 1.8, { strokeLinejoin: 'round', strokeLinecap: 'round' }));
export const rail = (pts: [number, number][], z: number) => {
  const h = 0.62, at = (v: number) => pts.map(([x, y]) => P(x, y, z + v));
  const posts = pts.flatMap(([x, y], i): [number, number][] => { const q = pts[i + 1]; if (!q) return [[x, y]]; const k = Math.max(1, Math.round(Math.hypot(q[0] - x, q[1] - y) / 0.95)); return range(k).map((j) => [x + ((q[0] - x) * j) / k, y + ((q[1] - y) * j) / k]); }).map(([x, y]): [Pt, Pt] => [P(x, y, z), P(x, y, z + h)]);
  return all(segs(posts, '#CBA55B', 3.4), segs(posts, '#F4CE73', 2), line(at(h * 0.52), '#D8B263', 2.6, { strokeLinejoin: 'round' }), bar(at(h)));
};
/** The rail down a flight of steps at x. */
export const slope = (x: number) => bar([P(x, 3.86, 1.07), P(x, 4.66, 0.68), P(x, 4.66, 0)]);

// ---------- robot arms
type Spot = [number, number, number];
const limb = (a: Pt, b: Pt, w: number) => all(line([a, b], '#C6A059', w + 1.6, { strokeLinecap: 'round' }), line([a, b], '#F3C96E', w, { strokeLinecap: 'round' }), line([[a[0] - w * 0.18, a[1] - w * 0.2], [b[0] - w * 0.18, b[1] - w * 0.2]], '#FCDF97', w * 0.32, { strokeLinecap: 'round' }));
const joint = (p: Pt, r: number) => all(<circle cx={n(p[0])} cy={n(p[1])} r={r} fill={PIT} />, <circle cx={n(p[0])} cy={n(p[1])} r={r * 0.5} fill="#8B97A3" />);
/** Stands at (x, y) and reaches over to the wrist; the forearm dips about the elbow while it works. */
export const Arm = ({ x, y, elbow, wrist, tip, on, tool }: { x: number; y: number; elbow: Spot; wrist: Spot; tip: number; on: boolean; tool: (t: Pt) => ReactNode }) => {
  const s = P(x, y, 0.42), e = P(...elbow), w = P(...wrist), t = P(wrist[0], wrist[1], tip);
  return all(drum(x, y, 0, 0.27, 0.1, PIT, '#49535F'), drum(x, y, 0.1, 0.19, 0.2, 'url(#yellow)', '#F8D47D'), limb(s, e, 10), joint(s, 5.4),
    <g className={w[0] < e[0] ? 'dip' : 'dip right'} style={{ transformOrigin: `${n(e[0])}px ${n(e[1])}px`, animationName: on ? undefined : 'none' }}>{all(limb(e, w, 7.6), line([w, t], '#4A5563', 4.4), joint(w, 3.4), tool(t))}</g>, joint(e, 4.6));
};

// ---------- goods and wood
export const carton = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => all(blk(x, y, z, dx, dy, dz, KRAFT, 0.35), flat(x, y + dy / 2 - 0.035, dx, 0.07, z + dz, '#EBD0A4'), wx(y + dy / 2 - 0.035, z + dz * 0.6, 0.07, dz * 0.4, x + dx, '#D3B283'));
export const pallet = (x: number, y: number, dx: number, dy: number, z = 0, boards = 5) => all(...[0, dx / 2 - 0.05, dx - 0.1].map((o) => box(x + o, y, z, 0.1, dy, 0.07, WOOD)), ...range(boards).map((i) => box(x, y + (i * (dy - 0.14)) / (boards - 1), z + 0.07, dx, 0.14, 0.06, WOOD)));
export const crate = (x: number, y: number, s: number, m: Tone) => {
  const b = 0.09, X = x + s, Y = y + s;
  return all(blk(x, y, 0, s, s, s, m, 0.3), ...[0, s - b].flatMap((o) => [wy(x, o, s, b, Y, m[0]), wy(x + o, 0, b, s, Y, m[0]), wx(y, o, s, b, X, m[1]), wx(y + o, 0, b, s, X, m[1])]), line([P(x + b, Y, b), P(X - b, Y, s - b)], m[0], 4), line([P(X, y + b, b), P(X, Y - b, s - b)], m[1], 4));
};

// ---------- words, on a wall or on the floor
export const text = (at: Pt, plane: 'wall' | 'floor', size: number, fill: string, s: string, weight = 600) => <text transform={`matrix(${plane === 'wall' ? '.866 .5 0 1' : '.866 .5 -.866 .5'} ${n(at[0])} ${n(at[1])})`} fontSize={size} fontWeight={weight} fill={fill}>{s}</text>;

// ---------- a machine the line runs through
const Y0 = 5.82, Y1 = 7.3, IN = 6.08, WIDE = 0.94, OUT = IN + WIDE, SH = 0.26, GATE = 1.48;
/** What stands behind the boxes: the inside, and the part of the way out that a box passes in front of. */
export const machineBack = (x0: number, x1: number) => all(
  wx(Y0, 0.4, Y1 - Y0, 1.2, x0, '#33485F'), wy(x0, 0.4, x1 - x0, 1.2, Y0, '#293B50'), flat(x0, Y0, x1 - x0, Y1 - Y0, 0.5, '#22303F'), flat(x0, IN + 0.06, x1 - x0, 0.82, 0.545, PIT),
  segs(range(Math.round((x1 - x0) / 0.15)).map((i) => [P(x0 + 0.08 + i * 0.15, IN + 0.08, 0.55), P(x0 + 0.08 + i * 0.15, OUT - 0.08, 0.55)]), '#59646F', 2.6),
  wx(Y0, 0.46, IN - Y0, 1.22, x1, WHITE[2]), wx(Y0, 0, Y1 - Y0, 0.46, x1, NAVY[2]), line([P(x1, IN, 0.46), P(x1, IN, GATE)], '#D8B263', 5), line([P(x1, IN, 0.46), P(x1, IN, GATE)], '#F6D078', 3),
);
/** What stands in front of them: the front with its window, the roof, and the frame of the way out. `inside` shows through the window. */
export const machineFront = (x0: number, x1: number, top: number, lamp: ReactNode, inside: ReactNode) => {
  const e = top - SH, w0 = x0 + 0.18, ww = x1 - x0 - 0.36, a = 0.62, h = 0.8, roof = [x0 + 0.14, Y0 + 0.36, x1 - x0 - 0.28, Y1 - Y0 - 0.72] as const, lip = [P(x1, OUT, 0.46), P(x1, OUT, GATE), P(x1, IN, GATE)];
  const head = d([P(x1, Y1, e), P(x1, Y1 - SH, top), P(x1, Y0 + SH, top), P(x1, Y0, e), P(x1, Y0, GATE), P(x1, Y1, GATE)]);
  return all(
    inside, path(K.wyD(w0, a, ww, h, Y1), 'url(#glass)'), path(d([P(w0 + 0.1, Y1, a), P(w0 + 0.28, Y1, a), P(w0 + 0.55, Y1, a + h), P(w0 + 0.37, Y1, a + h)]), '#FFFFFF', { opacity: 0.18 }),
    ...[WHITE[1], 'url(#fall)'].map((c) => path(K.wyD(x0, 0.46, x1 - x0, e - 0.46, Y1) + K.wyD(w0, a, ww, h, Y1), c, { fillRule: 'evenodd' })), <path d={K.wyD(w0 - 0.02, a - 0.02, ww + 0.04, h + 0.04, Y1)} fill="none" stroke="#9AA6B1" strokeWidth="2.4" />,
    wy(x0, 0, x1 - x0, 0.46, Y1, NAVY[1]), wy(x0, 0, x1 - x0, 0.46, Y1, 'url(#fall)'), line([P(x0, Y1, 0.46), P(x1, Y1, 0.46), P(x1, OUT, 0.46)], '#91B5DA', 1),
    path(d([P(x0, Y1, e), P(x1, Y1, e), P(x1, Y1 - SH, top), P(x0, Y1 - SH, top)]), '#EBEEF0'), flat(x0, Y0 + SH, x1 - x0, Y1 - Y0 - 2 * SH, top, WHITE[0]),
    path(head, WHITE[2]), wx(OUT, 0.46, Y1 - OUT, GATE - 0.46, x1, WHITE[2]), ...range(6).map((i) => wx(IN + 0.04 + i * 0.147, 1.34, 0.12, GATE - 1.34, x1 - 0.02, i % 2 ? '#4A6587' : '#4E6A8E')),
    line(lip, '#D8B263', 5), line(lip, '#F6D078', 3),
    line([P(x1, Y1, 0.46), P(x1, Y1, e), P(x1, Y1 - SH, top), P(x1, Y0 + SH, top), P(x1, Y0, e)], '#FFFFFF', 1.1, { opacity: 0.7, strokeLinejoin: 'round' }), line([P(x0, Y1, e), P(x1, Y1, e)], '#FFFFFF', 0.9, { opacity: 0.7 }), line([P(x0, Y1 - SH, top), P(x1, Y1 - SH, top)], '#FFFFFF', 0.9, { opacity: 0.7 }),
    flat(...roof, top, NAVY[0]), <path d={K.flD(...roof, top)} fill="none" stroke="#9ABADB" strokeWidth="1" />, lamp,
  );
};
export const MACHINE_FRONT = Y1;
