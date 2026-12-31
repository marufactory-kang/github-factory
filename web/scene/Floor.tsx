// The factory itself: floor, walls, rooms, line. Drawn once; the few parts that change take their values as props.
import { memo, type CSSProperties, type ReactNode } from 'react';
import { all, d, iso, kit, line, n, path, seg, type Pt } from './kit.tsx';
import { STATIONS } from '../../shared/order.ts';
import { CI_LAMP, DOCK, GLASS, H, HOME, inner, ROOMS, ST, TABLES, W, WAITS } from '../engine/world.ts';
import { type Lang } from '../lang.ts';
import { DEPTH as FY, Way } from './Door.tsx';

export const P = iso(50, 472, 201), K = kit(P);
const { box, flat, wy, wx, cube, flD, wyD, wxD } = K, DK = 0.45, WALL = 2.9, S3 = ST[3]!;
const spin = (animation: string): CSSProperties => ({ animation });
const segs = (list: [Pt, Pt][], stroke: string, w: number, round = false) => <path d={list.map(([a, b]) => seg(a, b)).join('')} stroke={stroke} strokeWidth={w} fill="none" strokeLinecap={round ? 'round' : undefined} />;
const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const shade = (opacity: number) => ({ opacity });

export const Layer = ({ z, defs, children }: { z: number; defs?: ReactNode; children: ReactNode }) => (
  <svg className="layer" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ zIndex: z }}>{defs}{children}</svg>
);
const Blur = ({ id, size, box: b }: { id: string; size: number; box: string }) => { const [x, y, w, h] = b.split(' '); return <filter id={id} x={x} y={y} width={w} height={h}><feGaussianBlur stdDeviation={size} /></filter>; };

const glass = (x: number) => all(wx(0, DK, 2.75, 1.55, x, '#A9B8BA', shade(0.3)), <path d={wxD(0, DK, 2.75, 1.55, x) + seg(P(x, 1.38, DK), P(x, 1.38, DK + 1.55))} fill="none" stroke="#4A5055" strokeWidth="1.5" />);
const windowTones = ['#E2E4DF', '#C2CDBE', '#93A78F', '#5D7560'];
const panes = windowTones.map((_, t) => range(44).filter((i) => [0, 1, 0, 2, 1, 3, 0, 1, 2, 0, 1, 1, 3, 2, 0, 2, 1][(Math.floor(i / 4) * 5 + (i % 4) * 3 + Math.floor(i / 4) * (i % 4)) % 17] === t).map((i) => wxD(0.72 + Math.floor(i / 4) * 0.226, 1.58 + (i % 4) * 0.215, 0.19, 0.18, 0.03)).join(''));

