import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import StudentHeader from '../../components/StudentHeader.jsx'
import AppBottomNav from '../../components/AppBottomNav.jsx'
import WeightTrendChart from '../../components/WeightTrendChart.jsx'
import { getStudentBodyMetrics } from '../../services/studentBodyMetricsService.js'
import ReportFilters from './ReportFilters.jsx'
import { TrendChart } from './ReportCharts.jsx'
import { activityMetrics, amount, DISPLAY, duration, evolutionFor, formatDate, initialFilters, inModality, localDate, periodParams, sessionHref, sessionMetrics, terminalSession, timeValue } from './reportMetrics.js'
import { useReportHistory } from './useReportHistory.js'
import './Reports.css'

export default function StudentProgress({ studentId, bodyMetrics }) {
  const professional = Boolean(studentId)
  const [filters, setFilters] = useState(() => initialFilters(30))
  const [choice, setChoice] = useState('')
  const [metric, setMetric] = useState('')
  const [body, setBody] = useState(null)
  const [bodyError, setBodyError] = useState('')
  const params = periodParams(filters.from, filters.to)
  const history = useReportHistory(studentId, params ?? {}, Boolean(params))
  useEffect(() => {
    if (professional) return undefined
    const controller = new AbortController()
    getStudentBodyMetrics(controller.signal).then(data => {
      if (!controller.signal.aborted) setBody(data)
    }, error => { if (!controller.signal.aborted) setBodyError(error.message) })
    return () => controller.abort()
  }, [professional])

  const pools = useMemo(() => history.rows.filter(session => terminalSession(session) && inModality(session, filters.modality)), [history.rows, filters.modality])
  const programs = [...new Map(pools.filter(session => session.programId).map(session =>
    [session.programId, { id: session.programId, name: session.programName || 'Programa ' + session.programId.slice(0, 8) }])).values()]
  const sessions = useMemo(() => pools.filter(item => !filters.program || item.programId === filters.program), [pools, filters.program])
  const byActivity = new Map()
  for (const session of sessions) for (const activity of session.activities ?? []) {
    const previous = byActivity.get(activity.activityId)
    if (!previous) byActivity.set(activity.activityId, activity.nome || 'Atividade ' + activity.activityId.slice(0, 8))
  }
  const activityId = byActivity.has(choice) ? choice : byActivity.keys().next().value
  const options = [...new Set(sessions.flatMap(session => {
    const activity = session.activities?.find(item => item.activityId === activityId)
    return activity ? Object.keys(activityMetrics(activity).stats) : []
  }))].filter(key => DISPLAY[key])
  const metricKey = options.includes(metric) ? metric : options.includes('maxLoad') ? 'maxLoad' : options[0]
  const points = metricKey ? evolutionFor(sessions, activityId, metricKey) : []
  const summaries = sessions.map(sessionMetrics)
  const complete = summaries.filter(report => report.status.key === 'complete').length
  const interrupted = summaries.filter(report => report.status.key === 'interrupted').length
  const elapsed = summaries.map(report => report.metrics.elapsedMs?.value).filter(amount)
  const days = new Set(sessions.map(session => Number.isFinite(timeValue(session.startedAt)) ? localDate(new Date(session.startedAt)) : '').filter(Boolean))
  const completedActivities = summaries.map(report => report.metrics.activities?.value).filter(amount)
  const weight = professional ? bodyMetrics : body
  return <div className="report-shell">
    <section className="report-box">
      <h2>Evolução do treino</h2>
      <ReportFilters filters={filters} onChange={next => { setFilters(next); setChoice(''); setMetric('') }} programs={programs} />
      {!params && <p role="alert">A data final precisa ser igual ou posterior à inicial.</p>}
      {history.loading && <p role="status">Carregando evolução…</p>}
      {history.error && <p role="alert">{history.error} <button className="report-button" type="button" onClick={history.retry}>Tentar novamente</button></p>}
      {params && !history.loading && !history.error && <>
        {!sessions.length ? <p className="report-muted">Nenhuma sessão encerrada neste recorte.</p> : <>
          <dl className="report-indicators">
            <div><dt>Sessões no período</dt><dd>{sessions.length}</dd></div>
            <div><dt>Completas</dt><dd>{complete}</dd></div>
            <div><dt>Com pendências</dt><dd>{sessions.length - complete - interrupted}</dd></div>
            <div><dt>Interrompidas</dt><dd>{interrupted}</dd></div>
            <div><dt>Dias com treino</dt><dd>{days.size}</dd></div>
            {completedActivities.length > 0 && <div><dt>Atividades concluídas</dt><dd>{completedActivities.reduce((a, b) => a + b, 0)}</dd></div>}
            {elapsed.length > 0 && <div><dt>Duração média</dt><dd>{duration(elapsed.reduce((a, b) => a + b, 0) / elapsed.length)}</dd><small>{elapsed.length} com duração registrada</small></div>}
          </dl>
          <details><summary>Sessões do período</summary>
            <ul className="report-trend-values">{sessions.slice(0, 20).map(session => <li key={session.id}>
              <Link to={sessionHref(session.id, professional)}>{session.programName || 'Sessão de treino'}</Link><span>{formatDate(session.startedAt)}</span>
            </li>)}</ul>
            {sessions.length > 20 && <small>Últimas 20. Ajuste o período para ver outras sessões.</small>}
          </details>
        </>}
      </>}
    </section>
    {params && !history.loading && !history.error && activityId && <section className="report-box">
      <h2>Evolução por atividade</h2>
      <div className="report-filters">
        <label>Atividade<select aria-label="Atividade" value={activityId} onChange={event => { setChoice(event.target.value); setMetric('') }}>
          {[...byActivity].map(([id, name]) => <option key={id} value={id}>
            {name}{[...byActivity.values()].filter(value => value === name).length > 1 ? ' · ' + id.slice(-8) : ''}
          </option>)}
        </select></label>
        {metricKey && <label>Métrica da evolução<select aria-label="Métrica da evolução" value={metricKey} onChange={event => setMetric(event.target.value)}>
          {options.map(key => <option key={key} value={key}>{DISPLAY[key].label}</option>)}
        </select></label>}
      </div>
      {metricKey ? <TrendChart points={points} format={DISPLAY[metricKey].format} label={DISPLAY[metricKey].label}
        href={id => sessionHref(id, professional)} /> : <p className="report-muted">Sem registros individuais suficientes nesta atividade.</p>}
    </section>}
    <section className="report-box">
      <h2>Acompanhamento corporal</h2>
      {amount(weight?.weightKg) && <dl className="report-meta">
        <div><dt>Peso atual</dt><dd>{weight.weightKg.toLocaleString('pt-BR')} kg</dd></div>
        {amount(weight.bmi) && <div><dt>IMC registrado</dt><dd>{weight.bmi.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</dd></div>}
        {amount(weight.heightCm) && <div><dt>Altura registrada</dt><dd>{weight.heightCm.toLocaleString('pt-BR')} cm</dd></div>}
      </dl>}
      {bodyError && <p role="alert">{bodyError}</p>}
      <WeightTrendChart records={weight?.history ?? []} showReference={false} />
      {!professional && <Link to="/profile" className="report-button">Registrar peso no perfil</Link>}
    </section>
  </div>
}

export function StudentProgressPage() {
  return <main className="start-session-page">
    <StudentHeader />
    <div className="report-page">
      <Link className="report-back" to="/sessions/completed">Voltar ao histórico</Link>
      <h1>Minha evolução</h1>
      <StudentProgress />
    </div>
    <AppBottomNav active="completed" />
  </main>
}
