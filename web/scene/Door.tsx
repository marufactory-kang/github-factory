// The way in: the front door, the sheet that hides the factory before signing in, and the desks people sit at.
import { memo } from 'react';
import { all, d, iso, kit, line, n, path, U, type Kit, type Pt } from './kit.tsx';
import { H as HIGH, W as WIDE } from '../engine/world.ts';

/** How far the floor runs toward the street. */
export const DEPTH = 10.4;
const X = 6.5, WD = 1.2, HT = 1.9, P = iso(U, 472, 201), K = kit(P);
const Svg = ({ children }: { children: React.ReactNode }) => <svg className="layer" width={WIDE} height={HIGH} viewBox={`0 0 ${WIDE} ${HIGH}`} aria-hidden="true">{children}</svg>;

/** Step and pavers from the door out to the street. */
export const Way = memo(({ K: k }: { K: Kit }) => all(k.box(X - 0.15, DEPTH, -0.3, WD + 0.3, 0.8, 0.15, 'stone'), ...Array.from({ length: 5 }, (_, i) => k.box(X - 0.1, DEPTH + 0.95 + i * 0.68, -0.34, WD + 0.2, 0.58, 0.05, 'concrete'))));

// The veil has the sign-in panel's colour and the doorway cut out of it, so the real floor shows through the open door.
export const Veil = memo(({ light }: { light: boolean }) => {
  const Y = DEPTH, R = X + WD, { wy, wx, flat } = K, a = P(X + 0.6, Y, -0.15), b = P(X + 0.6, Y + 2.6, -0.26), s: Pt[] = [P(X - 0.5, Y - 0.1, -0.3), P(X - 0.5, Y + 1.1, -0.3), P(R + 0.55, Y + 1.1, -0.3), P(R + 0.75, Y + 0.5, -0.3), P(R + 0.75, Y - 0.5, -0.3)];
  return (
    <Svg>
      <defs>
        <filter id="veilsoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" /></filter>
        <linearGradient id="doorlight" gradientUnits="userSpaceOnUse" x1={n(a[0])} y1={n(a[1])} x2={n(b[0])} y2={n(b[1])}><stop offset="0" stopColor="#F4E6C0" stopOpacity=".75" /><stop offset="1" stopColor="#F4E6C0" stopOpacity="0" /></linearGradient>
      </defs>
      {path('M-1400 -900H2600V1900H-1400z' + d([P(X, Y, 0), P(R, Y, 0), P(R, Y, HT), P(X, Y, HT)]), '#F3F3F0', { fillRule: 'evenodd' })}
      <g filter="url(#veilsoft)">{path(d(s), '#6F7674', { opacity: 0.38 })}</g>
      {all(wy(X - 0.3, -0.3, WD + 0.6, 0.3, Y, '#B4B7B3'), wx(Y - 0.42, -0.3, 0.42, 0.3, R + 0.3, '#A1A4A1'), flat(X - 0.3, Y - 0.42, 0.3, 0.42, 0, '#D3D5D1'), flat(R, Y - 0.42, 0.3, 0.42, 0, '#D3D5D1'))}
      <Way K={K} />
      <path d={d([P(X, Y, -0.15), P(R, Y, -0.15), P(R + 0.12, Y + 2.6, -0.26), P(X - 0.35, Y + 2.6, -0.26)])} fill="url(#doorlight)" style={{ opacity: light ? 1 : 0, transition: 'opacity .7s' }} />
    </Svg>
  );
});