const Ground = memo(() => all(
  <g filter="url(#soft)">{path(d([P(-0.2, FY + 0.5, -0.5), P(14.4, FY + 0.5, -0.5), P(14.4, 0.8, -0.5), P(1, 0.6, -0.5)]), '#6F7674', shade(0.55))}</g>,
  box(-0.16, -0.16, -0.3, 14.16, FY + 0.16, 0.3, 'concrete'), <Way K={K} />,
  segs([...range(13).map((i): [Pt, Pt] => [P(i + 1, 4.7), P(i + 1, FY)]), ...range(5).map((i): [Pt, Pt] => [P(0, 5.6 + i * 1.13), P(14, 5.6 + i * 1.13)])], '#C5C8C4', 1),
  // walls
  wx(0, 0, FY, WALL, 0, '#DCDEDA'), flat(-0.16, -0.16, 0.16, FY + 0.16, WALL, '#F8F8F5'), wy(-0.16, 0, 0.16, WALL, FY, '#C9CBC7'),
  wy(0, 0, 14, WALL, 0, '#EDEEEA'), flat(-0.16, -0.16, 14.16, 0.16, WALL, '#FCFCFA'), wx(-0.16, 0, 0.16, WALL, 14, '#C1C3BF'),
  // deck and steps
  box(0, 0, 0, 14, 3.9, DK, 'wood'),
  segs([...range(12).map((i): [Pt, Pt] => [P(0, 0.3 * (i + 1), DK), P(14, 0.3 * (i + 1), DK)]), ...range(26).map((i): [Pt, Pt] => { const y = 0.3 * (i % 13), x = 0.7 + ((i * 3.7) % 13); return [P(x, y, DK), P(x, y + 0.3, DK)]; })], '#BCAB95', 1),
  box(0, 3.9, 0, 14, 0.4, 0.3, 'stone'), box(0, 4.3, 0, 14, 0.4, 0.15, 'stone'), line([P(0, 3.86, DK), P(14, 3.86, DK)], '#A98C55', 1.6),
  flat(0, 0, 14, 0.16, DK, '#8E7E69', shade(0.35)), flat(0, 0, 0.14, 3.9, DK, '#8E7E69', shade(0.35)), flat(0, 4.7, 0.14, FY - 4.7, 0, '#8D918E', shade(0.4)),
  // charging room: rug, window, power cabinet and the brass conduit above it
  flat(0.3, 0.3, 3.2, 2.4, DK, '#BFC3BE'), <path d={flD(0.38, 0.38, 3.04, 2.24, DK)} fill="none" stroke="#D9DBD8" strokeWidth="1.2" />,
  wx(0.62, 1.5, 2.66, 1.0, 0.03, '#FBFBF9'), ...panes.map((p, i) => path(p, windowTones[i]!)),
  box(0.4, 0, DK, 3.0, 0.3, 0.62, 'paper'), segs([1.15, 1.9, 2.65].map((x) => [P(x, 0.3, DK), P(x, 0.3, DK + 0.62)]), '#B4B7B3', 1),
  path([0.55, 1.3, 2.05, 2.8].flatMap((x) => [0.36, 0.42, 0.48].map((z) => wyD(x, DK + z, 0.4, 0.025, 0.305))).join(''), '#A1A4A1'),
  line([P(0.4, 0.03, 1.72), P(3.4, 0.03, 1.72)], '#A98C55', 2.4), segs([0.8, 1.5, 2.2, 2.9].map((x) => [P(x, 0.03, 1.72), P(x, 0.03, DK + 0.62)]), '#A98C55', 1.6),
));
const PullRoom = memo(() => all(
  box(4.02, 0, 0.98, 2.6, 0.06, 1.24, ['#51575C', '#2B3034', '#1D2023']),
  segs([4.92, 5.76].map((x) => [P(x, 0.06, 1.06), P(x, 0.06, 2.14)]), '#51575C', 1.4), line([P(4.1, 0.06, 1.92), P(6.54, 0.06, 1.92)], '#51575C', 1.4),
  flat(4.15, 0.3, 2.5, 0.2, DK, '#8E7E69', shade(0.35)), box(4.2, 0, DK, 2.4, 0.34, 0.5, 'paper'),
  segs([...[4.8, 5.4, 6.0].map((x): [Pt, Pt] => [P(x, 0.34, DK), P(x, 0.34, DK + 0.5)]), [P(4.2, 0.34, DK + 0.25), P(6.6, 0.34, DK + 0.25)]], '#B4B7B3', 1),
  path([4.2, 4.8, 5.4, 6.0].flatMap((x) => [0.08, 0.33].map((z) => wyD(x + 0.2, DK + z, 0.2, 0.05, 0.345))).join(''), '#A98C55'),
));
const holes = range(15).map((i) => [Math.floor(i / 3), i % 3] as const);
const Rest = memo(() => all(
  // issue room: pigeonholes
  box(8.35, 0, 1.2, 1.75, 0.3, 1.0, 'walnut'), path(holes.map(([c, r]) => wyD(8.42 + c * 0.33, 1.27 + r * 0.31, 0.29, 0.25, 0.3)).join(''), '#3B2E27'),
  path(holes.filter(([c, r]) => (c * 2 + r * 3) % 4 === 0).map(([c, r]) => wyD(8.46 + c * 0.33, 1.27 + r * 0.31, 0.2, 0.13, 0.3)).join(''), '#F4F4F0'),
  // repair room: tool rail
  line([P(11.1, 0.04, 2.12), P(12.9, 0.04, 2.12)], '#A98C55', 3), segs([11.3, 11.75, 12.2, 12.65].map((x, i) => [P(x, 0.04, 2.08), P(x, 0.04, [1.55, 1.45, 1.6, 1.5][i])]), '#363B40', 3.4, true),
  path(wyD(11.2, 1.5, 0.2, 0.14, 0.05) + wyD(12.08, 1.53, 0.24, 0.1, 0.05), '#363B40'), box(13.3, 0, 2.0, 0.22, 0.16, 0.3, 'graphite'),
  // workshop floor and pallets
  <g filter="url(#soft2)">{all(flat(0.4, 6.5, 10.6, 0.95, 0, '#7C817E', shade(0.5)), flat(11.45, 6.15, 0.98, 2.3, 0, '#7C817E', shade(0.5)), flat(12.75, 6.15, 0.98, 2.3, 0, '#7C817E', shade(0.5)))}</g>,
  <path d={flD(11.05, 5.15, 2.75, 3.6, 0)} fill="none" stroke="#A98C55" strokeWidth="1.6" />,
  ...[11.48, 12.78].flatMap((x) => [...[0, 0.36, 0.72].map((dx) => box(x + dx, 6.02, 0, 0.12, 2.26, 0.06, 'walnut')), ...range(8).map((i) => box(x, 6.0 + i * 0.29, 0.06, 0.84, 0.21, 0.08, 'walnut'))]),
  // office along the front
  flat(2.2, 8.98, 9.5, 1.34, 0, '#7B827E', shade(0.34)), flat(6.55, FY - 0.36, 1.1, 0.32, 0, '#51575C', shade(0.8)),
  box(0.14, 9.1, 0, 0.46, 1.12, 0.62, 'walnut'), wx(9.16, 0.07, 0.48, 0.48, 0.605, '#3B2E27'), wx(9.7, 0.07, 0.46, 0.48, 0.605, '#3B2E27'), wx(9.2, 0.09, 0.3, 0.32, 0.61, '#E9EAE6'), wx(9.74, 0.09, 0.22, 0.36, 0.61, '#A98C55'),
  ...range(3).flatMap((k) => [...[0, 0.42, 0.84].map((dx) => box(12.5 + dx, 9.2, k * 0.15, 0.12, 0.96, 0.07, 'walnut')), ...range(4).map((i) => box(12.5, 9.2 + i * 0.25, k * 0.15 + 0.07, 0.96, 0.2, 0.06, 'walnut'))]),
));

