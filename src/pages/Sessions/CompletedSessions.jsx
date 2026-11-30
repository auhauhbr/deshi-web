import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppBottomNav from '../../components/AppBottomNav.jsx'
import StudentHeader from '../../components/StudentHeader.jsx'
import ReportFilters from '../Reports/ReportFilters.jsx'
import { amount, duration, formatDate, initialFilters, inModality, modalityLabel, periodParams, sessionMetrics, terminalSession, timeValue } from '../Reports/reportMetrics.js'
import { useReportHistory } from '../Reports/useReportHistory.js'
import '../Reports/Reports.css'
import './StartSession.css'
import './CompletedSessions.css'

export default function CompletedSessions() {
  const [filters, setFilters] = useState(() => initialFilters())
  const [visible, setVisible] = useState(20)
  const params = periodParams(filters.from, filters.to)
  const history = useReportHistory(undefined, params ?? {}, Boolean(params))
  const sessions = history.rows.filter(session => terminalSession(session) && inModality(session, filters.modality))
    .sort((a, b) => timeValue(b.startedAt) - timeValue(a.startedAt))

  return <main className="start-session-page completed-sessions-page">
    <StudentHeader />
    <div className="report-page">
      <header className="report-box">
        <h1>Histórico de treinos</h1>
        <Link to="/sessions/evolution" className="report-button">Minha evolução</Link>
      </header>
      <section className="report-box" aria-label="Filtros do histórico">
        <ReportFilters filters={filters} onChange={next => { setFilters(next); setVisible(20) }} />
        {!params && <p role="alert">A data final precisa ser igual ou posterior à inicial.</p>}
      </section>
      {history.loading && <p role="status">Carregando histórico…</p>}
      {history.error && <p role="alert">{history.error} <button className="report-button" type="button" onClick={history.retry}>Tentar novamente</button></p>}
      {params && !history.loading && !history.error && <>
        {!sessions.length ? <p className="report-box report-muted">Nenhuma sessão encerrada neste recorte.</p> :
          <ol className="completed-sessions-list">
            {sessions.slice(0, visible).map(session => {
              const report = sessionMetrics(session)
              const total = report.metrics.elapsedMs?.value
              const count = report.goals.activities
              return <li key={session.id}>
                <Link to={'/sessions/' + encodeURIComponent(session.id)} className="completed-session-card">
                  <span className={`completed-session-icon${report.status.key !== 'complete' ? ' is-interrupted' : ''}`} aria-hidden="true">{report.status.key === 'complete' ? '✓' : '!'}</span>
                  <span className="completed-session-info">
                    <strong>{session.programName || 'Título histórico indisponível'}</strong>
                    <small>{report.status.label}{modalityLabel(session.modalityId) ? ' · ' + modalityLabel(session.modalityId) : ''}</small>
                    <small>{formatDate(session.startedAt)}{amount(total) ? ' · ' + duration(total) : ''}</small>
                    {count && <small>{count.actual} de {count.target} atividades concluídas</small>}
                  </span>
                  <span className="completed-session-arrow" aria-hidden="true">→</span>
                </Link>
              </li>
            })}
          </ol>}
        {sessions.length > visible && <button className="report-button" type="button" onClick={() => setVisible(value => value + 20)}>Mais sessões</button>}
      </>}
    </div>
    <AppBottomNav active="completed" />
  </main>
}
