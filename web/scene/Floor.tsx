// The factory itself: the slab, the raised deck, the line and the shipping area. Drawn once; the few parts that change take their values as props.
import { memo, type CSSProperties, type ReactNode } from 'react';
import { all, d, line, n, path, type Pt } from './kit.tsx';
import { Arm, blk, BLUE, carton, crate, DARK, DEEP, drum, fan, K, KRAFT, lights, machineBack, machineFront, MACHINE_FRONT, MARK, NAVY, P, pallet, PIT, rail, range, SCREEN, segs, Shades, slope, STEEL, text, vents, WHITE, YELLOW, type Tone } from './parts.tsx';
import { STATIONS } from '../../shared/order.ts';
import { CI_LAMP, COL, DOCK, GLASS, H, HOME, RAILS, ROOMS, STAIRS, TABLES, TABLE as TZ, W, WAITS } from '../engine/world.ts';
import { type Lang } from '../lang.ts';
import { DEPTH as FY, Way } from './Door.tsx';

const { box, flat, wy, flD, wyD } = K, DK = 0.45;
const spin = (animation: string): CSSProperties => ({ animation });

export const Layer = ({ z, children }: { z: number; children: ReactNode }) => <svg className="layer" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ zIndex: z }}>{children}</svg>;

// ---------- the ground. Shadows lie together under everything, one blur for each level.
const L = -0.1, R = 14.12, CUT = 1.1, LOW = 0.62, side = (a: [number, number], b: [number, number], z0: number, z1: number, c: string) => path(d([P(...a, z0), P(...b, z0), P(...b, z1), P(...a, z1)]), c);
const front: [[number, number], [number, number], number][] = [[[L, FY], [R - CUT, FY], 1], [[R - CUT, FY], [R, FY - CUT], 0], [[R, FY - CUT], [R, L], 2]];
const shadows = (z: number, opacity: number, list: [x: number, y: number, dx: number, dy: number][]) => <g filter="url(#near)">{path(list.map(([x, y, dx, dy]) => flD(x, y, dx, dy, z)).join(''), '#2B3643', { opacity })}</g>;
const mark = (pts: [number, number][], z = 0, w = 4.2) => line(pts.map(([x, y]) => P(x, y, z)), MARK, w);
const Ground = memo(() => all(
  <g filter="url(#far)">{path(d([P(-0.4, FY + 0.6, -0.7), P(R - CUT, FY + 0.7, -0.7), P(R + 0.7, FY - CUT, -0.7), P(R + 0.4, 0.6, -0.7), P(1, 0.6, -0.7)]), '#5E6C79', { opacity: 0.55 })}</g>,
  ...front.map(([a, b, i]) => all(side(a, b, -LOW, 0, DEEP[i]!), side(a, b, -0.2, -0.13, ['#78A5D6', '#6F9BCA', '#648BB7'][i]!), side(a, b, -0.09, 0, ['#C3CACF', '#B1BAC1', '#9AA5AE'][i]!))),
  path(d([P(L, L), P(R, L), P(R, FY - CUT), P(R - CUT, FY), P(L, FY)]), '#E2E6E8'), line([P(L, FY), P(R - CUT, FY), P(R, FY - CUT), P(R, L)], '#FFFFFF', 1.4), <Way K={K} />,
  segs([...range(6).map((i): [Pt, Pt] => [P(2 + i * 2.2, 4), P(2 + i * 2.2, FY)]), ...range(3).map((i): [Pt, Pt] => [P(L, 5.4 + i * 1.75), P(R, 5.4 + i * 1.75)])], '#CDD3D7', 1),
  // lines on the floor: the line, shipping and the office
  mark([[0.2, 7.72], [10.95, 7.72]], 0, 3.4), mark([[0.2, 5.12], [10.4, 5.12]], 0, 3.4), mark([[11.05, 5.1], [13.85, 5.1], [13.85, 8.76], [11.05, 8.76], [11.05, 5.03]]),
  flat(2.1, 8.98, 9.55, FY - 9.02, 0, '#C5D0DA'), mark([[2.1, FY - 0.04], [2.1, 8.98], [11.65, 8.98], [11.65, FY - 0.04]], 0, 2.6),
  shadows(0, 0.34, [[-0.1, 3.8, 14.1, 0.7], ...STAIRS.map(([a, b]): [number, number, number, number] => [a - 0.05, 4.1, b - a + 0.25, 0.75]), [12.1, 4.12, 2.1, 0.72], [0.4, 6.2, 10.6, 1.0], [2.4, 7.0, 1.6, 0.5], [7.0, 7.0, 1.55, 0.5], [6.08, 7.1, 0.75, 0.7], [9.45, 7.1, 0.75, 0.7], [1.6, 7.4, 0.5, 0.35], [11.45, 6.1, 1.0, 2.35], [12.75, 6.1, 1.0, 2.35], [0.1, 8.5, 1.4, 0.8], [0.05, 9.4, 1.5, 0.9]]),
  // the deck
  blk(0, 0, 0, 14, 3.9, DK, ['#D3D9DD', NAVY[1], NAVY[2]]), segs([...range(13).map((i): [Pt, Pt] => [P(i + 1, 0, DK), P(i + 1, 3.9, DK)]), [P(0, 1.95, DK), P(14, 1.95, DK)]], '#BFC8CF', 1),
  path(range(14).map((i) => wyD(i + 0.12, 0.1, 0.76, 0.22, 3.9)).join(''), '#5C7A9C'), flat(0, 3.78, 14, 0.12, DK, MARK),
  flat(0.35, 0.75, 3.2, 1.95, DK, DEEP[0]), <path d={flD(0.43, 0.83, 3.04, 1.79, DK)} fill="none" stroke="#8497AF" strokeWidth="1.2" />, ...GLASS.map((x) => mark([[x, 0.35], [x, 2.75]], DK, 3.2)),
  shadows(DK, 0.3, [[0.3, 0.2, 3.4, 0.55], [4.0, 0.2, 2.8, 0.45], [6.85, 0.2, 0.6, 0.5], [7.95, 0.2, 2.2, 0.55], [11.0, 0.2, 2.9, 0.5], [4.75, 2.1, 2.45, 0.9], [8.3, 2.1, 1.95, 0.75], [11.3, 2.05, 2.55, 1.0]]),
  ...STAIRS.flatMap(([a, b]) => [blk(a, 3.9, 0, b - a, 0.4, 0.3, STEEL), flat(a, 4.22, b - a, 0.08, 0.3, MARK), blk(a, 4.3, 0, b - a, 0.4, 0.15, STEEL), flat(a, 4.62, b - a, 0.08, 0.15, MARK)]),
  rail([[0.06, 3.84], [0.06, 0.06], [13.94, 0.06]], DK), <Power />,
  // left of the office: cardboard, crates and rolls of tape
  pallet(0.12, 8.4, 1.15, 0.75), ...range(4).map((i) => box(0.2 + (i % 2) * 0.03, 8.45, 0.13 + i * 0.065, 0.95, 0.63, 0.055, KRAFT)), crate(0.08, 9.22, 0.56, ['#D2A163', '#B78548', '#966A37']), crate(0.86, 9.28, 0.44, DEEP), blk(0.12, 9.84, 0, 1.2, 0.48, 0.26, BLUE),
  ...[0.18, 0.57, 0.96].map((x) => all(flat(x, 9.9, 0.3, 0.36, 0.26, '#415C7E'), ...([[0.09, 0.08], [0.2, 0.19], [0.09, 0.24]] as const).map(([a, b]) => { const p = P(x + a, 9.9 + b, 0.27); return <circle cx={n(p[0])} cy={n(p[1])} r="2.6" fill="#94A1AD" />; }))),
  pallet(11.48, 6.0, 0.84, 2.3, 0, 7), pallet(12.78, 6.0, 0.84, 2.3, 0, 7),
));
const Power = memo(() => all(
  blk(0.35, 0.14, DK, 1.15, 0.5, 1.0, NAVY), blk(0.42, 0.17, 1.45, 1.0, 0.42, 0.1, WHITE), fan(0.5, 0.21, 1.55, 0.34), fan(0.96, 0.21, 1.55, 0.34), blk(1.62, 0.14, DK, 0.85, 0.5, 1.25, WHITE), fan(1.8, 0.2, 1.7, 0.4), vents(1.74, 1.2, 0.6, 5, 0.645),
  blk(2.6, 0.14, DK, 0.95, 0.5, 0.9, NAVY), blk(2.7, 0.2, 1.35, 0.72, 0.36, 0.22, WHITE), wy(0.35, 1.02, 1.15, 0.1, 0.645, WHITE[0]), wy(2.6, 1.02, 0.95, 0.1, 0.645, WHITE[0]), line([P(1.5, 0.66, 1.3), P(1.56, 0.8, 1.3), P(1.56, 0.8, 0.5)], DARK[1], 3),
));