/** A plate in the floor and, for the back row, a post with contacts and a lamp. */
const Dock = memo(({ i, on }: { i: number; on: boolean }) => {
  const [x, y] = HOME[i]!, z = DK, e = 0.004, back = i < 4 ? 0.42 : 0, lamp = on ? DOCK.charge : DOCK.empty, hum = spin(on ? 'blink 3.2s ease-in-out infinite' : 'none'), h = z + e, r = 0.24, Y = y - back;
  const pad = all(flat(x - 0.29, y - 0.29, 0.58, 0.58, h, '#51575C'), line([P(x - r, y - r, h), P(x + r, y - r, h), P(x + r, y + r, h), P(x - r, y + r, h), P(x - r, y - r, h)], '#A98C55', 1.2));
  if (!back) return all(pad, <g style={hum}>{wy(x - 0.29, h, 0.58, 0.035, y + 0.29, lamp)}</g>);
  return all(box(x - 0.25, Y - 0.15, z, 0.5, 0.15, 1.3, 'graphite'), wy(x - 0.19, z + 0.12, 0.38, 0.98, Y + e, '#51575C'), ...[0.42, 0.52, 0.62].map((v) => wy(x - 0.13, z + v, 0.26, 0.04, Y + e, '#CDAE74')), <g style={hum}>{wy(x - 0.19, z + 1.16, 0.38, 0.07, Y + e, lamp)}</g>, pad);
});

