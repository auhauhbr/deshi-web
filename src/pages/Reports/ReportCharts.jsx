import { Link } from 'react-router-dom'
import { DISPLAY, TIME_LABELS, amount, duration, formatDate, number, timeValue } from './reportMetrics.js'

export function IndicatorCards({ metrics, keys }) {
  return <dl className="report-indicators">{keys.flatMap(key => {
    const item = metrics[key]
    if (!item) return []
    const spec = DISPLAY[key]
    return [<div key={key}><dt>{spec.label}</dt><dd>{spec.format(item.value)}</dd>
      {item.measured < item.possible && <small>Parcial · {item.measured} de {item.possible} unidades com valor</small>}
    </div>]
  })}</dl>
}

export function TimeDistribution({ segments }) {
  const visible = segments?.filter(({ value }) => value > 0) ?? []
  const total = visible.reduce((sum, item) => sum + item.value, 0)
  if (!total) return <p className="report-muted">A distribuição exige intervalos históricos suficientes. Confira os tempos registrados em cada atividade.</p>
  return <>
    <div className="report-segments" aria-hidden="true">{visible.map(item =>
      <span key={item.key} data-tone={item.tone} style={{ flex: item.value }} />)}</div>
    <ul className="report-legend" aria-label="Distribuição em tempo e percentual">{visible.map(item =>
      <li key={item.key}><b data-tone={item.tone} aria-hidden="true" />{item.label} <strong>{duration(item.value)} · {number(item.value / total * 100)}%</strong></li>)}</ul>
  </>
}

export function GoalBars({ goals }) {
  const entries = Object.entries(goals)
  if (!entries.length) return <p className="report-muted">Não há metas históricas para comparar.</p>
  return <ul className="report-goals">{entries.map(([key, goal]) => {
    const spec = DISPLAY[key]
    const percentage = goal.target > 0 && amount(goal.actual) ? goal.actual / goal.target * 100 : undefined
    return <li key={key}>
      <div><span>{spec.label}</span><strong>{amount(goal.actual) ? spec.format(goal.actual) : 'Indisponível'} de {spec.format(goal.target)}</strong></div>
      {percentage !== undefined && <><div className="report-progress" aria-hidden="true"><span style={{ width: Math.min(100, percentage) + '%' }} /></div>
        <small>{number(percentage)}% da meta{goal.partial ? ' · registros parciais' : ''}</small></>}
      {percentage === undefined && goal.partial && <small>Registros insuficientes para calcular o percentual.</small>}
    </li>
  })}</ul>
}

const tones = { generalPauseMs: 'pause', activeMs: 'active', activityPauseMs: 'pause', restMs: 'rest', transitionMs: 'transition', unclassifiedMs: 'unknown' }

export function ActivityTimeline({ intervals }) {
  if (!intervals?.length) return null
  return <section className="report-box report-subsection">
    <h4>Linha do tempo</h4>
    <div className="report-segments" aria-hidden="true">{intervals.map((segment, index) =>
      <span key={index} data-tone={tones[segment.kind]} style={{ flex: segment.durationMs }} />)}</div>
    <details><summary>Consultar intervalos ({intervals.length})</summary>
      <ol className="report-legend">{intervals.map((segment, index) => <li key={index}>
        <b data-tone={tones[segment.kind]} aria-hidden="true" />{TIME_LABELS[segment.kind]}
        <strong>{duration(segment.durationMs)} · {formatDate(segment.startedAt)}</strong>
      </li>)}</ol>
    </details>
  </section>
}

export function UnitBars({ samples, label, format, unitName }) {
  const values = samples.flatMap(row => [row.goal, row.actual]).filter(amount)
  if (samples.length < 2 || !values.length) return null
  const max = Math.max(1, ...values)
  return <figure className="report-unit-bars">
    <figcaption>{label} por {unitName}</figcaption>
    <div className="report-bar-legend"><span>○ Prescrito</span><span>● Realizado</span></div>
    <ul>{samples.map(({ id, goal, actual }) => <li key={id}>
      <small>{id}</small>
      <div className="report-paired-bars" aria-hidden="true">
        {amount(goal) && <span data-kind="goal" style={{ width: goal / max * 100 + '%' }} />}
        {amount(actual) && <span data-kind="actual" style={{ width: actual / max * 100 + '%' }} />}
      </div>
      <span>{amount(goal) ? format(goal) : '—'} / {amount(actual) ? format(actual) : '—'}</span>
    </li>)}</ul>
  </figure>
}

export function TrendChart({ points, format, label, href }) {
  const measured = points.filter(point => amount(point.value) && Number.isFinite(timeValue(point.date)))
  if (!measured.length) return <p className="report-muted">Não há valores registrados para o período.</p>
  const left = 23, right = 329, top = 20, bottom = 120
  const dates = points.map(point => timeValue(point.date)).filter(Number.isFinite)
  const first = Math.min(...dates), last = Math.max(...dates)
  const low = Math.min(...measured.map(point => point.value))
  const high = Math.max(...measured.map(point => point.value))
  const margin = Math.max((high - low) * .12, high * .03, .01)
  const x = point => first === last ? (left + right) / 2 : left + (timeValue(point.date) - first) / (last - first) * (right - left)
  const y = point => bottom - (point.value - low + margin) / (high - low + 2 * margin) * (bottom - top)
  const path = points.map((point, index) => !amount(point.value) ? '' :
    `${point.connect !== false && index > 0 && amount(points[index - 1].value) ? 'L' : 'M'} ${x(point)} ${y(point)}`).join(' ')
  return <figure className="report-trend">
    <figcaption>{label}</figcaption>
    {measured.length > 1 && <svg viewBox="0 0 360 148" role="img" aria-label={label + ' no tempo'}>
      <path className="report-chart-grid" d="M23 25H329M23 72H329M23 120H329" />
      <path className="report-chart-line" d={path} />
      {measured.map(point => <circle key={point.id} className="report-chart-point" cx={x(point)} cy={y(point)} r="3.5">
        <title>{formatDate(point.date)} · {format(point.value)}{point.partial ? ' · parcial' : ''}</title>
      </circle>)}
    </svg>}
    <details open={measured.length === 1}><summary>Valores por data ({points.length})</summary>
      <ul className="report-trend-values">{points.map(point => <li key={point.id}>
        {href ? <Link to={href(point.id)}>{formatDate(point.date)}</Link> : <time dateTime={point.date}>{formatDate(point.date)}</time>}
        <strong>{amount(point.value) ? format(point.value) : 'Indisponível'}{point.partial ? ' · parcial' : ''}</strong>
      </li>)}</ul>
    </details>
  </figure>
}
