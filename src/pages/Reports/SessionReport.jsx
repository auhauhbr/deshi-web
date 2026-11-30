import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import ActivityReport, { ActivityThumbnail } from './ActivityReport.jsx'
import { GoalBars, IndicatorCards, TimeDistribution } from './ReportCharts.jsx'
import { activityStatus, amount, compareSessions, DISPLAY, duration, formatDate, modalityLabel, number, sessionHref, sessionMetrics, terminalSession, timeValue } from './reportMetrics.js'
import { useReportHistory } from './useReportHistory.js'
import './Reports.css'

const sessionLabel = session => session.programName || 'Título histórico indisponível'

function ComparisonTable({ comparisons, title }) {
  if (!comparisons.length) return null
  return <div className="report-comparison">
    {title && <h4>{title}</h4>}
    <div className="report-scroll" tabIndex={0} role="region" aria-label={title || 'Comparação das sessões'}>
      <table><thead><tr><th>Métrica</th><th>Referência</th><th>Atual</th><th>Diferença</th></tr></thead>
        <tbody>{comparisons.map(({ key, current, reference, difference }) => {
          const spec = DISPLAY[key]
          return <tr key={key}><th scope="row">{spec.label}</th><td>{spec.format(reference)}</td><td>{spec.format(current)}</td>
            <td>{difference > 0 ? '+' : difference < 0 ? '−' : ''}{spec.format(Math.abs(difference))}
              {reference > 0 && <small>{number(difference / reference * 100)}%</small>}</td></tr>
        })}</tbody>
      </table>
    </div>
  </div>
}

function SessionComparison({ session }) {
  const [mode, setMode] = useState('previous')
  const [compared, setCompared] = useState('')
  const history = useReportHistory(session.studentId, mode === 'other' ? {} : { programId: session.programId }, Boolean(session.studentId))
  const available = history.rows.filter(item => item.id !== session.id && terminalSession(item) &&
      (mode === 'other' ? item.modalityId && item.modalityId === session.modalityId : item.programId === session.programId))
    .sort((a, b) => timeValue(a.startedAt) - timeValue(b.startedAt))
  const earlier = available.filter(item => timeValue(item.startedAt) < timeValue(session.startedAt))
  const reference = mode === 'first' ? earlier[0] : mode === 'previous' ? earlier.at(-1) : available.find(item => item.id === compared)
  const result = reference && compareSessions(session, reference)
  return <section className="report-box">
    <h3>Comparar sessões</h3>
    <div className="report-filters">
      <label>Referência<select value={mode} onChange={event => { setMode(event.target.value); setCompared('') }}>
        <option value="previous">Execução anterior do programa</option><option value="first">Primeira execução do programa</option>
        <option value="other">Outra sessão da mesma modalidade</option>
      </select></label>
      {mode === 'other' && <label>Sessão para comparar<select value={compared} onChange={event => setCompared(event.target.value)}>
        <option value="">Selecione uma sessão</option>
        {available.map(item => <option key={item.id} value={item.id}>{sessionLabel(item)} · {formatDate(item.startedAt)}</option>)}
      </select></label>}
    </div>
    {history.loading && <p role="status">Buscando sessões…</p>}
    {history.error && <p role="alert">{history.error} <button type="button" className="report-button" onClick={history.retry}>Tentar novamente</button></p>}
    {!history.loading && !history.error && !reference && <p className="report-muted">{mode === 'other' && available.length ? 'Selecione a sessão de referência.' : 'Não há outra sessão elegível para esta comparação.'}</p>}
    {result && <>
      <p>Referência <Link to={sessionHref(reference.id, true)}>{sessionLabel(reference)} · {formatDate(reference.startedAt)}</Link></p>
      {result.versionChanged && <p className="report-notice">Versões diferentes do programa · {reference.programVersion} → {session.programVersion}.</p>}
      {!result.structure && <p className="report-notice">Estrutura diferente ou snapshot insuficiente. Os tempos são descritivos. A comparação das metas e dos resultados usa apenas atividades correspondentes.</p>}
      {!result.rows.length && !result.activities.length && <p className="report-muted">Os dois registros não têm valores comparáveis suficientes.</p>}
      <ComparisonTable comparisons={result.rows} title="Indicadores da sessão" />
      {result.activities.length > 0 && <details><summary>Comparação por atividade</summary>
        {result.activities.map(item => <ComparisonTable key={item.id} title={item.name} comparisons={item.rows} />)}
      </details>}
    </>}
  </section>
}

const summaryKeys = ['elapsedMs', 'activeMs', 'restMs', 'activities', 'series', 'rounds', 'repeticoes', 'quantidade', 'distanciaMetros', 'duracaoSegundos', 'duracaoRoundSegundos', 'volume']