/** One lamp per CI step, lit from the bottom up. */
const Tower = memo(({ lamps }: { lamps: string }) => {
  const x = 7.08, y = 0.36, r = 0.12, h = 0.25, gap = 0.035;
  return all(box(x - 0.17, y - 0.17, DK, 0.34, 0.34, 0.06, 'graphite'), box(x - 0.035, y - 0.035, DK + 0.06, 0.07, 0.07, 0.72, 'graphite'),
    ...lamps.split(' ').map((state, i) => {
      const b = DK + 0.78 + i * (h + gap), c = CI_LAMP[state as keyof typeof CI_LAMP];
      return all(box(x - r, y - r, b - gap, 2 * r, 2 * r, gap, 'graphite'), <g style={spin(state === 'run' ? 'blink 1.1s ease-in-out infinite' : 'none')}>{all(box(x - r, y - r, b, 2 * r, 2 * r, h, [c, c, c]), wx(y - r, b, 2 * r, h, x + r, '#000000', shade(0.2)), wy(x - r, b, 2 * r, h, y + r, '#000000', shade(0.06)))}</g>);
    }),
    box(x - r, y - r, DK + 0.78 + 4 * (h + gap) - gap, 2 * r, 2 * r, 0.05, 'graphite'));
});

export const Back = ({ docks, lamps, alarm }: { docks: (boolean | null)[]; lamps: string; alarm: boolean }) => (
  <Layer z={0} defs={<defs><Blur id="soft" size={16} box="-20% -20% 140% 150%" /><Blur id="soft2" size={5} box="-20% -60% 140% 220%" /></defs>}>
    <Ground />{docks.map((on, i) => (on === null ? null : <Dock key={i} i={i} on={on} />))}<PullRoom /><Tower lamps={lamps} /><Rest />
    {wy(13.33, 2.04, 0.16, 0.22, 0.17, alarm ? '#C04A38' : '#8A9194', { style: spin(alarm ? 'blink 1.6s ease-in-out infinite' : 'none') })}
  </Layer>
);