/** A plate in the floor and, for the back row, a post with contacts and a lamp. */
const Dock = memo(({ i, on }: { i: number; on: boolean }) => {
  const [x, y] = HOME[i]!, Y = y - 0.42, lamp = on ? DOCK.charge : DOCK.empty, hum = spin(on ? 'blink 3.2s ease-in-out infinite' : 'none');
  return all(i < 4 && all(blk(x - 0.25, Y - 0.17, DK, 0.5, 0.17, 1.32, WHITE), wy(x - 0.19, 0.55, 0.38, 1.05, Y, DEEP[1]), ...[0.8, 0.9, 1.0].map((z) => wy(x - 0.12, z, 0.24, 0.035, Y, MARK)), <g style={hum}>{wy(x - 0.19, 1.65, 0.38, 0.06, Y, lamp)}</g>),
    flat(x - 0.29, y - 0.29, 0.58, 0.58, DK, '#415C7E'), <path d={flD(x - 0.24, y - 0.24, 0.48, 0.48, DK)} fill="none" stroke={lamp} strokeWidth="1.6" style={hum} />);
});

const BOARD = 0.262, WIDTH = 0.79;
const Board = memo(() => all(
  blk(4.15, 0.18, DK, 0.1, 0.12, 0.7, DARK, 0.2), blk(6.35, 0.18, DK, 0.1, 0.12, 0.7, DARK, 0.2), blk(4.02, 0.14, 0.98, 2.62, 0.12, 1.3, WHITE), wy(4.08, 1.04, 2.5, 1.18, BOARD, SCREEN),
  ...COL.map((x, i) => wy(x - WIDTH / 2, 1.98, WIDTH, 0.21, BOARD, ['#EBC16B', '#C2553F', '#4E9A78'][i]!)), segs(COL.slice(1).map((x) => [P(x - 0.415, BOARD, 1.1), P(x - 0.415, BOARD, 1.95)]), '#55749A', 1.2),
));
/** One lamp per CI step, lit from the bottom up. */
const Tower = memo(({ lamps }: { lamps: string }) => {
  const x = 7.08, y = 0.4;
  return all(blk(6.85, 0.2, DK, 0.46, 0.4, 0.95, WHITE), wy(6.92, 1.05, 0.32, 0.24, 0.602, SCREEN), line([P(6.96, 0.6, 1.13), P(7.05, 0.6, 1.19), P(7.18, 0.6, 1.12)], '#7ED0A6', 1.4), lights(6.93, 0.92, 0.602, [MARK, '#C2553F', '#4E9A78']), wy(6.92, 0.55, 0.32, 0.26, 0.602, '#C9D0D6'), text(P(6.98, 0.605, 0.6), 'wall', 11, DEEP[1], 'CI', 700), drum(x, y, 1.4, 0.03, 0.1, DARK[1], DARK[1]),
    ...lamps.split(' ').map((state, i) => { const c = CI_LAMP[state as keyof typeof CI_LAMP], z = 1.5 + i * 0.2; return all(<g style={spin(state === 'run' ? 'blink 1.1s ease-in-out infinite' : 'none')}>{drum(x, y, z, 0.1, 0.18, c, c)}</g>, drum(x, y, z + 0.18, 0.105, 0.02, DARK[1], DARK[1])); }));
});
const Shelf = memo(() => all(
  ...[8.0, 9.9].map((x) => box(x, 0.14, DK, 0.07, 0.07, 1.6, NAVY)),
  ...[0.62, 1.08, 1.54].flatMap((z, r) => [blk(8.0, 0.14, z, 1.97, 0.46, 0.05, YELLOW, 0.2), ...range(4).flatMap((i) => { const x = 8.1 + i * 0.47; return [blk(x, 0.2, z + 0.05, 0.38, 0.36, 0.22, [BLUE, DEEP, WHITE][(i + r) % 3]!, 0.4), wy(x + 0.1, z + 0.12, 0.18, 0.08, 0.562, WHITE[0])]; })]),
  ...[8.0, 9.9].map((x) => box(x, 0.54, DK, 0.07, 0.07, 1.6, NAVY)),
));
const Tools = memo(({ alarm }: { alarm: boolean }) => all(
  blk(11.1, 0.14, DK, 0.08, 0.1, 1.7, DARK, 0.2), blk(12.72, 0.14, DK, 0.08, 0.1, 1.7, DARK, 0.2), blk(11.0, 0.12, 1.12, 1.9, 0.08, 0.95, BLUE), <path d={wyD(11.07, 1.19, 1.76, 0.81, 0.202)} fill="none" stroke="#AFCAE6" strokeWidth="1" />,
  segs([11.3, 11.62, 11.94, 12.26, 12.58].map((x, i) => [P(x, 0.21, 1.9), P(x, 0.21, [1.45, 1.35, 1.5, 1.38, 1.46][i])]), WHITE[0], 3), path(wyD(11.2, 1.4, 0.2, 0.12, 0.215) + wyD(11.84, 1.44, 0.2, 0.1, 0.215) + wyD(12.48, 1.38, 0.2, 0.14, 0.215), DEEP[1]),
  blk(13.05, 0.16, DK, 0.75, 0.46, 0.72, YELLOW), ...[0.52, 0.73, 0.94].map((z) => all(wy(13.1, z, 0.65, 0.17, 0.622, '#F2CB74'), wy(13.32, z + 0.07, 0.2, 0.03, 0.624, '#A88F59'))), blk(13.12, 0.22, 1.17, 0.36, 0.3, 0.14, DARK),
  drum(13.64, 0.38, 1.17, 0.09, 0.05, DARK[1], DARK[1]), <g style={spin(alarm ? 'blink 1.6s ease-in-out infinite' : 'none')}>{drum(13.64, 0.38, 1.22, 0.075, 0.17, alarm ? '#C04A38' : '#B9C2CA', alarm ? '#D8705F' : '#D3D9DE')}</g>,
));

