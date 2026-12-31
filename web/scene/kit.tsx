// Isometric drawing kit: world units in, SVG elements out. Everything on the floor is drawn with these.
import { createElement, Fragment, type ReactNode, type SVGProps } from 'react';

export const U = 50;
export type Pt = [number, number];
export type Project = (x: number, y: number, z?: number) => Pt;
type Extra = SVGProps<SVGPathElement>;

export const n = (v: number) => String(+v.toFixed(1));
export const iso = (u: number, ox: number, oy: number): Project => (x, y, z = 0) => [ox + (x - y) * u * 0.866, oy + (x + y) * u * 0.5 - z * u];
export const d = (pts: Pt[]) => `M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L')}z`;
export const seg = (a: Pt, b: Pt) => `M${a.map(n).join(' ')}L${b.map(n).join(' ')}`;
export const path = (dd: string, fill: string, extra: Extra = {}) => <path d={dd} fill={fill} {...extra} />;
export const line = (pts: Pt[], stroke: string, w = 1, extra: Extra = {}) => <path d={`M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L')}`} fill="none" stroke={stroke} strokeWidth={w} {...extra} />;
/** Puts drawings together in order, without needing keys. */
export const all = (...parts: ReactNode[]) => createElement(Fragment, null, ...parts);

const M = {
  plaster: ['#F8F8F5', '#E2E3DF', '#CDCFCB'], stone: ['#EDEEEA', '#D5D7D2', '#C1C3BF'], concrete: ['#D3D5D1', '#B4B7B3', '#A1A4A1'],
  wood: ['#CDBDA8', '#AD9C86', '#988872'], walnut: ['#80685A', '#665145', '#544238'], graphite: ['#51575C', '#363B40', '#292D31'],
  sofa: ['#66706B', '#525B56', '#434B47'], brass: ['#CDAE74', '#A98C55', '#8C7242'], kraft: ['#CBAA82', '#B08E67', '#977753'], sage: ['#9DB098', '#7B9076', '#647860'], pine: ['#667E69', '#4F6652', '#405442'],
  paper: ['#FBFBF9', '#E9EAE6', '#D8DAD6'],
} as const;
/** A named material, or the colours of the top, the left side and the right side. */
export type Material = keyof typeof M | readonly [string, string, string];

export const kit = (P: Project) => {
  const box = (x: number, y: number, z: number, dx: number, dy: number, dz: number, m: Material) => {
    const c = typeof m === 'string' ? M[m] : m, X = x + dx, Y = y + dy, Z = z + dz;
    return all(path(d([P(x, y, Z), P(X, y, Z), P(X, Y, Z), P(x, Y, Z)]), c[0]), path(d([P(x, Y, z), P(X, Y, z), P(X, Y, Z), P(x, Y, Z)]), c[1]), path(d([P(X, y, z), P(X, Y, z), P(X, Y, Z), P(X, y, Z)]), c[2]));
  };
  const flD = (x: number, y: number, dx: number, dy: number, z: number) => d([P(x, y, z), P(x + dx, y, z), P(x + dx, y + dy, z), P(x, y + dy, z)]);
  const wyD = (x: number, z: number, dx: number, dz: number, y: number) => d([P(x, y, z), P(x + dx, y, z), P(x + dx, y, z + dz), P(x, y, z + dz)]);
  const wxD = (y: number, z: number, dy: number, dz: number, x: number) => d([P(x, y, z), P(x, y + dy, z), P(x, y + dy, z + dz), P(x, y, z + dz)]);
  return {
    P, box, flD, wyD, wxD,
    /** Lying flat at height z. */
    flat: (x: number, y: number, dx: number, dy: number, z: number, fill: string, extra?: Extra) => path(flD(x, y, dx, dy, z), fill, extra),
    /** Upright, parallel to the back wall. */
    wy: (x: number, z: number, dx: number, dz: number, y: number, fill: string, extra?: Extra) => path(wyD(x, z, dx, dz, y), fill, extra),
    /** Upright, parallel to the left wall. */
    wx: (y: number, z: number, dy: number, dz: number, x: number, fill: string, extra?: Extra) => path(wxD(y, z, dy, dz, x), fill, extra),
    cube: (x: number, y: number, z: number, s: number, m: Material) => box(x - s / 2, y - s / 2, z, s, s, s, m),
  };
};
export type Kit = ReturnType<typeof kit>;