// ---------- tables: in front of people in the rooms
const TZ = DK + 0.57;
const table = (x: number, y: number, dx: number, dy: number, top: 'paper' | 'walnut') => all(...[[x + 0.04, y + 0.04], [x + dx - 0.1, y + 0.04], [x + 0.04, y + dy - 0.1], [x + dx - 0.1, y + dy - 0.1]].map(([a, b]) => box(a!, b!, DK, 0.06, 0.06, 0.5, 'graphite')), box(x, y, DK + 0.5, dx, dy, 0.07, top));
export interface Sheet { on: boolean; mark: 'ok' | 'bad' | 'fix' | '' }
const Doc = ({ x, s }: { x: number; s: Sheet }) => {
  if (!s.on) return null;
  const [a, b] = P(x + 0.52, 2.5, TZ), y = 2.16;
  const sign = { ok: `M${n(a - 5.5)} ${n(b)}l4 3.2l7.5 -5.6`, bad: `M${n(a - 4.5)} ${n(b - 3)}l9 6M${n(a + 4.5)} ${n(b - 3)}l-9 6`, fix: `M${n(a - 5)} ${n(b - 1.6)}h10M${n(a)} ${n(b - 5)}v6.8M${n(a - 5)} ${n(b + 4)}h10` };
  return all(flat(x, y, 0.72, 0.52, TZ + 0.005, '#FFFFFF'), ...([[0.34, '#A9AFAE'], [0.5, '#7F997C'], [0.42, '#7F997C'], [0.3, '#B98A6C'], [0.46, '#A9AFAE']] as const).map(([w, c], i) => flat(x + 0.07, y + 0.06 + i * 0.09, w, 0.04, TZ + 0.006, c)),
    s.mark ? all(<ellipse cx={n(a)} cy={n(b)} rx="13" ry="7.5" fill={{ ok: '#4F6652', bad: '#96382C', fix: '#8C7242' }[s.mark]} />, <path d={sign[s.mark]} fill="none" stroke="#FFFFFF" strokeWidth={s.mark === 'fix' ? 1.8 : 2} />) : null);
};
const Letter = ({ x }: { x: number }) => all(box(x, 2.16, TZ, 0.42, 0.3, 0.05, 'paper'), line([P(x, 2.16, TZ + 0.05), P(x + 0.21, 2.34, TZ + 0.05), P(x + 0.42, 2.16, TZ + 0.05)], '#51575C', 1.3));
const lp = P(7.0, 2.1, TZ);
const Desks = memo(() => all(flat(4.75, 2.15, 2.4, 0.85, DK, '#8E7E69', shade(0.35)), table(4.75, 2.0, 2.35, 0.85, 'paper')));
const Lamp = memo(() => all(<ellipse cx={n(lp[0])} cy={n(lp[1])} rx="6" ry="3.4" fill="#8C7242" />, <path d={`M${n(lp[0])} ${n(lp[1])}v-30l-17 -7`} fill="none" stroke="#A98C55" strokeWidth="2" />, <path d={`M${n(lp[0] - 24)} ${n(lp[1] - 34)}l5 -7l7 2.6l1 8z`} fill="#CDAE74" />));
const Counter = memo(() => all(flat(8.3, 2.15, 1.75, 0.8, DK, '#8E7E69', shade(0.35)), box(8.3, 2.0, DK, 1.75, 0.7, 0.5, 'walnut'), box(8.24, 1.95, DK + 0.5, 1.87, 0.8, 0.07, 'paper')));
const Bench = memo(() => all(flat(11.3, 2.15, 2.5, 0.9, DK, '#8E7E69', shade(0.35)), table(11.3, 1.95, 2.45, 0.95, 'walnut')));
const Glass = memo(({ x }: { x: number }) => <Layer z={Math.floor(inner(x))}>{glass(x)}</Layer>);
export const Tables = ({ sheets, letters }: { sheets: Sheet[]; letters: boolean[] }) => (
  <>
    <Layer z={TABLES.pr}><Desks /><Doc x={5.0} s={sheets[0]!} /><Doc x={6.22} s={sheets[1]!} /><Lamp /></Layer>
    <Layer z={TABLES.is}><Counter />{letters[0] && <Letter x={8.5} />}{letters[1] && <Letter x={9.4} />}</Layer>
    <Layer z={TABLES.fix}><Bench /></Layer>
    {GLASS.map((x) => <Glass key={x} x={x} />)}
  </>
);

// ---------- the line and its machines
const Rail = memo(() => all(
  ...[1, 2, 4].map((k) => box(ST[k]! - 0.04, 5.96, 0, 0.08, 0.08, 2.0, 'graphite')),
  box(0.55, 6.2, 0, 10.1, 0.7, 0.12, ['#292D31', '#23272B', '#1D2023']), box(0.4, 6.1, 0.12, 10.4, 0.9, 0.43, 'graphite'), flat(0.46, 6.18, 10.28, 0.74, 0.55, '#2B3034'),
  segs(range(51).map((i) => [P(0.62 + i * 0.2, 6.2, 0.55), P(0.62 + i * 0.2, 6.9, 0.55)]), '#6D757A', 3.4, true),
));
export const Belt = ({ running }: { running: boolean }) => <Layer z={75}><Rail />{line([P(0.44, 6.96, 0.55), P(10.76, 6.96, 0.55)], '#CDAE74', 1.6, { strokeDasharray: '10 30', style: { animation: 'belt .5s linear infinite', animationPlayState: running ? undefined : 'paused' } })}</Layer>;

