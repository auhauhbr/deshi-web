import { useId, useState } from 'react'
import ExerciseMedia from '../../components/ExerciseMedia.jsx'
import { sessionActivityMedia } from '../../utils/catalogMedia.js'
import ModalityIcon from '../../components/ModalityIcon.jsx'
import { METRICAS_ATIVIDADE, UNIDADES_ATIVIDADE } from '../../utils/metricas-atividade.js'
import { ActivityTimeline, IndicatorCards, UnitBars } from './ReportCharts.jsx'
import { amount, compatibleMetric, duration, formatDate, number } from './reportMetrics.js'

const keyLabel = (key) => METRICAS_ATIVIDADE[key].label
const valueFormat = (key, value) => {
  if (!amount(value)) return '—'
  const unit = METRICAS_ATIVIDADE[key]?.unidade
  return ['m', 'kg', 's'].includes(unit) ? number(value) + ' ' + UNIDADES_ATIVIDADE[unit] : number(value)
}

export function ActivityThumbnail({ activity, modalityId, large = false }) {
  const name = activity.nome || 'atividade'
  const media = sessionActivityMedia(activity)
  return <ExerciseMedia key={media} src={media} alt={'Demonstração de ' + name}
    className={large ? 'report-media report-media--large' : 'report-media'} preview={!large} controls={large} interactive={large}
    fallback={<span className={large ? 'report-media report-media--large report-media-fallback' : 'report-media report-media-fallback'}
      role="img" aria-label={'Demonstração indisponível para ' + name}><ModalityIcon modalityId={modalityId} size={large ? 36 : 23} /></span>} />
}

function MetricValues({ values, activity }) {
  const entries = Object.entries(values ?? {}).filter(([key, value]) => amount(value) && compatibleMetric(activity, key))
  return entries.length ? <dl className="report-value-list">{entries.map(([key, value]) =>
    <div key={key}><dt>{keyLabel(key)}</dt><dd>{valueFormat(key, value)}</dd></div>)}</dl> : <p className="report-muted">Sem registro aplicável.</p>
}

