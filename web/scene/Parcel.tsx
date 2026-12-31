import type { ReactNode } from 'react';
import { all, d, iso, kit, line, n, path, U, type Pt } from './kit.tsx';

export interface ParcelLook {
  /** Stations passed: 0 a flat sheet, 1 open, 2 filled, 3 closed, 4 addressed, 5 finished. */
  stage: number;
  /** Nothing new is packed: the box was already on the server and only gets a new link. */
  linkOnly: boolean;
  latest: boolean;
  fail: boolean;
  target: string;
  prod: boolean;
  tone: string;
}
const P = iso(U, 0, 0), k = kit(P), a = 0.35, H = 0.58;
const flap = (p: Pt, q: Pt, dx: number, dy: number, dz: number, c: string) => path(d([p, q, [q[0] + (dx - dy) * U * 0.866, q[1] + (dx + dy) * U * 0.5 - dz * U], [p[0] + (dx - dy) * U * 0.866, p[1] + (dx + dy) * U * 0.5 - dz * U]]), c);
const A = P(-a, -a, H), B = P(a, -a, H), C = P(a, a, H), D = P(-a, a, H), side = P(a, 0, 0.17);
const FLAT = all(k.box(-0.42, -0.36, 0, 0.84, 0.72, 0.06, 'kraft'), line([P(-0.42, 0, 0.06), P(0.42, 0, 0.06)], '#977753'));
const INSIDE = all(path(d([A, B, C, D]), '#5E4936'), path(d([A, B, P(a, -a, H - 0.2), P(0, 0, H - 0.05)]), '#7A6047'), flap(A, B, 0, -0.2, 0.2, '#B08E67'), flap(D, A, -0.2, 0, 0.2, '#BD9B73'));
const GOODS = all(k.cube(-0.14, -0.14, H - 0.12, 0.26, 'pine'), k.cube(0.16, -0.12, H - 0.16, 0.24, 'sage'), k.cube(-0.12, 0.16, H - 0.18, 0.24, 'sage'), k.cube(0.15, 0.16, H - 0.14, 0.24, 'pine'));
const WALLS = all(path(d([P(-a, a, 0), P(a, a, 0), C, D]), '#B08E67'), path(d([P(a, -a, 0), P(a, a, 0), C, B]), '#977753'));
const FLAPS = all(flap(D, C, 0, 0.2, 0.1, '#D8BA94'), flap(C, B, 0.2, 0, 0.1, '#CBAA82'));
const LID = all(path(d([A, B, C, D]), '#CBAA82'), k.flat(-a, -0.055, 2 * a, 0.11, H, '#E8DAC0'), k.wx(-0.055, H - 0.17, 0.11, 0.17, a, '#D3C2A4'));
const SEAL = all(...([[0.17, 0, '#8C7242'], [0.17, 0.02, '#CDAE74'], [0.11, 0.02, '#A98C55'], [0.085, 0.02, '#D9BF8C']] as const).map(([r, z, c]) => { const o = P(0.02, 0, H + z); return <ellipse cx={n(o[0])} cy={n(o[1])} rx={n(r * U * 1.2247)} ry={n(r * U * 0.7071)} fill={c} />; }));
const FAIL = all(k.wy(-a, 0.17, 2 * a, 0.2, a, '#96382C'), k.wx(-a, 0.17, 2 * a, 0.2, a, '#7E2D23'), k.wy(-0.02, 0.235, 0.045, 0.11, a, '#FFFFFF'), k.wy(-0.02, 0.195, 0.045, 0.025, a, '#FFFFFF'));

export const Parcel = ({ b }: { b: ParcelLook }) => {
  const s = b.stage, old = b.linkOnly, ink = b.prod ? '#CDAE74' : '#2B3034', lab = (x: number, z: number, dx: number, dz: number, f: string) => k.wy(x, z, dx, dz, a, f), when = (v: boolean, what: ReactNode) => (v ? what : null);
  return (
    <>
      {when(!old && s === 0, FLAT)}
      {when(!old && s > 0 && s < 3, INSIDE)}
      {when(!old && s === 2, GOODS)}
      {when(old || s > 0, WALLS)}
      {when(!old && s > 0 && s < 3, FLAPS)}
      {when(old || s > 2, LID)}
      {when(!old && s > 4, all(lab(-0.26, 0.12, 0.46, 0.3, b.prod ? '#2B3034' : '#FAFAF7'), lab(-0.225, 0.16, 0.16, 0.22, '#FAFAF7'), lab(-0.21, 0.175, 0.13, 0.19, b.tone), ...[0, 0.045, 0.11, 0.15, 0.2].map((o, i) => lab(-0.02 + o, 0.165, i % 2 ? 0.03 : 0.018, 0.21, ink))))}
      {when((old || s > 3) && !!b.target, <text transform={`matrix(.866 -.5 0 1 ${n(side[0])} ${n(side[1])})`} textAnchor="middle" fontSize="10" fontWeight="600" fill="#2B211A">{b.target.slice(0, 7)}</text>)}
      {when(b.latest && s > 4, SEAL)}
      {when(b.fail, FAIL)}
    </>
  );
};