const frame = (s: number) => all(box(s - 0.04, 7.06, 0, 0.08, 0.08, 2.0, 'graphite'), box(s - 0.05, 5.96, 2.0, 0.1, 1.18, 0.09, 'graphite'));
const cy = 6.55, s1 = ST[1]!, s2 = ST[2]!, s4 = ST[4]!;
const Hopper = memo(() => {
  const s = s1, a = 0.42, b = 0.17, t = 2.62, u = 1.62, r = (v: number, z: number): Pt[] => [P(s - v, cy - v, z), P(s + v, cy - v, z), P(s + v, cy + v, z), P(s - v, cy + v, z)], A = r(a, t), B = r(b, u), f1 = d([A[3]!, A[2]!, B[2]!, B[3]!]), f2 = d([A[2]!, A[1]!, B[1]!, B[2]!]);
  return all(frame(s), path(d(A), '#5A6266'), cube(s - 0.12, cy - 0.12, 2.3, 0.24, 'sage'), cube(s + 0.16, cy - 0.06, 2.34, 0.22, 'pine'), cube(s - 0.08, cy + 0.18, 2.3, 0.22, 'pine'), cube(s + 0.14, cy + 0.18, 2.3, 0.2, 'sage'), cube(s, cy + 0.05, 1.95, 0.22, 'sage'),
    path(f1, '#C9D3D3', shade(0.62)), path(f2, '#A3AFB0', shade(0.68)), <path d={d(A) + f1 + f2} fill="none" stroke="#363B40" strokeWidth="1.5" />, box(s - 0.09, 7.12, 1.42, 0.18, 0.06, 0.34, 'graphite'));
});
const drop = (x: number, y: number, m: 'sage' | 'pine', delay: number) => <g style={spin(`drop .8s ease-in ${delay}s infinite`)}>{cube(x, y, 1.42, 0.17, m)}</g>;
const rc = P(s2, 6.66, 1.52);
const Tape = memo(({ on }: { on: boolean }) => all(frame(s2), <g style={spin(on ? 'press .8s ease-in-out infinite' : 'none')}>{box(s2 - 0.04, 6.5, 1.55, 0.08, 0.1, 0.45, 'brass')}<g transform={`matrix(.866 .5 0 1 ${n(rc[0])} ${n(rc[1])})`}><circle cx="-5" cy="-3" r="14" fill="#A98C6A" /><circle r="14" fill="#E3D3B6" /><circle r="6.4" fill="#363B40" /><circle r="2.4" fill="#CDAE74" /></g></g>));
const Stamp = memo(({ on }: { on: boolean }) => all(frame(s4), <g style={spin(on ? 'press .8s ease-in-out infinite' : 'none')}>{all(box(s4 - 0.05, 6.48, 1.8, 0.1, 0.1, 0.22, 'brass'), box(s4 - 0.28, 6.28, 1.48, 0.56, 0.54, 0.34, 'plaster'), wy(s4 - 0.18, 1.6, 0.36, 0.05, 6.82, '#A98C55'), box(s4 - 0.14, 6.42, 1.38, 0.28, 0.26, 0.1, 'graphite'))}</g>));
const X0 = S3 - 0.45, X1 = S3 + 0.45, Y0 = 6.0, Y1 = 7.09, Z0 = 0.5, Z1 = 1.62;
const TunnelBack = memo(() => all(wy(X0, Z0, 0.9, Z1 - Z0, Y0, '#B9BDB9'), wx(Y0, Z0, Y1 - Y0, Z1 - Z0, X0, '#A7ABA8'), flat(X0, 6.18, 0.9, 0.74, 0.55, '#2B3034')));
const TunnelFront = memo(() => all(
  wy(X0 + 0.09, 0.66, 0.72, 0.78, Y1, '#C4D0D0', shade(0.34)), path(wyD(X0, 0.12, 0.9, Z1 - 0.12, Y1) + wyD(X0 + 0.09, 0.66, 0.72, 0.78, Y1), '#E6E7E3', { fillRule: 'evenodd' }),
  path(wxD(Y0, Z0, Y1 - Y0, Z1 - Z0, X1) + wxD(Y0 + 0.14, 0.55, 0.86, 0.85, X1), '#CBCDC9', { fillRule: 'evenodd' }), wx(7.0, 0.12, 0.09, 0.4, X1, '#CBCDC9'),
  flat(X0, Y0, 0.9, Y1 - Y0, Z1, '#FAFAF8'), box(S3 - 0.32, 6.45, Z1, 0.64, 0.2, 0.1, 'graphite'),
));
export const Machines = ({ act, lamp1, lamp3 }: { act: boolean[]; lamp1: string; lamp3: string }) => (
  <>
    <Layer z={83}>{act[1] && all(drop(s1 - 0.05, cy, 'sage', 0), drop(s1 + 0.08, cy + 0.06, 'pine', -0.4))}<Hopper />{wy(s1 - 0.055, 1.48, 0.11, 0.2, 7.185, lamp1)}</Layer>
    <Layer z={85}><TunnelBack /></Layer>
    <Layer z={85}><Tape on={!!act[2]} /></Layer>
    <Layer z={87}>{act[3] && <g style={spin('beam 1.5s ease-in-out infinite')}>{wy(X0 + 0.1, 0.66, 0.75, 0.06, 6.95, '#F2E3BC')}</g>}<TunnelFront />{flat(S3 - 0.27, 6.49, 0.54, 0.12, Z1 + 0.105, lamp3)}</Layer>
    <Layer z={89}><Stamp on={!!act[4]} /></Layer>
    <Supplies />
  </>
);
const Supplies = memo(() => <Layer z={94} defs={<defs><Blur id="soft3" size={4} box="-30% -60% 160% 220%" /></defs>}>{all(<g filter="url(#soft3)">{flat(0.3, 8.2, 1.3, 0.75, 0, '#7C817E', shade(0.5))}</g>, box(0.28, 8.02, 0.05, 1.15, 0.8, 0.09, 'walnut'), ...range(6).map((i) => box(0.38 + (i % 2) * 0.03, 8.08, 0.14 + i * 0.065, 0.92, 0.68, 0.055, 'kraft')))}</Layer>);

