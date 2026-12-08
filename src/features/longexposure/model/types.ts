import type { Action, Frame, Gate, Outcome, Point, Tape, World } from '../../../shared/document';

/** One captured replay beat: the merged world of the whole cast plus the original frame per actor. */
export type Shot = Readonly<{
  tick: number;
  world: World;
  frames: readonly Frame[];
}>;

export type StagePerformance = Readonly<{
  id: string;
  label: string;
  note: string;
  tapes: readonly Tape[];
  shots: readonly Shot[];
  final: World;
  won: boolean;
}>;

export type ExposureInterval = Readonly<{
  key: 'a' | 'b' | 'c';
  label: string;
  color: string;
  start: number;
  end: number;
}>;

export type SightBlocker =
  | Readonly<{ kind: 'wall'; at: Point }>
  | Readonly<{ kind: 'gate'; gate: Gate; at: Point }>
  | Readonly<{ kind: 'actor'; actor: number; at: Point }>;

export type Sight = Readonly<{ visible: boolean; blocker?: SightBlocker }>;

export type Contribution = Readonly<{
  interval: ExposureInterval['key'];
  tick: number;
  cell: Point;
  actor: number;
  holder: number;
  visible: boolean;
  sight: Sight;
  action?: Action;
  outcome?: Outcome;
}>;

export type HandoffEvidence = Readonly<{
  from: number;
  to: number;
  tick: number;
  cell: Point;
  interval?: ExposureInterval['key'];
  visible: boolean;
  continuous: boolean;
  blocker?: SightBlocker;
  note: string;
}>;

export type TrailMark = Readonly<{
  actor: number;
  tick: number;
  cell: Point;
  interval: ExposureInterval['key'];
  visible: boolean;
}>;

export type CellExposure = Readonly<{
  cell: Point;
  cap: number;
  counts: Readonly<Record<string, number>>;
  raw: Readonly<Record<string, number>>;
  contributors: readonly Contribution[];
  hidden: readonly Contribution[];
  saturated: boolean;
}>;

export type ExposureResult = Readonly<{
  cells: readonly CellExposure[];
  contributions: readonly Contribution[];
  hidden: readonly Contribution[];
  trails: readonly TrailMark[];
  handoffs: readonly HandoffEvidence[];
  ticksExposed: number;
  cap: number;
}>;

export type OcclusionDiff = Readonly<{
  cell: Point;
  earlyOnly: number;
  lateOnly: number;
  firstTick: number;
  reason: string;
}>;

export type StageComparison = Readonly<{
  gates: Readonly<Record<Gate, Readonly<{ early: number | null; late: number | null }>>>;
  finalSame: boolean;
  earlyOnlyCells: number;
  lateOnlyCells: number;
  earlyHiddenOnly: number;
  lateHiddenOnly: number;
  samples: readonly OcclusionDiff[];
  earlyHiddenBeacon: number;
  lateHiddenBeacon: number;
  handoffs: Readonly<{ early: readonly HandoffEvidence[]; late: readonly HandoffEvidence[] }>;
  handoffTicksMatch: boolean;
  handoffVisibleBoth: boolean;
}>;
