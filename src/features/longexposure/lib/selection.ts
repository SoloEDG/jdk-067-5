import type { ExposureInterval } from '../model/types';

const COLORS = ['#7ee6ff', '#f6b3ff', '#ffe08a'] as const;
const LABELS = ['第一段', '第二段', '第三段'] as const;
export const KEYS = ['a', 'b', 'c'] as const;

function clamp(value: number, low: number, high: number) {
  return Math.max(low, Math.min(high, Math.trunc(value)));
}

/**
 * Fit three intervals into one 60-beat run without overlap.
 * Sorted by start; neighbours share the boundary, so editing one moves only its own edges.
 */
export function normalizeIntervals(intervals: readonly ExposureInterval[]): ExposureInterval[] {
  const sorted = [...intervals]
    .sort((a, b) => a.start - b.start)
    .slice(0, 3)
    .map((interval, index) => ({
      ...interval,
      key: KEYS[index],
      color: COLORS[index],
      label: LABELS[index],
      start: clamp(interval.start, 0, 59),
      end: clamp(interval.end, 1, 60),
    }));
  const forward: ExposureInterval[] = [];
  let floor = 0;
  for (const interval of sorted) {
    const start = Math.max(floor, interval.start);
    const end = Math.max(start + 1, interval.end);
    forward.push({ ...interval, start, end });
    floor = end;
  }
  const result: ExposureInterval[] = [...forward];
  for (let index = forward.length - 1; index >= 0; index--) {
    const ceiling = index === forward.length - 1 ? 60 : result[index + 1].start;
    const interval = forward[index];
    const end = Math.min(ceiling, Math.max(interval.start + 1, interval.end));
    result[index] = { ...interval, end, start: Math.min(interval.start, end - 1) };
  }
  return result;
}

/** The three ranges are laid out one after the other; moving a boundary moves both neighbours. */
export function withBoundary(intervals: readonly ExposureInterval[], boundary: number, tick: number): ExposureInterval[] {
  const next = intervals.map(interval => ({ ...interval }));
  const value = clamp(tick, 1, 59);
  if (boundary === 0) {
    next[0] = { ...next[0], end: Math.max(next[0].start + 1, value) };
    next[1] = { ...next[1], start: next[0].end, end: Math.max(next[0].end + 1, next[1].end) };
  } else {
    next[1] = { ...next[1], end: Math.max(next[1].start + 1, value) };
    next[2] = { ...next[2], start: next[1].end, end: Math.max(next[1].end + 1, next[2].end) };
  }
  return [next[0], next[1], next[2]];
}

export function intervalAt(intervals: readonly ExposureInterval[], tick: number) {
  return intervals.find(interval => tick >= interval.start + 1 && tick <= interval.end);
}

export function intervalLegend(intervals: readonly ExposureInterval[]) {
  return intervals.map(interval => ({ ...interval, ticks: interval.end - interval.start }));
}
