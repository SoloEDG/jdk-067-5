import type { Gate, Point, World } from '../../../shared/document';
import { cellKey, cellLabel, gateOpenTick, lineOfSight } from './sight';
import type { ExposureResult, OcclusionDiff, Shot, StageComparison } from '../model/types';

type Options = Readonly<{ cap: number; observer: Point }>;

/** Compare the two performances beat by beat: gate timing, visible cells, and beacon evidence. */
export function compareStages(
  early: readonly Shot[], late: readonly Shot[], exposures: readonly ExposureResult[], options: Options,
): StageComparison {
  const [earlyExposure, lateExposure] = exposures;
  const earlyMap = new Map(earlyExposure.contributions.map(entry => [cellKey(entry.cell), entry]));
  const lateMap = new Map(lateExposure.contributions.map(entry => [cellKey(entry.cell), entry]));

  const gateRows = (['A', 'B'] as const).map(gate => ({
    gate,
    early: gateOpenTick(early.map(shot => shot.world), gate),
    late: gateOpenTick(late.map(shot => shot.world), gate),
  }));

  const samples: OcclusionDiff[] = [];
  for (const tickOf of gateRows) {
    if (tickOf.early === null || tickOf.late === null || tickOf.early === tickOf.late) continue;
    const earlier = tickOf.early < tickOf.late;
    const tick = Math.min(tickOf.early, tickOf.late);
    const watch: Point = { x: 6, y: 4 };
    const earlySight = lineOfSight(early[tick - 1].world, options.observer, watch);
    const lateSight = lineOfSight(late[tick - 1].world, options.observer, watch);
    if (earlySight.visible === lateSight.visible) continue;
    samples.push({
      cell: watch,
      earlyOnly: earlier && earlySight.visible ? 1 : 0,
      lateOnly: !earlier && lateSight.visible ? 1 : 0,
      firstTick: tick,
      reason: `第 ${tick} 拍的机位视线上，${earlier ? '开门较早' : '开门较晚'}能透过${tickOf.gate} 门洞看见${cellLabel(watch)}，另一次演出仍被闸门${tickOf.gate} 挡住。`,
    });
  }

  // Cells hidden in one exposure but lit in the other are direct occlusion差.
  // Being hidden in one run but lit in the other at the same beat is the cleanest occlusion pair.
  const hiddenIndex = (exposure: typeof earlyExposure) => new Map(
    exposure.hidden.map(entry => [cellKey(entry.cell) + '@' + entry.tick + ':' + entry.actor, entry]));
  const earlyHidden = hiddenIndex(earlyExposure);
  const lateHidden = hiddenIndex(lateExposure);
  const litIndex = (exposure: typeof earlyExposure) => new Map(
    exposure.contributions.map(entry => [cellKey(entry.cell) + '@' + entry.tick + ':' + entry.actor, entry]));
  const earlyLit = litIndex(earlyExposure);
  const lateLit = litIndex(lateExposure);
  for (const [key, entry] of [...earlyHidden, ...lateHidden]) {
    const hiddenEarly = earlyHidden.has(key), hiddenLate = lateHidden.has(key);
    if (hiddenEarly === hiddenLate) continue;
    const witness = hiddenEarly ? lateLit.get(key) : earlyLit.get(key);
    if (!witness) continue;
    if (samples.some(sample => cellKey(sample.cell) === cellKey(entry.cell))) continue;
    samples.push({
      cell: entry.cell,
      earlyOnly: hiddenEarly ? 0 : 1,
      lateOnly: hiddenLate ? 0 : 1,
      firstTick: entry.tick,
      reason: `同一格同一拍：${hiddenEarly ? '开门较早' : '开门较晚'}被${blockerText(entry.sight)}挡住，另一场则拍到了分身 ${entry.actor} 的亮带。`,
    });
  }

  const unique = samples.filter((sample, index) =>
    samples.findIndex(item => cellKey(item.cell) === cellKey(sample.cell) && item.firstTick === sample.firstTick) === index);
  return {
    gates: gateRows.reduce((record, row) => ({ ...record, [row.gate]: { early: row.early, late: row.late } }),
      {} as Record<Gate, { early: number | null; late: number | null }>),
    finalSame: sameFinal(early[early.length - 1]?.world, late[late.length - 1]?.world),
    earlyOnlyCells: [...earlyMap.keys()].filter(key => !lateMap.has(key)).length,
    lateOnlyCells: [...lateMap.keys()].filter(key => !earlyMap.has(key)).length,
    earlyHiddenOnly: uniqueHidden(earlyExposure, lateExposure),
    lateHiddenOnly: uniqueHidden(lateExposure, earlyExposure),
    samples: unique,
    earlyHiddenBeacon: hiddenHandoffTicks(earlyExposure),
    lateHiddenBeacon: hiddenHandoffTicks(lateExposure),
    handoffs: { early: earlyExposure.handoffs, late: lateExposure.handoffs },
    handoffTicksMatch:
      earlyExposure.handoffs.length === lateExposure.handoffs.length &&
      earlyExposure.handoffs.every((item, index) => {
        const other = lateExposure.handoffs[index];
        return other !== undefined && other.tick === item.tick && other.from === item.from && other.to === item.to;
      }),
    handoffVisibleBoth:
      earlyExposure.handoffs.every(item => item.continuous) &&
      lateExposure.handoffs.every(item => item.continuous),
  };
}

/** Visible beats where the holder (and with it the beacon) sat behind something. */
/** Beats where a body is hidden in one exposure but on film in the other. */
function uniqueHidden(exposure: ExposureResult, other: ExposureResult) {
  const otherKeys = new Set(other.contributions.map(entry => cellKey(entry.cell) + '@' + entry.tick + ':' + entry.actor));
  return exposure.hidden.filter(entry => otherKeys.has(cellKey(entry.cell) + '@' + entry.tick + ':' + entry.actor)).length;
}

function hiddenHandoffTicks(exposure: ExposureResult) {
  return exposure.hidden.filter(entry => entry.holder === entry.actor).length;
}

function sameFinal(a: World | undefined, b: World | undefined) {
  if (!a || !b) return false;
  if (a.actors.length !== b.actors.length) return false;
  const positions = a.actors.every((actor, index) => {
    const other = b.actors[index];
    return other !== undefined && actor.position.x === other.position.x && actor.position.y === other.position.y;
  });
  return positions && a.handoffs.length === b.handoffs.length;
}

function blockerText(sight: { blocker?: { kind: string } }) {
  if (!sight.blocker) return '墙体';
  if (sight.blocker.kind === 'gate') return '闸门';
  if (sight.blocker.kind === 'actor') return '人物';
  return '墙体';
}