// The leaf turns on its left edge and opens toward the street. It is a real 3D box under the same isometric view: -45deg is shut, -135deg is open.
const lw = WD * U, lh = HT * U, thick = 3, hinge = P(X, DEPTH + 0.01, 0);
const Face = ({ wood, seam, pane }: { wood: string; seam: string; pane: string }) => (
  <svg width={lw} height={lh} viewBox={`0 0 ${lw} ${lh}`} style={{ display: 'block' }}>
    <path d={`M0 0h${lw}v${lh}H0z`} fill={wood} /><path d={`M12 0v${lh}M24 0v${lh}M36 0v${lh}M48 0v${lh}`} stroke={seam} strokeWidth=".8" /><path d="M13.5 11h15v46h-15z" fill="#363B40" /><path d="M15 12.5h12v43H15z" fill={pane} /><path d="M15 26.8h12M15 41.2h12" stroke="#363B40" strokeWidth="1" />
    <path d={`M0 86h${lw}v${lh - 86}H0z`} fill="#A98C55" opacity=".85" /><path d="M50.5 34h2.6v32h-2.6z" fill="#CDAE74" />
  </svg>
);
export const Door = memo(({ open }: { open: boolean }) => {
  const Y = DEPTH - 0.2, T = 0.11;
  return (
    <>
      <Svg>{all(K.box(X - T, Y, 0, T, 0.2, HT, 'graphite'), K.box(X + WD, Y, 0, T, 0.2, HT, 'graphite'), K.box(X - T, Y, HT, WD + 2 * T, 0.2, 0.12, 'graphite'), line([P(X - T, DEPTH, HT + 0.12), P(X + WD + T, DEPTH, HT + 0.12)], '#CDAE74', 1.2))}</Svg>
      <div className="leaf" style={{ left: `${n(hinge[0])}px`, top: `${n(hinge[1] - lh)}px`, width: lw, height: lh, transform: `scale(1.2247) rotateX(-35.264deg) rotateY(${open ? -135 : -45}deg)` }}>
        <div><Face wood="#74604F" seam="#5F4D40" pane="#EADBB2" /></div>
        <div style={{ transform: `translateZ(-${thick}px)` }}><Face wood="#5A483C" seam="#4A3A30" pane="#B9B49F" /></div>
        <div style={{ left: lw, width: thick, height: lh, background: '#54443A', transform: 'rotateY(90deg)' }} />
        <div style={{ width: lw, height: thick, background: '#8D7664', transform: 'rotateX(-90deg)' }} />
      </div>
    </>
  );
});

// Desk seen from a seat at the origin; the person faces +x across it.
const k = kit(iso(U, 0, 0));
export const Chair = memo(() => all(k.box(-0.03, -0.03, 0, 0.06, 0.06, 0.24, 'graphite'), k.box(-0.2, -0.2, 0.22, 0.4, 0.4, 0.06, 'sofa'), k.box(-0.25, -0.2, 0.3, 0.05, 0.4, 0.42, 'sofa')));
export const Desk = memo(({ mine, slip, lit, cup }: { mine: boolean; slip: boolean; lit: boolean; /** Still on the desk, not in a hand. */ cup: boolean }) => {
  const c = lit ? '#E2B95C' : '#6D757A';
  return all(...([[0.33, -0.33], [0.33, 0.29], [0.76, -0.33], [0.76, 0.29]] as const).map(([x, y]) => k.box(x, y, 0, 0.04, 0.04, 0.5, 'graphite')), k.box(0.3, -0.36, 0.5, 0.52, 0.72, 0.05, 'walnut'),
    k.wx(-0.36, 0.5, 0.72, 0.05, 0.821, mine ? '#A98C55' : '#8D918E'), k.flat(0.4, -0.2, 0.18, 0.28, 0.552, '#C5C8C4'), k.box(0.58, -0.2, 0.552, 0.02, 0.28, 0.2, 'graphite'),
    slip ? all(k.flat(0.36, 0.13, 0.26, 0.18, 0.555, '#FFFFFF'), k.flat(0.39, 0.16, 0.18, 0.025, 0.557, '#8D918E'), k.flat(0.39, 0.21, 0.14, 0.025, 0.557, '#8D918E')) : null,
    cup && k.box(0.68, 0.18, 0.55, 0.1, 0.1, 0.04, 'graphite'), cup && k.box(0.69, 0.19, 0.59, 0.08, 0.08, 0.1, [c, c, c]));
});
