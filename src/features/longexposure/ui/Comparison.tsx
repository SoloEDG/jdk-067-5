import { seconds } from '../../../shared/clock';
import { cellLabel } from '../lib/sight';
import type { StageComparison, StagePerformance } from '../model/types';

/** Early-opening vs late-opening check: the same final stance, different occlusion and proof. */
export function Comparison({ comparison, early, late }: {
  comparison: StageComparison;
  early: StagePerformance;
  late: StagePerformance;
}) {
  return <section className="comparison" aria-labelledby="comparison-title">
    <header>
      <h2 id="comparison-title">两次演出核对</h2>
      <p>开门较早与开门较晚，最终站位相同；两次分别计算遮挡与交接图证。</p>
    </header>
    <div className="comparison-grid">
      <div>
        <span>最终站位</span>
        <strong data-testid="final-match">{comparison.finalSame ? '两次一致' : '两次不同'}</strong>
      </div>
      <div>
        <span>信标交接</span>
        <strong>{comparison.handoffTicksMatch ? '拍号一致' : '拍号不同'} · {comparison.handoffVisibleBoth ? '均可见' : '有遮挡'}</strong>
      </div>
      <div>
        <span>闸门 A 开门拍</span>
        <strong>{gateText(comparison.gates.A.early)} / {gateText(comparison.gates.A.late)}</strong>
      </div>
      <div>
        <span>闸门 B 开门拍</span>
        <strong>{gateText(comparison.gates.B.early)} / {gateText(comparison.gates.B.late)}</strong>
      </div>
      <div>
        <span>只此一见的亮格 / 被遮挡格</span>
        <strong>{comparison.earlyOnlyCells}·{comparison.earlyHiddenOnly} / {comparison.lateOnlyCells}·{comparison.lateHiddenOnly}</strong>
      </div>
      <div>
        <span>持标人被遮挡拍数</span>
        <strong>{comparison.earlyHiddenBeacon} / {comparison.lateHiddenBeacon} 拍</strong>
      </div>
    </div>
    <h3>遮挡差样本</h3>
    {comparison.samples.length === 0 ? <p className="comparison-empty">两场曝光完全重合。</p> : <ul className="comparison-samples">
      {comparison.samples.map((sample, index) => <li key={index}>
        <b>{cellLabel(sample.cell)}</b>
        <span>{seconds(sample.firstTick)} s · {sample.reason}</span>
      </li>)}
    </ul>}
    <h3>交接图证</h3>
    <div className="comparison-proof">
      {(['early', 'late'] as const).map(id => <div key={id}>
        <strong>{id === 'early' ? early.label : late.label}</strong>
        {comparison.handoffs[id].length === 0 ? <p>无交接</p> : comparison.handoffs[id].map((item, index) =>
          <p key={index} className={item.continuous ? 'proof-ok' : 'proof-bad'}>
            第 {item.tick} 拍 {item.from}→{item.to} · {item.note}
          </p>)}
      </div>)}
    </div>
  </section>;
}

function gateText(tick: number | null) {
  return tick === null ? '未开' : `第 ${tick} 拍`;
}
