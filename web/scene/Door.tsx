// The way in: the front door, the sheet that hides the factory before signing in, and the desks people sit at.
import { memo } from 'react';
import { all, d, iso, kit, n, path, U, type Kit, type Pt } from './kit.tsx';
import { blk, block, BLUE, DARK, DEEP, K, MARK, NAVY, P, STEEL, WHITE, YELLOW } from './parts.tsx';
import { H as HIGH, W as WIDE } from '../engine/world.ts';

/** How far the floor runs toward the street. */
export const DEPTH = 10.4;
const X = 6.5, WD = 1.2, HT = 1.9;
const Svg = ({ children }: { children: React.ReactNode }) => <svg className="layer" width={WIDE} height={HIGH} viewBox={`0 0 ${WIDE} ${HIGH}`} aria-hidden="true">{children}</svg>;
/** The door and what lies in front of it. Kept as small pictures of their own, because while the view moves the browser draws anything larger than the window at a low resolution. */
const [AX, AY, AW, AH] = [90, 370, 370, 480];
const Near = ({ children }: { children: React.ReactNode }) => <svg className="layer near" style={{ left: AX, top: AY }} width={AW} height={AH} viewBox={`${AX} ${AY} ${AW} ${AH}`} aria-hidden="true">{children}</svg>;

/** Step and pavers from the door out to the street. */
export const Way = memo(({ K: k }: { K: Kit }) => all(k.box(X - 0.15, DEPTH, -0.3, WD + 0.3, 0.8, 0.15, STEEL), ...Array.from({ length: 5 }, (_, i) => k.box(X - 0.1, DEPTH + 0.95 + i * 0.68, -0.34, WD + 0.2, 0.58, 0.05, ['#CDD4D9', '#AEB7BF', '#9AA5AE']))));

// The veil has the sign-in panel's colour and the doorway cut out of it, so the real floor shows through the open door.
export const Veil = memo(({ light }: { light: boolean }) => {
  const Y = DEPTH, R = X + WD, { wy, wx, flat } = K, from = P(X + 0.6, Y, -0.15), to = P(X + 0.6, Y + 2.6, -0.26), s: Pt[] = [P(X - 0.5, Y - 0.1, -0.3), P(X - 0.5, Y + 1.1, -0.3), P(R + 0.55, Y + 1.1, -0.3), P(R + 0.75, Y + 0.5, -0.3), P(R + 0.75, Y - 0.5, -0.3)];
  return (
    <>
      <Svg>{path('M-1400 -900H2600V1900H-1400z' + d([P(X, Y, 0), P(R, Y, 0), P(R, Y, HT), P(X, Y, HT)]), '#F3F3F0', { fillRule: 'evenodd' })}</Svg>
      <Near>
        <defs>
          <filter id="veilsoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" /></filter>
          <linearGradient id="doorlight" gradientUnits="userSpaceOnUse" x1={n(from[0])} y1={n(from[1])} x2={n(to[0])} y2={n(to[1])}><stop offset="0" stopColor="#F4E6C0" stopOpacity=".75" /><stop offset="1" stopColor="#F4E6C0" stopOpacity="0" /></linearGradient>
        </defs>
        <g filter="url(#veilsoft)">{path(d(s), '#5E6C79', { opacity: 0.38 })}</g>
        {all(wy(X - 0.3, -0.3, WD + 0.6, 0.21, Y, DEEP[1]), wy(X - 0.3, -0.09, WD + 0.6, 0.09, Y, '#B1BAC1'), wx(Y - 0.42, -0.3, 0.42, 0.21, R + 0.3, DEEP[2]), wx(Y - 0.42, -0.09, 0.42, 0.09, R + 0.3, '#9AA5AE'), flat(X - 0.3, Y - 0.42, 0.3, 0.42, 0, '#E2E6E8'), flat(R, Y - 0.42, 0.3, 0.42, 0, '#E2E6E8'))}
        <Way K={K} />
        <path d={d([P(X, Y, -0.15), P(R, Y, -0.15), P(R + 0.12, Y + 2.6, -0.26), P(X - 0.35, Y + 2.6, -0.26)])} fill="url(#doorlight)" style={{ opacity: light ? 1 : 0, transition: 'opacity .7s' }} />
      </Near>
    </>
  );
});

