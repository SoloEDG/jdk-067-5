import type { Gate, Point, World } from '../../../shared/document';
import { samePoint } from '../../../shared/grid';
import { station } from '../../scene';
import type { Sight, SightBlocker } from '../model/types';

/** Walk the segment between cell centres; the first opaque cell (wall, closed gate, body) wins. */
export function lineOfSight(world: World, from: Point, to: Point): Sight {
  if (samePoint(from, to)) return { visible: true };
  const x0 = from.x + 0.5, y0 = from.y + 0.5;
  const x1 = to.x + 0.5, y1 = to.y + 0.5;
  const dx = x1 - x0, dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 48));
  for (let step = 1; step < steps; step++) {
    const t = step / steps;
    const x = Math.floor(x0 + dx * t), y = Math.floor(y0 + dy * t);
    if (samePoint({ x, y }, to) || samePoint({ x, y }, from)) continue;
    const blocker = opaqueAt(world, { x, y });
    if (blocker) return { visible: false, blocker };
  }
  return { visible: true };
}

function opaqueAt(world: World, cell: Point): SightBlocker | undefined {
  if (station.map[cell.y]?.[cell.x] !== '.') return { kind: 'wall', at: cell };
  for (const gate of ['A', 'B'] as const) {
    if (samePoint(station.gates[gate], cell) && !world.gates[gate]) return { kind: 'gate', gate, at: cell };
  }
  const actor = world.actors.find(item => samePoint(item.position, cell));
  if (actor) return { kind: 'actor', actor: actor.id, at: cell };
  return undefined;
}

/** Cells visible from the fixed observer at this instant. */
export function visibleCells(world: World, observer: Point): Set<string> {
  const cells = new Set<string>();
  for (let y = 0; y < station.map.length; y++) {
    for (let x = 0; x < station.map[y].length; x++) {
      if (station.map[y][x] !== '.') continue;
      if (lineOfSight(world, observer, { x, y }).visible) cells.add(cellKey({ x, y }));
    }
  }
  return cells;
}

export function cellKey(cell: Point) {
  return cell.x + ':' + cell.y;
}

export function describeBlocker(blocker: SightBlocker | undefined) {
  if (!blocker) return '无遮挡';
  if (blocker.kind === 'wall') return `墙体 ${blocker.at.x},${blocker.at.y}`;
  if (blocker.kind === 'gate') return `闸门 ${blocker.gate}`;
  return `分身 ${blocker.actor} 的身体`;
}

/** First beat the gate is powered; power is only re-evaluated when somebody steps. */
export function gateOpenTick(worlds: readonly World[], gate: Gate): number | null {
  for (const world of worlds) if (world.gates[gate]) return world.tick;
  return null;
}

const names: Record<string, string> = { '1,2': '信标点', '2,2': '踏板 A', '2,6': '踏板 B', '5,4': '闸门 A', '9,4': '闸门 B', '11,4': '出口', '1,4': '起点' };

export function cellLabel(cell: Point) {
  return names[cell.x + ',' + cell.y] ?? `${cell.x},${cell.y}`;
}
