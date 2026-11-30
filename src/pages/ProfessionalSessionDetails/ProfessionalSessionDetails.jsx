import { useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { getProfessionalSession } from '../../services/sessionService.js'
import { getApiErrorMessage } from '../../services/authService.js'
import SessionReport from '../Reports/SessionReport.jsx'

export default function ProfessionalSessionDetails() {
  const { sessionId } = useParams()
  const { state } = useLocation()
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const current = result?.id === sessionId && result.attempt === attempt ? result : null

  useEffect(() => {
    const controller = new AbortController()
    getProfessionalSession(sessionId, controller.signal).then(session => {
      if (!controller.signal.aborted) setResult({ id: sessionId, attempt, session })
    }, error => {
      if (!controller.signal.aborted) setResult({ id: sessionId, attempt, error: getApiErrorMessage(error, 'Não foi possível abrir o relatório.') })
    })
    return () => controller.abort()
  }, [sessionId, attempt])

  const backTo = state?.from?.startsWith('/alunos/') ? state.from : current?.session?.studentId ?
    '/alunos/' + encodeURIComponent(current.session.studentId) : '/alunos'
  return <main className="report-page">
    {!current && <p role="status" className="report-box">Carregando relatório…</p>}
    {current?.error && <p role="alert" className="report-box">{current.error} <button className="report-button" type="button" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button></p>}
    {current?.session && <SessionReport key={sessionId} session={current.session} professional backTo={backTo} />}
  </main>
}
