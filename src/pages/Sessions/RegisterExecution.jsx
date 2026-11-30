import { useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import AppBottomNav from '../../components/AppBottomNav.jsx'
import StudentButton from '../../components/StudentButton.jsx'
import StudentHeader from '../../components/StudentHeader.jsx'
import { registerExecution } from '../../services/sessionService.js'
import ExecutionUnits from './ExecutionUnits.jsx'
import { getApiErrorMessage } from '../../services/authService.js'
import './StartSession.css'
import './SessionDetails.css'
import './RegisterExecution.css'

export default function RegisterExecution() {
  const { sessionId, activityId } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const session = state?.session
  const activity = state?.activity
  const finalSet = state?.finalSeries
  const [comment, setComment] = useState('')
  const pending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const series = [...(activity?.execution?.series || []), ...(finalSet ? [finalSet] : [])]

  async function confirm() {
    if (!session || !activity || !finalSet || pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const updated = await registerExecution(sessionId, { activityId, seriesNumber: finalSet.number, values: finalSet.values, durationMs: finalSet.durationMs, restMs: finalSet.restMs || 0, status: 'COMPLETED', comment })
      navigate(`/sessions/${sessionId}`, { replace: true, state: { session: updated, activity: updated.activities.find((item) => item.activityId === activityId), programName: state.programName } })
    } catch (failure) { setError(getApiErrorMessage(failure, 'Não foi possível confirmar a execução.')) }
    finally { pending.current = false; setBusy(false) }
  }

  return <main className="start-session-page">
    <StudentHeader><span className="session-header-label">Resumo da execução</span></StudentHeader>
    <section className="session-details-content">
      <div className="session-heading"><p className="session-eyebrow">ATIVIDADE {activity?.order || ''}</p><h1>Como foi sua execução?</h1><p>Confira os valores antes de confirmar para seu profissional.</p></div>
      {!session || !activity || !finalSet ? <article className="session-details-card">Resumo indisponível. Volte à sessão e conclua a atividade para continuar.</article> : <article className="session-details-card execution-summary-card">
        <h2>{activity.nome || 'Atividade'}</h2>
        <ExecutionUnits activity={activity} units={series} round={state?.round} />
        <label className="execution-summary-comment">Comentário para seu profissional<textarea rows="4" maxLength="2000" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Como você se sentiu? Deixe uma observação sobre este exercício." /></label>
        {error && <p className="session-message" role="alert">{error}</p>}
        <div className="execution-actions"><StudentButton variant="secondary" className="session-secondary-button" onClick={() => navigate(-1)} disabled={busy}>Voltar</StudentButton><StudentButton particles className="session-start-button" onClick={confirm} busy={busy}>{busy ? 'Confirmando...' : 'Confirmar execução'}</StudentButton></div>
      </article>}
    </section><AppBottomNav active="todo" />
  </main>
}
