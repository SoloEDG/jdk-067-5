import type { CSSProperties } from 'react';
import type { Point } from '../../../shared/document';
import { station } from '../../scene';
import { cellKey, cellLabel } from '../lib/sight';
import type { ExposureInterval, ExposureResult, HandoffEvidence, TrailMark } from '../model/types';

type Props = Readonly<{
  result: ExposureResult;
  intervals: readonly ExposureInterval[];
  selected?: string;
  onPick: (cell: string) => void;
}>;

const styles = (point: Point) => ({ '--x': point.x + 1, '--y': point.y + 1 } as CSSProperties);

/** The printable long exposure: a base frame with one coloured stroke per interval and handoff pins. */
export function Photo({ result, intervals, selected, onPick }: Props) {
  const trailsByCell = new Map<string, TrailMark[]>();
  for (const mark of result.trails) {
    if (!mark.visible) continue;
    const key = cellKey(mark.cell);
    trailsByCell.set(key, [...(trailsByCell.get(key) ?? []), mark]);
  }
  const handoffsByCell = new Map<string, HandoffEvidence[]>();
  for (const item of result.handoffs) {
    const key = cellKey(item.cell);
    handoffsByCell.set(key, [...(handoffsByCell.get(key) ?? []), item]);
  }
  const saturatedCells = new Set(result.cells.filter(cell => cell.saturated).map(cell => cellKey(cell.cell)));
  return <div className="photo" style={{ '--cols': station.map[0].length, '--rows': station.map.length } as CSSProperties}
    aria-label="长曝照片：三色分段与交接标记">
    {station.map.flatMap((row, y) => [...row].map((tile, x) => {
      const key = x + ':' + y;
      if (tile === '#') return <span className="photo-wall" key={key} style={styles({ x, y })} />;
      const marks = trailsByCell.get(key) ?? [];
      const cellExposure = result.cells.find(cell => cellKey(cell.cell) === key);
      return <button type="button" key={key} className={'photo-cell' + (selected === key ? ' picked' : '')}
        style={styles({ x, y })} aria-label={`查看 ${cellLabel({ x, y })} 的曝光贡献`}
        aria-pressed={selected === key} onClick={() => onPick(key)}>
        {marks.slice(0, 9).map((mark, index) => <i key={index} className="photo-stroke" style={{
          // one stroke per recorded beat: the angle and offset keep the lane countable
          background: intervals.find(item => item.key === mark.interval)?.color,
          transform: `rotate(${(mark.tick * 17 + mark.actor * 11) % 180 - 90}deg) translateY(${(index % 3 - 1) * 4}px)`,
          opacity: 0.28 + Math.min(0.62, (index + 1) / 9 * 0.62),
        } as CSSProperties} />)}
        {handoffsByCell.get(key)?.map(item => <b key={item.tick} className={'photo-handoff ' + (item.continuous ? 'solid' : 'broken')}
          title={`第 ${item.tick} 拍交接 ${item.from}→${item.to}`}>{item.from}→{item.to}</b>)}
        {cellExposure?.hidden.length ? <u className="photo-hidden" aria-hidden="true" style={{
          opacity: Math.min(0.8, 0.25 + cellExposure.hidden.length / 12),
        }} /> : null}
        {saturatedCells.has(key) && <s className="saturate" aria-hidden="true" />}
      </button>;
    }))}
  </div>;
}
