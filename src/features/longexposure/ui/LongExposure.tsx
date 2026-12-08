import { useMemo, useState } from 'react';
import { roundTicks, seconds } from '../../../shared/clock';
import type { Action } from '../../../shared/document';
import type { ExposureInterval, StagePerformance } from '../model/types';
import { demoPerformances, OBSERVER, SATURATION_CAP } from '../model/performances';
import { buildPerformance } from '../lib/player';
import { expose } from '../lib/exposure';
import { compareStages } from '../lib/compare';
import { cellKey, lineOfSight } from '../lib/sight';
import { normalizeIntervals } from '../lib/selection';
import { Photo } from './Photo';
import { Readout } from './Readout';
import { Comparison } from './Comparison';

type Props = Readonly<{
  initialIntervals: readonly ExposureInterval[];
  /** Optional: shoot the user's own three recorded rounds instead of the demo pair. */
  liveRounds?: readonly (readonly Action[])[];
  /** Jump to the recorder's own replay of the contributing beat (used when live rounds exist). */
  onReplay?: (round: number, tick: number) => void;
}>;

export function LongExposure({ initialIntervals, liveRounds, onReplay }: Props) {
  const [intervals, setIntervals] = useState(() => normalizeIntervals(initialIntervals));
  const [active, setActive] = useState<string>('early');
  const [selected, setSelected] = useState<string | undefined>();
  const [pickTick, setPickTick] = useState(0);
  const [pickedActor, setPickedActor] = useState(0);

  const stages = useMemo<StagePerformance[]>(() => {
    if (!liveRounds) return demoPerformances.map(buildPerformance);
    return [buildPerformance({
      id: 'live', label: '本次录制',
      note: '用你刚录下的三轮回放，同一机位、同一套遮挡计算。', rounds: liveRounds,
    })];
  }, [liveRounds]);
  const exposures = useMemo(() => stages.map(stage => expose(stage.shots, intervals, {
    cap: SATURATION_CAP, observer: OBSERVER.point,
  })), [stages, intervals]);
  const comparison = useMemo(() => stages.length > 1
    ? compareStages(stages[0].shots, stages[1].shots, exposures, { cap: SATURATION_CAP, observer: OBSERVER.point })
    : null, [stages, exposures]);

  const stage = stages.find(item => item.id === active) ?? stages[0];
  const exposure = exposures[stages.indexOf(stage)] ?? exposures[0];
  const cell = selected ? exposure.cells.find(item => cellKey(item.cell) === selected) : undefined;

  const playing = pickTick > 0 ? stage.shots[pickTick - 1] : undefined;
  const replayable = liveRounds !== undefined && onReplay !== undefined;

  return <section className="long-exposure" aria-labelledby="exposure-title">
    <div className="exposure-toolbar">
      <div className="comparison-switch" role="group" aria-label="选择演出">
        {stages.map(item => <button type="button" key={item.id} className={active === item.id ? 'on' : ''}
          aria-pressed={active === item.id} onClick={() => setActive(item.id)}>{item.label}</button>)}
      </div>
      <p className="exposure-toolbar-note">同一次拍摄的三段曝光互不重叠；遮挡按每拍的真实墙体、闸门与人物位置计算。</p>
    </div>
    <header className="exposure-head">
      <div>
        <h2 id="exposure-title">长曝照片</h2>
        <p>{stage.label} · {stage.note}</p>
      </div>
      <span className="exposure-observer">固定机位：{OBSERVER.label} · 旁人的同色光轨不算交接</span>
    </header>
    <div className="exposure-body">
      <Photo result={exposure} intervals={intervals} selected={selected}
        onPick={setSelected} />
      <aside className="exposure-side">
        <div className="interval-editor">
          <h3>三段曝光</h3>
          {intervals.map((interval, index) => <div className="interval-row" key={interval.key}>
            <i style={{ background: interval.color }} aria-hidden="true" />
            <span>{interval.label}</span>
            <label>起 <input type="number" min={index === 0 ? 0 : intervals[index - 1].start + 1} max={interval.end - 1}
              value={interval.start} onChange={event => setIntervals(previous => normalizeIntervals(previous.map((item, at) =>
                at === index ? { ...item, start: Number(event.target.value) } : item)))} /></label>
            <label>止 <input type="number" min={interval.start + 1} max={index === 2 ? 60 : intervals[index + 1].end - 1}
              value={interval.end} onChange={event => setIntervals(previous => normalizeIntervals(previous.map((item, at) =>
                at === index ? { ...item, end: Number(event.target.value) } : item)))} /></label>
            <output>{seconds(interval.end - interval.start)} s</output>
          </div>)}
        </div>
        {cell ? <Readout cell={cell} intervals={intervals} handoffs={exposure.handoffs.filter(item => cellKey(item.cell) === selected)}
          pickedTick={pickTick}
          pickedActor={pickedActor}
          onJump={(tick, actor) => {
            setPickTick(tick);
            setPickedActor(actor);
            setSelected(cellKey(stage.shots[tick - 1].world.actors[actor - 1].position));
          }} /> : <p className="exposure-hint">点亮带上的任意一格，按颜色与拍号回看它的原始录制；标着 1→2 的格同时给出交接图证。</p>}
        {playing && <div className="exposure-frame" data-testid="source-frame">
          <span>原始拍 {seconds(playing.tick)} s</span>
          <p>快门时才看到：{playing.world.actors.map(actor => {
            const snapped = lineOfSight(playing.world, OBSERVER.point, actor.position);
            return `分身 ${actor.id} @ ${actor.position.x},${actor.position.y} ${snapped.visible ? '可见' : '被遮挡'}`;
          }).join('；')}</p>
          <div className="exposure-frame-actions">
            <button type="button" className="secondary" onClick={() => setPickTick(0)}>收起原始拍</button>
            {replayable && pickedActor > 0 && <button type="button" className="primary"
              onClick={() => onReplay(pickedActor, playing.tick)}>在录制区回放第 {playing.tick} 拍</button>}
          </div>
        </div>}
        <p className="exposure-legend">
          {intervals.map(interval => <span key={interval.key}><i style={{ background: interval.color }} />
            {interval.label} {seconds(interval.start)}–{seconds(interval.end)} s</span>)}
        </p>
        <p className="exposure-legend">
          <span><i className="pin-ok" />交接（亮斑连续）</span>
          <span><i className="pin-bad" />交接被遮挡</span>
        </p>
      </aside>
    </div>
    {comparison && <Comparison comparison={comparison} early={stages[0]} late={stages[1]} />}
  </section>;
}