export default function ActivityReport({ item, modalityId, professional }) {
  const { activity, kind, plan, performed, rows, stats } = item
  const id = useId()
  const [shown, setShown] = useState(8)
  const [metric, setMetric] = useState('')
  const actualTiming = activity.timing
  const unitName = kind === 'round' ? 'round' : kind === 'series' ? 'série' : 'unidade'
  const metricKeys = [...new Set(rows.flatMap(row => Object.keys(row.values)).concat(
    Object.keys(activity.prescribed ?? {}).filter(key => !['series', 'rounds', 'descansoSegundos'].includes(key) && compatibleMetric(activity, key))))]

  const metricOptions = rows.length < 2 ? [] : [
    ...metricKeys.map(key => ({ key, label: keyLabel(key), format: value => valueFormat(key, value),
      samples: rows.map(row => ({ id: row.number, actual: row.values[key], goal: activity.prescribed?.[key] })) })),
    {
      key: 'rest', label: 'Descanso posterior', format: duration,
      samples: rows.filter(row => row.targetRest !== undefined || row.rest !== undefined).map(row => ({
        id: row.number, goal: amount(row.targetRest) ? row.targetRest * 1000 : undefined, actual: row.rest
      })),
    },
    { key: 'duration', label: 'Tempo efetivo', format: duration, samples: rows.map(row => ({ id: row.number, actual: row.durationMs })) },
  ].filter(option => option.samples.length > 1 && option.samples.some(sample => amount(sample.actual) || amount(sample.goal)))
  const selected = metricOptions.find(option => option.key === metric) ?? metricOptions[0]
  const restPairs = rows.filter(row => amount(row.targetRest) && amount(row.rest))
  const deviations = restPairs.map(row => row.rest - row.targetRest * 1000)
  const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
  const signedTime = (value) => (value > 0 ? '+' : value < 0 ? '−' : '') + duration(Math.abs(value))

  return <section className="report-activity-detail" aria-label={'Detalhes de ' + (activity.nome || 'atividade')}>
    <ActivityThumbnail activity={activity} modalityId={modalityId} large />
    {activity.metadataSource === 'catalog' && <p className="report-muted">Nome ou demonstração recuperados do catálogo. Snapshot indisponível neste registro.</p>}
    <dl className="report-meta">
      {actualTiming?.startedAt && <div><dt>Início</dt><dd>{formatDate(actualTiming.startedAt)}</dd></div>}
      {actualTiming?.endedAt && <div><dt>Encerramento</dt><dd>{formatDate(actualTiming.endedAt)}</dd></div>}
      {amount(actualTiming?.observedMs) && <div><dt>Tempo total observado</dt><dd>{duration(actualTiming.observedMs)}</dd></div>}
      {amount(actualTiming?.pauseMs) && actualTiming.coverage === 'intervals' && <div><dt>Pausa da atividade</dt><dd>{duration(actualTiming.pauseMs)}</dd></div>}
      {amount(performed) && <div><dt>Unidades realizadas</dt><dd>{performed}{amount(plan) ? ' de ' + plan : ''}</dd></div>}
    </dl>
    <IndicatorCards metrics={stats} keys={['activeMs', 'restMs', 'repeticoes', 'quantidade', 'distanciaMetros', 'maxLoad', 'volume', 'averageRest', 'pace']} />
    <div className="report-activity-values">
      <section><h4>Metas prescritas</h4><MetricValues values={activity.prescribed} activity={activity} /></section>
      {!rows.length && <section><h4>Valores realizados</h4><MetricValues values={activity.execution?.values} activity={activity} />
        {activity.execution && <p className="report-muted">Registro histórico sem unidades discriminadas.</p>}</section>}
      {professional && restPairs.length > 0 && <section>
        <h4>Descanso comparável</h4>
        <p>Média {duration(average(restPairs.map(row => row.rest)))} · meta média {duration(average(restPairs.map(row => row.targetRest * 1000)))}.</p>
        <p>Diferença média {signedTime(average(deviations))} em {restPairs.length} {restPairs.length === 1 ? 'intervalo' : 'intervalos'}.</p>
      </section>}
    </div>

    <ActivityTimeline intervals={actualTiming?.timeline} />
    {selected && <section className="report-box report-subsection">
      <label htmlFor={id}>Métrica do gráfico</label>
      <select id={id} value={selected.key} onChange={event => setMetric(event.target.value)}>
        {metricOptions.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
      </select>
      <UnitBars label={selected.label} format={selected.format} samples={selected.samples} unitName={unitName} />
    </section>}
    {rows.length > 0 && <section>
      <h4>Registros individuais</h4>
      <ol className="report-unit-records">{rows.slice(0, shown).map(row => <li key={row.number}>
        <strong>{unitName[0].toUpperCase() + unitName.slice(1)} {row.number}</strong>
        <dl className="report-value-list">{metricKeys.map(key => {
          const goal = activity.prescribed?.[key]
          const actual = row.values[key]
          return <div key={key}><dt>{keyLabel(key)}</dt><dd><b>{valueFormat(key, actual)}</b>
            {compatibleMetric(activity, key) && amount(goal) && <small>Meta {valueFormat(key, goal)}</small>}
            {professional && amount(goal) && amount(actual) && goal !== actual && <small>Diferença {actual > goal ? '+' : '−'}{valueFormat(key, Math.abs(actual - goal))}</small>}
          </dd></div>
        })}
          {amount(row.durationMs) && <div><dt>Tempo efetivo</dt><dd>{duration(row.durationMs)}</dd></div>}
          {(amount(row.rest) || amount(row.targetRest)) && <div><dt>Descanso posterior</dt><dd><b>{duration(row.rest)}</b>
            {amount(row.targetRest) && <small>Meta {duration(row.targetRest * 1000)}</small>}
            {professional && amount(row.rest) && amount(row.targetRest) && <small>Diferença {signedTime(row.rest - row.targetRest * 1000)}</small>}
          </dd></div>}
          {amount(row.pauseMs) && row.pauseMs > 0 && <div><dt>Pausa registrada</dt><dd>{duration(row.pauseMs)}</dd></div>}
        </dl>
        {row.executedAt && <small>{formatDate(row.executedAt)}</small>}
      </li>)}</ol>
      {rows.length > shown && <button type="button" className="report-button" onClick={() => setShown(shown + 8)}>Mais unidades</button>}
    </section>}
    {(activity.execution?.comment || activity.observations?.length > 0) && <section>
      <h4>Observações</h4>
      {activity.execution?.comment && <p>{activity.execution.comment}</p>}
      {activity.observations?.length > 0 && <ul>{activity.observations.map((text, index) => <li key={index}>{text}</li>)}</ul>}
    </section>}
  </section>
}
