import type { Action, Frame, Point, World } from '../../../shared/document';
import { samePoint } from '../../../shared/grid';
import { gatePower, interactWithBeacon } from '../../mechanisms';
import { reachedExit } from '../../goals';
import { obstruction, station } from '../../scene';
import type { Shot, StagePerformance } from '../model/types';

const vectors = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } } as const;

function act(world: World, actor: { id: number; position: Point }, action: Action) {
  if (action === 'wait') {
    return { after: world, position: actor.position, outcome: { kind: 'wait' } as const };
  }
  if (action === 'interact') {
    const result = interactWithBeacon(world, actor);
    return { after: result.world, position: actor.position, outcome: result.outcome };
  }
  const vector = vectors[action];
  const target = { x: actor.position.x + vector.x, y: actor.position.y + vector.y };
  const blocked = obstruction(station, world.gates, target);
  if (blocked) return { after: world, position: actor.position, outcome: blocked };
  const actors = world.actors.map(other => other.id === actor.id ? { ...other, position: target } : other);
  return {
    after: { ...world, actors, gates: gatePower(station, actors) },
    position: target,
    outcome: { kind: 'move' } as const,
  };
}

/** Replay a whole performance the same way the recorder would, keeping every beat. */
export function perform(rounds: readonly (readonly Action[])[]): { shots: Shot[]; final: World; won: boolean } {
  const actors = rounds.map((_, index) => ({ id: index + 1, position: station.spawn }));
  let world: World = {
    tick: 0, actors, beacon: { position: station.beacon }, gates: { A: false, B: false },
    handoffs: [], won: false,
  };
  const shots: Shot[] = [];
  for (let tick = 1; tick <= 60; tick++) {
    world = { ...world, tick };
    const frames: Frame[] = [];
    for (const actor of world.actors) {
      const action = rounds[actor.id - 1][tick - 1] ?? 'wait';
      const result = act(world, actor, action);
      world = result.after;
      frames.push({ action, position: result.position, outcome: result.outcome });
    }
    world = { ...world, won: world.won || reachedExit(station, world, world.actors.length) };
    shots.push({ tick, world, frames });
  }
  const handoffs = world.handoffs;
  let progress = 1;
  for (const handoff of handoffs) if (handoff.from === progress && handoff.to === progress + 1) progress++;
  const finalWinner = world.actors[world.actors.length - 1];
  const holderLast = 'holder' in world.beacon && world.beacon.holder === world.actors.length;
  return { shots, final: world, won: progress - 1 === rounds.length - 1 && holderLast && samePoint(finalWinner.position, station.exit) };
}

export type PerformanceDefinition = Readonly<{
  id: string; label: string; note: string; rounds: readonly (readonly Action[])[];
}>;

export function buildPerformance(definition: PerformanceDefinition): StagePerformance {
  const { shots, final, won } = perform(definition.rounds);
  return {
    id: definition.id,
    label: definition.label,
    note: definition.note,
    tapes: definition.rounds.map((frames, index) => ({
      id: index + 1,
      frames: frames.map(action => ({ action, position: station.spawn, outcome: { kind: 'wait' } })),
    })),
    shots,
    final,
    won,
  };
}
