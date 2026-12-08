import type { Point, World } from '../../../shared/document';
import { cellKey, lineOfSight } from './sight';
import type {
  CellExposure, Contribution, ExposureInterval, ExposureResult, HandoffEvidence, Sight, SightBlocker, Shot,
  TrailMark,
} from '../model/types';

type Options = Readonly<{ cap: number; observer: Point }>;

/**
 * Build the long exposure.
 *
 * A beat contributes a coloured streak only while the fixed observer actually sees the
 * recoloured body: walls, closed gates and bystanders are tested on the merged world of that
 * beat. Hidden beats are kept aside, never painted in later — so the photo cannot be back-filled.
 * Each cell's colour count is then clipped at the saturation cap.
 */
export function expose(shots: readonly Shot[], intervals: readonly ExposureInterval[], options: Options): ExposureResult {
  const contributions: Contribution[] = [];
  const hidden: Contribution[] = [];
  const trails: TrailMark[] = [];

  for (const shot of shots) {
    const interval = intervals.find(item => shot.tick >= item.start + 1 && item.end >= shot.tick);
    if (!interval) continue;
    shot.world.actors.forEach((actor, index) => {
      const sight = lineOfSight(shot.world, options.observer, actor.position);
      const frame = shot.frames[index];
      const holder = 'holder' in shot.world.beacon ? shot.world.beacon.holder : 0;
      const entry: Contribution = {
        interval: interval.key, tick: shot.tick, cell: actor.position, actor: actor.id, holder,
        visible: sight.visible, sight, action: frame?.action, outcome: frame?.outcome,
      };
      (sight.visible ? contributions : hidden).push(entry);
      if (frame?.outcome.kind !== 'wait') {
        trails.push({ actor: actor.id, tick: shot.tick, cell: actor.position, interval: interval.key, visible: sight.visible });
      }
    });
  }

  const cells = collectCells(contributions, hidden, intervals, options.cap);
  const handoffs = collectHandoffs(shots, intervals, options);
  return {
    cells, contributions, hidden, trails, handoffs,
    ticksExposed: intervals.reduce((total, interval) => total + (interval.end - interval.start), 0),
    cap: options.cap,
  };
}

function collectCells(
  contributions: readonly Contribution[], hidden: readonly Contribution[],
  intervals: readonly ExposureInterval[], cap: number,
): CellExposure[] {
  const grouped = new Map<string, Contribution[]>();
  for (const entry of contributions) {
    const key = cellKey(entry.cell);
    grouped.set(key, [...(grouped.get(key) ?? []), entry]);
  }
  // Cells that are only ever hidden stay clickable, so the photo can prove they were never painted in.
  for (const entry of hidden) {
    const key = cellKey(entry.cell);
    if (!grouped.has(key)) grouped.set(key, []);
  }
  const cells: CellExposure[] = [];
  for (const [key, entries] of grouped) {
    const counts: Record<string, number> = {};
    const raw: Record<string, number> = {};
    for (const interval of intervals) {
      raw[interval.key] = entries.filter(entry => entry.interval === interval.key).length;
      counts[interval.key] = Math.min(raw[interval.key], cap);
    }
    const kept: Contribution[] = [];
    for (const interval of intervals) {
      kept.push(...entries.filter(entry => entry.interval === interval.key).slice(0, cap));
    }
    const cell = { x: Number(key.split(':')[0]), y: Number(key.split(':')[1]) };
    cells.push({
      cell, cap, counts, raw, contributors: kept,
      hidden: hidden.filter(entry => cellKey(entry.cell) === key),
      saturated: intervals.some(interval => raw[interval.key] > cap),
    });
  }
  return cells;
}

/** Handoffs are read from the recorded world transitions, not from coincidences of colour. */
function collectHandoffs(
  shots: readonly Shot[], intervals: readonly ExposureInterval[], options: Options,
): HandoffEvidence[] {
  const results: HandoffEvidence[] = [];
  for (const shot of shots) {
    for (const handoff of shot.world.handoffs) {
      if (handoff.tick !== shot.tick) continue;
      const giver = shot.world.actors.find(actor => actor.id === handoff.from);
      const taker = shot.world.actors.find(actor => actor.id === handoff.to);
      if (!giver || !taker) continue;
      const source: Point = 'position' in shot.world.beacon ? shot.world.beacon.position : giver.position;
      const before = lineOfSight(shots[shot.tick - 2]?.world ?? shot.world, options.observer, source);
      const after = lineOfSight(shot.world, options.observer, source);
      const interval = intervals.find(item => shot.tick >= item.start + 1 && item.end >= shot.tick);
      results.push({
        from: handoff.from, to: handoff.to, tick: handoff.tick, cell: source,
        interval: interval?.key, visible: after.visible, continuous: before.visible && after.visible,
        blocker: !before.visible ? before.blocker : after.visible ? undefined : after.blocker,
        note: evidenceNote(before, after, handoff.tick),
      });
    }
  }
  return results;
}

function evidenceNote(before: Sight, after: Sight, tick: number) {
  if (before.visible && after.visible) return `第 ${tick} 拍交接点前后都可见，同一枚信标亮斑连续`;
  const blocker = (!before.visible ? before.blocker : after.blocker) as SightBlocker | undefined;
  if (blocker?.kind === 'gate') return `第 ${tick} 拍闸门 ${blocker.gate} 未开，交接亮斑被切断，不能算数`;
  if (blocker?.kind === 'wall') return `第 ${tick} 拍墙体 ${blocker.at.x},${blocker.at.y} 挡住交接点，不能算数`;
  if (blocker?.kind === 'actor') return `第 ${tick} 拍分身 ${blocker.actor} 的身体挡住交接点，不能算数`;
  return `第 ${tick} 拍交接点不可见，不能算数`;
}

