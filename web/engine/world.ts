// Places on the floor, in world units. x runs along the back wall, y toward the street, z up.
import { words } from '../../shared/text.ts';
export const W = 1100, H = 880;
export const DECK = 0.45, HALL = 3.3, LANE = 5.6, BELT = 0.55, CY = 6.55, TABLE = 1.02;
/** The five stations of the line, and where the robot stands beside each. */
export const ST = [1.05, 3.05, 5.2, 7.6, 9.9], BESIDE = [0.25, 0.25, 0.3, 0.42, 0.3];
export const HOME = [[0.8, 1.28], [1.5, 1.28], [2.2, 1.28], [2.9, 1.28], [1.0, 2.2], [1.7, 2.2], [2.4, 2.2], [3.1, 2.2]] as const;
/** The office: desks along the front, in the order they fill up. */
export const DESKS = [4.75, 8.7, 2.75, 10.6], DESK_Y = 9.72, PASS = 9.12, ENTRY = 7.1, FRONT = 10.4, STREET = 13.7;
/** The glass walls between the rooms: charging, review, issues, repair. */
export const GLASS = [3.8, 7.4, 10.4] as const;
export const PR_X = [5.35, 6.58], IS_X = [8.75, 9.65], FIX_X = [12.2, 13.4], FIX_BOX = [11.7, 12.9], DOOR = { pr: 4.25, is: 7.85, fix: 10.85 };
/** The wall board: three columns, and the place to stand in front of each. */
export const COL = [4.48, 5.32, 6.16], AT_WALL = 0.75, WAITS = [words('Review', '리뷰'), words('Fix', '수정'), words('Merge', '머지')];

export const px = (x: number, y: number) => Math.round((472 + (x - y) * 43.3) * 10) / 10;
export const py = (x: number, y: number, z: number) => Math.round((201 + (x + y) * 25 - z * 50) * 10) / 10;
/** Slots 0 to 5 are the DEV pallet, 6 to 11 the PROD pallet: three along, two high. */
export const slot = (s: number) => { const c = Math.floor(s / 6), a = s % 3, h = Math.floor((s % 6) / 3); return { x: 11.9 + c * 1.3, y: 6.4 + a * 0.75, z: 0.14 + h * 0.58, zi: 96 + c * 6 + a * 2 + h }; };
export const lane = (y: number) => (y < 4.8 ? 35 : 55);
/** Inside the rooms things stack from left to right, so a glass wall covers what stands left of it. A table covers whoever stands behind it. */
export const INNER = 2.6, inner = (x: number) => 10 + 1.7 * x, TABLES = { pr: 22, is: 27, fix: 33 };
/** Stacking order at a point. The office is in front of the line, and the street is in front of the door. */
export const depth = (x: number, y: number) => (y > FRONT + 0.001 ? 320 + y : y > 9.3 ? 110 + 2 * x : y > 7.6 ? 109 : y < INNER ? inner(x) : lane(y) + x);

// The view: before signing in the door stands small in an empty field (FAR). Signing in brings the view up to the door (NEAR), then it pulls back over the whole floor.
// Each is the point of the drawing in the middle and how much of it is in sight.
export const FAR = { x: 250, y: 645, w: 580, h: 720 }, NEAR = { x: 300, y: 615, w: 290, h: 345 }, PULL = 1900, COME = 1600;
/** The drawing at the door runs from here to here. Side by side, it and the sign-in stand together in the middle of the page with this gap. */
export const SPAN = [115, 408] as const, GAP = 88;

/** Body and shade of the robots, by repository. */
export const TONE = [['#B48A45', '#8E6B31'], ['#7C4450', '#5E323C'], ['#34465A', '#26343F'], ['#66735A', '#4D5843'], ['#8798A3', '#677781'], ['#4F4A63', '#3A364A'], ['#3A3F43', '#292D31'], ['#A8937A', '#86745E']] as const;
/** Shirt, its shade and hair of the people, by desk. */
export const LOOK = [['#ECEAE3', '#D3D1C9', '#3A302A'], ['#5B6468', '#474F53', '#8B7A66'], ['#A9A596', '#8E8A7C', '#23272B'], ['#3F464B', '#30363A', '#6B4F3C']] as const;
export const CI_LAMP = { off: '#BBC0BD', run: '#E2B95C', ok: '#7FA67B', bad: '#C04A38' };
export const MACHINE_LAMP = { off: '#8A9194', run: '#E9CF95', ok: '#8DB08A', bad: '#C04A38' };
export const DOCK = { charge: '#A9C49B', empty: '#6D757A' };
export const ROOMS = { charge: words('Charging', '충전실'), pr: words('PR review', 'PR 검수실'), issue: words('Issue desk', '이슈 접수대'), fix: words('Repair', '수리실'), line: words('Packing line', '포장 라인'), ship: words('Shipping', '출고장') };
