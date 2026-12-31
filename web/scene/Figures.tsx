// The robots on the staff and the people signed in with GitHub. Origin at the feet.
import type { CSSProperties } from 'react';

const show = (on: boolean): CSSProperties | undefined => (on ? undefined : { display: 'none' });

export interface RobotLook { tone: string; dark: string; eyes: boolean; shut: boolean; tool: boolean; sheet: boolean }
/** The body and the crown take the repository's colour. From behind only the vents show. */
export const Robot = ({ w }: { w: RobotLook }) => {
  const front = (
    <>
      <rect x="-6.4" y="-53" width="15.6" height="9" rx="3" fill="#23272B" />
    </>
  );
  const leg = (c: string, x: number) => (
      <g className={c}><path d={`M${x} -16V-4`} stroke="#51575C" strokeWidth="3.4" />
      <circle cx={x} cy="-9.6" r="2.3" fill="#363B40" />
      <path d={`M${x - 3.4} 0V-2.4Q${x - 3.4} -4.8 ${x - 1} -4.8H${x + 1.4}Q${x + 4} -4.8 ${x + 4} -2V0z`} fill="#2B3034" /></g>
  );
  const arm = (x: number, k: number) => (
    <>
      <path d={`M${x} -35L${x + 4 * k} -22`} stroke="#51575C" strokeWidth="3" />
      <path d={`M${x + 2.3 * k} -27.6L${x + 3.8 * k} -22.6`} stroke="#E4E5E0" strokeWidth="5" strokeLinecap="round" />
      <path d={`M${x + 2.6 * k} -19.8l${0.2 * k} 3.2M${x + 5.8 * k} -20.6l${1.2 * k} 3`} stroke="#363B40" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx={x + 0.4 * k} cy="-34.8" r="3.2" fill={w.dark} />
    </>
  );
  return (
    <>
      {leg('l1', -4)}{leg('l2', 4)}
      <g className="bd"><path d="M-5.6 -18.6H5.6V-15H-5.6z" fill="#363B40" />
      <g className="bk">{arm(-8, -1)}</g>
      <path d="M-7 -39H7Q9.8 -39 9.7 -36.2L8.8 -19.8Q8.6 -17 5.8 -17H-5.8Q-8.6 -17 -8.8 -19.8L-9.7 -36.2Q-9.8 -39 -7 -39z" fill={w.tone} />
      <path d="M4.4 -39H7Q9.8 -39 9.7 -36.2L8.8 -19.8Q8.6 -17 5.8 -17H4.4z" fill="#000000" opacity=".16" />
      <path d="M-8.9 -23H8.9" stroke={w.dark} strokeWidth="1.2" />
      <path d="M-3.4 -42.4H3.4V-38.6H-3.4z" fill="#363B40" />
      <g style={show(w.eyes || w.shut)}><rect x="-5.8" y="-34.6" width="8.4" height="6.8" rx="1.2" fill="#F3F3F0" />
      <path d="M-3.8 -32.4h4.4M-3.8 -30h2.6" stroke="#8D918E" strokeWidth="1" /></g>
      <g className="hd"><path d="M-3 -58.6V-59.6Q-3 -61.4 -1.2 -61.4H1.2Q3 -61.4 3 -59.6V-58.6z" fill="#CDAE74" />
      <path d="M-12.2 -51.6H12.2V-45.6H-12.2z" fill="#51575C" />
      <rect x="-10.6" y="-59" width="21.2" height="17.6" rx="4.6" fill="#F4F4F0" />
      <path d="M-10.6 -54.6A4.6 4.6 0 0 1 -6 -59H6A4.6 4.6 0 0 1 10.6 -54.6z" fill={w.tone} />
      <path d="M5.6 -59H6A4.6 4.6 0 0 1 10.6 -54.4V-46A4.6 4.6 0 0 1 6 -41.4H5.6z" fill="#000000" opacity=".11" />
      <path d="M-5 -50.6H5M-5 -48.2H5M-5 -45.8H5" stroke="#C1C3BF" strokeWidth="1" />
      <g style={show(w.eyes)}>{front}<path className="ey" d="M.2 -50.1v3.2M5.8 -50.1v3.2" stroke="#F2E0AE" strokeWidth="2" strokeLinecap="round" /></g>
      <g style={show(w.shut)}>{front}<path d="M-1.4 -48.2h3.2M4.2 -48.2h3.2" stroke="#A3997C" strokeWidth="1.3" strokeLinecap="round" /></g></g>
      <g className="am">{arm(8, 1)}
      <g style={show(w.tool)}><path d="M12 -21L16 -9" stroke="#A98C55" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M11.6 -8.4l8.4 -2.8l1.4 4l-8.4 2.8z" fill="#2B3034" /></g>
      <g style={show(w.sheet)}><path d="M8.6 -28.4L18.8 -31.4L22.4 -18.6L12.2 -15.6z" fill="#FBFBF8" stroke="#8D918E" strokeWidth=".8" />
      <path d="M11.4 -26.2l6 -1.8M12.2 -23.2l6 -1.8M13 -20.2l3.6 -1.1" stroke="#6D7370" strokeWidth="1" /></g></g></g>
    </>
  );
};

