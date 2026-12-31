// Places on the floor, in world units. x runs along the back wall, y toward the street, z up.
import { words } from '../../shared/text.ts';
export const W = 1100, H = 880;
export const DECK = 0.45, HALL = 3.3, LANE = 5.6, BELT = 0.55, CY = 6.55, TABLE = 1.02;
/** The five stations of the line, and where the robot stands beside each: clear of the big machines, which would hide it. */
export const ST = [1.05, 3.05, 5.2, 7.6, 9.9], BESIDE = [0.1, 0.66, 0.08, 0.8, 0.3];
export const HOME = [[0.8, 1.28], [1.5, 1.28], [2.2, 1.28], [2.9, 1.28], [1.0, 2.2], [1.7, 2.2], [2.4, 2.2], [3.1, 2.2]] as const;
/** The office: desks along the front, in the order they fill up. */
export const DESKS = [4.75, 8.7, 2.75, 10.6], DESK_Y = 9.72, PASS = 9.12, ENTRY = 7.1, FRONT = 10.4, STREET = 13.7;
/** The lines between the areas on the deck: charging, review, issues, repair. */
export const GLASS = [3.8, 7.4, 10.4] as const;
/** The two flights of steps between the deck and the workshop, from and to. */
export const STAIRS = [[1.0, 1.95], [10.55, 11.6]] as const, STEPS = STAIRS.map(([a, b]) => (a + b) / 2);
export const PR_X = [5.35, 6.58], IS_X = [8.75, 9.65], FIX_X = [12.2, 13.4], FIX_BOX = [11.7, 12.9], DOOR = { pr: 4.25, is: 7.85, fix: 10.85 };
/** The wall board: three columns, and the place to stand in front of each. */
export const COL = [4.5, 5.33, 6.16], AT_WALL = 0.75, WAITS = [words('Review', '리뷰'), words('Fix', '수정'), words('Merge', '머지')];

export const px = (x: number, y: number) => Math.round((472 + (x - y) * 43.3) * 10) / 10;
export const py = (x: number, y: number, z: number) => Math.round((201 + (x + y) * 25 - z * 50) * 10) / 10;
/** Slots 0 to 5 are the DEV pallet, 6 to 11 the PROD pallet: three along, two high. */
export const slot = (s: number) => { const c = Math.floor(s / 6), a = s % 3, h = Math.floor((s % 6) / 3); return { x: 11.9 + c * 1.3, y: 6.4 + a * 0.75, z: 0.14 + h * 0.58, zi: 96 + c * 6 + a * 2 + h }; };
export const lane = (y: number) => (y < 4.8 ? 35 : 55);
/** Inside the rooms things stack from left to right. A table covers whoever stands behind it. */
export const INNER = 2.6, inner = (x: number) => 10 + 1.7 * x, TABLES = { pr: 22, is: 27, fix: 33 };
/** The rails of the deck. Whoever is on the steps (CLIMB) is in front of one side of them and behind the other. */
export const RAILS = { side: 50, behind: 52, front: 54 }, CLIMB = 53;
/** Stacking order at a point. The office is in front of the line, and the street is in front of the door. */
export const depth = (x: number, y: number) => (y > FRONT + 0.001 ? 320 + y : y > 9.3 ? 110 + 2 * x : y > 7.6 ? 109 : y < INNER ? inner(x) : y > 3.6 && y < 4.8 ? CLIMB : lane(y) + x);

// The view: before signing in the door stands small in an empty field (FAR). Signing in brings the view a little closer (NEAR), then it pulls back over the whole floor.
// x and y are the point of the drawing in the middle, w and h how much of it is in sight. Keep the zoom small: the browser stretches the picture it made at the smaller size, so a big one looks blurred.
export const FAR = { x: 250, y: 645, w: 580, h: 720 }, NEAR = { x: 300, y: 615, zoom: 1.2 }, PULL = 1900, COME = 1600;
/** The drawing at the door runs from here to here. Side by side, it and the sign-in stand together in the middle of the page with this gap. */
export const SPAN = [115, 408] as const, GAP = 88;

/** Body and shade of the robots, by repository. */
export const TONE = [['#B48A45', '#8E6B31'], ['#7C4450', '#5E323C'], ['#34465A', '#26343F'], ['#66735A', '#4D5843'], ['#8798A3', '#677781'], ['#4F4A63', '#3A364A'], ['#3A3F43', '#292D31'], ['#A8937A', '#86745E']] as const;
/** Shirt, its shade and hair of the people, by desk. */
export const LOOK = [['#ECEAE3', '#D3D1C9', '#3A302A'], ['#5B6468', '#474F53', '#8B7A66'], ['#A9A596', '#8E8A7C', '#23272B'], ['#3F464B', '#30363A', '#6B4F3C']] as const;
export const CI_LAMP = { off: '#C6CED5', run: '#F0BC4E', ok: '#6FBF94', bad: '#C04A38' };
export const MACHINE_LAMP = { off: '#A9B4BE', run: '#F0BC4E', ok: '#6FBF94', bad: '#C04A38' };
export const DOCK = { charge: '#8FDDB6', empty: '#8CA0BA' };
export const ROOMS = { charge: words('Charging', '충전실'), pr: words('PR review', 'PR 검수실'), issue: words('Issue desk', '이슈 접수대'), fix: words('Repair', '수리실'), line: words('Packing line', '포장 라인'), ship: words('Shipping', '출고장') };