// The leaf turns on its left edge and opens toward the street. It is a real 3D box under the same isometric view: -45deg is shut, -135deg is open.
const lw = WD * U, lh = HT * U, thick = 3, hinge = P(X, DEPTH + 0.01, 0);
const Face = ({ skin, edge, pane }: { skin: string; edge: string; pane: string }) => (
  <svg width={lw} height={lh} viewBox={`0 0 ${lw} ${lh}`} style={{ display: 'block' }}>
    <path d={`M0 0h${lw}v${lh}H0z`} fill={skin} /><path d="M6 8h17v39H6z" fill={pane} /><path d="M6 27.5h17" stroke={edge} strokeWidth="1.6" />
    <path d={`M0 83h${lw}v${lh - 83}H0z`} fill={MARK} /><path d="M50 35h2.6v25H50z" fill="#F5F6F6" />
  </svg>
);
export const Door = memo(({ open }: { open: boolean }) => {
  const Y = DEPTH - 0.2, T = 0.11;
  return (
    <>
      <Near>{all(blk(X - T, Y, 0, T, 0.2, HT, DARK, 0.3), blk(X + WD, Y, 0, T, 0.2, HT, DARK, 0.3), blk(X - T, Y, HT, WD + 2 * T, 0.2, 0.13, YELLOW))}</Near>
      <div className="leaf" style={{ left: `${n(hinge[0])}px`, top: `${n(hinge[1] - lh)}px`, width: lw, height: lh, transform: `scale(1.2247) rotateX(-35.264deg) rotateY(${open ? -135 : -45}deg)` }}>
        <div><Face skin={NAVY[1]} edge={NAVY[2]} pane="#CFE0EE" /></div>
        <div style={{ transform: `translateZ(-${thick}px)` }}><Face skin={NAVY[2]} edge={DEEP[2]} pane="#A9BFD3" /></div>
        <div style={{ left: lw, width: thick, height: lh, background: DEEP[2], transform: 'rotateY(90deg)' }} />
        <div style={{ width: lw, height: thick, background: NAVY[0], transform: 'rotateX(-90deg)' }} />
      </div>
    </>
  );
});

// Desk seen from a seat at the origin; the person faces +x across it.
const k = kit(iso(U, 0, 0)), b = block(k);
export const Chair = memo(() => all(k.box(-0.03, -0.03, 0, 0.06, 0.06, 0.24, DARK), b(-0.2, -0.2, 0.22, 0.4, 0.4, 0.06, NAVY, 0.3), b(-0.25, -0.2, 0.3, 0.05, 0.4, 0.42, NAVY, 0.4)));
export const Desk = memo(({ mine, slip, lit, cup }: { mine: boolean; slip: boolean; lit: boolean; /** Still on the desk, not in a hand. */ cup: boolean }) => {
  return all(...([[0.33, -0.33], [0.33, 0.29], [0.76, -0.33], [0.76, 0.29]] as const).map(([x, y]) => k.box(x, y, 0, 0.04, 0.04, 0.5, DARK)), b(0.3, -0.36, 0.5, 0.52, 0.72, 0.05, WHITE),
    k.wx(-0.36, 0.5, 0.72, 0.05, 0.821, mine ? MARK : NAVY[1]), k.flat(0.4, -0.2, 0.18, 0.28, 0.552, '#C5CDD4'), b(0.58, -0.2, 0.552, 0.02, 0.28, 0.2, DARK, 0.2),
    slip ? all(k.flat(0.36, 0.13, 0.26, 0.18, 0.555, '#FFFFFF'), k.flat(0.39, 0.16, 0.18, 0.025, 0.557, '#8D99A3'), k.flat(0.39, 0.21, 0.14, 0.025, 0.557, '#8D99A3')) : null,
    cup && k.box(0.69, 0.19, 0.55, 0.08, 0.08, 0.1, lit ? YELLOW : BLUE));
});