export interface PersonLook { tone: string; dark: string; hair: string; eyes: boolean; back: boolean; legs: boolean; sit: boolean; bag: boolean; cup: boolean }
export const Someone = ({ w }: { w: PersonLook }) => (
    <>
      <g style={show(w.legs)}><g className="l1"><rect x="-6.4" y="-21" width="5.4" height="21" rx="2.3" fill="#3F464B" /></g>
      <g className="l2"><rect x="1" y="-21" width="5.4" height="21" rx="2.3" fill="#3F464B" /></g></g>
      <g style={show(w.sit)}><path d="M-3 -13L6 -8.5V1M3 -14.5L12 -10V-1" fill="none" stroke="#3F464B" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" /></g>
      <g className="bd"><path className="bk" d="M-7.4 -35L-10.6 -22.5" stroke={w.dark} strokeWidth="4.6" strokeLinecap="round" />
      <path d="M-8.2 -36C-8.2 -42.6 8.2 -42.6 8.2 -36L9 -18.4C6 -15.8 -6 -15.8 -9 -18.4z" fill={w.tone} />
      <path d="M3 -40.8C6.4 -40.2 8.2 -38.6 8.2 -36L9 -18.4C7.4 -17.2 5.4 -16.6 3.2 -16.4z" fill="#000000" opacity=".12" />
      <g className="hd"><circle cx="0" cy="-48" r="8.6" fill="#E9DDCD" />
      <path d="M2.6 -56.2A8.6 8.6 0 0 1 2.6 -39.8A11 11 0 0 0 2.6 -56.2z" fill="#000000" opacity=".1" />
      <g className="ey" style={show(w.eyes)}><circle cx="1.2" cy="-46.4" r="1.25" fill="#23272B" />
      <circle cx="5.8" cy="-46.4" r="1.25" fill="#23272B" /></g>
      <path d="M-9.2 -44.6C-12 -60.5 9.6 -63 9.6 -49.8C6 -50.2 2.6 -51.8 .4 -54C-1.6 -51.4 -5 -50.4 -6 -46.4C-6.6 -44 -8.6 -43.4 -9.2 -44.6z" fill={w.hair} />
      <circle cx="0" cy="-49" r="9.2" fill={w.hair} style={show(w.back)} /></g>
      <g style={show(w.bag)}><path d="M-6 -39L7 -24" stroke="#6D5545" strokeWidth="1.8" />
      <rect x="4" y="-26" width="9.6" height="10" rx="1.6" fill="#80685A" />
      <path d="M4 -22.6h9.6" stroke="#544238" strokeWidth="1" /></g>
      <g className="am"><path d="M7.4 -35L10.6 -22.5" stroke={w.dark} strokeWidth="4.6" strokeLinecap="round" />
      <g className="cup" style={show(w.cup)}><path d="M8 -26.6H14L13.2 -20H8.8z" fill="#CDAE74" /><path d="M14 -25.4q2.6 .2 2 2.2t-2.5 1.4" fill="none" stroke="#CDAE74" strokeWidth="1.1" /></g></g></g>
    </>
);
