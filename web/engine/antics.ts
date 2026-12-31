// What people and robots get up to while nothing needs doing. Only for show: a real job always wins.
import { words, type Words } from '../../shared/text.ts';

/** pose: the movement in styles.css, as `.a-<pose>`. */
export interface Antic { pose: string; says: Words }
export const ANTIC_MS = 3800;

export const DESK_ANTICS: Antic[] = [
  { pose: 'sip', says: words('Sipping coffee...', '커피 마시는 중...') },
  { pose: 'sip', says: words('Third coffee today...', '오늘 세 잔째 마시는 중...') },
  { pose: 'stretch', says: words('Stretching...', '스트레칭하는 중...') },
  { pose: 'glare', says: words('Glaring at the code...', '코드 노려보는 중...') },
  { pose: 'glare', says: words('Asking the bug nicely to leave...', '버그한테 나가 달라고 비는 중...') },
  { pose: 'type', says: words('Typing to look busy...', '바빠 보이려고 타자 치는 중...') },
  { pose: 'type', says: words('Naming a variable. Again...', '변수 이름 또 바꾸는 중...') },
  { pose: 'nod', says: words('Not asleep, just thinking...', '조는 거 아니고 생각하는 중...') },
  { pose: 'look', says: words('Looking for the missing semicolon...', '사라진 세미콜론 찾는 중...') },
  { pose: 'look', says: words('Thinking about lunch...', '점심 메뉴 고민하는 중...') },
  { pose: 'shake', says: words('But it worked on my machine...', '내 컴퓨터에선 됐는데...') },
];
export const DOCK_ANTICS: Antic[] = [
  { pose: 'check', says: words('Checking the battery...', '충전 상태 확인하는 중...') },
  { pose: 'check', says: words('99%. Still 99%...', '99%에서 안 올라가는 중...') },
  { pose: 'sway', says: words('Being bored...', '심심해하는 중...') },
  { pose: 'sway', says: words('Waiting for someone to deploy...', '누가 배포 안 하나 기다리는 중...') },
  { pose: 'hop', says: words('Testing the leg motors...', '다리 모터 점검하는 중...') },
  { pose: 'dance', says: words('Dancing while nobody looks...', '아무도 안 볼 때 춤추는 중...') },
  { pose: 'wave', says: words('Waving at the office...', '사무실에 손 흔드는 중...') },
  { pose: 'spin', says: words('Oiling the joints...', '관절에 기름칠하는 중...') },
  { pose: 'look', says: words('Counting the boxes...', '상자 개수 세는 중...') },
  { pose: 'nap', says: words('Dreaming of electric sheep...', '전기양 꿈꾸는 중...') },
];