/** The names of the areas on free-standing signs, and the words on the board and the floor. */
const plate = (x: number, w: number, s: string, y: number, z: number, posts = false) => all(...(posts ? [x + 0.08, x + w - 0.14].map((a) => blk(a, y, DK, 0.06, 0.06, z - DK, DARK, 0.2)) : []), blk(x, y, z, w, 0.08, 0.36, NAVY), text(P(x + 0.13, y + 0.081, z + 0.1), 'wall', 14, '#FFFFFF', s));
const Signs = memo(({ lang }: { lang: Lang }) => { const en = lang === 'en'; return all(plate(en ? 2.32 : 2.54, en ? 1.46 : 1.06, ROOMS.charge[lang], 0.03, 1.95, true), plate(8.0, en ? 1.66 : 1.54, ROOMS.issue[lang], 0.03, 2.1, true)); });
const Words = memo(({ lang }: { lang: Lang }) => {
  const en = lang === 'en';
  return all(plate(4.02, en ? 1.6 : 1.38, ROOMS.pr[lang], 0.16, 2.28), plate(11.0, en ? 1.14 : 0.98, ROOMS.fix[lang], 0.12, 2.07), ...WAITS.map((w, i) => text(P(COL[i]! - 0.34, BOARD, 2.03), 'wall', 9.5, i ? '#FFFFFF' : '#4A3B14', w[lang])),
    ...STATIONS.map((s, i) => text(P([0.45, 2.75, 4.35, 6.85, 9.1][i]!, 8.06), 'floor', 15.5, '#4A5B70', s[lang])), text(P(11.98, 8.66), 'floor', 13, '#4A5B70', 'DEV', 700), text(P(12.98, 8.66), 'floor', 13, '#4A5B70', 'PROD', 700));
});

