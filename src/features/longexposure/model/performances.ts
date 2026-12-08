import type { Action } from '../../../shared/document';

export type DemoDefinition = Readonly<{
  id: 'early' | 'late';
  label: string;
  note: string;
  rounds: readonly (readonly Action[])[];
}>;

const BLANK = 60;
const wait = (n: number): Action[] => Array.from({ length: n }, () => 'wait');

/** Write one actor's script from tick (1-based) / action pairs, filled with waits. */
function script(entries: readonly (readonly [number, Action])[]): readonly Action[] {
  const tape: Action[] = wait(BLANK);
  for (const [tick, action] of entries) tape[tick - 1] = action;
  return tape;
}

const hold = (from: number): readonly (readonly [number, Action])[] =>
  Array.from({ length: BLANK - from + 1 }, (_, index) => [from + index, 'wait'] as const);

// Round 1: pick the beacon, then keep plate B pressed for the whole run.
const round1 = script([
  [1, 'wait'], [2, 'wait'], [3, 'up'], [4, 'interact'],
  [5, 'down'], [6, 'down'], [7, 'down'], [8, 'right'],
]);

// Round 2: walk down the west gallery, take the beacon from ghost 1, then cross to plate A.
function round2(plateAArrival: number): readonly Action[] {
  const route: (readonly [number, Action])[] = [
    [9, 'down'], [10, 'down'], [11, 'down'], [12, 'right'],
    [13, 'right'], [14, 'right'], [15, 'up'], [16, 'left'], [17, 'wait'], [18, 'interact'],
  ];
  const climb = plateAArrival - 4;
  for (let step = 0; step < 4; step++) route.push([climb + step, 'up']);
  route.push([plateAArrival, 'left']);
  return script(route);
}

// Round 3: wait beside plate A, take the beacon at tick 32, then exit through both gates.
const round3 = script([
  [1, 'wait'], [2, 'wait'], [3, 'wait'], [4, 'wait'], [5, 'wait'], [6, 'wait'], [7, 'wait'], [8, 'wait'],
  [9, 'right'], [10, 'right'], [11, 'up'], [12, 'up'],
  ...(hold(13) as (readonly [number, Action])[]),
  [32, 'interact'], [33, 'down'], [34, 'down'], [35, 'right'],
  [36, 'right'], [37, 'right'], [38, 'right'], [39, 'right'],
  [40, 'right'], [41, 'right'], [42, 'right'],
]);

export const demoPerformances: readonly DemoDefinition[] = [
  {
    id: 'early',
    label: '开门较早',
    note: '分身 2 在第 23 拍踏上踏板 A，A 门提前打开；第 32 拍仍按原计划交接。',
    rounds: [round1, round2(23), round3],
  },
  {
    id: 'late',
    label: '开门较晚',
    note: '分身 2 在第 31 拍才踏上踏板 A，A 门晚开；交接拍与最终站位保持不变。',
    rounds: [round1, round2(31), round3],
  },
];

export const OBSERVER = { label: '西侧门厅固定机位', point: { x: 0, y: 4 } } as const;

export const SATURATION_CAP = 4;

export const defaultIntervals = [
  { key: 'a', label: '第一段', color: '#7ee6ff', start: 0, end: 18 },
  { key: 'b', label: '第二段', color: '#f6b3ff', start: 18, end: 32 },
  { key: 'c', label: '第三段', color: '#ffe08a', start: 32, end: 44 },
] as const;
