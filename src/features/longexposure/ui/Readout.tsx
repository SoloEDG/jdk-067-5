import { seconds } from '../../../shared/clock';
import type { Action, Outcome } from '../../../shared/document';
import { cellLabel } from '../lib/sight';
import type { CellExposure, Contribution, ExposureInterval, HandoffEvidence } from '../model/types';

const actionNames: Record<Action, string> = {
  wait: '原地等待', interact: '信标互动', up: '向上', down: '向下', left: '向左', right: '向右',
};

function outcomeName(outcome: Outcome | undefined) {
  if (!outcome) return '未记录';
  switch (outcome.kind) {
    case 'take': return `从分身 ${outcome.from} 接过信标`;
    case 'pick': return '拾起地面信标';
    case 'drop': return '放下信标';
    case 'gate': return `被闸门 ${outcome.gate} 挡住`;
    case 'wall': return '撞到墙';
    case 'miss': return '没接到信标';
    case 'move': return '前进一格';
    case 'wait': return '原地等待';
  }
}

const holderName = (holder: number) => holder === 0 ? '信标在地面' : `信标在分身 ${holder} 手上`;

/** Click a lit cell here to see every contributing beat, colour by colour and tick by tick. */
export function Readout({ cell, intervals, handoffs, pickedTick, pickedActor, onJump }: {
  cell: CellExposure;
  intervals: readonly ExposureInterval[];
  handoffs: readonly HandoffEvidence[];
  pickedTick: number;
  pickedActor: number;
  onJump: (tick: number, actor: number) => void;
}) {
  return <section className="readout" aria-labelledby="readout-title">
    <header>
      <h2 id="readout-title">{cellLabel(cell.cell)}</h2>
      <p>点任一拍号就能回看它所属的原始录制。</p>
    </header>
    {cell.saturated && <p className="readout-warn" role="note">
      这一格已饱和：同色拍数超过单色上限，图上只保留最早的若干拍（白色圆点为标记）。
    </p>}
    <div className="readout-cells">
      {intervals.map(interval => cell.raw[interval.key] > 0 && <div className="readout-row" key={interval.key}>
        <i style={{ background: interval.color }} aria-hidden="true" />
        <span className="readout-name">{interval.label}</span>
        <span className="readout-bar" aria-hidden="true"><b style={{
          width: (cell.counts[interval.key] / (interval.end - interval.start)) * 100 + '%',
          background: interval.color,
        }} /></span>
        <span className="readout-count">{cell.counts[interval.key]} / {interval.end - interval.start} 拍</span>
      </div>)}
    </div>
    {cell.contributors.length === 0 ? <p className="readout-empty">这一格没有可见曝光。</p> : <ol className="readout-list">
      {cell.contributors.map((entry, index) => <li key={index}>
        <i style={{ background: intervals.find(item => item.key === entry.interval)?.color }} aria-hidden="true" />
        <button type="button" onClick={() => onJump(entry.tick, entry.actor)}
          aria-current={pickedTick === entry.tick && pickedActor === entry.actor ? 'true' : undefined}>
          <b>{seconds(entry.tick)} s</b>
          <span>第 {entry.tick} 拍 · 分身 {entry.actor} · {beatSummary(entry)}</span>
          <small>{holderName(entry.holder)}</small>
        </button>
      </li>)}
    </ol>}
    {cell.hidden.length > 0 && <div className="readout-hidden">
      <h3>遮挡期间（不补亮）</h3>
      <ul>{cell.hidden.map((entry, index) => <li key={index}>
        <button type="button" onClick={() => onJump(entry.tick, entry.actor)}>{seconds(entry.tick)} s · 第 {entry.tick} 拍 · 分身 {entry.actor} · {blockerName(entry)}</button>
      </li>)}</ul>
    </div>}
    {handoffs.length > 0 && <p className="readout-handoff">
      交接证据：{handoffs.map(item => `第 ${item.tick} 拍 ${item.from}→${item.to}`).join('；')}
    </p>}
  </section>;
}

/** Action and result read as one phrase, so a plain wait does not repeat itself. */
function beatSummary(entry: Contribution) {
  const action = actionNames[entry.action ?? 'wait'];
  const outcome = outcomeName(entry.outcome);
  return outcome === action ? action : `${action}，${outcome}`;
}

function blockerName(entry: Contribution) {
  const sight = entry.sight;
  if (!sight.blocker) return '不可见';
  if (sight.blocker.kind === 'gate') return `闸门 ${sight.blocker.gate} 未开`;
  if (sight.blocker.kind === 'actor') return `分身 ${sight.blocker.actor} 的身体`;
  return `墙体 ${sight.blocker.at.x},${sight.blocker.at.y}`;
}