export const Back = ({ docks, lamps, alarm, lang }: { docks: (boolean | null)[]; lamps: string; alarm: boolean; lang: Lang }) => (
  <Layer z={0}><Shades /><Signs lang={lang} /><Ground />{docks.map((on, i) => (on === null ? null : <Dock key={i} i={i} on={on} />))}<Board /><Tower lamps={lamps} /><Shelf /><Tools alarm={alarm} /><Words lang={lang} /></Layer>
);

// ---------- tables: in front of people in the rooms
const table = (x: number, y: number, dx: number, dy: number, top: Tone) => all(...([[0.05, 0.05], [dx - 0.13, 0.05], [0.05, dy - 0.13], [dx - 0.13, dy - 0.13]] as const).map(([a, b]) => box(x + a, y + b, DK, 0.08, 0.08, 0.47, NAVY)), blk(x + 0.05, y + 0.05, 0.58, dx - 0.1, dy - 0.1, 0.05, NAVY, 0.1), blk(x, y, TZ - 0.1, dx, dy, 0.1, top));
export interface Sheet { on: boolean; mark: 'ok' | 'bad' | 'fix' | '' }
const Doc = ({ x, s }: { x: number; s: Sheet }) => {
  if (!s.on) return null;
  const [a, b] = P(x + 0.52, 2.5, TZ), y = 2.16;
  const sign = { ok: `M${n(a - 5.5)} ${n(b)}l4 3.2l7.5 -5.6`, bad: `M${n(a - 4.5)} ${n(b - 3)}l9 6M${n(a + 4.5)} ${n(b - 3)}l-9 6`, fix: `M${n(a - 5)} ${n(b - 1.6)}h10M${n(a)} ${n(b - 5)}v6.8M${n(a - 5)} ${n(b + 4)}h10` };
  return all(flat(x, y, 0.72, 0.52, TZ + 0.005, '#FFFFFF'), <path d={flD(x, y, 0.72, 0.52, TZ + 0.005)} fill="none" stroke="#B9C2CA" strokeWidth=".8" />, ...([[0.34, '#A3AEB8'], [0.5, '#8FB3A2'], [0.42, '#8FB3A2'], [0.3, '#D09A86'], [0.46, '#A3AEB8']] as const).map(([w, c], i) => flat(x + 0.07, y + 0.06 + i * 0.09, w, 0.04, TZ + 0.006, c)),
    s.mark ? all(<ellipse cx={n(a)} cy={n(b)} rx="13" ry="7.5" fill={{ ok: '#3F8566', bad: '#B4432F', fix: '#9A7426' }[s.mark]} />, <path d={sign[s.mark]} fill="none" stroke="#FFFFFF" strokeWidth={s.mark === 'fix' ? 1.8 : 2} />) : null);
};
const Letter = ({ x }: { x: number }) => all(box(x, 2.16, TZ, 0.42, 0.3, 0.05, 'paper'), line([P(x, 2.16, TZ + 0.05), P(x + 0.21, 2.34, TZ + 0.05), P(x + 0.42, 2.16, TZ + 0.05)], '#58718F', 1.3));
const Desks = memo(() => all(table(4.75, 2.0, 2.35, 0.85, WHITE), flat(4.85, 2.08, 2.15, 0.69, TZ, '#E7EBEE')));
const Screen = memo(() => all(blk(5.79, 2.12, TZ, 0.38, 0.05, 0.3, DARK), wy(5.82, TZ + 0.04, 0.32, 0.22, 2.172, BLUE[0]), blk(5.83, 2.36, TZ, 0.3, 0.2, 0.04, DARK)));
const Counter = memo(() => all(blk(8.3, 2.0, DK, 1.75, 0.7, 0.48, NAVY), path([8.42, 8.95, 9.48].map((x) => wyD(x, 0.55, 0.46, 0.28, 2.702)).join(''), '#5C7A9C'), blk(8.24, 1.95, TZ - 0.09, 1.87, 0.8, 0.09, WHITE), blk(8.99, 2.12, TZ, 0.34, 0.38, 0.12, BLUE), flat(9.03, 2.16, 0.26, 0.3, TZ + 0.12, '#FFFFFF')));
const Bench = memo(() => all(table(11.3, 1.95, 2.45, 0.95, STEEL), blk(12.11, 2.12, TZ, 0.36, 0.24, 0.15, YELLOW), line([P(12.18, 2.24, TZ + 0.15), P(12.18, 2.24, TZ + 0.23), P(12.4, 2.24, TZ + 0.23), P(12.4, 2.24, TZ + 0.15)], DARK[1], 2)));
export const Tables = ({ sheets, letters }: { sheets: Sheet[]; letters: boolean[] }) => (
  <>
    <Layer z={TABLES.pr}><Desks /><Doc x={5.0} s={sheets[0]!} /><Screen /><Doc x={6.22} s={sheets[1]!} /></Layer>
    <Layer z={TABLES.is}><Counter />{letters[0] && <Letter x={8.5} />}{letters[1] && <Letter x={9.4} />}</Layer>
    <Layer z={TABLES.fix}><Bench /></Layer>
    <Rails />
  </>
);