// ---------- lettering
const Text = ({ at, plane, size, color, children }: { at: Pt; plane: 'wall' | 'floor'; size: number; color: string; children: string }) => (
  <div className="lettering" style={{ left: `${n(at[0])}px`, top: `${n(at[1])}px`, transform: plane === 'wall' ? 'matrix(.866,.5,0,1,0,0)' : 'matrix(.866,.5,-.866,.5,0,0)', fontSize: size, color }}>{children}</div>
);
export const Lettering = memo(({ lang }: { lang: Lang }) => (
  <>
    {([[ROOMS.charge[lang], 0.4], [ROOMS.pr[lang], 4.3], ['CI', 6.93], [ROOMS.issue[lang], 8.35], [ROOMS.fix[lang], 11.1]] as const).map(([t, x]) => <Text key={t} at={P(x, 0, 2.74)} plane="wall" size={17} color="#3F454A">{t}</Text>)}
    {WAITS.map((w, i) => <Text key={i} at={P(4.13 + i * 0.84, 0.06, 2.2)} plane="wall" size={lang === 'en' ? 10 : 12} color="#F3F3F0">{w[lang]}</Text>)}
    {([[ROOMS.ship[lang], 9.4, 8.05, lang === 'en' ? 18 : 24], ['DEV', 11.55, 8.3, 18], ['PROD', 12.72, 8.3, 18]] as const).map(([t, x, y, s]) => <Text key={t} at={P(x, y, 0)} plane="floor" size={s} color="#6D7370">{t}</Text>)}
  </>
));
export const LineLettering = memo(({ lang }: { lang: Lang }) => <>{STATIONS.map((s, i) => <Text key={i} at={P([0.65, 2.65, 4.75, 6.8, 8.95][i]!, 7.14, 0)} plane="floor" size={18} color="#3F454A">{s[lang]}</Text>)}</>);
