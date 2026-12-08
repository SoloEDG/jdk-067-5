export { demoPerformances, OBSERVER, SATURATION_CAP, defaultIntervals } from './model/performances';
export { buildPerformance, perform } from './lib/player';
export type { PerformanceDefinition } from './lib/player';
export { expose } from './lib/exposure';
export { compareStages } from './lib/compare';
export { normalizeIntervals, withBoundary, intervalAt, intervalLegend } from './lib/selection';
export { lineOfSight, cellLabel } from './lib/sight';
export { LongExposure } from './ui/LongExposure';
export type {
  CellExposure, Contribution, ExposureInterval, ExposureResult, HandoffEvidence, Shot, StageComparison,
  StagePerformance,
} from './model/types';