/** The rails toward the hall are in front of whoever is on the deck. On the steps people pass between the two sides. */
const Rack = memo(() => {
  const x = 12.1, w = 1.98, y = 4.02, dy = 0.62, legs = (at: number) => [0, w / 2 - 0.03, w - 0.07].map((o) => box(x + o, at, 0, 0.07, 0.07, 1.78, NAVY));
  return all(...legs(y), ...[0.06, 0.62, 1.18].flatMap((z, r) => [blk(x, y, z, w, dy, 0.05, YELLOW, 0.2), ...range(4).map((i) => (i + r * 2) % 5 !== 4 && carton(x + 0.1 + i * 0.47, y + 0.08, z + 0.05, 0.4, 0.46, [0.36, 0.3, 0.4][(i + r) % 3]!))]), ...legs(y + dy - 0.07));
});
const Rails = memo(() => { const [[a, b], [c, e]] = STAIRS; return (
  <>
    <Layer z={RAILS.side}>{rail([[13.94, 0.06], [13.94, 3.84]], DK)}</Layer>
    <Layer z={RAILS.behind}>{all(rail([[0.06, 3.84], [a, 3.84]], DK), rail([[b, 3.84], [c, 3.84]], DK), rail([[e, 3.84], [13.94, 3.84]], DK), slope(a), slope(c))}</Layer>
    <Layer z={RAILS.front}>{all(slope(b), slope(e))}<Rack /></Layer>
  </>
); });