export default function SessionReport({ session, professional = false, backTo, fallbackProfessional }) {
  const [tab, setTab] = useState('summary')
  const [activeId, setActiveId] = useState('')
  const report = sessionMetrics(session)
  const modality = modalityLabel(session.modalityId)
  const programsStatus = report.status
  const profilePath = professional && session.studentId ? '/alunos/' + encodeURIComponent(session.studentId) + '?aba=evolucao' :
    !professional ? '/sessions/evolution' : null
  const currentProfessional = session.professionalName || fallbackProfessional
  const units = ['series', 'rounds'].map(key => report.metrics[key]?.value).filter(amount)

  return <div className="report-shell">
    {backTo && <Link className="report-back" to={backTo}><ArrowLeft size={17} aria-hidden="true" /> {professional ? 'Voltar ao acompanhamento' : 'Histórico de treinos'}</Link>}
    <header className="report-box report-heading">
      <span className="report-status" data-status={programsStatus.key}>{programsStatus.label}</span>
      <h1>{sessionLabel(session)}</h1>
      {professional && session.studentName && <p>{session.studentName}</p>}
      <dl className="report-meta">
        <div><dt>Início</dt><dd>{formatDate(session.startedAt)}</dd></div>
        <div><dt>Encerramento</dt><dd>{formatDate(session.finishedAt)}</dd></div>
        {modality && <div><dt>Modalidade</dt><dd>{modality}</dd></div>}
        {currentProfessional && <div><dt>Profissional</dt><dd>{currentProfessional}</dd></div>}
        {amount(session.programVersion) && <div><dt>Versão do programa</dt><dd>{session.programVersion}</dd></div>}
      </dl>
    </header>
    <nav className="report-switch" aria-label="Seções do relatório">
      {[['summary', 'Resumo'], ['activities', 'Atividades'], ...(professional ? [['comparison', 'Comparações']] : [])].map(([id, label]) =>
        <button key={id} className="report-button" type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      {profilePath && <Link className="report-button" to={profilePath}>Evolução</Link>}
    </nav>
    {tab === 'summary' && <>
      <section className="report-box">
        <h2>Indicadores da sessão</h2>
        <IndicatorCards metrics={report.metrics} keys={summaryKeys} />
        {units.length === 0 && report.activities.some(item => item.kind === 'continuous' && item.performed > 0) &&
          <p>{report.activities.filter(item => item.kind === 'continuous').reduce((sum, item) => sum + (item.performed ?? 0), 0)} unidades de execução contínua.</p>}
      </section>
      <section className="report-box"><h2>Distribuição do tempo</h2>
        <TimeDistribution segments={report.distribution} />
        {!report.distribution && <p className="report-muted">{amount(session.timing?.generalPauseMs)
          ? 'Pausa geral registrada · ' + duration(session.timing.generalPauseMs) + '.' : 'Cobertura histórica parcial.'}</p>}
        {professional && report.distribution && <p className="report-muted">Pausa geral {duration(session.timing.distribution.generalPauseMs)} · pausa de atividade {duration(session.timing.distribution.activityPauseMs)}.</p>}
      </section>
      <section className="report-box"><h2>Cumprimento das metas</h2><GoalBars goals={report.goals} /></section>
    </>}
    {tab === 'activities' && <section className="report-box">
      <h2>Atividades da sessão</h2>
      {!report.activities.length && <p className="report-muted">Não há atividades registradas.</p>}
      <ol className="report-activities">{report.activities.map(item => {
        const { activity, stats, performed, plan, targets } = item
        const key = activity.order + ':' + activity.activityId
        const open = key === activeId
        const highlights = ['repeticoes', 'distanciaMetros', 'quantidade', 'duracaoSegundos', 'duracaoRoundSegundos', 'maxLoad']
          .filter(metric => stats[metric]).map(metric => DISPLAY[metric].format(stats[metric].value) + ' · ' + DISPLAY[metric].label.toLocaleLowerCase('pt-BR'))
        const divergence = Object.entries(targets).some(([metric, goal]) => stats[metric] && stats[metric].value !== goal) ||
          item.rows.some(row => amount(row.values.cargaKg) && amount(activity.prescribed?.cargaKg) && row.values.cargaKg !== activity.prescribed.cargaKg)
        return <li key={key} className="report-activity">
          <button className="report-activity-card" type="button" aria-expanded={open} onClick={() => setActiveId(open ? '' : key)}>
            <ActivityThumbnail activity={activity} modalityId={session.modalityId} />
            <span><strong>{activity.order}. {activity.nome || 'Atividade'}</strong>
              <small>{activityStatus(activity)}{amount(performed) ? ' · ' + performed + (amount(plan) ? ' de ' + plan : '') + ' unidades' : ''}</small>
              {highlights.length > 0 && <small>{highlights.slice(0, professional ? 4 : 2).join(' · ')}</small>}
              {divergence && <small>Diferença em relação à meta</small>}
            </span>
          </button>
          {open && <ActivityReport key={key} item={item} modalityId={session.modalityId} professional={professional} />}
        </li>
      })}</ol>
    </section>}
    {tab === 'comparison' && professional && <SessionComparison session={session} />}
  </div>
}