// ---------- the line. Boxes ride between the backs of the machines and their fronts.
const BUILD = [2.45, 3.7] as const, UPLOAD = [7.05, 8.25] as const;
const Conveyor = memo(() => all(
  ...range(10).flatMap((i) => { const x = 0.75 + i * 1.09; return [box(x, 6.12, 0, 0.09, 0.09, 0.4, DARK), box(x, 6.9, 0, 0.09, 0.09, 0.4, DARK), line([P(x + 0.05, 6.2, 0.12), P(x + 0.05, 6.95, 0.12)], DARK[1], 3)]; }),
  blk(0.4, 6.05, 0.36, 10.4, 1.0, 0.18, STEEL), wy(0.4, 0.36, 10.4, 0.05, 7.05, NAVY[1]), flat(0.46, 6.14, 10.28, 0.82, 0.545, PIT),
  segs(range(68).map((i) => [P(0.56 + i * 0.15, 6.16, 0.55), P(0.56 + i * 0.15, 6.94, 0.55)]), '#59646F', 2.6), segs(range(68).map((i) => [P(0.53 + i * 0.15, 6.16, 0.555), P(0.53 + i * 0.15, 6.94, 0.555)]), '#7D8994', 0.8),
  ...range(18).map((i) => { const [a, b] = P(0.7 + i * 0.58, 7.055, 0.47); return <ellipse cx={n(a)} cy={n(b)} rx="2.6" ry="3" fill="#5F6A75" />; }), line([P(0.42, 7.0, 0.56), P(10.78, 7.0, 0.56)], MARK, 2),
  blk(0.5, 5.98, 0.54, 0.06, 0.06, 0.95, DARK, 0.2), blk(0.5, 7.04, 0.54, 0.06, 0.06, 0.95, DARK, 0.2), blk(0.48, 5.95, 1.49, 0.1, 1.18, 0.1, YELLOW),
));
const MachineBacks = memo(() => all(machineBack(...BUILD), machineBack(...UPLOAD)));
export const Belt = ({ running }: { running: boolean }) => <Layer z={75}><Conveyor />{line([P(0.44, 7.0, 0.56), P(10.76, 7.0, 0.56)], '#FFFFFF', 2, { strokeDasharray: '10 30', style: { animation: 'belt .5s linear infinite', animationPlayState: running ? undefined : 'paused' } })}<MachineBacks /></Layer>;

const status = (x: number, z: number, colour: string) => wy(x - 0.17, z, 0.34, 0.07, MACHINE_FRONT, colour);
/** Puffs from a chimney whose mouth is here. */
const Smoke = ({ at: [x, y] }: { at: Pt }) => <>{[0, -0.7, -1.4].map((s) => <circle key={s} className="puff" style={{ animationDelay: `${s}s` }} cx={n(x)} cy={n(y)} r="6.5" fill="#B3C0CB" />)}</>;
const Build = memo(({ on, lamp }: { on: boolean; lamp: string }) => all(
  machineFront(...BUILD, 1.95, status(3.07, 1.53, lamp), null), on && all(<Smoke at={P(2.82, 6.35, 2.6)} />, <Smoke at={P(3.2, 6.35, 2.44)} />),
  drum(2.82, 6.35, 1.95, 0.12, 0.62, 'url(#steel)', '#D3D9DE', DEEP[1]), drum(3.2, 6.35, 1.95, 0.1, 0.46, 'url(#steel)', '#D3D9DE', DEEP[1]), blk(2.85, 6.62, 1.95, 0.55, 0.3, 0.12, WHITE),
));
const tip = P(7.95, 6.4, 2.92);
const Upload = memo(({ on, lamp }: { on: boolean; lamp: string }) => all(
  machineFront(...UPLOAD, 2.15, status(7.65, 1.72, lamp), on && <g style={spin('beam 1.5s ease-in-out infinite')}>{wy(7.23, 0.64, 0.84, 0.06, MACHINE_FRONT, '#FFE9AE')}</g>),
  blk(7.14, 6.15, 2.15, 0.6, 0.8, 0.4, WHITE), vents(7.21, 2.26, 0.44, 4, 6.952), fan(7.25, 6.24, 2.55, 0.36), blk(7.82, 6.25, 2.15, 0.28, 0.62, 0.26, DARK), drum(7.95, 6.4, 2.41, 0.02, 0.5, '#8B97A3', '#8B97A3'), drum(7.95, 6.7, 2.41, 0.02, 0.36, '#8B97A3', '#8B97A3'),
  on && [0, -0.6].map((s) => <circle key={s} className="ping" style={{ animationDelay: `${s}s`, transformOrigin: `${n(tip[0])}px ${n(tip[1])}px` }} cx={n(tip[0])} cy={n(tip[1])} r="11" fill="none" stroke="#5DAF89" strokeWidth="1.6" />), <circle cx={n(tip[0])} cy={n(tip[1])} r="2.8" fill={on ? '#5DAF89' : '#8B97A3'} />,
));
const Checkout = memo(() => all(blk(1.7, 7.4, 0, 0.3, 0.24, 0.85, WHITE), wy(1.74, 0.6, 0.22, 0.17, 7.64, SCREEN), lights(1.75, 0.48, 7.64, ['#6FBF94', MARK])));
/** The first arm rolls tape over the lid, the second presses the version on. */
const roll = ([x, y]: Pt) => <><path d={`M${n(x - 9)} ${n(y - 1)}h18v5h-18z`} fill="#4A5563" /><circle cx={n(x)} cy={n(y + 4)} r="7.5" fill="#EAD9B4" /><circle cx={n(x)} cy={n(y + 4)} r="3" fill="#4A5563" /></>;
const press = ([x, y]: Pt) => <><path d={`M${n(x - 5)} ${n(y - 1)}h10v5h-10z`} fill="#4A5563" /><path d={`M${n(x - 9)} ${n(y + 4)}h18v5h-18z`} fill="#C2553F" /></>;
const Tape = memo(({ on }: { on: boolean }) => <Arm x={6.38} y={7.36} elbow={[6.5, 7.0, 1.95]} wrist={[5.25, 6.6, 2.08]} tip={1.6} on={on} tool={roll} />);
const Stamp = memo(({ on }: { on: boolean }) => <Arm x={9.75} y={7.45} elbow={[9.25, 7.25, 1.6]} wrist={[9.9, 6.6, 2.0]} tip={1.6} on={on} tool={press} />);
const wheel = (x: number, y: number, r: number) => { const [a, b] = P(x, y, r); return <g transform={`matrix(.866 .5 0 1 ${n(a)} ${n(b)})`}><circle r={r * 50} fill="#1F262F" /><circle r={r * 28} fill={MARK} /><circle r={r * 11} fill={DARK[1]} /></g>; };
const Forklift = memo(() => {
  const x = 12.35, y = 9.52, bars = (v: number, c: string) => segs([[P(x + 0.06, y + v, 0.44), P(x + 0.12, y + v, 1.24)], [P(x + 0.72, y + v, 0.68), P(x + 0.66, y + v, 1.24)]], c, 3);
  return all(shadows(0, 0.42, [[11.55, y + 0.05, 2.2, 0.75]]), pallet(11.5, y, 0.72, 0.68, 0.04), carton(11.54, y + 0.04, 0.17, 0.62, 0.6, 0.36), carton(11.56, y + 0.08, 0.53, 0.56, 0.5, 0.3),
    ...[0.1, 0.52].map((v) => box(x - 0.1, y + v, 0.04, 0.07, 0.06, 1.35, DARK)), box(x - 0.1, y + 0.1, 0.7, 0.07, 0.48, 0.06, DARK), blk(x, y + 0.08, 0.14, 1.0, 0.52, 0.3, YELLOW), blk(x + 0.55, y + 0.06, 0.44, 0.48, 0.56, 0.24, YELLOW), blk(x + 0.32, y + 0.18, 0.44, 0.22, 0.32, 0.12, DARK), blk(x + 0.44, y + 0.18, 0.5, 0.07, 0.32, 0.32, DARK),
    bars(0.1, DARK[0]), wheel(x + 0.2, y + 0.62, 0.17), wheel(x + 0.8, y + 0.62, 0.17), bars(0.58, DARK[1]), blk(x + 0.04, y + 0.06, 1.24, 0.7, 0.56, 0.06, DARK));
});
export const Machines = ({ act, lamp1, lamp3 }: { act: boolean[]; lamp1: string; lamp3: string }) => (
  <>
    <Layer z={92}><Checkout /><Build on={!!act[1]} lamp={lamp1} /><Tape on={!!act[2]} /><Upload on={!!act[3]} lamp={lamp3} /><Stamp on={!!act[4]} /></Layer>
    <Layer z={138}><Forklift /></Layer>
  </>
);
